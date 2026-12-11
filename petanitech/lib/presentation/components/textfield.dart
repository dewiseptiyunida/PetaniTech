import 'package:flutter/material.dart';

class PTTextField extends StatefulWidget {
  final String hintText;
  final IconData icon;
  final bool isPassword;
  final TextEditingController controller;
  final String? Function(String?)? validator; // Add validator parameter
  final bool isFormField; // Add flag for validation support
  final TextInputType? keyboardType; // Add keyboard type parameter
  final Iterable<String>? autofillHints;
  final bool enableSuggestions;
  final bool autocorrect;
  final bool readOnly;

  const PTTextField({
    super.key,
    required this.hintText,
    required this.icon,
    required this.controller,
    this.isPassword = false,
    this.validator,
    this.isFormField = false, // Default to false for backward compatibility
    this.keyboardType,
    this.autofillHints,
    this.enableSuggestions = true,
    this.autocorrect = true,
    this.readOnly = false,
  });

  @override
  State<PTTextField> createState() => _PTTextFieldState();
}

class _PTTextFieldState extends State<PTTextField> {
  late bool _obscureText;

  @override
  void initState() {
    super.initState();
    _obscureText = widget.isPassword;
  }

  @override
  void didUpdateWidget(covariant PTTextField oldWidget) {
    super.didUpdateWidget(oldWidget);
    if (oldWidget.isPassword != widget.isPassword) {
      _obscureText = widget.isPassword;
    }
  }

  // Extract decoration to avoid code duplication
  InputDecoration _buildDecoration(BuildContext context) {
    return InputDecoration(
      filled: true,
      fillColor: Colors.white,
      prefixIcon: Padding(
        padding: const EdgeInsets.all(10),
        child: Container(
          padding: const EdgeInsets.all(6),
          decoration: BoxDecoration(
            color: const Color(0xFFEAF4EE),
            borderRadius: BorderRadius.circular(10),
          ),
          child: Icon(widget.icon, color: const Color(0xFF40916C), size: 18),
        ),
      ),
      suffixIcon:
          widget.isPassword
              ? IconButton(
                onPressed: () {
                  setState(() => _obscureText = !_obscureText);
                },
                tooltip:
                    _obscureText
                        ? 'Tampilkan kata sandi'
                        : 'Sembunyikan kata sandi',
                icon: Icon(
                  _obscureText
                      ? Icons.visibility_off_outlined
                      : Icons.visibility_outlined,
                  color: const Color(0xFF64746A),
                  size: 20,
                ),
              )
              : null,
      hintText: widget.hintText,
      hintStyle: const TextStyle(color: Color(0xFF7E9180), fontSize: 14),
      contentPadding: const EdgeInsets.symmetric(vertical: 14, horizontal: 16),
      enabledBorder: OutlineInputBorder(
        borderSide: const BorderSide(color: Color(0xFFDDE8E0)),
        borderRadius: BorderRadius.circular(14),
      ),
      focusedBorder: OutlineInputBorder(
        borderSide: const BorderSide(
          color: Color(0xFF40916C),
          width: 1.5,
        ),
        borderRadius: BorderRadius.circular(14),
      ),
      errorBorder: OutlineInputBorder(
        // Add error styling
        borderSide: const BorderSide(color: Colors.redAccent),
        borderRadius: BorderRadius.circular(14),
      ),
      focusedErrorBorder: OutlineInputBorder(
        // Add focused error styling
        borderSide: const BorderSide(color: Colors.redAccent, width: 1.5),
        borderRadius: BorderRadius.circular(14),
      ),
    );
  }

  @override
  Widget build(BuildContext context) {
    final obscure = widget.isPassword && _obscureText;
    if (widget.isFormField) {
      return TextFormField(
        controller: widget.controller,
        obscureText: obscure,
        keyboardType: widget.keyboardType,
        autofillHints: widget.autofillHints,
        enableSuggestions: widget.enableSuggestions,
        autocorrect: widget.autocorrect,
        readOnly: widget.readOnly,
        decoration: _buildDecoration(context),
        validator: widget.validator,
      );
    } else {
      return TextField(
        controller: widget.controller,
        obscureText: obscure,
        keyboardType: widget.keyboardType,
        autofillHints: widget.autofillHints,
        enableSuggestions: widget.enableSuggestions,
        autocorrect: widget.autocorrect,
        readOnly: widget.readOnly,
        decoration: _buildDecoration(context),
        style: const TextStyle(fontSize: 14),
      );
    }
  }
}
