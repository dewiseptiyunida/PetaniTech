import 'package:dio/dio.dart';
import 'package:petanitech_mobile/core/config.dart';

/// Fetches live seller avatars keyed by lowercased store/owner name from `/seller/stores`.
Future<Map<String, String>> fetchSellerAvatarMap() async {
  final result = <String, String>{};
  try {
    final dio = Dio();
    final response = await dio.get(
      '$appUrl/seller/stores',
      options: Options(
        receiveTimeout: const Duration(seconds: 6),
        sendTimeout: const Duration(seconds: 6),
      ),
    );
    if (response.statusCode == 200 && response.data != null) {
      final raw = response.data;
      final List list =
          raw is Map && raw['data'] is List
              ? raw['data'] as List
              : (raw is List ? raw : []);
      for (final item in list) {
        if (item is! Map) continue;
        final av = (item['avatar'] ?? '').toString().trim();
        final sName =
            (item['storeName'] ?? item['store_name'] ?? '')
                .toString()
                .trim()
                .toLowerCase();
        final pName = (item['name'] ?? '').toString().trim().toLowerCase();
        if (sName.isNotEmpty) result[sName] = av;
        if (pName.isNotEmpty && !result.containsKey(pName)) result[pName] = av;
      }
    }
  } catch (_) {}
  return result;
}

/// Resolves the best matching seller avatar for [storeName] (exact match first).
String? matchSellerAvatar(Map<String, String> avatarMap, String storeName) {
  final target = storeName.trim().toLowerCase();
  if (target.isEmpty || avatarMap.isEmpty) return null;
  if (avatarMap.containsKey(target)) {
    return avatarMap[target];
  }
  for (final entry in avatarMap.entries) {
    if (entry.key.isNotEmpty &&
        (entry.key.contains(target) || target.contains(entry.key))) {
      return entry.value;
    }
  }
  return null;
}
