import 'package:flutter/material.dart';

abstract class ButtonStyleBuilder {
  ButtonStyle buildStyle(BuildContext context, {double? height});
}

class PrimaryButtonStyleBuilder implements ButtonStyleBuilder {
  @override
  ButtonStyle buildStyle(BuildContext context, {double? height}) {
    return ElevatedButton.styleFrom(
      elevation: 0,
      minimumSize: Size(double.infinity, height ?? 52.0),
      backgroundColor: const Color(0xFF24613B),
      foregroundColor: Colors.white,
      padding: const EdgeInsets.symmetric(vertical: 14.0, horizontal: 20.0),
      shape: const StadiumBorder(),
    );
  }
}

class SecondaryButtonStyleBuilder implements ButtonStyleBuilder {
  @override
  ButtonStyle buildStyle(BuildContext context, {double? height}) {
    return ElevatedButton.styleFrom(
      elevation: 0,
      minimumSize: Size(double.infinity, height ?? 52.0),
      backgroundColor: const Color(0xFF24613B),
      foregroundColor: Colors.white,
      padding: const EdgeInsets.symmetric(vertical: 14.0, horizontal: 20.0),
      shape: const StadiumBorder(),
    );
  }
}

class OutlinedButtonStyleBuilder implements ButtonStyleBuilder {
  @override
  ButtonStyle buildStyle(BuildContext context, {double? height}) {
    return OutlinedButton.styleFrom(
      minimumSize: Size(double.infinity, height ?? 52.0),
      backgroundColor: Colors.white,
      foregroundColor: const Color(0xFF24613B),
      side: const BorderSide(
        color: Color(0xFFE2ECE6),
        width: 1.5,
      ),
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
      return OutlinedButton.icon(
        onPressed: onPressed,
        style: style,
        icon: icon ?? const SizedBox.shrink(),
        label: Text(
          label,
          style: TextStyle(
            color: const Color(0xFF24613B),
            fontSize: fontSize ?? 15.0,
            fontWeight: FontWeight.w600,
          ),
        ),
      );
    }

    return ElevatedButton(
      onPressed: onPressed,
      style: style,
      child:
          icon != null
              ? Row(
                mainAxisSize: MainAxisSize.min,
                children: [
                  icon!,
                  const SizedBox(width: 8.0),
                  Text(
                    label,
                    style: TextStyle(
                      fontSize: fontSize ?? 16.0,
                      fontWeight: FontWeight.bold,
                    ),
                  ),
                ],
              )
              : Text(
                label,
                style: TextStyle(
                  fontSize: fontSize ?? 16.0,
                  fontWeight: FontWeight.bold,
                ),
              ),
    );
  }
}
