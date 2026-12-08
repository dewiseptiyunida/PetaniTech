# Petanitech Mobile App

Petanitech Mobile App adalah aplikasi mobile yang dirancang untuk memudahkan pengguna dalam mengakses layanan dan informasi terkait pertanian teknologi tinggi. Aplikasi ini menyediakan berbagai fitur yang membantu petani dalam mengelola lahan, memantau kondisi tanaman, dan mendapatkan informasi terkini mengenai teknologi pertanian.

## Arsitektur Aplikasi

Arsitektur aplikasi Petanitech Mobile App menggunakan pendekatan modular yang memisahkan setiap fitur ke dalam modul yang terpisah. Setiap modul memiliki tanggung jawab spesifik dan terdiri dari beberapa lapisan seperti data, logika, dan presentasi. Pendekatan ini memudahkan pengembangan, pemeliharaan, dan pengujian aplikasi.

### Struktur Proyek

```plaintext
/lib
│── main.dart
│── /core
│   ├── app_module.dart
│   ├── app_router.dart
│   ├── app_theme.dart
│── /modules
│   │── /auth
│   │   ├── auth_module.dart
│   │   ├── /data
│   │   │   ├── models
│   │   │   │   ├── auth_model.dart
│   │   │   ├── repositories
│   │   │   │   ├── user_repository.dart
│   │   ├── /logic
│   │   │   ├── blocs
│   │   │   │   ├── auth_bloc.dart
│   │   │   │   ├── auth_event.dart
│   │   │   │   ├── auth_state.dart
│   │   ├── /presentation
│   │   │   ├── login_screen.dart
│── pubspec.yaml
```

### Package

- Flutter Bloc (State Management)
- Flutter Modular (Modular Feature/Use Case/Domain, etc)
- Dio (Access Rest API)
- Dartz (Async Handle like Promise - Resolve, Reject)
- Equatable (Object equal handler)

### Generator

- Run Code Generator

  ```bash
  flutter pub run build_runner build --delete-conflicting-outputs
  ```

## Google Sign-In (local development)

Google login and registration use the same backend endpoint; first-time Google
users are created with the existing ordinary-user role. The app sends a Google
ID token to `POST /api/v1/auth/google`, and the Go API verifies it against the
Web OAuth client ID before looking up or creating the account.

Configure the existing OAuth clients in Google Cloud Console:

- Web client `Backend-Petanitech`: use its client ID for both the backend
  `GOOGLE_CLIENT_ID` and Flutter's `GOOGLE_WEB_CLIENT_ID`. For local testing,
  add both `http://localhost` and the exact origin Flutter serves from (for
  example `http://localhost:5000`) to **Authorized JavaScript origins**. If
  testing on `127.0.0.1`, add that origin too. This integration uses the Google
  Identity Services One Tap credential flow; it does not need an OAuth redirect
  URI.
- Android client `Android client 1`: set the application/package name to
  `com.petanitech.app` and register the SHA-1 and SHA-256 fingerprints of each
  signing certificate used (debug and release). The Android app uses the Web
  client ID as its server audience so the backend can validate its ID token.
- If the OAuth consent screen is in testing mode, add the Google accounts used
  for testing as test users. In Chrome, allow **Third-party sign-in** for the
  browser profile and test outside Incognito or with extensions that block
  Google identity requests disabled. No OAuth client secret belongs in Flutter.

Set `GOOGLE_CLIENT_ID=<Web OAuth client ID>` in the repository-root
`backend/.env`, along with the existing database and `JWT_SECRET` settings.
Set `CORS_ALLOWED_ORIGINS=http://localhost:5000` if running Gin in release
mode. Start the API on port 8080. For Flutter Web, run from this directory
(replace `YOUR_WEB_CLIENT_ID` with the configured Web client ID):

```powershell
flutter run -d chrome --web-port=5000 --dart-define=GOOGLE_WEB_CLIENT_ID=YOUR_WEB_CLIENT_ID
```

For Android emulator testing, pass the same `--dart-define` value when running
the app. Get the debug signing fingerprints with
`cd android; .\gradlew.bat signingReport`. The existing API URL uses
`http://10.0.2.2:8080` on Android and
`http://localhost:8080` on Web; debug Android builds allow cleartext HTTP for
this local backend only. Use HTTPS for deployed environments.

The current backend auth mechanism issues a single 72-hour JWT and has no
refresh-token endpoint. Google Sign-In returns this existing JWT in both token
fields to match the Flutter token store and current email/password response
fallback; it does not introduce a separate refresh-token system.

## Dokumentasi

- [Dokumentasi API Directus](https://directus.io/docs/api)
- [Flutter Intl Official Documentation](https://docs.flutter.dev/ui/accessibility-and-internationalization/internationalization)
- [Flutter Multi Language Easy Localization](https://pub.dev/packages/easy_localization)
- [Issue Flutter Intl](https://docs.flutter.dev/release/breaking-changes/flutter-generate-i10n-source)
