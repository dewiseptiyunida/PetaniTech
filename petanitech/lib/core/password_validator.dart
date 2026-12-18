import 'package:flutter/material.dart';

/// Memvalidasi kata sandi: minimal 8 karakter, mengandung minimal 1 angka dan 1 simbol.
String? validateStrongPassword(String? value) {
  final pass = value ?? '';
  if (pass.isEmpty) {
    return 'Kata sandi wajib diisi.';
  }
  if (pass.length < 8) {
    return 'Kata sandi minimal 8 karakter, harus mengandung angka dan simbol (mis. @, #, !).';
  }
  final hasDigit = RegExp(r'[0-9]').hasMatch(pass);
  final hasSymbol = RegExp(r'[^A-Za-z0-9\s]').hasMatch(pass);
  final missing = <String>[];
  if (!hasDigit) missing.add('angka');
  if (!hasSymbol) missing.add('simbol (mis. @, #, !)');
  if (missing.isNotEmpty) {
    return 'Kata sandi harus mengandung ${missing.join(' dan ')}.';
  }
  return null;
}

/// Menampilkan peringatan real-time di bawah field kata sandi saat syarat belum terpenuhi.
class PasswordStrengthWarning extends StatelessWidget {
  final TextEditingController controller;

  const PasswordStrengthWarning({super.key, required this.controller});

  @override
  Widget build(BuildContext context) {
    return ValueListenableBuilder<TextEditingValue>(
      valueListenable: controller,
      builder: (context, value, _) {
        final text = value.text;
        if (text.isEmpty) {
          return const Padding(
            padding: EdgeInsets.only(top: 6, left: 4),
            child: Text(
              'Minimal 8 karakter, wajib ada angka dan simbol (mis. @, #, !).',
              style: TextStyle(fontSize: 11.5, color: Color(0xFF64746A)),
            ),
          );
        }
        final error = validateStrongPassword(text);
        if (error == null) {
          return const Padding(
            padding: EdgeInsets.only(top: 6, left: 4),
            child: Row(
              children: [
                Icon(
                  Icons.check_circle_rounded,
                  size: 14,
                  color: Color(0xFF396F49),
                ),
                SizedBox(width: 5),
                Expanded(
                  child: Text(
                    'Kata sandi memenuhi syarat keamanan.',
                    style: TextStyle(
                      fontSize: 11.5,
                      fontWeight: FontWeight.w600,
                      color: Color(0xFF396F49),
                    ),
                  ),
                ),
              ],
            ),
          );
        }
        return Padding(
          padding: const EdgeInsets.only(top: 6, left: 4),
          child: Row(
            crossAxisAlignment: CrossAxisAlignment.start,
            children: [
              const Icon(
                Icons.warning_amber_rounded,
                size: 15,
                color: Color(0xFFD97706),
              ),
              const SizedBox(width: 5),
              Expanded(
                child: Text(
                  error,
                  style: const TextStyle(
                    fontSize: 11.5,
                    fontWeight: FontWeight.w600,
                    color: Color(0xFFB45309),
                  ),
                ),
              ),
            ],
          ),
        );
      },
    );
  }
}
