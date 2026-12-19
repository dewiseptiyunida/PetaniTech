import 'package:dio/dio.dart';
import 'package:flutter/foundation.dart';
import 'package:petanitech_mobile/core/config.dart';
import 'package:petanitech_mobile/modules/device/models/insect_detection_model.dart';
import 'package:petanitech_mobile/utils/client/api_client.dart';

/// Service komunikasi HTTP untuk perangkat IoT Smart Trap Penggerek Padi
class InsectService {
  final ApiClient _apiClient = ApiClient();
  static String get defaultEndpoint => appUrl;

  InsectService();

  /// Mendapatkan Base URL aktif langsung dari konfigurasi server (appUrl)
  Future<String> getBaseUrl() async => defaultEndpoint;

  /// Mengambil data dashboard agregasi IoT dari backend Golang
  /// Polling dilakukan otomatis setiap 3 detik oleh tampilan
  Future<InsectDashboardModel?> getDashboard({String? deviceId}) async {
    try {
      final baseUrl = await getBaseUrl();
      final uri = '$baseUrl/insects/dashboard';

      final response = await _apiClient.dio.get(
        uri,
        queryParameters: {
          if (deviceId != null && deviceId.isNotEmpty) 'device_id': deviceId,
        },
        options: Options(
          sendTimeout: const Duration(seconds: 4),
          receiveTimeout: const Duration(seconds: 4),
        ),
      );

      if (response.statusCode == 200 && response.data != null) {
        final body = response.data;
        if (body is Map && body['data'] is Map) {
          return InsectDashboardModel.fromJson(
            Map<String, dynamic>.from(body['data']),
          );
        }
      }
    } catch (e) {
      debugPrint('[InsectService] Polling error / backend belum aktif: $e');
    }
    return null;
  }
}
