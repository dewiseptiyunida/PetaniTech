import 'dart:ui';
import 'package:flutter/material.dart';
import 'package:flutter_modular/flutter_modular.dart';
import 'package:petanitech_mobile/core/assets.dart';

class AuthScreen extends StatefulWidget {
  const AuthScreen({super.key});

  @override
  State<AuthScreen> createState() => _AuthScreenState();
}

class _AuthScreenState extends State<AuthScreen> {
  @override
  Widget build(BuildContext context) {
    return Scaffold(
      body: Stack(
        fit: StackFit.expand,
        children: [
          Image.asset(PTAsset.bgLogin, fit: BoxFit.cover),
          BackdropFilter(
            filter: ImageFilter.blur(sigmaX: 10, sigmaY: 10),
            child: Container(
              // ignore: deprecated_member_use
              color: const Color(0xDDF2F8F5),
            ), // kalau menggunakan fungsi lain seperti .withAlpha((0.6 * 255).toInt()) maka akan error --> aneh padahal withOpacity sudah deprecated
          ),
          SafeArea(
            child: Column(
              children: [
                Container(
                  margin: const EdgeInsets.only(top: 48, bottom: 24),
                  child: Image.asset(PTAsset.logo, width: 150),
                ),
                Expanded(
                  child: Container(
                    decoration: BoxDecoration(
                      color: Colors.white.withAlpha((0.96 * 255).toInt()),
                      borderRadius: const BorderRadius.only(
                        topLeft: Radius.circular(28),
                        topRight: Radius.circular(28),
                      ),
                      border: const Border(
                        top: BorderSide(color: Color(0xFFE2ECE6)),
                      ),
                      boxShadow: [
                        BoxShadow(
                          color: const Color(
                            0xFF163A24,
                          ).withValues(alpha: 0.06),
                          blurRadius: 20,
                          offset: const Offset(0, -4),
                        ),
                      ],
                    ),
                    padding: const EdgeInsets.only(top: 16),
                    child: const RouterOutlet(),
                  ),
                ),
              ],
            ),
          ),
        ],
      ),
    );
  }
}
