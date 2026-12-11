import 'package:flutter/material.dart';
import 'package:flutter_modular/flutter_modular.dart';
import 'package:petanitech_mobile/core/app_module.dart';
import 'package:petanitech_mobile/core/app_theme.dart';
import 'package:petanitech_mobile/core/consts.dart';
import 'package:petanitech_mobile/modules/auth/auth_module.dart';
import 'package:petanitech_mobile/modules/auth/data/repositories/auth_repository.dart';
import 'package:petanitech_mobile/modules/auth/presentation/otp_verification_screen.dart';
import 'package:petanitech_mobile/modules/auth/presentation/widgets/password_reset_layout.dart';
import 'package:petanitech_mobile/presentation/components/button.dart';
import 'package:petanitech_mobile/presentation/components/textfield.dart';

class ForgotPasswordScreen extends StatefulWidget {
  final String? initialEmail;
  final bool fromProfile;

  const ForgotPasswordScreen({
    super.key,
    this.initialEmail,
    this.fromProfile = false,
  });

  @override
  State<ForgotPasswordScreen> createState() => _ForgotPasswordScreenState();
}

class _ForgotPasswordScreenState extends State<ForgotPasswordScreen> {
  final _emailController = TextEditingController();
  final AuthRepository _authRepo = AuthRepository();

  bool _isLoading = false;
  String? _errorMessage;

  @override
  void initState() {
    super.initState();
    if (widget.initialEmail != null && widget.initialEmail!.trim().isNotEmpty) {
      _emailController.text = widget.initialEmail!.trim();
    }
  }

  @override
  void dispose() {
    _emailController.dispose();
    _authRepo.dispose();
    super.dispose();
  }

  bool _isValidEmail(String email) {
    final regex = RegExp(r'^[^@\s]+@[^@\s]+\.[^@\s]+$');
    return regex.hasMatch(email);
  }

  Future<void> _requestOtp() async {
    if (_isLoading) return;
    final email = _emailController.text.trim();
    if (email.isEmpty || !_isValidEmail(email)) {
      const msg = 'Masukkan alamat email yang valid.';
      setState(() => _errorMessage = msg);
      showPasswordFlowSnackBar(context, msg, isError: true);
      return;
    }

    setState(() {
      _isLoading = true;
      _errorMessage = null;
    });

    final res = await _authRepo.requestPasswordResetCode(email);
    if (!mounted) return;
    setState(() => _isLoading = false);

    res.fold(
      (err) {
        setState(() => _errorMessage = err);
        showPasswordFlowSnackBar(context, err, isError: true);
      },
      (msg) async {
        showPasswordFlowSnackBar(context, msg);
        final successMessage = await Navigator.of(
          context,
          rootNavigator: true,
        ).push<String>(
          MaterialPageRoute(
            builder: (_) => OtpVerificationScreen(
              email: email,
              fromProfile: widget.fromProfile,
              initialInfoMessage: msg,
            ),
          ),
        );

        if (successMessage != null && mounted) {
          showPasswordFlowSnackBar(context, successMessage);
          if (widget.fromProfile) {
            Navigator.of(context).pop(true);
          } else {
            Modular.to.navigate(AppModule.authRoute + AuthModule.loginRoute);
          }
        }
      },
    );
  }

  @override
  Widget build(BuildContext context) {
    return PasswordResetStepLayout(
      currentStep: 1,
      title: 'Lupa Kata Sandi',
      subtitle:
          'Masukkan email terdaftar untuk menerima kode OTP 6 digit reset kata sandi.',
      fromProfile: widget.fromProfile,
      embedInParent: true,
      appBarTitle: 'Lupa Kata Sandi',
      errorMessage: _errorMessage,
      children: [
        PTTextField(
          icon: Icons.email,
          controller: _emailController,
          hintText: 'Email terdaftar',
          keyboardType: TextInputType.emailAddress,
        ),
        const SizedBox(height: Consts.padding),
        if (_isLoading)
          const Padding(
            padding: EdgeInsets.symmetric(vertical: 12),
            child: CircularProgressIndicator(color: AppTheme.primaryColor),
          )
        else
          CompactPasswordButton(
            child: PTButton(
              label: 'Kirim Kode OTP',
              onPressed: _requestOtp,
              styleBuilder: PrimaryButtonStyleBuilder(),
              icon: const Icon(Icons.send_rounded, color: Colors.white),
            ),
          ),
        const SizedBox(height: 18),
        const Row(
          children: [
            Expanded(child: Divider(color: Colors.grey, thickness: 1)),
            Padding(
              padding: EdgeInsets.symmetric(horizontal: 8),
              child: Text(
                'ATAU',
                style: TextStyle(color: Colors.grey, fontSize: 14),
              ),
            ),
            Expanded(child: Divider(color: Colors.grey, thickness: 1)),
          ],
        ),
        const SizedBox(height: 18),
        CompactPasswordButton(
          child: PTButton(
            label: widget.fromProfile ? 'Kembali ke Profil' : 'Kembali Masuk',
            onPressed: () {
              if (widget.fromProfile) {
                Navigator.of(context).pop();
              } else {
                Modular.to.navigate(
                  AppModule.authRoute + AuthModule.loginRoute,
                );
              }
            },
            icon: Icon(
              widget.fromProfile ? Icons.arrow_back_rounded : Icons.login,
              color: AppTheme.forestColor,
            ),
            styleBuilder: SecondaryButtonStyleBuilder(),
          ),
        ),
      ],
    );
  }
}
