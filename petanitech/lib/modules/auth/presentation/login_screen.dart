import 'dart:convert';
import 'package:easy_localization/easy_localization.dart';
import 'package:flutter/material.dart';
import 'package:flutter_bloc/flutter_bloc.dart';
import 'package:flutter_modular/flutter_modular.dart';
import 'package:petanitech_mobile/core/app_module.dart';
import 'package:petanitech_mobile/core/app_theme.dart';
import 'package:petanitech_mobile/core/assets.dart';
import 'package:petanitech_mobile/modules/auth/auth_module.dart';
import 'package:petanitech_mobile/modules/auth/data/repositories/auth_repository.dart';
import 'package:petanitech_mobile/modules/auth/logic/blocs/auth_bloc.dart';
import 'package:petanitech_mobile/modules/auth/logic/blocs/auth_event.dart';
import 'package:petanitech_mobile/modules/auth/logic/blocs/auth_state.dart';
import 'package:petanitech_mobile/modules/main/main_module.dart';
import 'package:petanitech_mobile/presentation/components/button.dart';
import 'package:petanitech_mobile/presentation/components/textfield.dart';

class LoginScreen extends StatefulWidget {
  const LoginScreen({super.key});

  @override
  State<LoginScreen> createState() => _LoginScreenState();
}

class _LoginScreenState extends State<LoginScreen> {
  final _emailController = TextEditingController();
  final _passwordController = TextEditingController();
  List<Map<String, dynamic>> _captchaTiles = [];
  final Set<String> _captchaSelected = {};
  String? _captchaId;
  String _captchaQuestion = '';
  bool _captchaLoading = false;
  bool _submitting = false;

  @override
  void initState() {
    super.initState();
    _loadCaptcha();
  }

  Future<void> _loadCaptcha() async {
    setState(() {
      _captchaLoading = true;
      _captchaId = null;
      _captchaTiles = [];
      _captchaSelected.clear();
    });
    try {
      final data = await Modular.get<AuthRepository>().getCaptcha();
      if (!mounted) return;
      setState(() {
        _captchaId = data['id'] as String;
        _captchaQuestion = data['question'] as String;
        _captchaTiles =
            (data['tiles'] as List)
                .map((tile) => Map<String, dynamic>.from(tile as Map))
                .toList();
      });
    } catch (_) {
      if (!mounted) return;
      setState(() => _captchaQuestion = 'Gagal memuat CAPTCHA. Coba lagi.');
    } finally {
      if (mounted) setState(() => _captchaLoading = false);
    }
  }

  void _showLoader(BuildContext context) {
    showDialog(
      context: context,
      barrierDismissible: false,
      builder: (BuildContext context) {
        return Center(
          child: Container(
            width: 80,
            height: 80,
            decoration: BoxDecoration(
              color: Colors.white,
              borderRadius: BorderRadius.circular(20),
              boxShadow: [
                BoxShadow(
                  color: Colors.black.withValues(alpha: 0.1),
                  blurRadius: 20,
                  offset: const Offset(0, 10),
                ),
              ],
            ),
            child: const Padding(
              padding: EdgeInsets.all(20),
              child: CircularProgressIndicator(color: Color(0xFF24613B)),
            ),
          ),
        );
      },
    );
  }

  void _hideLoader(BuildContext context) {
    Navigator.of(context, rootNavigator: true).pop();
  }

  Widget _compactButton(Widget button) {
    return Center(
      child: ConstrainedBox(
        constraints: const BoxConstraints(maxWidth: 300),
        child: SizedBox(width: double.infinity, child: button),
      ),
    );
  }

  @override
  void dispose() {
    _emailController.dispose();
    _passwordController.dispose();
    super.dispose();
  }

  @override
  Widget build(BuildContext context) {
    return BlocProvider.value(
      value: Modular.get<AuthBloc>(),
      child: BlocListener<AuthBloc, AuthState>(
        listener: (context, state) {
          if (state is AuthLoading) {
            _submitting = true;
            _showLoader(context);
          } else {
            _submitting = false;
            _hideLoader(context);
            if (state is AuthSuccess) {
              Modular.to.navigate(AppModule.mainRoute + MainModule.homeRoute);
            } else if (state is AuthFailure) {
              _loadCaptcha();
              debugPrint('[LOGIN] Failed: ${state.message}');
              ScaffoldMessenger.of(context).showSnackBar(
                SnackBar(
                  backgroundColor: Colors.red,
                  content: Text(
                    tr(
                      'form_validation.login.failure',
                      namedArgs: {"message": state.message},
                    ),
                  ),
                ),
              );
            }
          }
        },
        child: LayoutBuilder(
          builder: (context, constraints) {
            return SingleChildScrollView(
              keyboardDismissBehavior: ScrollViewKeyboardDismissBehavior.onDrag,
              padding: const EdgeInsets.symmetric(horizontal: 20, vertical: 24),
              child: ConstrainedBox(
                constraints: BoxConstraints(
                  minHeight:
                      constraints.maxHeight > 48
                          ? constraints.maxHeight - 48
                          : 0,
                ),
                child: Center(
                  child: ConstrainedBox(
                    constraints: const BoxConstraints(maxWidth: 460),
                    child: Container(
                      width: double.infinity,
                      padding: const EdgeInsets.fromLTRB(28, 28, 28, 26),
                      decoration: BoxDecoration(
                        color: Colors.white.withValues(alpha: 0.94),
                        borderRadius: BorderRadius.circular(30),
                        border: Border.all(color: const Color(0xFFE2ECE6)),
                        boxShadow: [
                          BoxShadow(
                            color: const Color(
                              0xFF163A24,
                            ).withValues(alpha: 0.12),
                            blurRadius: 32,
                            offset: const Offset(0, 16),
                          ),
                        ],
                      ),
                      child: Column(
                        mainAxisSize: MainAxisSize.min,
                        children: [
                          Image.asset(
                            PTAsset.logo,
                            width: 76,
                            height: 76,
                            fit: BoxFit.contain,
                          ),
                          const SizedBox(height: 14),
                          const Text(
                            'Selamat Datang Kembali',
                            textAlign: TextAlign.center,
                            style: TextStyle(
                              color: AppTheme.textDark,
                              fontSize: 22,
                              fontWeight: FontWeight.w700,
                            ),
                          ),
                          const SizedBox(height: 6),
                          const Text(
                            'Silakan masuk ke akun Anda untuk melanjutkan.',
                            textAlign: TextAlign.center,
                            style: TextStyle(
                              color: AppTheme.textMedium,
                              fontSize: 13,
                              height: 1.45,
                            ),
                          ),
                          const SizedBox(height: 24),
                          PTTextField(
                            icon: Icons.email,
                            controller: _emailController,
                            hintText: tr('auth.email'),
                          ),
                          const SizedBox(height: 14),
                          PTTextField(
                            icon: Icons.lock,
                            controller: _passwordController,
                            hintText: tr('auth.password'),
                            isPassword: true,
                          ),
                          Align(
                            alignment: Alignment.centerRight,
                            child: TextButton(
                              onPressed: () {
                                Modular.to.navigate(
                                  AppModule.authRoute +
                                      AuthModule.forgotPasswordRoute,
                                );
                              },
                              child: Text(
                                tr('auth.forgot_password'),
                                style: const TextStyle(
                                  color: AppTheme.accentColor,
                                  fontWeight: FontWeight.w500,
                                  fontSize: 14,
                                ),
                              ),
                            ),
                          ),
                          Row(
                            children: [
                              Expanded(
                                child: Text(
                                  _captchaLoading
                                      ? 'Memuat CAPTCHA...'
                                      : _captchaQuestion,
                                ),
                              ),
                              IconButton(
                                tooltip: 'Muat ulang CAPTCHA',
                                onPressed:
                                    _captchaLoading || _submitting
                                        ? null
                                        : _loadCaptcha,
                                icon: const Icon(Icons.refresh),
                              ),
                            ],
                          ),
                          GridView.builder(
                            shrinkWrap: true,
                            physics: const NeverScrollableScrollPhysics(),
                            itemCount: _captchaTiles.length,
                            gridDelegate:
                                const SliverGridDelegateWithFixedCrossAxisCount(
                                  crossAxisCount: 3,
                                  crossAxisSpacing: 6,
                                  mainAxisSpacing: 6,
                                ),
                            itemBuilder: (context, index) {
                              final tile = _captchaTiles[index];
                              final id = tile['id'] as String;
                              final selected = _captchaSelected.contains(id);
                              return Semantics(
                                button: true,
                                selected: selected,
                                label: 'Gambar CAPTCHA ${index + 1}',
                                child: InkWell(
                                  onTap:
                                      _submitting
                                          ? null
                                          : () => setState(() {
                                            if (selected) {
                                              _captchaSelected.remove(id);
                                            } else {
                                              _captchaSelected.add(id);
                                            }
                                          }),
                                  child: Container(
                                    decoration: BoxDecoration(
                                      border: Border.all(
                                        color:
                                            selected
                                                ? const Color(0xFF24613B)
                                                : Colors.grey.shade300,
                                        width: selected ? 4 : 1,
                                      ),
                                    ),
                                    child: Stack(
                                      fit: StackFit.expand,
                                      children: [
                                        Image.memory(
                                          base64Decode(
                                            (tile['image'] as String)
                                                .split(',')
                                                .last,
                                          ),
                                          fit: BoxFit.cover,
                                        ),
                                        if (selected)
                                          const Align(
                                            alignment: Alignment.topRight,
                                            child: Icon(
                                              Icons.check_circle,
                                              color: Color(0xFF24613B),
                                            ),
                                          ),
                                      ],
                                    ),
                                  ),
                                ),
                              );
                            },
                          ),
                          const SizedBox(height: 14),
                          _compactButton(
                            PTButton(
                              label: tr('auth.login'),
                              onPressed: () {
                                if (_submitting) return;
                                if (_captchaId == null ||
                                    _captchaSelected.isEmpty) {
                                  ScaffoldMessenger.of(context).showSnackBar(
                                    const SnackBar(
                                      content: Text(
                                        'Lengkapi CAPTCHA terlebih dahulu.',
                                      ),
                                    ),
                                  );
                                  return;
                                }
                                Modular.get<AuthBloc>().add(
                                  AuthLogin(
                                    _emailController.text,
                                    _passwordController.text,
                                    _captchaId!,
                                    (_captchaSelected.toList()..sort()).join(
                                      ',',
                                    ),
                                  ),
                                );
                              },
                              styleBuilder: PrimaryButtonStyleBuilder(),
                              icon: const Icon(
                                Icons.login,
                                color: Colors.white,
                              ),
                            ),
                          ),
                          const SizedBox(height: 16),
                          _compactButton(
                            PTButton(
                              label: tr('auth.login_with_google'),
                              onPressed: () {},
                              styleBuilder: OutlinedButtonStyleBuilder(),
                              icon: Image.asset(PTAsset.iconGoogle, width: 20),
                            ),
                          ),
                          const SizedBox(height: 24),
                          Row(
                            children: [
                              const Expanded(
                                child: Divider(
                                  color: Colors.grey,
                                  thickness: 1,
                                ),
                              ),
                              Padding(
                                padding: const EdgeInsets.symmetric(
                                  horizontal: 8,
                                ),
                                child: Text(
                                  tr('auth.or').toUpperCase(),
                                  style: const TextStyle(
                                    color: Colors.grey,
                                    fontSize: 16,
                                  ),
                                ),
                              ),
                              const Expanded(
                                child: Divider(
                                  color: Colors.grey,
                                  thickness: 1,
                                ),
                              ),
                            ],
                          ),
                          const SizedBox(height: 24),
                          _compactButton(
                            PTButton(
                              label: tr('auth.register_notice'),
                              onPressed: () {
                                Modular.to.navigate(
                                  AppModule.authRoute +
                                      AuthModule.registerRoute,
                                );
                              },
                              icon: const Icon(
                                Icons.person_add,
                                color: Colors.white,
                              ),
                              styleBuilder: SecondaryButtonStyleBuilder(),
                            ),
                          ),
                        ],
                      ),
                    ),
                  ),
                ),
              ),
            );
          },
        ),
      ),
    );
  }
}
