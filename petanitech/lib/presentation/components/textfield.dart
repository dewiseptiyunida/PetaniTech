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
            color: const Color(0xFFEAF5EE),
            borderRadius: BorderRadius.circular(10),
          ),
          child: Icon(icon, color: const Color(0xFF24613B), size: 18),
        ),
      ),
      hintText: hintText,
      hintStyle: const TextStyle(color: Color(0xFF909E95), fontSize: 14),
      contentPadding: const EdgeInsets.symmetric(vertical: 14, horizontal: 16),
      enabledBorder: OutlineInputBorder(
        borderSide: const BorderSide(color: Color(0xFFE2ECE6)),
        borderRadius: BorderRadius.circular(16),
      ),
      focusedBorder: OutlineInputBorder(
        borderSide: const BorderSide(
          color: Color(0xFF24613B),
          width: 1.5,
        ),
        borderRadius: BorderRadius.circular(16),
      ),
      errorBorder: OutlineInputBorder(
        // Add error styling
        borderSide: const BorderSide(color: Colors.redAccent),
        borderRadius: BorderRadius.circular(16),
      ),
      focusedErrorBorder: OutlineInputBorder(
        // Add focused error styling
        borderSide: const BorderSide(color: Colors.redAccent, width: 1.5),
        borderRadius: BorderRadius.circular(16),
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
        decoration: _buildDecoration(context),
        style: const TextStyle(fontSize: 14),
      );
    }
  }
}
