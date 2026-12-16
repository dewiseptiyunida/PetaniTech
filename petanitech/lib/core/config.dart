import 'package:flutter/foundation.dart';

// URL backend lokal Petanitech (Go API):
// - Web / Chrome: http://localhost:8080/api/v1
// - Android Emulator: http://10.0.2.2:8080/api/v1
// - Lainnya / Desktop: http://localhost:8080/api/v1
String get appUrl {
  const configured = String.fromEnvironment('API_BASE_URL');
  if (configured.isNotEmpty) return configured;
  if (kIsWeb) {
    return "http://localhost:8080/api/v1";
  } else if (defaultTargetPlatform == TargetPlatform.android) {
    return "http://10.0.2.2:8080/api/v1";
  } else {
    return "http://localhost:8080/api/v1";
  }
}

final String appName = "Petanitech";

const String googleWebClientId = String.fromEnvironment(
  'GOOGLE_WEB_CLIENT_ID',
  defaultValue:
      '306920986129-ms5r5hi7vf7pcaeuo6glvfo7oo7gode3.apps.googleusercontent.com',
);

