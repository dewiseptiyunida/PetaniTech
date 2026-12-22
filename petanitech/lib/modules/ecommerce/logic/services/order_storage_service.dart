import 'dart:convert';
import 'dart:typed_data';
import 'package:dio/dio.dart';
import 'package:flutter/material.dart';
import 'package:petanitech_mobile/core/config.dart';
import 'package:petanitech_mobile/utils/client/api_client.dart';
import 'package:shared_preferences/shared_preferences.dart';
import '../models/order_model.dart';

class OrderStorageService {
  static const String _legacyStorageKey = 'petanitech_orders_history_v1';
  static const String _scopedKeyPrefix = 'petanitech_orders_history_v2_';
  final ApiClient _apiClient = ApiClient();
  String? lastMidtransError;

  Future<String?> _resolveCurrentUserStorageKey() async {
    final prefs = await SharedPreferences.getInstance();
    final token = prefs.getString('access_token')?.trim();
    if (token == null || token.isEmpty) return null;

    try {
      final parts = token.split('.');
      if (parts.length >= 2) {
        final normalized = base64Url.normalize(parts[1]);
        final payloadJson = utf8.decode(base64Url.decode(normalized));
        final payload = jsonDecode(payloadJson);
        if (payload is Map) {
          final uid =
              (payload['user_id'] ?? payload['sub'] ?? payload['id'])
                  ?.toString()
                  .trim();
          if (uid != null && uid.isNotEmpty) {
            return '$_scopedKeyPrefix$uid';
          }
        }
      }
    } catch (_) {}
    return '${_scopedKeyPrefix}t_${token.hashCode}';
  }

  String _extractDioError(DioException e, String fallback) {
    final data = e.response?.data;
    if (data is Map) {
      final msg = data['error'] ?? data['message'];
      if (msg != null && msg.toString().trim().isNotEmpty) {
        return msg.toString().trim();
      }
    }
    if (e.message != null && e.message!.trim().isNotEmpty) {
      return e.message!.trim();
    }
    return fallback;
  }

  /// Memuat riwayat pesanan dari cache lokal (SharedPreferences) per akun.
  Future<List<OrderModel>> loadOrders() async {
    try {
      final key = await _resolveCurrentUserStorageKey();
      if (key == null) return [];
      final prefs = await SharedPreferences.getInstance();
      final jsonString = prefs.getString(key);
      if (jsonString == null || jsonString.isEmpty) {
        return [];
      }

      final List<dynamic> decoded = jsonDecode(jsonString) as List<dynamic>;
      return decoded
          .map((item) => OrderModel.fromJson(item as Map<String, dynamic>))
          .toList();
    } catch (e) {
      debugPrint(
        '[OrderStorageService] Error loading orders from local cache: $e',
      );
      return [];
    }
  }

  /// Mengambil data pesanan langsung dari backend Go (GET /api/v1/orders).
  /// Mengembalikan null jika request gagal, atau list (termasuk kosong) jika 200 OK.
  Future<List<OrderModel>?> fetchOrdersFromBackend() async {
    try {
      final response = await _apiClient.dio.get(
        '$appUrl/orders',
        options: Options(
          receiveTimeout: const Duration(seconds: 8),
          sendTimeout: const Duration(seconds: 8),
        ),
      );

      if (response.statusCode == 200 && response.data != null) {
        final rawData = response.data;
        final List<dynamic> listData =
            rawData is List
                ? rawData
                : (rawData is Map && rawData['data'] is List
                    ? rawData['data'] as List
                    : []);

        final List<OrderModel> backendOrders = [];
        for (var item in listData) {
          if (item is Map<String, dynamic>) {
            backendOrders.add(OrderModel.fromBackendJson(item));
          } else if (item is Map) {
            backendOrders.add(
              OrderModel.fromBackendJson(Map<String, dynamic>.from(item)),
            );
          }
        }

        return backendOrders;
      }
    } catch (e) {
      debugPrint(
        '[OrderStorageService] Error fetching orders from backend: $e',
      );
    }
    return null;
  }

  /// Membuat pesanan baru ke backend Go (POST /api/v1/orders).
  /// Mengurangi stok produk seller dan mencatat order secara terpusat di database.
  Future<({bool success, String? errorMessage})> createOrderToBackendWithResult(
    OrderModel order,
  ) async {
    try {
      final payload = order.toBackendPayload();
      final response = await _apiClient.dio.post(
        '$appUrl/orders',
        data: payload,
        options: Options(
          receiveTimeout: const Duration(seconds: 10),
          sendTimeout: const Duration(seconds: 10),
          headers: {'Content-Type': 'application/json'},
        ),
      );

      final ok = response.statusCode == 200 || response.statusCode == 201;
      if (ok) {
        return (success: true, errorMessage: null);
      }
      final data = response.data;
      final msg =
          data is Map
              ? (data['error'] ?? data['message'])?.toString()
              : null;
      return (
        success: false,
        errorMessage: msg ?? 'Gagal membuat pesanan (${response.statusCode})',
      );
    } on DioException catch (e) {
      final data = e.response?.data;
      final msg =
          data is Map
              ? (data['error'] ?? data['message'])?.toString()
              : null;
      debugPrint('[OrderStorageService] Error creating order to backend: $e');
      return (
        success: false,
        errorMessage:
            (msg != null && msg.trim().isNotEmpty)
                ? msg
                : 'Gagal menghubungi server untuk membuat pesanan',
      );
    } catch (e) {
      debugPrint('[OrderStorageService] Error creating order to backend: $e');
      return (
        success: false,
        errorMessage: 'Terjadi kesalahan saat membuat pesanan',
      );
    }
  }

  Future<bool> createOrderToBackend(OrderModel order) async {
    final res = await createOrderToBackendWithResult(order);
    return res.success;
  }

  /// Membatalkan pesanan di backend Go (PUT /api/v1/orders/:id/cancel).
  Future<bool> cancelOrderToBackend(String orderId, {String? reason}) async {
    try {
      final response = await _apiClient.dio.put(
        '$appUrl/orders/$orderId/cancel',
        data: {'reason': reason ?? 'Dibatalkan oleh pembeli'},
        options: Options(
          receiveTimeout: const Duration(seconds: 8),
          sendTimeout: const Duration(seconds: 8),
        ),
      );
      return response.statusCode == 200;
    } catch (e) {
      debugPrint('[OrderStorageService] Error cancelling order on backend: $e');
      return false;
    }
  }

  /// Melakukan charge transaksi ke Midtrans Core API via backend Go
  Future<Map<String, dynamic>?> chargeMidtrans({
    required String orderId,
    String? paymentType,
    String? bank,
    double? grossAmount,
  }) async {
    lastMidtransError = null;
    try {
      final response = await _apiClient.dio.post(
        '$appUrl/payments/midtrans/charge',
        data: {
          'orderId': orderId,
          if (paymentType != null) 'paymentType': paymentType,
          if (bank != null) 'bank': bank,
          if (grossAmount != null) 'grossAmount': grossAmount,
        },
        options: Options(
          receiveTimeout: const Duration(seconds: 15),
          sendTimeout: const Duration(seconds: 15),
          headers: {'Content-Type': 'application/json'},
        ),
      );
      if (response.statusCode == 200 && response.data != null) {
        final data = response.data['data'];
        if (data is Map<String, dynamic>) return data;
        if (data is Map) return Map<String, dynamic>.from(data);
      }
      lastMidtransError =
          'Gagal membuat transaksi Midtrans (${response.statusCode}).';
    } on DioException catch (e) {
      lastMidtransError = _extractDioError(
        e,
        'Gagal terhubung ke server pembayaran Midtrans.',
      );
      debugPrint('[OrderStorageService] Error charging midtrans: $e');
    } catch (e) {
      lastMidtransError = 'Gagal terhubung ke server pembayaran Midtrans.';
      debugPrint('[OrderStorageService] Error charging midtrans: $e');
    }
    return null;
  }

  /// Mengambil gambar QRIS Midtrans melalui proxy backend dengan token autentikasi
  Future<Uint8List?> fetchMidtransQrisImageBytes(String orderId) async {
    lastMidtransError = null;
    try {
      final response = await _apiClient.dio.get<List<int>>(
        '$appUrl/payments/midtrans/qris-image/${Uri.encodeComponent(orderId)}?t=${DateTime.now().millisecondsSinceEpoch}',
        options: Options(
          responseType: ResponseType.bytes,
          receiveTimeout: const Duration(seconds: 15),
          sendTimeout: const Duration(seconds: 15),
        ),
      );
      final bytes = response.data;
      if (response.statusCode == 200 && bytes != null && bytes.isNotEmpty) {
        return Uint8List.fromList(bytes);
      }
      lastMidtransError = 'Gambar QRIS Midtrans kosong atau belum tersedia.';
    } on DioException catch (e) {
      lastMidtransError = _extractDioError(
        e,
        'Gagal memuat gambar QRIS dari Midtrans.',
      );
      debugPrint('[OrderStorageService] Error fetching QRIS image: $e');
    } catch (e) {
      lastMidtransError = 'Gagal memuat gambar QRIS dari Midtrans.';
      debugPrint('[OrderStorageService] Error fetching QRIS image: $e');
    }
    return null;
  }

  /// Sinkronisasi / cek status pembayaran secara manual ke backend Go
  Future<OrderModel?> syncMidtransStatus(String orderId) async {
    lastMidtransError = null;
    try {
      final response = await _apiClient.dio.get(
        '$appUrl/payments/midtrans/status/${Uri.encodeComponent(orderId)}',
        options: Options(
          receiveTimeout: const Duration(seconds: 15),
          sendTimeout: const Duration(seconds: 15),
        ),
      );
      if (response.statusCode == 200 && response.data != null) {
        final rawData = response.data['data'];
        if (rawData is Map) {
          final updated = OrderModel.fromBackendJson(
            Map<String, dynamic>.from(rawData),
          );
          return updated;
        }
      }
      lastMidtransError =
          'Gagal memeriksa status pembayaran (${response.statusCode}).';
    } on DioException catch (e) {
      lastMidtransError = _extractDioError(
        e,
        'Gagal memeriksa status pembayaran ke Midtrans.',
      );
      debugPrint('[OrderStorageService] Error syncing midtrans status: $e');
    } catch (e) {
      lastMidtransError = 'Gagal memeriksa status pembayaran ke Midtrans.';
      debugPrint('[OrderStorageService] Error syncing midtrans status: $e');
    }
    return null;
  }

  /// Menyimpan daftar pesanan ke SharedPreferences per akun.
  Future<void> saveOrders(List<OrderModel> orders) async {
    try {
      final key = await _resolveCurrentUserStorageKey();
      if (key == null) return;
      final prefs = await SharedPreferences.getInstance();
      final jsonString = jsonEncode(orders.map((o) => o.toJson()).toList());
      await prefs.setString(key, jsonString);
    } catch (e) {
      debugPrint('[OrderStorageService] Error saving orders to storage: $e');
    }
  }

  /// Menghapus seluruh riwayat pesanan dari penyimpanan lokal untuk akun saat ini & cache lama.
  Future<void> clearOrders() async {
    try {
      final prefs = await SharedPreferences.getInstance();
      await prefs.remove(_legacyStorageKey);
      final key = await _resolveCurrentUserStorageKey();
      if (key != null) {
        await prefs.remove(key);
      }
    } catch (e) {
      debugPrint('[OrderStorageService] Error clearing orders storage: $e');
    }
  }
}
