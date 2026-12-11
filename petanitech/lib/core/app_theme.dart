import 'package:flutter/material.dart';

class AppTheme {
  // Primary Colors (Senada dengan PetaniTech Seller)
  static const Color primaryColor = Color(0xFF40916C); // Grass Green
  static const Color primaryHoverColor = Color(0xFF367B5C);
  static const Color accentColor = Color(0xFF40916C);
  static const Color forestColor = Color(0xFF31572C); // Forest Green
  static const Color primaryDarkColor = Color(0xFF183326); // Primary Dark Text
  static const Color mossColor = Color(0xFF90A955); // Moss Green
  static const Color leafColor = Color(0xFFECF39E); // Leaf Accent
  static const Color sageColor = Color(0xFF629D70); // Sage Green
  static const Color gradientStart = Color(0xFF5E9B6C); // Seller Button Start
  static const Color gradientEnd = Color(0xFF457F53); // Seller Button End

  // Extended Surface & Border Palette
  static const Color softMint = Color(0xFFD1F5E8);
  static const Color lightMint = Color(0xFFF2FBF5);
  static const Color lightGreen = Color(0xFFEAF4EE);
  static const Color backgroundGreen = Color(0xFFEAF2EC); // Seller Soft Sage-Mint bg
  static const Color borderGreen = Color(0xFFDDE8E0); // Standard Card/Input border
  static const Color textDark = Color(0xFF183326);
  static const Color textMedium = Color(0xFF64746A);
  static const Color textLight = Color(0xFF7E9180);
  static const Color darkBackground = Color(0xFF0B1F11);
  static const Color darkSurface = Color(0xFF163A26);

  // Shared Radii (Senada dengan PetaniTech Seller)
  static const double cardRadius = 22.0;
  static const double modalRadius = 24.0;
  static const double inputRadius = 14.0;
  static const double buttonRadius = 999.0;

  static BorderRadius get cardBorderRadius => BorderRadius.circular(cardRadius);
  static BorderRadius get modalBorderRadius => BorderRadius.circular(modalRadius);

  // Seller Gradients & Shadows
  static const LinearGradient mainBgGradient = LinearGradient(
    colors: [
      Color(0xFFE5EEE8),
      Color(0xFFECF4EE),
      Color(0xFFF4FAF6),
      Color(0xFFE8F2EB),
    ],
    begin: Alignment.topLeft,
    end: Alignment.bottomRight,
  );

  static const LinearGradient heroGradient = LinearGradient(
    colors: [Color(0xFF4A8A5C), Color(0xFF396F49), Color(0xFF2E5B3C)],
    begin: Alignment.topLeft,
    end: Alignment.bottomRight,
  );

  static const LinearGradient buttonGradient = LinearGradient(
    colors: [gradientStart, gradientEnd],
    begin: Alignment.centerLeft,
    end: Alignment.centerRight,
  );

  static const LinearGradient cardGradient = LinearGradient(
    colors: [Colors.white, Color(0xFFF9FAF7)],
    begin: Alignment.topCenter,
    end: Alignment.bottomCenter,
  );

  static List<BoxShadow> get cardShadow => [
        BoxShadow(
          color: const Color(0xFF2D6A4F).withValues(alpha: 0.07),
          blurRadius: 14,
          offset: const Offset(0, 4),
        ),
      ];

  static final ThemeData lightTheme = ThemeData(
    brightness: Brightness.light,
    primaryColor: primaryColor,
    scaffoldBackgroundColor: backgroundGreen,
    cardColor: Colors.white,
    dividerColor: borderGreen,
    fontFamily: 'Poppins',
    colorScheme: const ColorScheme.light(
      primary: primaryColor,
      secondary: sageColor,
      surface: Colors.white,
      onPrimary: Colors.white,
      onSurface: textDark,
      outline: borderGreen,
    ),
    appBarTheme: const AppBarTheme(
      backgroundColor: backgroundGreen,
      foregroundColor: textDark,
      elevation: 0,
      scrolledUnderElevation: 0,
    ),
    cardTheme: CardThemeData(
      color: Colors.white,
      elevation: 0,
      surfaceTintColor: Colors.transparent,
      shape: RoundedRectangleBorder(
        borderRadius: BorderRadius.circular(cardRadius),
        side: const BorderSide(color: borderGreen, width: 1.5),
      ),
    ),
    elevatedButtonTheme: ElevatedButtonThemeData(
      style: ElevatedButton.styleFrom(
        elevation: 0,
        backgroundColor: primaryColor,
        foregroundColor: Colors.white,
        minimumSize: const Size(0, 48),
        padding: const EdgeInsets.symmetric(horizontal: 20, vertical: 13),
        shape: const StadiumBorder(),
        textStyle: const TextStyle(
          fontFamily: 'Poppins',
          fontWeight: FontWeight.w700,
          fontSize: 14,
          letterSpacing: 0.2,
        ),
      ),
    ),
    outlinedButtonTheme: OutlinedButtonThemeData(
      style: OutlinedButton.styleFrom(
        backgroundColor: Colors.white,
        foregroundColor: forestColor,
        minimumSize: const Size(0, 48),
        padding: const EdgeInsets.symmetric(horizontal: 20, vertical: 13),
        side: const BorderSide(color: primaryColor, width: 1.5),
        shape: const StadiumBorder(),
        textStyle: const TextStyle(
          fontFamily: 'Poppins',
          fontWeight: FontWeight.w700,
          fontSize: 14,
        ),
      ),
    ),
    filledButtonTheme: FilledButtonThemeData(
      style: FilledButton.styleFrom(
        backgroundColor: primaryColor,
        foregroundColor: Colors.white,
        minimumSize: const Size(0, 48),
        shape: const StadiumBorder(),
      ),
    ),
    dialogTheme: DialogThemeData(
      backgroundColor: Colors.white,
      surfaceTintColor: Colors.transparent,
      shape: RoundedRectangleBorder(
        borderRadius: BorderRadius.circular(modalRadius),
      ),
    ),
    bottomSheetTheme: const BottomSheetThemeData(
      backgroundColor: Colors.white,
      surfaceTintColor: Colors.transparent,
      shape: RoundedRectangleBorder(
        borderRadius: BorderRadius.vertical(top: Radius.circular(modalRadius)),
      ),
    ),
    buttonTheme: const ButtonThemeData(
      buttonColor: primaryColor,
      textTheme: ButtonTextTheme.primary,
    ),
  );

  static final ThemeData darkTheme = ThemeData(
    brightness: Brightness.dark,
    primaryColor: softMint,
    scaffoldBackgroundColor: darkBackground,
    cardColor: darkSurface,
    dividerColor: const Color(0xFF285539),
    fontFamily: 'Poppins',
    colorScheme: const ColorScheme.dark(
      primary: primaryColor,
      secondary: leafColor,
      surface: darkSurface,
      onPrimary: Colors.white,
      onSurface: Color(0xFFF2FBF5),
    ),
    appBarTheme: const AppBarTheme(
      backgroundColor: darkBackground,
      foregroundColor: lightMint,
      elevation: 0,
      scrolledUnderElevation: 0,
    ),
    cardTheme: CardThemeData(
      color: darkSurface,
      elevation: 0,
      surfaceTintColor: Colors.transparent,
      shape: RoundedRectangleBorder(
        borderRadius: BorderRadius.circular(cardRadius),
        side: BorderSide(
          color: softMint.withValues(alpha: 0.20),
          width: 1.2,
        ),
      ),
    ),
    elevatedButtonTheme: ElevatedButtonThemeData(
      style: ElevatedButton.styleFrom(
        elevation: 0,
        backgroundColor: primaryColor,
        foregroundColor: Colors.white,
        minimumSize: const Size(0, 48),
        padding: const EdgeInsets.symmetric(horizontal: 20, vertical: 13),
        shape: const StadiumBorder(),
      ),
    ),
    outlinedButtonTheme: OutlinedButtonThemeData(
      style: OutlinedButton.styleFrom(
        foregroundColor: softMint,
        minimumSize: const Size(0, 48),
        padding: const EdgeInsets.symmetric(horizontal: 20, vertical: 13),
        side: BorderSide(color: softMint.withValues(alpha: 0.35), width: 1.5),
        shape: const StadiumBorder(),
      ),
    ),
    buttonTheme: const ButtonThemeData(
      buttonColor: primaryColor,
      textTheme: ButtonTextTheme.primary,
    ),
  );
}
