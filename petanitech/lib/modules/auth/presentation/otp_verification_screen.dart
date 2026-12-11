import 'dart:async';

import 'package:flutter/material.dart';
import 'package:flutter/services.dart';
import 'package:petanitech_mobile/core/app_theme.dart';
import 'package:petanitech_mobile/core/consts.dart';
import 'package:petanitech_mobile/modules/auth/data/repositories/auth_repository.dart';
import 'package:petanitech_mobile/modules/auth/presentation/new_password_screen.dart';
import 'package:petanitech_mobile/modules/auth/presentation/widgets/password_reset_layout.dart';
import 'package:petanitech_mobile/presentation/components/button.dart';

class OtpVerificationScreen extends StatefulWidget {
  final String email;
  final bool fromProfile;
  final String? initialInfoMessage;

  const OtpVerificationScreen({
    super.key,
    required this.email,
    this.fromProfile = false,
    this.initialInfoMessage,
  });

  @override
  State<OtpVerificationScreen> createState() => _OtpVerificationScreenState();
}

class _OtpVerificationScreenState extends State<OtpVerificationScreen> {
  static const int _otpLength = 6;
  static const int _resendCooldownSeconds = 60;

  final AuthRepository _authRepo = AuthRepository();
  late final List<TextEditingController> _controllers;
  late final List<FocusNode> _focusNodes;
  late final List<String> _previousValues;

  bool _isVerifying = false;
  bool _isResending = false;
  bool _hasOtpError = false;
  String? _errorMessage;
  String? _infoMessage;
  int _resendSecondsLeft = _resendCooldownSeconds;
  Timer? _countdownTimer;

  @override
  void initState() {
    super.initState();
    _infoMessage = widget.initialInfoMessage;
    _controllers = List.generate(_otpLength, (_) => TextEditingController());
    _previousValues = List.filled(_otpLength, '');
    _focusNodes = List.generate(
      _otpLength,
      (index) => FocusNode(
        onKeyEvent: (node, event) => _handleKeyEvent(index, event),
      ),
    );
    _startResendTimer();
    WidgetsBinding.instance.addPostFrameCallback((_) {
      if (mounted) {
        _focusNodes[0].requestFocus();
      }
    });
  }

  @override
  void dispose() {
    _countdownTimer?.cancel();
    for (final controller in _controllers) {
      controller.dispose();
    }
    for (final node in _focusNodes) {
      node.dispose();
    }
    _authRepo.dispose();
    super.dispose();
  }

  void _startResendTimer() {
    _countdownTimer?.cancel();
    setState(() => _resendSecondsLeft = _resendCooldownSeconds);
    _countdownTimer = Timer.periodic(const Duration(seconds: 1), (timer) {
      if (!mounted) {
        timer.cancel();
        return;
      }
      if (_resendSecondsLeft <= 1) {
        timer.cancel();
        setState(() => _resendSecondsLeft = 0);
      } else {
        setState(() => _resendSecondsLeft--);
      }
    });
  }

  KeyEventResult _handleKeyEvent(int index, KeyEvent event) {
    if (event is KeyDownEvent &&
        event.logicalKey == LogicalKeyboardKey.backspace &&
        _controllers[index].text.isEmpty &&
        index > 0) {
      _controllers[index - 1].clear();
      _previousValues[index - 1] = '';
      _focusNodes[index - 1].requestFocus();
      setState(() {
        _hasOtpError = false;
        _errorMessage = null;
      });
      return KeyEventResult.handled;
    }
    return KeyEventResult.ignored;
  }

  String get _currentOtp =>
      _controllers.map((controller) => controller.text.trim()).join();

  void _handleOtpChanged(int index, String value) {
    if (_hasOtpError || _errorMessage != null) {
      setState(() {
        _hasOtpError = false;
        _errorMessage = null;
      });
    }

    final digitsOnly = value.replaceAll(RegExp(r'[^0-9]'), '');

    // Replace existing single digit cleanly when user types into a filled box
    if (digitsOnly.length == 2 && _previousValues[index].length == 1) {
      final oldChar = _previousValues[index];
      final newChar =
          digitsOnly.startsWith(oldChar) ? digitsOnly[1] : digitsOnly[0];
      _controllers[index].text = newChar;
      _controllers[index].selection = const TextSelection.collapsed(offset: 1);
      _previousValues[index] = newChar;
      if (index < _otpLength - 1) {
        _focusNodes[index + 1].requestFocus();
      } else {
        _focusNodes[index].unfocus();
      }
      setState(() {});
      if (_currentOtp.length == _otpLength) {
        _verifyOtp();
      }
      return;
    }

    // Support pasting full 6-digit (or multi-digit) OTP into any box
    if (digitsOnly.length > 1) {
      for (int i = 0; i < _otpLength; i++) {
        final char = i < digitsOnly.length ? digitsOnly[i] : '';
        _controllers[i].text = char;
        _previousValues[i] = char;
      }
      final nextIndex =
          digitsOnly.length >= _otpLength ? _otpLength - 1 : digitsOnly.length;
      _focusNodes[nextIndex].requestFocus();
      setState(() {});
      if (_currentOtp.length == _otpLength) {
        _verifyOtp();
      }
      return;
    }

    if (digitsOnly.isNotEmpty) {
      final char = digitsOnly[0];
      _controllers[index].text = char;
      _controllers[index].selection = const TextSelection.collapsed(offset: 1);
      _previousValues[index] = char;
      if (index < _otpLength - 1) {
        _focusNodes[index + 1].requestFocus();
      } else {
        _focusNodes[index].unfocus();
      }
      setState(() {});
      if (_currentOtp.length == _otpLength) {
        _verifyOtp();
      }
    } else {
      _previousValues[index] = '';
      if (index > 0) {
        _focusNodes[index - 1].requestFocus();
      }
      setState(() {});
    }
  }

  Future<void> _verifyOtp() async {
    if (_isVerifying || _isResending) return;

    final otpCode = _currentOtp;
    if (otpCode.length < _otpLength) {
      setState(() {
        _hasOtpError = true;
        _errorMessage = 'Masukkan 6 digit kode OTP yang dikirim ke email Anda.';
      });
      return;
    }

    setState(() {
      _isVerifying = true;
      _hasOtpError = false;
      _errorMessage = null;
    });

    final res = await _authRepo.verifyPasswordResetOtp(
      email: widget.email,
      code: otpCode,
    );
    if (!mounted) return;
    setState(() => _isVerifying = false);

    res.fold(
      (err) {
        setState(() {
          _hasOtpError = true;
          _errorMessage = err;
          _infoMessage = null;
        });
      },
      (resetToken) async {
        final successMessage = await Navigator.of(
          context,
          rootNavigator: true,
        ).push<String>(
          MaterialPageRoute(
            builder: (_) => NewPasswordScreen(
              email: widget.email,
              otpCode: otpCode,
              resetToken: resetToken,
              fromProfile: widget.fromProfile,
            ),
          ),
        );
        if (successMessage != null && mounted) {
          Navigator.of(context).pop(successMessage);
        }
      },
    );
  }

  Future<void> _resendOtp() async {
    if (_isResending || _isVerifying || _resendSecondsLeft > 0) return;

    setState(() {
      _isResending = true;
      _hasOtpError = false;
      _errorMessage = null;
    });

    final res = await _authRepo.requestPasswordResetCode(widget.email);
    if (!mounted) return;
    setState(() => _isResending = false);

    res.fold(
      (err) {
        setState(() => _errorMessage = err);
        showPasswordFlowSnackBar(context, err, isError: true);
      },
      (msg) {
        for (int i = 0; i < _otpLength; i++) {
          _controllers[i].clear();
          _previousValues[i] = '';
        }
        setState(() {
          _hasOtpError = false;
          _errorMessage = null;
          _infoMessage = msg;
        });
        _startResendTimer();
        _focusNodes[0].requestFocus();
        showPasswordFlowSnackBar(context, msg);
      },
    );
  }

  Widget _buildOtpBox(int index) {
    final hasDigit = _controllers[index].text.isNotEmpty;
    final borderColor =
        _hasOtpError
            ? Colors.red.shade600
            : hasDigit
            ? AppTheme.primaryColor
            : AppTheme.borderGreen;
    final fillColor =
        _hasOtpError ? const Color(0xFFFEF2F2) : Colors.white;

    return Expanded(
      child: Padding(
        padding: EdgeInsets.only(right: index < _otpLength - 1 ? 8 : 0),
        child: ConstrainedBox(
          constraints: const BoxConstraints(maxWidth: 48),
          child: SizedBox(
            height: 54,
            child: TextField(
        controller: _controllers[index],
        focusNode: _focusNodes[index],
        keyboardType: TextInputType.number,
        textAlign: TextAlign.center,
        textInputAction:
            index == _otpLength - 1 ? TextInputAction.done : TextInputAction.next,
        style: TextStyle(
          fontSize: 20,
          fontWeight: FontWeight.w700,
          color: _hasOtpError ? Colors.red.shade700 : AppTheme.textDark,
        ),
        inputFormatters: [
          FilteringTextInputFormatter.digitsOnly,
          LengthLimitingTextInputFormatter(_otpLength),
        ],
        onChanged: (value) => _handleOtpChanged(index, value),
        onSubmitted: (_) {
          if (_currentOtp.length == _otpLength) {
            _verifyOtp();
          }
        },
        decoration: InputDecoration(
          counterText: '',
          filled: true,
          fillColor: fillColor,
          contentPadding: const EdgeInsets.symmetric(vertical: 14),
          enabledBorder: OutlineInputBorder(
            borderRadius: BorderRadius.circular(14),
            borderSide: BorderSide(
              color: borderColor,
              width: _hasOtpError ? 1.8 : 1.3,
            ),
          ),
          focusedBorder: OutlineInputBorder(
            borderRadius: BorderRadius.circular(14),
            borderSide: BorderSide(
              color: _hasOtpError ? Colors.red.shade700 : AppTheme.primaryColor,
              width: 2.0,
            ),
          ),
        ),
      ),
          ),
        ),
      ),
    );
  }

  @override
  Widget build(BuildContext context) {
    final busy = _isVerifying || _isResending;

    return PasswordResetStepLayout(
      currentStep: 2,
      title: 'Verifikasi Kode OTP',
      subtitle:
          'Masukkan 6 digit kode OTP yang telah dikirim ke ${widget.email}. Kode berlaku selama 10 menit.',
      fromProfile: widget.fromProfile,
      appBarTitle: 'Verifikasi OTP',
      infoMessage: _infoMessage,
      errorMessage: _errorMessage,
      children: [
        Row(
          mainAxisAlignment: MainAxisAlignment.spaceBetween,
          children: List.generate(_otpLength, _buildOtpBox),
        ),
        const SizedBox(height: Consts.padding + 6),
        if (busy)
          const Padding(
            padding: EdgeInsets.symmetric(vertical: 12),
            child: CircularProgressIndicator(color: AppTheme.primaryColor),
          )
        else
          CompactPasswordButton(
            child: PTButton(
              label: 'Verifikasi Kode OTP',
              onPressed: _verifyOtp,
              styleBuilder: PrimaryButtonStyleBuilder(),
              icon: const Icon(
                Icons.verified_user_outlined,
                color: Colors.white,
              ),
            ),
          ),
        const SizedBox(height: 12),
        Row(
          mainAxisAlignment: MainAxisAlignment.center,
          children: [
            TextButton(
              onPressed:
                  busy || _resendSecondsLeft > 0 ? null : _resendOtp,
              child: Text(
                _resendSecondsLeft > 0
                    ? 'Kirim Ulang OTP (${_resendSecondsLeft}d)'
                    : 'Kirim Ulang OTP',
                style: TextStyle(
                  color:
                      _resendSecondsLeft > 0
                          ? AppTheme.textLight
                          : AppTheme.primaryColor,
                  fontWeight: FontWeight.w700,
                ),
              ),
            ),
            const Text('•', style: TextStyle(color: Colors.grey)),
            TextButton(
              onPressed: busy ? null : () => Navigator.of(context).pop(),
              child: const Text(
                'Ganti Email',
                style: TextStyle(
                  color: AppTheme.textMedium,
                  fontWeight: FontWeight.w600,
                ),
              ),
            ),
          ],
        ),
      ],
    );
  }
}
