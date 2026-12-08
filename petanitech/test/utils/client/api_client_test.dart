import 'dart:convert';

import 'package:flutter_test/flutter_test.dart';
import 'package:petanitech_mobile/utils/client/api_client.dart';
import 'package:shared_preferences/shared_preferences.dart';

String _testToken(String userId) {
  final payload = base64Url
      .encode(utf8.encode(jsonEncode({'user_id': userId})))
      .replaceAll('=', '');
  return 'header.$payload.signature';
}

void main() {
  TestWidgetsFlutterBinding.ensureInitialized();

  test('local preference keys are isolated by JWT user ID', () async {
    SharedPreferences.setMockInitialValues({
      'access_token': _testToken('buyer-a'),
    });

    expect(await ApiClient.authenticatedUserId(), 'buyer-a');
    final firstKey = await ApiClient.userScopedPreferenceKey('orders');

    final prefs = await SharedPreferences.getInstance();
    await prefs.setString('access_token', _testToken('buyer-b'));

    expect(await ApiClient.authenticatedUserId(), 'buyer-b');
    final secondKey = await ApiClient.userScopedPreferenceKey('orders');
    expect(firstKey, isNot(secondKey));
  });
}
