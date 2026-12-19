import 'package:flutter/material.dart';
import 'package:flutter_modular/flutter_modular.dart';
import 'package:petanitech_mobile/core/app_module.dart';
import 'package:petanitech_mobile/core/app_theme.dart';
import 'package:petanitech_mobile/core/assets.dart';
import 'package:petanitech_mobile/core/consts.dart';
import 'package:petanitech_mobile/core/password_validator.dart';
import 'package:petanitech_mobile/modules/auth/auth_module.dart';
import 'package:petanitech_mobile/modules/auth/data/repositories/auth_repository.dart';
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
  final _codeController = TextEditingController();
  final _newPasswordController = TextEditingController();
  final _confirmPasswordController = TextEditingController();
  final AuthRepository _authRepo = AuthRepository();

  bool _isLoading = false;
  bool _codeSent = false;
  String? _statusMessage;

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
    _codeController.dispose();
    _newPasswordController.dispose();
    _confirmPasswordController.dispose();
    _authRepo.dispose();
    super.dispose();
  }

  void _showSnack(String message, {bool isError = false}) {
    if (!mounted) return;
    ScaffoldMessenger.of(context)
      ..hideCurrentSnackBar()
      ..showSnackBar(
        SnackBar(
          backgroundColor: isError ? Colors.red.shade600 : const Color(0xFF396F49),
          behavior: SnackBarBehavior.floating,
          content: Text(message),
        ),
      );
  }

  Future<void> _requestCode() async {
    final email = _emailController.text.trim();
    if (email.isEmpty || !email.contains('@')) {
      _showSnack('Masukkan alamat email yang valid.', isError: true);
      return;
    }

    setState(() => _isLoading = true);
    final res = await _authRepo.requestPasswordResetCode(email);
    if (!mounted) return;
    setState(() => _isLoading = false);

    res.fold(
      (err) => _showSnack(err, isError: true),
      (msg) {
        setState(() {
          _codeSent = true;
          _statusMessage = msg;
        });
        _showSnack(msg);
      },
    );
  }

  Future<void> _submitReset() async {
    final email = _emailController.text.trim();
    final code = _codeController.text.trim();
    final newPass = _newPasswordController.text;
    final confirmPass = _confirmPasswordController.text;

    if (code.length < 6) {
      _showSnack('Masukkan kode verifikasi 6 digit.', isError: true);
      return;
    }
    final pwdError = validateStrongPassword(newPass);
    if (pwdError != null) {
      _showSnack(pwdError, isError: true);
      return;
    }
    if (newPass != confirmPass) {
      _showSnack('Konfirmasi kata sandi tidak cocok.', isError: true);
      return;
    }

    setState(() => _isLoading = true);
    final res = await _authRepo.resetPasswordWithCode(
      email: email,
      code: code,
      newPassword: newPass,
    );
    if (!mounted) return;
    setState(() => _isLoading = false);

    res.fold(
      (err) => _showSnack(err, isError: true),
      (msg) {
        _showSnack(msg);
        if (widget.fromProfile) {
          Navigator.of(context).pop(true);
        } else {
          Modular.to.navigate(AppModule.authRoute + AuthModule.loginRoute);
        }
      },
    );
  }

  Widget _compactButton(Widget button) {
    return Center(
      child: ConstrainedBox(
        constraints: const BoxConstraints(maxWidth: 320),
        child: SizedBox(width: double.infinity, child: button),
      ),
    );
  }

  Widget _buildBody() {
    return LayoutBuilder(
      builder: (context, constraints) {
        return SingleChildScrollView(
          keyboardDismissBehavior: ScrollViewKeyboardDismissBehavior.onDrag,
          padding: const EdgeInsets.symmetric(horizontal: 20, vertical: 24),
          child: ConstrainedBox(
            constraints: BoxConstraints(
              minHeight:
                  constraints.maxHeight > 48 ? constraints.maxHeight - 48 : 0,
            ),
            child: Center(
              child: ConstrainedBox(
                constraints: const BoxConstraints(maxWidth: 460),
                child: Container(
                  width: double.infinity,
                  padding: const EdgeInsets.fromLTRB(26, 26, 26, 24),
                  decoration: BoxDecoration(
                    color: Colors.white.withValues(alpha: 0.96),
                    borderRadius: BorderRadius.circular(30),
                    border: Border.all(color: AppTheme.borderGreen),
                    boxShadow: [
                      BoxShadow(
                        color: AppTheme.primaryDarkColor.withValues(alpha: 0.10),
                        blurRadius: 28,
                        offset: const Offset(0, 14),
                      ),
                    ],
                  ),
                  child: Column(
                    mainAxisSize: MainAxisSize.min,
                    children: [
                      Image.asset(
                        PTAsset.logo,
                        width: 72,
                        height: 72,
                        fit: BoxFit.contain,
                      ),
                      const SizedBox(height: 12),
                      Text(
                        _codeSent ? 'Verifikasi & Sandi Baru' : 'Lupa Kata Sandi',
                        textAlign: TextAlign.center,
                        style: const TextStyle(
                          color: AppTheme.textDark,
                          fontSize: 22,
                          fontWeight: FontWeight.w700,
                        ),
                      ),
                      const SizedBox(height: 6),
                      Text(
                        _codeSent
                            ? 'Masukkan kode verifikasi 6 digit dan kata sandi baru untuk akun ${_emailController.text.trim()}.'
                            : 'Masukkan email terdaftar untuk menerima kode verifikasi reset kata sandi.',
                        textAlign: TextAlign.center,
                        style: const TextStyle(
                          color: AppTheme.textMedium,
                          fontSize: 13,
                          height: 1.45,
                        ),
                      ),
                      if (_statusMessage != null) ...[
                        const SizedBox(height: 14),
                        Container(
                          width: double.infinity,
                          padding: const EdgeInsets.all(12),
                          decoration: BoxDecoration(
                            color: const Color(0xFFEAF4EE),
                            borderRadius: BorderRadius.circular(14),
                            border: Border.all(color: const Color(0xFFCDE5D6)),
                          ),
                          child: Text(
                            _statusMessage!,
                            textAlign: TextAlign.center,
                            style: const TextStyle(
                              fontSize: 12,
                              color: Color(0xFF1E5631),
                              fontWeight: FontWeight.w600,
                            ),
                          ),
                        ),
                      ],
                      const SizedBox(height: 22),
                      PTTextField(
                        icon: Icons.email,
                        controller: _emailController,
                        hintText: 'Email',
                        keyboardType: TextInputType.emailAddress,
                        readOnly: _codeSent,
                      ),
                      if (_codeSent) ...[
                        const SizedBox(height: 12),
                        PTTextField(
                          icon: Icons.verified_user_outlined,
                          controller: _codeController,
                          hintText: 'Kode Verifikasi (6 digit)',
                          keyboardType: TextInputType.number,
                        ),
                        const SizedBox(height: 12),
                        PTTextField(
                          icon: Icons.lock_outline_rounded,
                          controller: _newPasswordController,
                          hintText: 'Kata Sandi Baru (min. 8 karakter, angka & simbol)',
                          isPassword: true,
                        ),
                        PasswordStrengthWarning(
                          controller: _newPasswordController,
                        ),
                        const SizedBox(height: 12),
                        PTTextField(
                          icon: Icons.lock_reset_rounded,
                          controller: _confirmPasswordController,
                          hintText: 'Ulangi Kata Sandi Baru',
                          isPassword: true,
                        ),
                      ],
                      const SizedBox(height: Consts.padding),
                      if (_isLoading)
                        const Padding(
                          padding: EdgeInsets.symmetric(vertical: 12),
                          child: CircularProgressIndicator(
                            color: Color(0xFF396F49),
                          ),
                        )
                      else if (!_codeSent)
                        _compactButton(
                          PTButton(
                            label: 'Kirim Kode Reset',
                            onPressed: _requestCode,
                            styleBuilder: PrimaryButtonStyleBuilder(),
                            icon: const Icon(
                              Icons.send_rounded,
                              color: Colors.white,
                            ),
                          ),
                        )
                      else ...[
                        _compactButton(
                          PTButton(
                            label: 'Simpan Sandi Baru',
                            onPressed: _submitReset,
                            styleBuilder: PrimaryButtonStyleBuilder(),
                            icon: const Icon(
                              Icons.check_circle_outline_rounded,
                              color: Colors.white,
                            ),
                          ),
                        ),
                        const SizedBox(height: 10),
                        Wrap(
                          alignment: WrapAlignment.center,
                          crossAxisAlignment: WrapCrossAlignment.center,
                          spacing: 4,
                          children: [
                            TextButton(
                              onPressed: _requestCode,
                              style: TextButton.styleFrom(
                                padding: const EdgeInsets.symmetric(horizontal: 8, vertical: 4),
                                minimumSize: Size.zero,
                                tapTargetSize: MaterialTapTargetSize.shrinkWrap,
                              ),
                              child: const Text(
                                'Kirim Ulang Kode',
                                style: TextStyle(
                                  color: Color(0xFF396F49),
                                  fontWeight: FontWeight.w600,
                                  fontSize: 13,
                                ),
                              ),
                            ),
                            const Text('|', style: TextStyle(color: Colors.grey)),
                            TextButton(
                              onPressed: () {
                                setState(() {
                                  _codeSent = false;
                                  _statusMessage = null;
                                  _codeController.clear();
                                });
                              },
                              style: TextButton.styleFrom(
                                padding: const EdgeInsets.symmetric(horizontal: 8, vertical: 4),
                                minimumSize: Size.zero,
                                tapTargetSize: MaterialTapTargetSize.shrinkWrap,
                              ),
                              child: const Text(
                                'Ganti Email',
                                style: TextStyle(
                                  color: Colors.black54,
                                  fontWeight: FontWeight.w600,
                                  fontSize: 13,
                                ),
                              ),
                            ),
                          ],
                        ),
                      ],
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
                      _compactButton(
                        PTButton(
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
    );
  }

  @override
  Widget build(BuildContext context) {
    if (widget.fromProfile) {
      return Scaffold(
        backgroundColor: const Color(0xFFFAF9F6),
        appBar: AppBar(
          backgroundColor: const Color(0xFFFAF9F6),
          foregroundColor: const Color(0xFF183326),
          elevation: 0,
          scrolledUnderElevation: 0,
          title: const Text(
            'Lupa Kata Sandi',
            style: TextStyle(fontWeight: FontWeight.w800, fontSize: 18),
          ),
          centerTitle: true,
        ),
        body: SafeArea(child: _buildBody()),
      );
    }
    return _buildBody();
  }
}
