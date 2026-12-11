import 'package:flutter/material.dart';
import 'package:petanitech_mobile/core/app_theme.dart';
import 'package:petanitech_mobile/core/consts.dart';
import 'package:petanitech_mobile/modules/auth/data/repositories/auth_repository.dart';
import 'package:petanitech_mobile/modules/auth/presentation/widgets/password_reset_layout.dart';
import 'package:petanitech_mobile/presentation/components/button.dart';

class NewPasswordScreen extends StatefulWidget {
  final String email;
  final String otpCode;
  final String resetToken;
  final bool fromProfile;

  const NewPasswordScreen({
    super.key,
    required this.email,
    required this.otpCode,
    required this.resetToken,
    this.fromProfile = false,
  });

  @override
  State<NewPasswordScreen> createState() => _NewPasswordScreenState();
}

class _NewPasswordScreenState extends State<NewPasswordScreen> {
  final _formKey = GlobalKey<FormState>();
  final _newPasswordController = TextEditingController();
  final _confirmPasswordController = TextEditingController();
  final AuthRepository _authRepo = AuthRepository();

  bool _isSubmitting = false;
  String? _errorMessage;

  @override
  void dispose() {
    _newPasswordController.dispose();
    _confirmPasswordController.dispose();
    _authRepo.dispose();
    super.dispose();
  }

  Future<void> _submitNewPassword() async {
    if (_isSubmitting) return;
    setState(() => _errorMessage = null);

    if (!_formKey.currentState!.validate()) {
      return;
    }

    final newPassword = _newPasswordController.text;
    final confirmPassword = _confirmPasswordController.text;

    setState(() => _isSubmitting = true);
    final res = await _authRepo.resetPasswordWithCode(
      email: widget.email,
      code: widget.otpCode,
      resetToken: widget.resetToken,
      newPassword: newPassword,
      confirmPassword: confirmPassword,
    );
    if (!mounted) return;
    setState(() => _isSubmitting = false);

    res.fold(
      (err) {
        setState(() => _errorMessage = err);
        showPasswordFlowSnackBar(context, err, isError: true);
      },
      (msg) {
        Navigator.of(context).pop(msg);
      },
    );
  }

  @override
  Widget build(BuildContext context) {
    return PasswordResetStepLayout(
      currentStep: 3,
      title: 'Buat Kata Sandi Baru',
      subtitle:
          'Buat kata sandi baru minimal 6 karakter untuk akun ${widget.email}.',
      fromProfile: widget.fromProfile,
      appBarTitle: 'Kata Sandi Baru',
      errorMessage: _errorMessage,
      children: [
        Form(
          key: _formKey,
          child: Column(
            children: [
              PasswordResetField(
                controller: _newPasswordController,
                hintText: 'Kata Sandi Baru (min. 6 karakter)',
                icon: Icons.lock_outline_rounded,
                textInputAction: TextInputAction.next,
                validator: (value) {
                  if (value == null || value.isEmpty) {
                    return 'Kata sandi baru wajib diisi';
                  }
                  if (value.length < 6) {
                    return 'Kata sandi baru minimal 6 karakter';
                  }
                  if (value.length > 72) {
                    return 'Kata sandi maksimal 72 karakter';
                  }
                  return null;
                },
              ),
              const SizedBox(height: 14),
              PasswordResetField(
                controller: _confirmPasswordController,
                hintText: 'Ulangi Kata Sandi Baru',
                icon: Icons.lock_reset_rounded,
                textInputAction: TextInputAction.done,
                onFieldSubmitted: (_) => _submitNewPassword(),
                validator: (value) {
                  if (value == null || value.isEmpty) {
                    return 'Ulangi kata sandi baru wajib diisi';
                  }
                  if (value != _newPasswordController.text) {
                    return 'Konfirmasi kata sandi tidak cocok';
                  }
                  return null;
                },
              ),
            ],
          ),
        ),
        const SizedBox(height: Consts.padding + 6),
        if (_isSubmitting)
          const Padding(
            padding: EdgeInsets.symmetric(vertical: 12),
            child: CircularProgressIndicator(color: AppTheme.primaryColor),
          )
        else
          CompactPasswordButton(
            child: PTButton(
              label: 'Simpan Kata Sandi Baru',
              onPressed: _submitNewPassword,
              styleBuilder: PrimaryButtonStyleBuilder(),
              icon: const Icon(
                Icons.check_circle_outline_rounded,
                color: Colors.white,
              ),
            ),
          ),
        const SizedBox(height: 10),
        TextButton(
          onPressed: _isSubmitting ? null : () => Navigator.of(context).pop(),
          child: const Text(
            'Kembali ke Verifikasi OTP',
            style: TextStyle(
              color: AppTheme.textMedium,
              fontWeight: FontWeight.w600,
            ),
          ),
        ),
      ],
    );
  }
}
