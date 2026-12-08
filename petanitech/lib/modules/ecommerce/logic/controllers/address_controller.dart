import 'dart:convert';
import 'package:dio/dio.dart';
import 'package:flutter/material.dart';
import 'package:flutter_modular/flutter_modular.dart';
import 'package:petanitech_mobile/core/config.dart';
import 'package:petanitech_mobile/logic/blocs/user/user_bloc.dart';
import 'package:petanitech_mobile/utils/client/api_client.dart';
import 'package:shared_preferences/shared_preferences.dart';
import '../models/checkout_model.dart';

class AddressController extends ChangeNotifier {
  static final AddressController instance = AddressController._();

  static const String _storageKey = 'petanitech_user_addresses_v1';
  final ApiClient _apiClient = ApiClient();

  final List<AddressModel> _addresses = [];
  bool _isLoading = false;
  bool _isLoaded = false;
  int _sessionVersion = 0;
  String? _lastError;

  AddressController._();

  factory AddressController() => instance;

  List<AddressModel> get addresses => List.unmodifiable(_addresses);
  bool get isLoading => _isLoading;
  bool get isLoaded => _isLoaded;
  bool get hasAddress => _addresses.isNotEmpty;
  String? get lastError => _lastError;

  String _extractErrorMessage(Object e, String fallback) {
    if (e is DioException) {
      final data = e.response?.data;
      if (data is Map) {
        final msg = data['message'] ?? data['error'];
        if (msg != null && msg.toString().trim().isNotEmpty) {
          return msg.toString().trim();
        }
      }
      if (e.message != null && e.message!.trim().isNotEmpty) {
        return e.message!.trim();
      }
    }
    return fallback;
  }

  AddressModel? get defaultAddress {
    if (_addresses.isEmpty) return null;
    return _addresses.firstWhere(
      (a) => a.isDefault,
      orElse: () => _addresses.first,
    );
  }

  Future<void> _saveCache(int sessionVersion) async {
    try {
      final key = await ApiClient.userScopedPreferenceKey(_storageKey);
      final prefs = await SharedPreferences.getInstance();
      final jsonStr = jsonEncode(_addresses.map((a) => a.toMap()).toList());
      if (sessionVersion != _sessionVersion) return;
      await prefs.setString(key, jsonStr);
    } catch (e) {
      debugPrint('[AddressController] Gagal menyimpan cache alamat: $e');
    }
  }

  Future<void> _loadCache(int sessionVersion) async {
    try {
      final key = await ApiClient.userScopedPreferenceKey(_storageKey);
      final prefs = await SharedPreferences.getInstance();
      final jsonStr = prefs.getString(key);
      if (sessionVersion != _sessionVersion) return;
      if (jsonStr != null && jsonStr.isNotEmpty) {
        final decoded = jsonDecode(jsonStr) as List<dynamic>;
        _addresses
          ..clear()
          ..addAll(
            decoded.whereType<Map>().map(
              (e) => AddressModel.fromMap(Map<String, dynamic>.from(e)),
            ),
          );
      }
    } catch (e) {
      debugPrint('[AddressController] Gagal membaca cache alamat: $e');
    }
  }

  void _refreshUserProfile() {
    try {
      Modular.get<UserBloc>().add(LoadUser());
    } catch (_) {}
  }

  Future<void> loadAddresses() async {
    final sessionVersion = _sessionVersion;
    _isLoading = true;
    notifyListeners();

    if (!_isLoaded && _addresses.isEmpty) {
      await _loadCache(sessionVersion);
      if (sessionVersion != _sessionVersion) return;
    }

    try {
      final response = await _apiClient.dio.get(
        '$appUrl/addresses',
        options: Options(
          receiveTimeout: const Duration(seconds: 8),
          sendTimeout: const Duration(seconds: 8),
        ),
      );
      if (sessionVersion == _sessionVersion &&
          response.statusCode == 200 &&
          response.data != null) {
        final raw = response.data;
        final List<dynamic> list =
            raw is List
                ? raw
                : (raw is Map && raw['data'] is List
                    ? raw['data'] as List
                    : []);
        _addresses
          ..clear()
          ..addAll(
            list.whereType<Map>().map(
              (e) => AddressModel.fromMap(Map<String, dynamic>.from(e)),
            ),
          );
        await _saveCache(sessionVersion);
      }
    } catch (e) {
      debugPrint('[AddressController] Gagal mengambil alamat dari backend: $e');
    } finally {
      if (sessionVersion == _sessionVersion) {
        _isLoading = false;
        _isLoaded = true;
        notifyListeners();
      }
    }
  }

  void resetForNewSession() {
    _sessionVersion++;
    _addresses.clear();
    _isLoading = false;
    _isLoaded = false;
    _lastError = null;
    notifyListeners();
  }

  Future<AddressModel?> addAddress({
    required String label,
    required String receiver,
    required String phone,
    required String fullAddress,
    bool isDefault = false,
  }) async {
    _lastError = null;
    try {
      final response = await _apiClient.dio.post(
        '$appUrl/addresses',
        data: {
          'label': label.trim().isEmpty ? 'Rumah' : label.trim(),
          'receiver': receiver.trim(),
          'phone': phone.trim(),
          'fullAddress': fullAddress.trim(),
          'isDefault': isDefault || _addresses.isEmpty,
        },
        options: Options(
          receiveTimeout: const Duration(seconds: 8),
          sendTimeout: const Duration(seconds: 8),
        ),
      );

      if ((response.statusCode == 200 || response.statusCode == 201) &&
          response.data != null) {
        final raw = response.data;
        final map =
            (raw is Map && raw['data'] is Map)
                ? Map<String, dynamic>.from(raw['data'] as Map)
                : Map<String, dynamic>.from(raw as Map);
        final created = AddressModel.fromMap(map);
        await loadAddresses();
        _refreshUserProfile();
        return created;
      }
      _lastError = 'Gagal menyimpan alamat (${response.statusCode}).';
    } catch (e) {
      _lastError = _extractErrorMessage(
        e,
        'Gagal menyimpan alamat. Coba lagi.',
      );
      debugPrint('[AddressController] Gagal menambah alamat: $e');
    }
    return null;
  }

  Future<AddressModel?> updateAddress({
    required String id,
    required String label,
    required String receiver,
    required String phone,
    required String fullAddress,
    required bool isDefault,
  }) async {
    _lastError = null;
    try {
      final response = await _apiClient.dio.put(
        '$appUrl/addresses/$id',
        data: {
          'label': label.trim().isEmpty ? 'Rumah' : label.trim(),
          'receiver': receiver.trim(),
          'phone': phone.trim(),
          'fullAddress': fullAddress.trim(),
          'isDefault': isDefault,
        },
        options: Options(
          receiveTimeout: const Duration(seconds: 8),
          sendTimeout: const Duration(seconds: 8),
        ),
      );

      if (response.statusCode == 200 && response.data != null) {
        final raw = response.data;
        final map =
            (raw is Map && raw['data'] is Map)
                ? Map<String, dynamic>.from(raw['data'] as Map)
                : Map<String, dynamic>.from(raw as Map);
        final updated = AddressModel.fromMap(map);
        await loadAddresses();
        _refreshUserProfile();
        return updated;
      }
      _lastError = 'Gagal memperbarui alamat (${response.statusCode}).';
    } catch (e) {
      _lastError = _extractErrorMessage(
        e,
        'Gagal memperbarui alamat. Coba lagi.',
      );
      debugPrint('[AddressController] Gagal memperbarui alamat: $e');
    }
    return null;
  }

  Future<bool> setDefaultAddress(AddressModel address) async {
    final updated = await updateAddress(
      id: address.id,
      label: address.label,
      receiver: address.receiver,
      phone: address.phone,
      fullAddress: address.fullAddress,
      isDefault: true,
    );
    return updated != null;
  }

  Future<bool> deleteAddress(String id) async {
    try {
      final response = await _apiClient.dio.delete(
        '$appUrl/addresses/$id',
        options: Options(
          receiveTimeout: const Duration(seconds: 8),
          sendTimeout: const Duration(seconds: 8),
        ),
      );
      if (response.statusCode == 200) {
        await loadAddresses();
        _refreshUserProfile();
        return true;
      }
    } catch (e) {
      debugPrint('[AddressController] Gagal menghapus alamat: $e');
    }
    return false;
  }
}
