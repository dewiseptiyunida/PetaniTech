import 'package:flutter/foundation.dart';

// URL backend lokal PetaniTech (Go API):
// - Web / Chrome: http://localhost:8080/api/v1
// - Android Emulator: http://10.0.2.2:8080/api/v1
// - HP Android fisik dengan adb reverse: http://127.0.0.1:8080/api/v1
// - Desktop: http://localhost:8080/api/v1

String get appUrl {
  if (kIsWeb) {
    return "http://localhost:8080/api/v1";
  } else if (defaultTargetPlatform == TargetPlatform.android) {
    return "http://127.0.0.1:8080/api/v1";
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