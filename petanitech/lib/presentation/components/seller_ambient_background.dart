import 'package:flutter/material.dart';

/// Decorative ambient botanical orbs matching PetaniTech Seller screens
/// (#D1F5E8 Soft Mint & #ECF39E Leaf subtle radial glows over #FAF9F6 Soft White).
class SellerAmbientBackground extends StatelessWidget {
  final Widget child;

  const SellerAmbientBackground({
    super.key,
    required this.child,
  });

  @override
  Widget build(BuildContext context) {
    final isDark = Theme.of(context).brightness == Brightness.dark;
    return Container(
      decoration: BoxDecoration(
        color: isDark ? const Color(0xFF0B2014) : const Color(0xFFEAF2EC),
        gradient:
            isDark
                ? null
                : const LinearGradient(
                  colors: [
                    Color(0xFFE5EEE8),
                    Color(0xFFECF4EE),
                    Color(0xFFF4FAF6),
                    Color(0xFFE8F2EB),
                  ],
                  begin: Alignment.topLeft,
                  end: Alignment.bottomRight,
                ),
      ),
      child: Stack(
        children: [
          Positioned(
            top: -85,
            right: -75,
            child: IgnorePointer(
              child: Container(
                width: 260,
                height: 260,
                decoration: BoxDecoration(
                  shape: BoxShape.circle,
                  gradient: RadialGradient(
                    colors: [
                      (isDark
                              ? const Color(0xFF40916C)
                              : const Color(0xFFD1F5E8))
                          .withValues(alpha: isDark ? 0.22 : 0.72),
                      Colors.transparent,
                    ],
                  ),
                ),
              ),
            ),
          ),
          Positioned(
            top: 220,
            left: -90,
            child: IgnorePointer(
              child: Container(
                width: 230,
                height: 230,
                decoration: BoxDecoration(
                  shape: BoxShape.circle,
                  gradient: RadialGradient(
                    colors: [
                      (isDark
                              ? const Color(0xFF90A955)
                              : const Color(0xFFECF39E))
                          .withValues(alpha: isDark ? 0.14 : 0.42),
                      Colors.transparent,
                    ],
                  ),
                ),
              ),
            ),
          ),
          Positioned(
            bottom: -70,
            right: -60,
            child: IgnorePointer(
              child: Container(
                width: 220,
                height: 220,
                decoration: BoxDecoration(
                  shape: BoxShape.circle,
                  gradient: RadialGradient(
                    colors: [
                      (isDark
                              ? const Color(0xFF40916C)
                              : const Color(0xFFD1F5E8))
                          .withValues(alpha: isDark ? 0.16 : 0.48),
                      Colors.transparent,
                    ],
                  ),
                ),
              ),
            ),
          ),
          child,
        ],
      ),
    );
  }
}
