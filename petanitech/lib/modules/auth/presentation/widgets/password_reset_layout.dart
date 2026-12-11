import 'dart:ui';

import 'package:flutter/material.dart';
import 'package:petanitech_mobile/core/app_theme.dart';
import 'package:petanitech_mobile/core/assets.dart';

void showPasswordFlowSnackBar(
  BuildContext context,
  String message, {
  bool isError = false,
}) {
  ScaffoldMessenger.of(context)
    ..hideCurrentSnackBar()
    ..showSnackBar(
      SnackBar(
        backgroundColor: isError ? Colors.red.shade600 : AppTheme.primaryColor,
        behavior: SnackBarBehavior.floating,
        content: Text(message),
      ),
    );
}

class PasswordResetStepLayout extends StatelessWidget {
  final int currentStep;
  final String title;
  final String subtitle;
  final bool fromProfile;
  final bool embedInParent;
  final String appBarTitle;
  final String? infoMessage;
  final String? errorMessage;
  final List<Widget> children;

  const PasswordResetStepLayout({
    super.key,
    required this.currentStep,
    required this.title,
    required this.subtitle,
    required this.fromProfile,
    this.embedInParent = false,
    required this.appBarTitle,
    this.infoMessage,
    this.errorMessage,
    required this.children,
  });

  Widget _buildCardContent() {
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
                        color: AppTheme.primaryDarkColor.withValues(
                          alpha: 0.10,
                        ),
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
                        width: 68,
                        height: 68,
                        fit: BoxFit.contain,
                      ),
                      const SizedBox(height: 12),
                      _StepProgressBar(currentStep: currentStep),
                      const SizedBox(height: 14),
                      Text(
                        title,
                        textAlign: TextAlign.center,
                        style: const TextStyle(
                          color: AppTheme.textDark,
                          fontSize: 22,
                          fontWeight: FontWeight.w700,
                        ),
                      ),
                      const SizedBox(height: 6),
                      Text(
                        subtitle,
                        textAlign: TextAlign.center,
                        style: const TextStyle(
                          color: AppTheme.textMedium,
                          fontSize: 13,
                          height: 1.45,
                        ),
                      ),
                      if (infoMessage != null && infoMessage!.isNotEmpty) ...[
                        const SizedBox(height: 14),
                        _StatusBanner(
                          message: infoMessage!,
                          isError: false,
                        ),
                      ],
                      if (errorMessage != null && errorMessage!.isNotEmpty) ...[
                        const SizedBox(height: 14),
                        _StatusBanner(
                          message: errorMessage!,
                          isError: true,
                        ),
                      ],
                      const SizedBox(height: 22),
                      ...children,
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
    if (fromProfile) {
      return Scaffold(
        backgroundColor: const Color(0xFFFAF9F6),
        appBar: AppBar(
          backgroundColor: const Color(0xFFFAF9F6),
          foregroundColor: AppTheme.textDark,
          elevation: 0,
          scrolledUnderElevation: 0,
          title: Text(
            appBarTitle,
            style: const TextStyle(fontWeight: FontWeight.w800, fontSize: 18),
          ),
          centerTitle: true,
        ),
        body: SafeArea(child: _buildCardContent()),
      );
    }

    if (embedInParent) {
      return _buildCardContent();
    }

    return Scaffold(
      body: Stack(
        fit: StackFit.expand,
        children: [
          Image.asset(PTAsset.bgLogin, fit: BoxFit.cover),
          BackdropFilter(
            filter: ImageFilter.blur(sigmaX: 8, sigmaY: 8),
            child: const ColoredBox(color: Color(0xB8F2F8F5)),
          ),
          SafeArea(child: _buildCardContent()),
        ],
      ),
    );
  }
}

class _StepProgressBar extends StatelessWidget {
  final int currentStep;

  const _StepProgressBar({required this.currentStep});

  @override
  Widget build(BuildContext context) {
    return Column(
      children: [
        Row(
          mainAxisAlignment: MainAxisAlignment.center,
          children: List.generate(3, (index) {
            final stepNumber = index + 1;
            final isActive = stepNumber == currentStep;
            final isDone = stepNumber < currentStep;
            return AnimatedContainer(
              duration: const Duration(milliseconds: 220),
              margin: const EdgeInsets.symmetric(horizontal: 4),
              height: 6,
              width: isActive ? 34 : 18,
              decoration: BoxDecoration(
                color:
                    isActive || isDone
                        ? AppTheme.primaryColor
                        : AppTheme.borderGreen,
                borderRadius: BorderRadius.circular(999),
              ),
            );
          }),
        ),
      ],
    );
  }
}

class _StatusBanner extends StatelessWidget {
  final String message;
  final bool isError;

  const _StatusBanner({
    required this.message,
    required this.isError,
  });

  @override
  Widget build(BuildContext context) {
    final bgColor =
        isError ? const Color(0xFFFEF2F2) : const Color(0xFFEAF4EE);
    final borderColor =
        isError ? const Color(0xFFFECACA) : const Color(0xFFCDE5D6);
    final textColor =
        isError ? const Color(0xFFB91C1C) : const Color(0xFF1E5631);

    return Container(
      width: double.infinity,
      padding: const EdgeInsets.symmetric(horizontal: 12, vertical: 10),
      decoration: BoxDecoration(
        color: bgColor,
        borderRadius: BorderRadius.circular(14),
        border: Border.all(color: borderColor),
      ),
      child: Row(
        crossAxisAlignment: CrossAxisAlignment.center,
        children: [
          Icon(
            isError ? Icons.error_outline_rounded : Icons.check_circle_outline_rounded,
            size: 18,
            color: textColor,
          ),
          const SizedBox(width: 8),
          Expanded(
            child: Text(
              message,
              style: TextStyle(
                fontSize: 12.5,
                color: textColor,
                fontWeight: FontWeight.w600,
                height: 1.35,
              ),
            ),
          ),
        ],
      ),
    );
  }
}

class CompactPasswordButton extends StatelessWidget {
  final Widget child;

  const CompactPasswordButton({super.key, required this.child});

  @override
  Widget build(BuildContext context) {
    return Center(
      child: ConstrainedBox(
        constraints: const BoxConstraints(maxWidth: 320),
        child: SizedBox(width: double.infinity, child: child),
      ),
    );
  }
}

class PasswordResetField extends StatefulWidget {
  final TextEditingController controller;
  final String hintText;
  final IconData icon;
  final String? Function(String?)? validator;
  final TextInputAction? textInputAction;
  final ValueChanged<String>? onFieldSubmitted;

  const PasswordResetField({
    super.key,
    required this.controller,
    required this.hintText,
    required this.icon,
    this.validator,
    this.textInputAction,
    this.onFieldSubmitted,
  });

  @override
  State<PasswordResetField> createState() => _PasswordResetFieldState();
}

class _PasswordResetFieldState extends State<PasswordResetField> {
  bool _obscureText = true;

  @override
  Widget build(BuildContext context) {
    return TextFormField(
      controller: widget.controller,
      obscureText: _obscureText,
      validator: widget.validator,
      textInputAction: widget.textInputAction,
      onFieldSubmitted: widget.onFieldSubmitted,
      style: const TextStyle(color: AppTheme.textDark, fontSize: 14),
      decoration: InputDecoration(
        filled: true,
        fillColor: Colors.white,
        prefixIcon: Padding(
          padding: const EdgeInsets.all(10),
          child: Container(
            padding: const EdgeInsets.all(6),
            decoration: BoxDecoration(
              color: AppTheme.lightGreen,
              borderRadius: BorderRadius.circular(10),
            ),
            child: Icon(widget.icon, color: AppTheme.primaryColor, size: 18),
          ),
        ),
        suffixIcon: IconButton(
          onPressed: () {
            setState(() => _obscureText = !_obscureText);
          },
          tooltip: _obscureText ? 'Tampilkan kata sandi' : 'Sembunyikan kata sandi',
          icon: Icon(
            _obscureText
                ? Icons.visibility_off_outlined
                : Icons.visibility_outlined,
            color: AppTheme.textMedium,
            size: 20,
          ),
        ),
        hintText: widget.hintText,
        hintStyle: const TextStyle(color: AppTheme.textLight, fontSize: 14),
        contentPadding: const EdgeInsets.symmetric(vertical: 14, horizontal: 16),
        enabledBorder: OutlineInputBorder(
          borderSide: const BorderSide(color: AppTheme.borderGreen),
          borderRadius: BorderRadius.circular(14),
        ),
        focusedBorder: OutlineInputBorder(
          borderSide: const BorderSide(
            color: AppTheme.primaryColor,
            width: 1.5,
          ),
          borderRadius: BorderRadius.circular(14),
        ),
        errorBorder: OutlineInputBorder(
          borderSide: const BorderSide(color: Colors.redAccent),
          borderRadius: BorderRadius.circular(14),
        ),
        focusedErrorBorder: OutlineInputBorder(
          borderSide: const BorderSide(color: Colors.redAccent, width: 1.5),
          borderRadius: BorderRadius.circular(14),
        ),
      ),
    );
  }
}
