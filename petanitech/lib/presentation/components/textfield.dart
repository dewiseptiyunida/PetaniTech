import 'package:flutter/material.dart';

class PTTextField extends StatelessWidget {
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
          child: Icon(icon, color: const Color(0xFF40916C), size: 18),
        ),
      ),
      hintText: hintText,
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
    if (isFormField) {
      return TextFormField(
        controller: controller,
        obscureText: isPassword,
        keyboardType: keyboardType,
        autofillHints: autofillHints,
        enableSuggestions: enableSuggestions,
        autocorrect: autocorrect,
        readOnly: readOnly,
        decoration: _buildDecoration(context),
        validator: validator,
      );
    } else {
      return TextField(
        controller: controller,
        obscureText: isPassword,
        keyboardType: keyboardType,
        autofillHints: autofillHints,
        enableSuggestions: enableSuggestions,
        autocorrect: autocorrect,
        readOnly: readOnly,
        decoration: _buildDecoration(context),
        style: const TextStyle(fontSize: 14),
      );
    }
  }
}
