import 'package:dio/dio.dart';
import 'package:flutter/foundation.dart';
import 'package:petanitech_mobile/core/config.dart';
import 'package:petanitech_mobile/data/models/notification_model.dart';
import 'package:petanitech_mobile/data/repositories/client_repository.dart';
import 'package:shared_preferences/shared_preferences.dart';

class NotificationRepository extends ClientRepository {
  static const String _localReadKey = 'petanitech_read_notification_ids_v1';

  NotificationRepository({super.apiClient});

  Future<Set<String>> _getLocalReadIds() async {
    try {
      final prefs = await SharedPreferences.getInstance();
      return (prefs.getStringList(_localReadKey) ?? const <String>[]).toSet();
    } catch (_) {
      return <String>{};
    }
  }

  Future<void> _saveLocalReadIds(Iterable<String> ids) async {
    try {
      final prefs = await SharedPreferences.getInstance();
      final existing =
          (prefs.getStringList(_localReadKey) ?? const <String>[]).toSet();
      existing.addAll(ids);
      await prefs.setStringList(_localReadKey, existing.toList());
    } catch (_) {}
  }

  Future<List<AppNotificationModel>> getNotifications({String? userId}) async {
    final localRead = await _getLocalReadIds();
    try {
      final queryParams = <String, dynamic>{
        if (userId != null && userId.isNotEmpty) 'user_id': userId,
      };
      final response = await apiClient.dio.get(
        '$appUrl/notifications',
        queryParameters: queryParams.isNotEmpty ? queryParams : null,
        cancelToken: cancelToken,
        options: Options(
          receiveTimeout: const Duration(seconds: 8),
          sendTimeout: const Duration(seconds: 8),
        ),
      );
      if (response.statusCode == 200 && response.data != null) {
        final raw = response.data;
        final List<dynamic> list =
            raw is Map && raw['data'] is List
                ? raw['data'] as List
                : (raw is List ? raw : []);
        return list.whereType<Map>().map((item) {
          final model = AppNotificationModel.fromJson(
            Map<String, dynamic>.from(item),
          );
          if (!model.isRead && localRead.contains(model.id)) {
            return model.copyWith(isRead: true);
          }
          return model;
        }).toList();
      }
    } catch (e) {
      debugPrint('[NotificationRepository] getNotifications error: $e');
      rethrow;
    }
    return [];
  }

  Future<void> markAsRead(String notificationId, {String? userId}) async {
    await _saveLocalReadIds([notificationId]);
    try {
      await apiClient.dio.put(
        '$appUrl/notifications/${Uri.encodeComponent(notificationId)}/read',
        queryParameters:
            (userId != null && userId.isNotEmpty) ? {'user_id': userId} : null,
        cancelToken: cancelToken,
      );
    } catch (e) {
      debugPrint('[NotificationRepository] markAsRead error: $e');
    }
  }

  Future<void> markAllAsRead(List<String> ids, {String? userId}) async {
    if (ids.isEmpty) return;
    await _saveLocalReadIds(ids);
    try {
      await apiClient.dio.put(
        '$appUrl/notifications/read-all',
        queryParameters:
            (userId != null && userId.isNotEmpty) ? {'user_id': userId} : null,
        data: {'ids': ids},
        cancelToken: cancelToken,
      );
    } catch (e) {
      debugPrint('[NotificationRepository] markAllAsRead error: $e');
    }
  }
}
