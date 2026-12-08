import 'package:dio/dio.dart';
import 'package:flutter/foundation.dart';
import 'package:petanitech_mobile/core/config.dart';
import '../models/checkout_model.dart';

class ShippingService {
  // Gunakan Dio bersih untuk endpoint RajaOngkir publik agar tidak terblokir
  // assertion sendTimeout pada GET di Dio Web maupun header 'Bearer null'.
  final Dio _dio = Dio(
    BaseOptions(
      connectTimeout: const Duration(seconds: 15),
      receiveTimeout: const Duration(seconds: 20),
    ),
  );

  Future<List<ProvinceModel>> getProvinces() async {
    try {
      final response = await _dio.get('$appUrl/shipping/provinces');
      if (response.statusCode == 200 && response.data != null) {
        final raw = response.data;
        final List<dynamic> list =
            raw is Map && raw['data'] is List
                ? raw['data'] as List
                : (raw is List ? raw : []);
        return list
            .whereType<Map>()
            .map((e) => ProvinceModel.fromJson(Map<String, dynamic>.from(e)))
            .where((p) => p.id.isNotEmpty && p.name.isNotEmpty)
            .toList();
      }
    } catch (e) {
      debugPrint('[ShippingService] Gagal memuat provinsi: $e');
      rethrow;
    }
    return [];
  }

  Future<List<CityModel>> getCities(String provinceId) async {
    try {
      final response = await _dio.get(
        '$appUrl/shipping/cities',
        queryParameters: {'province_id': provinceId},
      );
      if (response.statusCode == 200 && response.data != null) {
        final raw = response.data;
        final List<dynamic> list =
            raw is Map && raw['data'] is List
                ? raw['data'] as List
                : (raw is List ? raw : []);
        return list
            .whereType<Map>()
            .map((e) => CityModel.fromJson(Map<String, dynamic>.from(e)))
            .where((c) => c.id.isNotEmpty && c.name.isNotEmpty)
            .toList();
      }
    } catch (e) {
      debugPrint('[ShippingService] Gagal memuat kota: $e');
      rethrow;
    }
    return [];
  }

  Future<List<CourierModel>> calculateCost({
    String origin = '131',
    required String destination,
    required int weight,
    required String courier,
  }) async {
    try {
      final response = await _dio.post(
        '$appUrl/shipping/cost',
        data: {
          'origin': origin,
          'destination': destination,
          'weight': weight > 0 ? weight : 1000,
          'courier': courier.toLowerCase(),
        },
        options: Options(headers: {'Content-Type': 'application/json'}),
      );
      if (response.statusCode == 200 && response.data != null) {
        final raw = response.data;
        final List<dynamic> list =
            raw is Map && raw['data'] is List
                ? raw['data'] as List
                : (raw is List ? raw : []);
        return list
            .whereType<Map>()
            .map((e) => CourierModel.fromRajaOngkir(Map<String, dynamic>.from(e)))
            .toList();
      }
    } catch (e) {
      debugPrint('[ShippingService] Gagal menghitung ongkir: $e');
    }
    return [];
  }
}
