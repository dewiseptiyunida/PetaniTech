import 'dart:convert';
import 'package:dio/dio.dart';
import 'package:flutter/foundation.dart';
import 'package:petanitech_mobile/core/config.dart';
import 'package:petanitech_mobile/utils/client/api_client.dart';
import 'package:shared_preferences/shared_preferences.dart';
import '../models/cart_item_model.dart';

class CartFetchResult {
  final bool success;
  final List<CartItemModel> items;

  const CartFetchResult({required this.success, required this.items});
}

class CartStorageService {
  static const String _storageKey = 'petanitech_cart_items_v1';
  final ApiClient _apiClient = ApiClient();

  Future<List<CartItemModel>> loadCart() async {
    try {
      final key = await ApiClient.userScopedPreferenceKey(_storageKey);
      final prefs = await SharedPreferences.getInstance();
      final jsonString = prefs.getString(key);
      if (jsonString == null || jsonString.isEmpty) {
        return [];
      }

      final List<dynamic> decoded = jsonDecode(jsonString) as List<dynamic>;
      return decoded
          .map((item) => CartItemModel.fromJson(item as Map<String, dynamic>))
          .toList();
    } catch (e) {
      debugPrint('Error loading cart from storage: $e');
      return [];
    }
  }

  /// Menyimpan seluruh data keranjang ke cache lokal (SharedPreferences).
  Future<void> saveCart(List<CartItemModel> items) async {
    try {
      final key = await ApiClient.userScopedPreferenceKey(_storageKey);
      final prefs = await SharedPreferences.getInstance();
      final jsonString = jsonEncode(items.map((i) => i.toJson()).toList());
      await prefs.setString(key, jsonString);
    } catch (e) {
      debugPrint('Error saving cart to storage: $e');
    }
  }

  /// Menghapus seluruh data keranjang di cache lokal.
  Future<void> clearCart() async {
    try {
      final key = await ApiClient.userScopedPreferenceKey(_storageKey);
      final prefs = await SharedPreferences.getInstance();
      await prefs.remove(key);
    } catch (e) {
      debugPrint('Error clearing cart storage: $e');
    }
  }

  /// Mengambil data keranjang tersimpan dari backend Go / PostgreSQL (GET /api/v1/cart).
  Future<CartFetchResult> fetchCartFromBackend() async {
    try {
      final response = await _apiClient.dio.get(
        '$appUrl/cart',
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

        final items =
            listData
                .whereType<Map>()
                .map(
                  (e) => CartItemModel.fromJson(Map<String, dynamic>.from(e)),
                )
                .toList();
        return CartFetchResult(success: true, items: items);
      }
    } catch (e) {
      debugPrint('[CartStorageService] Error fetching cart from backend: $e');
    }
    return const CartFetchResult(success: false, items: []);
  }

  /// Menyinkronkan seluruh daftar keranjang ke backend Go / PostgreSQL (PUT /api/v1/cart).
  Future<bool> syncCartToBackend(List<CartItemModel> items) async {
    try {
      final response = await _apiClient.dio.put(
        '$appUrl/cart',
        data: {'items': items.map((item) => item.toJson()).toList()},
        options: Options(
          receiveTimeout: const Duration(seconds: 8),
          sendTimeout: const Duration(seconds: 8),
          headers: {'Content-Type': 'application/json'},
        ),
      );
      return response.statusCode == 200 || response.statusCode == 201;
    } catch (e) {
      debugPrint('[CartStorageService] Error syncing cart to backend: $e');
      return false;
    }
  }

  /// Menghapus seluruh keranjang di backend Go (DELETE /api/v1/cart).
  Future<bool> clearCartBackend() async {
    try {
      final response = await _apiClient.dio.delete(
        '$appUrl/cart',
        options: Options(
          receiveTimeout: const Duration(seconds: 8),
          sendTimeout: const Duration(seconds: 8),
        ),
      );
      return response.statusCode == 200;
    } catch (e) {
      debugPrint('[CartStorageService] Error clearing backend cart: $e');
      return false;
    }
  }
}
