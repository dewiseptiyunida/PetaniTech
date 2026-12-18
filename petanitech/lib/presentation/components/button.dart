import 'package:flutter/material.dart';

abstract class ButtonStyleBuilder {
  ButtonStyle buildStyle(BuildContext context, {double? height});
}

class PrimaryButtonStyleBuilder implements ButtonStyleBuilder {
  @override
  ButtonStyle buildStyle(BuildContext context, {double? height}) {
    return ElevatedButton.styleFrom(
      elevation: 0,
      minimumSize: Size(double.infinity, height ?? 50.0),
      backgroundColor: const Color(0xFF396F49),
      foregroundColor: Colors.white,
      padding: const EdgeInsets.symmetric(vertical: 14.0, horizontal: 22.0),
      shape: const StadiumBorder(),
    );
  }
}

class SecondaryButtonStyleBuilder implements ButtonStyleBuilder {
  @override
  ButtonStyle buildStyle(BuildContext context, {double? height}) {
    return ElevatedButton.styleFrom(
      elevation: 0,
      minimumSize: Size(double.infinity, height ?? 48.0),
      backgroundColor: const Color(0xFFF2FBF5),
      foregroundColor: const Color(0xFF2E5B3C),
      side: const BorderSide(
        color: Color(0xFFDDE8E0),
        width: 1.5,
      ),
      padding: const EdgeInsets.symmetric(vertical: 13.0, horizontal: 20.0),
      shape: const StadiumBorder(),
    );
  }
}

class OutlinedButtonStyleBuilder implements ButtonStyleBuilder {
  @override
  ButtonStyle buildStyle(BuildContext context, {double? height}) {
    return OutlinedButton.styleFrom(
      minimumSize: Size(double.infinity, height ?? 48.0),
      backgroundColor: Colors.white,
      foregroundColor: const Color(0xFF2E5B3C),
      side: const BorderSide(
        color: Color(0xFF396F49),
        width: 1.5,
      ),
      padding: const EdgeInsets.symmetric(vertical: 13.0, horizontal: 20.0),
      shape: const StadiumBorder(),
    );
  }
}

class PTButton extends StatelessWidget {
  final String label;
  final VoidCallback onPressed;
  final ButtonStyleBuilder styleBuilder;
  final double? height;
  final double? fontSize;
  final Widget? icon;

  const PTButton({
    super.key,
    required this.label,
    required this.onPressed,
    required this.styleBuilder,
    this.height,
    this.fontSize,
    this.icon,
  });

  @override
  Widget build(BuildContext context) {
    final style = styleBuilder.buildStyle(context, height: height);

    if (styleBuilder is OutlinedButtonStyleBuilder) {
      return OutlinedButton(
        onPressed: onPressed,
        style: style,
        child: _buildChild(const Color(0xFF2E5B3C), FontWeight.w700, 15.0),
      );
    }

    if (styleBuilder is SecondaryButtonStyleBuilder) {
      return ElevatedButton(
        onPressed: onPressed,
        style: style,
        child: _buildChild(const Color(0xFF2E5B3C), FontWeight.w700, 15.0),
      );
    }

    // Primary gradient pill button matching E-commerce hero card
    final resolvedHeight = height ?? 50.0;
    return DecoratedBox(
      decoration: BoxDecoration(
        gradient: const LinearGradient(
          colors: [Color(0xFF4A8A5C), Color(0xFF396F49), Color(0xFF2E5B3C)],
          begin: Alignment.topLeft,
          end: Alignment.bottomRight,
        ),
        borderRadius: BorderRadius.circular(999),
        boxShadow: [
          BoxShadow(
            color: const Color(0xFF2E5B3C).withValues(alpha: 0.20),
            blurRadius: 12,
            offset: const Offset(0, 4),
          ),
        ],
      ),
      child: Material(
        color: Colors.transparent,
        borderRadius: BorderRadius.circular(999),
        clipBehavior: Clip.antiAlias,
        child: InkWell(
          onTap: onPressed,
          borderRadius: BorderRadius.circular(999),
          child: SizedBox(
            width: double.infinity,
            height: resolvedHeight,
            child: Stack(
              alignment: Alignment.center,
              children: [
                Positioned(
                  top: 1,
                  left: 16,
                  right: 16,
                  child: Container(
                    height: 1.5,
                    decoration: BoxDecoration(
                      color: Colors.white.withValues(alpha: 0.30),
                      borderRadius: BorderRadius.circular(1),
                    ),
                  ),
                ),
                Padding(
                  padding: const EdgeInsets.symmetric(horizontal: 20),
                  child: _buildChild(Colors.white, FontWeight.w700, 15.0),
                ),
              ],
            ),
          ),
        ),
      ),
    );
  }

  Widget _buildChild(Color textColor, FontWeight weight, double defaultSize) {
    final labelWidget = Text(
      label,
      style: TextStyle(
        color: textColor,
        fontSize: fontSize ?? defaultSize,
        fontWeight: weight,
        letterSpacing: 0.2,
      ),
    );
    if (icon == null) return labelWidget;
    return Row(
      mainAxisSize: MainAxisSize.min,
      mainAxisAlignment: MainAxisAlignment.center,
      children: [icon!, const SizedBox(width: 8.0), labelWidget],
    );
  }
}
