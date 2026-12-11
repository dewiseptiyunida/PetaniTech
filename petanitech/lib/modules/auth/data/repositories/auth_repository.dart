import 'dart:convert';
import 'package:dio/dio.dart';
import 'package:flutter/foundation.dart';
import 'package:flutter/services.dart';
import 'package:petanitech_mobile/core/config.dart';
import 'package:petanitech_mobile/modules/auth/data/models/auth_model.dart';
import 'package:dartz/dartz.dart';
import 'package:petanitech_mobile/data/repositories/base_repository.dart';
import 'package:petanitech_mobile/utils/client/api_client.dart';
import 'package:google_sign_in/google_sign_in.dart';

class AuthRepository extends BaseRepository {
  AuthRepository({super.dio});
  late final GoogleSignIn _googleSignIn = GoogleSignIn(
    clientId: kIsWeb ? googleWebClientId : null,
    serverClientId: kIsWeb ? null : googleWebClientId,
    scopes: const ['email', 'profile'],
  );

  Future<Either<String, AuthModel>> login(String email, String password) async {
    final url = '$appUrl/auth/login';
    try {
      final response = await dio.post(
        url,
        options: Options(headers: {'Content-Type': 'application/json'}),
        data: jsonEncode({'email': email, 'password': password}),
        cancelToken: cancelToken,
      );
      if (response.statusCode == 200) {
        final dynamic data = response.data;
        String accessToken = '';
        String refreshToken = '';
        int expires = 3600;

        if (data is Map<String, dynamic>) {
          if (data['data'] != null && data['data'] is Map<String, dynamic>) {
            accessToken = data['data']['access_token'] ?? '';
            refreshToken = data['data']['refresh_token'] ?? accessToken;
            expires = data['data']['expires'] ?? 3600;
          } else if (data['token'] != null) {
            accessToken = data['token'];
            refreshToken = data['token'];
          }
        }

        if (accessToken.isEmpty) {
          return const Left("Autentikasi gagal: token tidak ditemukan.");
        }

        await ApiClient.saveTokens(accessToken, refreshToken);
        return Right(
          AuthModel(
            expires: expires,
            refreshToken: refreshToken,
            accessToken: accessToken,
          ),
        );
      } else {
        return Left("Login gagal. Coba lagi.");
      }
    } catch (e) {
      if (e is DioException) {
        if (CancelToken.isCancel(e)) {
          return Left("Permintaan dibatalkan.");
        }
        if (e.response?.data != null && e.response?.data is Map) {
          final err = e.response?.data['error'] ?? e.response?.data['message'];
          if (err != null) return Left(err.toString());
        }
      }
      return Left("Terjadi kesalahan: $e");
    }
  }

  Future<Either<String, AuthModel>> loginWithGoogle() async {
    if (googleWebClientId.trim().isEmpty) {
      return const Left(
        'Google Sign-In belum dikonfigurasi. Isi GOOGLE_WEB_CLIENT_ID.',
      );
    }

    try {
      final account =
          kIsWeb
              ? await _googleSignIn.signInSilently(
                suppressErrors: false,
                reAuthenticate: true,
              )
              : await _googleSignIn.signIn();
      if (account == null) {
        return const Left('Login Google dibatalkan.');
      }

      final idToken = (await account.authentication).idToken;
      if (idToken == null || idToken.isEmpty) {
        return const Left('Google tidak memberikan ID token yang valid.');
      }

      final response = await dio.post(
        '$appUrl/auth/google',
        options: Options(headers: {'Content-Type': 'application/json'}),
        data: jsonEncode({'id_token': idToken}),
        cancelToken: cancelToken,
      );

      final dynamic data = response.data;
      String accessToken = '';
      String refreshToken = '';
      int expires = 3600;

      if (data is Map && data['data'] is Map) {
        final authData = data['data'] as Map;
        final responseAccessToken = authData['access_token'];
        final responseRefreshToken = authData['refresh_token'];
        final responseExpires = authData['expires'];
        if (responseAccessToken is String) {
          accessToken = responseAccessToken;
        }
        if (responseRefreshToken is String) {
          refreshToken = responseRefreshToken;
        } else {
          refreshToken = accessToken;
        }
        if (responseExpires is int) {
          expires = responseExpires;
        }
      }

      if (accessToken.isEmpty) {
        return const Left('Autentikasi Google gagal: token tidak ditemukan.');
      }

      await ApiClient.saveTokens(accessToken, refreshToken);
      return Right(
        AuthModel(
          expires: expires,
          refreshToken: refreshToken,
          accessToken: accessToken,
        ),
      );
    } on PlatformException catch (e) {
      if (e.code == GoogleSignIn.kSignInCanceledError ||
          e.code == 'popup_closed_by_user') {
        return const Left('Login Google dibatalkan.');
      }
      return Left('Google Sign-In gagal: ${e.message ?? e.code}');
    } on DioException catch (e) {
      if (CancelToken.isCancel(e)) {
        return const Left('Permintaan login Google dibatalkan.');
      }
      if (e.response?.data is Map) {
        final body = e.response!.data as Map;
        final error = body['error'] ?? body['message'];
        if (error != null) {
          return Left(error.toString());
        }
      }
      return Left(
        e.response == null
            ? 'Tidak dapat terhubung ke server. Periksa jaringan Anda.'
            : 'Login Google gagal (${e.response?.statusCode ?? 'server'}).',
      );
    } on FormatException catch (e) {
      return Left('Respons login Google tidak valid: ${e.message}');
    }
  }

  Future<Either<String, bool>> logout(String accessToken) async {
    final url = '$appUrl/auth/logout';
    try {
      await dio.post(
        url,
        options: Options(headers: {'Content-Type': 'application/json'}),
        data: jsonEncode({'access_token': accessToken}),
        cancelToken: cancelToken,
      );

      ApiClient.clearTokens();
      return const Right(true);
    } catch (e) {
      ApiClient.clearTokens();
      return const Right(true);
    }
  }

  Future<Either<String, bool>> register(
    String name,
    String email,
    String password,
  ) async {
    final url = '$appUrl/auth/register';

    try {
      final response = await dio.post(
        url,
        options: Options(headers: {'Content-Type': 'application/json'}),
        data: jsonEncode({
          'first_name': name,
          'email': email,
          'password': password,
        }),
      );

      if (response.statusCode == 200 ||
          response.statusCode == 201 ||
          response.statusCode == 204) {
        return const Right(true);
      } else {
        return const Left('Register gagal, coba lagi.');
      }
    } catch (e) {
      if (e is DioException &&
          e.response?.data != null &&
          e.response?.data is Map) {
        final err = e.response?.data['error'] ?? e.response?.data['message'];
        if (err != null) {
          return Left(err.toString());
        }
      }
      return Left('Terjadi kesalahan: $e');
    }
  }

  String _extractPasswordFlowError(Object e, String fallback) {
    if (e is DioException) {
      if (CancelToken.isCancel(e)) {
        return 'Permintaan dibatalkan.';
      }
      if (e.response?.data is Map) {
        final err = e.response?.data['error'] ?? e.response?.data['message'];
        if (err != null && err.toString().trim().isNotEmpty) {
          return err.toString();
        }
      }
      if (e.response == null) {
        return 'Tidak dapat terhubung ke server. Periksa jaringan Anda.';
      }
    }
    return fallback;
  }

  Future<Either<String, bool>> requestForgotPassword(String email) async {
    final res = await requestPasswordResetCode(email);
    return res.fold((err) => Left(err), (_) => const Right(true));
  }

  Future<Either<String, String>> requestPasswordResetCode(String email) async {
    final url = '$appUrl/auth/password/request';

    try {
      final response = await dio.post(
        url,
        options: Options(headers: {'Content-Type': 'application/json'}),
        data: jsonEncode({'email': email.trim()}),
        cancelToken: cancelToken,
      );

      if (response.statusCode == 200 || response.statusCode == 204) {
        String msg = 'Silakan cek email Anda untuk kode OTP 6 digit.';
        if (response.data is Map && response.data['message'] != null) {
          msg = response.data['message'].toString();
        }
        return Right(msg);
      }
      return const Left('Terjadi kesalahan, mohon coba lagi.');
    } catch (e) {
      return Left(
        _extractPasswordFlowError(
          e,
          'Gagal mengirim permintaan reset kata sandi.',
        ),
      );
    }
  }

  Future<Either<String, String>> verifyPasswordResetOtp({
    required String email,
    required String code,
  }) async {
    final url = '$appUrl/auth/password/verify-otp';

    try {
      final response = await dio.post(
        url,
        options: Options(headers: {'Content-Type': 'application/json'}),
        data: jsonEncode({
          'email': email.trim(),
          'code': code.trim(),
        }),
        cancelToken: cancelToken,
      );

      if (response.statusCode == 200 || response.statusCode == 201) {
        String resetToken = '';
        if (response.data is Map && response.data['reset_token'] != null) {
          resetToken = response.data['reset_token'].toString();
        }
        return Right(resetToken);
      }
      return const Left('Kode OTP tidak valid.');
    } catch (e) {
      return Left(
        _extractPasswordFlowError(
          e,
          'Gagal memverifikasi kode OTP. Periksa kembali kode Anda.',
        ),
      );
    }
  }

  Future<Either<String, String>> resetPasswordWithCode({
    required String email,
    required String code,
    String? resetToken,
    required String newPassword,
    String? confirmPassword,
  }) async {
    final url = '$appUrl/auth/password/reset';
    try {
      final payload = <String, dynamic>{
        'email': email.trim(),
        'code': code.trim(),
        'new_password': newPassword,
      };
      if (resetToken != null && resetToken.trim().isNotEmpty) {
        payload['reset_token'] = resetToken.trim();
      }
      if (confirmPassword != null && confirmPassword.isNotEmpty) {
        payload['confirm_password'] = confirmPassword;
      }

      final response = await dio.post(
        url,
        options: Options(headers: {'Content-Type': 'application/json'}),
        data: jsonEncode(payload),
        cancelToken: cancelToken,
      );
      if (response.statusCode == 200 || response.statusCode == 201) {
        final msg =
            (response.data is Map && response.data['message'] != null)
                ? response.data['message'].toString()
                : 'Kata sandi berhasil diperbarui.';
        return Right(msg);
      }
      return const Left('Gagal mereset kata sandi.');
    } catch (e) {
      return Left(
        _extractPasswordFlowError(
          e,
          'Gagal mereset kata sandi. Periksa kode dan jaringan Anda.',
        ),
      );
    }
  }

  Future<Either<String, String>> changePassword({
    String? currentPassword,
    required String newPassword,
  }) async {
    final url = '$appUrl/auth/password/change';
    try {
      final token = await ApiClient.getAccessToken();
      final response = await dio.post(
        url,
        options: Options(
          headers: {
            'Content-Type': 'application/json',
            if (token != null && token.isNotEmpty)
              'Authorization': 'Bearer $token',
          },
        ),
        data: jsonEncode({
          if (currentPassword != null) 'current_password': currentPassword,
          'new_password': newPassword,
        }),
      );
      if (response.statusCode == 200) {
        final msg =
            (response.data is Map && response.data['message'] != null)
                ? response.data['message'].toString()
                : 'Kata sandi berhasil diubah.';
        return Right(msg);
      }
      return const Left('Gagal mengubah kata sandi.');
    } catch (e) {
      if (e is DioException && e.response?.data is Map) {
        final err = e.response?.data['error'] ?? e.response?.data['message'];
        if (err != null) return Left(err.toString());
      }
      return const Left('Gagal mengubah kata sandi.');
    }
  }
}
