import 'package:flutter/material.dart';

class AppTheme {
  // Primary Colors
  static const Color primaryColor = Color(0xFF24613B);
  static const Color accentColor = Color(0xFF24613B);
  static const Color primaryDarkColor = Color(0xFF163A24);

  // Extended Color Palette
  static const Color lightGreen = Color(0xFFEAF5EE);
  static const Color backgroundGreen = Color(0xFFF2F8F5);
  static const Color borderGreen = Color(0xFFE2ECE6);
  static const Color textDark = Color(0xFF163A24);
  static const Color textMedium = Color(0xFF5D6F63);
  static const Color textLight = Color(0xFF7B8B81);
  static const Color darkBackground = Color(0xFF101D15);
  static const Color darkSurface = Color(0xFF1A2B20);

  static final ThemeData lightTheme = ThemeData(
    brightness: Brightness.light,
    primaryColor: primaryColor,
    scaffoldBackgroundColor: backgroundGreen,
    cardColor: Colors.white,
    dividerColor: borderGreen,
    fontFamily: 'Poppins',
    colorScheme: ColorScheme.light(
      primary: primaryColor,
      secondary: accentColor,
    ),
    appBarTheme: const AppBarTheme(
      backgroundColor: backgroundGreen,
      foregroundColor: textDark,
      elevation: 0,
      scrolledUnderElevation: 0,
    ),
    buttonTheme: const ButtonThemeData(
      buttonColor: primaryColor,
      textTheme: ButtonTextTheme.primary,
    ),
  );

  static final ThemeData darkTheme = ThemeData(
    brightness: Brightness.dark,
    primaryColor: lightGreen,
    scaffoldBackgroundColor: darkBackground,
    cardColor: darkSurface,
    dividerColor: const Color(0xFF304338),
    fontFamily: 'Poppins',
    colorScheme: ColorScheme.dark(
      primary: lightGreen,
      secondary: const Color(0xFFEBF79C),
      surface: darkSurface,
    ),
    appBarTheme: const AppBarTheme(
      backgroundColor: darkBackground,
      foregroundColor: backgroundGreen,
      elevation: 0,
      scrolledUnderElevation: 0,
    ),
    buttonTheme: const ButtonThemeData(
      buttonColor: lightGreen,
      textTheme: ButtonTextTheme.primary,
    ),
  );
}
