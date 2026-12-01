import 'package:flutter/material.dart';

class FarmDetailScreen extends StatelessWidget {
  const FarmDetailScreen({super.key});

  @override
  Widget build(BuildContext context) {
    return Scaffold(
      backgroundColor: const Color(0xFFF2F8F5),
      appBar: AppBar(
        title: const Text(
          'Area Detail',
          style: TextStyle(
            color: Color(0xFF163A24),
            fontWeight: FontWeight.w800,
          ),
        ),
        backgroundColor: const Color(0xFFF2F8F5),
        foregroundColor: const Color(0xFF163A24),
        surfaceTintColor: const Color(0xFFF2F8F5),
        elevation: 0,
        scrolledUnderElevation: 0,
        leading: Padding(
          padding: const EdgeInsets.all(7),
          child: Material(
            color: Colors.white,
            shape: const CircleBorder(
              side: BorderSide(color: Color(0xFFE2ECE6)),
            ),
            child: InkWell(
              customBorder: const CircleBorder(),
              onTap: () => Navigator.maybePop(context),
              child: const Icon(
                Icons.arrow_back_ios_new_rounded,
                color: Color(0xFF163A24),
                size: 18,
              ),
            ),
          ),
        ),
      ),
      body: Padding(
        padding: const EdgeInsets.all(16),
        child: Container(
          width: double.infinity,
          padding: const EdgeInsets.all(20),
          decoration: BoxDecoration(
            color: Colors.white,
            borderRadius: BorderRadius.circular(24),
            border: Border.all(color: const Color(0xFFE2ECE6)),
            boxShadow: [
              BoxShadow(
                color: Colors.black.withValues(alpha: 0.04),
                blurRadius: 12,
                offset: const Offset(0, 4),
              ),
            ],
          ),
          child: const Text(
            'Area Detail',
            style: TextStyle(
              color: Color(0xFF163A24),
              fontWeight: FontWeight.w700,
            ),
          ),
        ),
      ),
    );
  }
}
