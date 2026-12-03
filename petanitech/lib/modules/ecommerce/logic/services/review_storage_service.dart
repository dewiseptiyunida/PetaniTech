import 'dart:convert';
import 'package:dio/dio.dart';
import 'package:flutter/foundation.dart';
import 'package:image_picker/image_picker.dart';
import 'package:petanitech_mobile/core/config.dart';
import 'package:petanitech_mobile/utils/client/api_client.dart';
import 'package:shared_preferences/shared_preferences.dart';
import '../models/review_model.dart';

class ReviewStorageService {
  static const String _storageKey = 'petanitech_product_reviews_v1';
  final ApiClient _apiClient = ApiClient();

  /// Memuat daftar ulasan dari cache lokal (SharedPreferences).
  Future<List<ReviewModel>> loadReviews() async {
    try {
      final prefs = await SharedPreferences.getInstance();
      final jsonString = prefs.getString(_storageKey);
      if (jsonString != null && jsonString.isNotEmpty) {
        final List<dynamic> decoded = jsonDecode(jsonString) as List<dynamic>;
        return decoded
            .map((item) => ReviewModel.fromJson(item as Map<String, dynamic>))
            .toList();
      }
      return [];
    } catch (e) {
      debugPrint('Error loading reviews from storage: $e');
      return [];
    }
  }

  /// Menyimpan seluruh ulasan ke cache lokal SharedPreferences.
  Future<void> saveReviews(List<ReviewModel> reviews) async {
    try {
      final prefs = await SharedPreferences.getInstance();
      final jsonString = jsonEncode(reviews.map((r) => r.toJson()).toList());
      await prefs.setString(_storageKey, jsonString);
    } catch (e) {
      debugPrint('Error saving reviews to storage: $e');
    }
  }

  /// Mengambil daftar ulasan dari backend PostgreSQL (`GET /api/v1/reviews`).
  /// Mengembalikan null jika request gagal (offline / error jaringan).
  Future<List<ReviewModel>?> fetchReviewsFromBackend() async {
    try {
      final response = await _apiClient.dio.get(
        '$appUrl/reviews',
        options: Options(
          receiveTimeout: const Duration(seconds: 8),
          sendTimeout: const Duration(seconds: 8),
        ),
      );
      if (response.statusCode == 200 && response.data != null) {
        final raw = response.data;
        final List<dynamic> list =
            raw is List
                ? raw
                : (raw is Map && raw['data'] is List
                    ? raw['data'] as List
                    : []);
        return list
            .whereType<Map>()
            .map(
              (item) => ReviewModel.fromJson(Map<String, dynamic>.from(item)),
            )
            .toList();
      }
    } catch (e) {
      debugPrint('[ReviewStorageService] fetchReviewsFromBackend error: $e');
    }
    return null;
  }

  /// Menyimpan ulasan baru ke backend PostgreSQL (`POST /api/v1/reviews`).
  Future<ReviewModel?> createReviewToBackend(ReviewModel review) async {
    try {
      final response = await _apiClient.dio.post(
        '$appUrl/reviews',
        data: review.toJson(),
        options: Options(
          receiveTimeout: const Duration(seconds: 10),
          sendTimeout: const Duration(seconds: 10),
          headers: {'Content-Type': 'application/json'},
        ),
      );
      if (response.statusCode == 200 || response.statusCode == 201) {
        final raw = response.data;
        final data = raw is Map && raw['data'] is Map
            ? Map<String, dynamic>.from(raw['data'] as Map)
            : null;
        return data != null ? ReviewModel.fromJson(data) : review;
      }
    } catch (e) {
      debugPrint('[ReviewStorageService] createReviewToBackend error: $e');
    }
    return null;
  }

  /// Mengupload foto ulasan ke backend (`POST /api/v1/upload`) memakai bytes
  /// sehingga berjalan normal baik di Web (Chrome) maupun Android/iOS.
  Future<String?> uploadReviewImage(XFile file) async {
    try {
      final bytes = await file.readAsBytes();
      if (bytes.isEmpty) return null;

      String filename = file.name.trim();
      if (filename.isEmpty || filename == 'blob') {
        filename = 'review_${DateTime.now().millisecondsSinceEpoch}.jpg';
      } else if (!filename.contains('.')) {
        filename = '$filename.jpg';
      }

      final formData = FormData.fromMap({
        'file': MultipartFile.fromBytes(bytes, filename: filename),
      });

      final response = await _apiClient.dio.post(
        '$appUrl/upload',
        data: formData,
        options: Options(
          receiveTimeout: const Duration(seconds: 15),
          sendTimeout: const Duration(seconds: 15),
        ),
      );

      if (response.statusCode == 200 && response.data != null) {
        final raw = response.data;
        if (raw is Map && raw['data'] is Map) {
          final data = raw['data'] as Map;
          final uploadedUrl =
              data['url']?.toString() ?? data['filename']?.toString();
          if (uploadedUrl != null && uploadedUrl.isNotEmpty) {
            return uploadedUrl;
          }
        }
      }
    } catch (e) {
      debugPrint('[ReviewStorageService] uploadReviewImage error: $e');
    }
    return null;
  }
}
