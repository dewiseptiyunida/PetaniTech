import 'dart:convert';
import 'package:dio/dio.dart';
import 'package:flutter/material.dart';
import 'package:petanitech_mobile/core/config.dart';
import 'package:petanitech_mobile/utils/client/api_client.dart';
import 'package:shared_preferences/shared_preferences.dart';
import '../models/order_model.dart';

class OrdersFetchResult {
  final bool success;
  final List<OrderModel> orders;

  const OrdersFetchResult({required this.success, required this.orders});
}

class OrderStorageService {
  static const String _storageKey = 'petanitech_orders_history_v1';
  final ApiClient _apiClient = ApiClient();

  /// Memuat riwayat pesanan dari cache lokal (SharedPreferences).
  Future<List<OrderModel>> loadOrders() async {
    try {
      final key = await ApiClient.userScopedPreferenceKey(_storageKey);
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
  /// Sekaligus memperbarui cache lokal untuk performa dan offline fallback.
  Future<OrdersFetchResult> fetchOrdersFromBackend() async {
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

        return OrdersFetchResult(success: true, orders: backendOrders);
      }
    } catch (e) {
      debugPrint(
        '[OrderStorageService] Error fetching orders from backend: $e',
      );
    }
    return const OrdersFetchResult(success: false, orders: []);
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
          data is Map ? (data['error'] ?? data['message'])?.toString() : null;
      return (
        success: false,
        errorMessage: msg ?? 'Gagal membuat pesanan (${response.statusCode})',
      );
    } on DioException catch (e) {
      final data = e.response?.data;
      final msg =
          data is Map ? (data['error'] ?? data['message'])?.toString() : null;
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
    } catch (e) {
      debugPrint('[OrderStorageService] Error charging midtrans: $e');
    }
    return null;
  }

  /// Sinkronisasi / cek status pembayaran secara manual ke backend Go
  Future<OrderModel?> syncMidtransStatus(String orderId) async {
    try {
      final response = await _apiClient.dio.get(
        '$appUrl/payments/midtrans/status/$orderId',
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
    } catch (e) {
      debugPrint('[OrderStorageService] Error syncing midtrans status: $e');
    }
    return null;
  }

  /// Menyimpan daftar pesanan ke SharedPreferences.
  Future<void> saveOrders(List<OrderModel> orders, {String? userId}) async {
    try {
      final key = await ApiClient.userScopedPreferenceKey(
        _storageKey,
        userId: userId,
      );
      final prefs = await SharedPreferences.getInstance();
      final jsonString = jsonEncode(orders.map((o) => o.toJson()).toList());
      await prefs.setString(key, jsonString);
    } catch (e) {
      debugPrint('[OrderStorageService] Error saving orders to storage: $e');
    }
  }

  /// Menghapus seluruh riwayat pesanan dari penyimpanan lokal.
  Future<void> clearOrders() async {
    try {
      final key = await ApiClient.userScopedPreferenceKey(_storageKey);
      final prefs = await SharedPreferences.getInstance();
      await prefs.setString(key, '[]');
    } catch (e) {
      debugPrint('[OrderStorageService] Error clearing orders storage: $e');
    }
  }
}
