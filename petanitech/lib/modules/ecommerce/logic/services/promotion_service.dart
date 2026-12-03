import 'package:dio/dio.dart';
import 'package:flutter/foundation.dart';
import 'package:petanitech_mobile/core/config.dart';
import '../models/promotion_model.dart';

class PromotionValidationResult {
  final bool valid;
  final int discountAmount;
  final PromotionModel? promotion;
  final String? message;

  const PromotionValidationResult({
    required this.valid,
    this.discountAmount = 0,
    this.promotion,
    this.message,
  });
}

class PromotionService {
  final Dio _dio = Dio(
    BaseOptions(
      connectTimeout: const Duration(seconds: 8),
      receiveTimeout: const Duration(seconds: 8),
    ),
  );

  Future<List<PromotionModel>> fetchActivePromotions({String? storeName}) async {
    try {
      final response = await _dio.get(
        '$appUrl/promotions',
        queryParameters: {
          'active_only': 'true',
          if (storeName != null && storeName.trim().isNotEmpty)
            'store_name': storeName.trim(),
        },
      );
      if (response.statusCode == 200 && response.data != null) {
        final raw = response.data;
        final List list =
            raw is Map && raw['data'] is List
                ? raw['data'] as List
                : (raw is List ? raw : []);
        return list
            .whereType<Map>()
            .map((e) => PromotionModel.fromJson(Map<String, dynamic>.from(e)))
            .where((p) => p.isActive)
            .toList();
      }
    } catch (e) {
      debugPrint('[PromotionService] Error fetching promotions: $e');
    }
    return [];
  }

  Future<PromotionValidationResult> validatePromotion({
    String? promotionId,
    String? code,
    required int subtotal,
    String? storeName,
    List<String>? categories,
  }) async {
    try {
      final response = await _dio.post(
        '$appUrl/promotions/validate',
        data: {
          if (promotionId != null && promotionId.isNotEmpty)
            'promotionId': promotionId,
          if (code != null && code.isNotEmpty) 'code': code,
          'subtotal': subtotal.toDouble(),
          if (storeName != null && storeName.isNotEmpty) 'storeName': storeName,
          if (categories != null && categories.isNotEmpty)
            'categories': categories,
        },
      );
      if (response.statusCode == 200 && response.data is Map) {
        final map = Map<String, dynamic>.from(response.data as Map);
        final promoJson = map['promotion'];
        return PromotionValidationResult(
          valid: map['valid'] == true,
          discountAmount: (map['discountAmount'] as num?)?.toInt() ?? 0,
          promotion:
              promoJson is Map
                  ? PromotionModel.fromJson(
                    Map<String, dynamic>.from(promoJson),
                  )
                  : null,
        );
      }
    } on DioException catch (e) {
      final msg =
          (e.response?.data is Map)
              ? e.response?.data['message']?.toString()
              : null;
      return PromotionValidationResult(
        valid: false,
        message: msg ?? 'Kode promo tidak dapat digunakan.',
      );
    } catch (_) {}
    return const PromotionValidationResult(
      valid: false,
      message: 'Gagal memvalidasi kode promo.',
    );
  }
}
