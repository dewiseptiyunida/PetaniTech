import 'package:easy_localization/easy_localization.dart';
import 'package:flutter/material.dart';
import 'package:flutter_bloc/flutter_bloc.dart';
import 'package:flutter_modular/flutter_modular.dart';
import 'package:form_validator/form_validator.dart';
import 'package:petanitech_mobile/core/app_module.dart';
import 'package:petanitech_mobile/core/assets.dart';
import 'package:petanitech_mobile/core/consts.dart';
import 'package:petanitech_mobile/core/password_validator.dart';
import 'package:petanitech_mobile/modules/auth/auth_module.dart';
import 'package:petanitech_mobile/modules/auth/logic/blocs/auth_bloc.dart';
import 'package:petanitech_mobile/modules/auth/logic/blocs/auth_event.dart';
import 'package:petanitech_mobile/modules/auth/logic/blocs/auth_state.dart';
import 'package:petanitech_mobile/modules/main/main_module.dart';
import 'package:petanitech_mobile/presentation/components/button.dart';
import 'package:petanitech_mobile/presentation/components/textfield.dart';

class RegisterScreen extends StatefulWidget {
  const RegisterScreen({super.key});

  @override
  State<RegisterScreen> createState() => _RegisterScreenState();
}

class _RegisterScreenState extends State<RegisterScreen> {
  final _formKey = GlobalKey<FormState>();
  final _nameController = TextEditingController();
  final _emailController = TextEditingController();
  final _passwordController = TextEditingController();
  final _rePasswordController = TextEditingController();
  bool _submitting = false;

  final nameValidator = ValidationBuilder().required().build();
  final emailValidator =
      ValidationBuilder()
          .required()
          .email(tr('form_validation.email.invalid'))
          .build();
  late final String? Function(String?) passwordValidator = validateStrongPassword;
  String? rePasswordValidator(String? value) {
    final err = validateStrongPassword(value);
    if (err != null) return err;
    if (value != _passwordController.text) {
      return 'Konfirmasi kata sandi tidak cocok.';
    }
    return null;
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
              borderRadius: BorderRadius.circular(22),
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
              child: CircularProgressIndicator(color: Color(0xFF396F49)),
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

  void _submitForm(BuildContext context) {
    if (_formKey.currentState!.validate()) {
      if (_passwordController.text != _rePasswordController.text) {
        ScaffoldMessenger.of(context).showSnackBar(
          SnackBar(
            backgroundColor: Colors.red,
            content: Text(tr("form_validation.password.match")),
          ),
        );
        return;
      }

      Modular.get<AuthBloc>().add(
        AuthRegister(
          _nameController.text,
          _emailController.text,
          _passwordController.text,
          _rePasswordController.text,
        ),
      );
    }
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
            } else if (state is RegisterSuccess) {
              Modular.to.pushReplacementNamed(
                AppModule.authRoute + AuthModule.loginRoute,
              );
              ScaffoldMessenger.of(context).showSnackBar(
                SnackBar(
                  backgroundColor: const Color(0xFF396F49),
                  content: Text(tr('form_validation.register.success')),
                ),
              );
            } else if (state is AuthFailure) {
              ScaffoldMessenger.of(context).showSnackBar(
                SnackBar(
                  content: Text(
                    tr(
                      'form_validation.register.failure',
                      namedArgs: {"message": state.message},
                    ),
                  ),
                  backgroundColor: Colors.red,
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
                        border: Border.all(color: const Color(0xFFDDE8E0)),
                        boxShadow: [
                          BoxShadow(
                            color: const Color(
                              0xFF183326,
                            ).withValues(alpha: 0.12),
                            blurRadius: 32,
                            offset: const Offset(0, 16),
                          ),
                        ],
                      ),
                      child: Form(
                        key: _formKey,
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
                              'Selamat Datang',
                              textAlign: TextAlign.center,
                              style: TextStyle(
                                color: Color(0xFF183326),
                                fontSize: 22,
                                fontWeight: FontWeight.w700,
                              ),
                            ),
                            const SizedBox(height: 6),
                            const Text(
                              'Daftar untuk membuat akun PetaniTech Anda.',
                              textAlign: TextAlign.center,
                              style: TextStyle(
                                color: Color(0xFF64746A),
                                fontSize: 13,
                                height: 1.45,
                              ),
                            ),
                            const SizedBox(height: 24),
                            PTTextField(
                              isFormField: true,
                              icon: Icons.person,
                              controller: _nameController,
                              hintText: tr('auth.name'),
                              validator: nameValidator,
                              keyboardType: TextInputType.name,
                            ),
                            const SizedBox(height: Consts.padding),
                            PTTextField(
                              isFormField: true,
                              icon: Icons.email,
                              controller: _emailController,
                              hintText: tr('auth.email'),
                              keyboardType: TextInputType.emailAddress,
                              validator: emailValidator,
                            ),
                            const SizedBox(height: Consts.padding),
                            PTTextField(
                              isFormField: true,
                              icon: Icons.lock,
                              controller: _passwordController,
                              hintText: tr('auth.password'),
                              isPassword: true,
                              validator: passwordValidator,
                            ),
                            PasswordStrengthWarning(
                              controller: _passwordController,
                            ),
                            const SizedBox(height: Consts.padding),
                            PTTextField(
                              isFormField: true,
                              icon: Icons.lock,
                              controller: _rePasswordController,
                              hintText: tr('auth.re_password'),
                              isPassword: true,
                              validator: rePasswordValidator,
                            ),
                            const SizedBox(height: Consts.padding),
                            _compactButton(
                              PTButton(
                                label: tr('auth.register'),
                                onPressed: () => _submitForm(context),
                                styleBuilder: PrimaryButtonStyleBuilder(),
                                icon: const Icon(
                                  Icons.person_add,
                                  color: Colors.white,
                                ),
                              ),
                            ),
                            const SizedBox(height: Consts.padding),
                            _compactButton(
                              PTButton(
                                label: tr('auth.register_with_google'),
                                onPressed: () {
                                  if (_submitting) return;
                                  Modular.get<AuthBloc>().add(
                                    AuthGoogleLogin(),
                                  );
                                },
                                styleBuilder: OutlinedButtonStyleBuilder(),
                                icon: Image.asset(
                                  PTAsset.iconGoogle,
                                  width: 20,
                                ),
                              ),
                            ),
                            const SizedBox(height: Consts.padding + 10),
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
                            const SizedBox(height: Consts.padding + 10),
                            _compactButton(
                              PTButton(
                                label: tr('auth.back_login'),
                                onPressed: () {
                                  Modular.to.navigate(
                                    AppModule.authRoute + AuthModule.loginRoute,
                                  );
                                },
                                icon: const Icon(
                                  Icons.login,
                                  color: Color(0xFF2E5B3C),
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
              ),
            );
          },
        ),
      ),
    );
  }
}