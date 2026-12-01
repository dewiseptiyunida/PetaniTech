import 'package:flutter/material.dart';

class PTTextField extends StatelessWidget {
  final String hintText;
  final IconData icon;
  final bool isPassword;
  final TextEditingController controller;
  final String? Function(String?)? validator; // Add validator parameter
  final bool isFormField; // Add flag for validation support
  final TextInputType? keyboardType; // Add keyboard type parameter

  const PTTextField({
    super.key,
    required this.hintText,
    required this.icon,
    required this.controller,
    this.isPassword = false,
    this.validator,
    this.isFormField = false, // Default to false for backward compatibility
    this.keyboardType,
  });

  // Extract decoration to avoid code duplication
  InputDecoration _buildDecoration() {
    return InputDecoration(
      prefixIcon: Padding(
        padding: const EdgeInsets.all(10),
        child: Container(
          padding: const EdgeInsets.all(5),
          decoration: BoxDecoration(
            color: const Color(0xFFEAF5EE),
            borderRadius: BorderRadius.circular(10),
          ),
          child: Icon(icon, color: const Color(0xFF24613B), size: 20),
        ),
      ),
      hintText: hintText,
      hintStyle: const TextStyle(color: Color(0xFF7B8B81), fontSize: 14),
      filled: true,
      fillColor: Colors.white,
      contentPadding: const EdgeInsets.symmetric(vertical: 10, horizontal: 20),
      enabledBorder: OutlineInputBorder(
        borderSide: const BorderSide(color: Color(0xFFE2ECE6)),
        borderRadius: BorderRadius.circular(16),
      ),
      focusedBorder: OutlineInputBorder(
        borderSide: const BorderSide(color: Color(0xFF24613B), width: 1.5),
        borderRadius: BorderRadius.circular(16),
      ),
      errorBorder: OutlineInputBorder(
        borderSide: const BorderSide(color: Colors.red),
        borderRadius: BorderRadius.circular(16),
      ),
      focusedErrorBorder: OutlineInputBorder(
        borderSide: const BorderSide(color: Colors.red, width: 2),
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
        decoration: _buildDecoration(),
        validator: validator,
      );
    } else {
      return TextField(
        controller: controller,
        obscureText: isPassword,
        keyboardType: keyboardType,
        decoration: _buildDecoration(),
        style: const TextStyle(fontSize: 14),
      );
    }
  }
}
