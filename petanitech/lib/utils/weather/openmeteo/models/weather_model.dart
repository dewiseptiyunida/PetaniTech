import 'package:petanitech_mobile/utils/weather/wmo_standard/wmo_standard.dart';

class WeatherModel {
  final double latitude;
  final double longitude;
  final String timezone;
  final Map<String, String> hourlyUnits;
  final List<String> time;
  final List<double> temperature2m;
  final List<double> rain;
  final List<int> weatherCode;
  final List<int> relativeHumidity2m;
  final List<double> shortwaveRadiation;
  final List<double> windSpeed10m;
  final List<double> surfacePressure;

  WeatherModel({
    required this.latitude,
    required this.longitude,
    required this.timezone,
    required this.hourlyUnits,
    required this.time,
    required this.temperature2m,
    required this.rain,
    required this.weatherCode,
    required this.relativeHumidity2m,
    this.shortwaveRadiation = const [],
    this.windSpeed10m = const [],
    this.surfacePressure = const [],
  });

  static List<double> _parseDoubles(dynamic raw) {
    if (raw is! List) return const [];
    return raw.map((e) => (e as num?)?.toDouble() ?? 0.0).toList();
  }

  static List<int> _parseInts(dynamic raw) {
    if (raw is! List) return const [];
    return raw.map((e) => (e as num?)?.toInt() ?? 0).toList();
  }

  factory WeatherModel.fromJson(Map<String, dynamic> json) {
    final hourly = (json['hourly'] as Map<String, dynamic>?) ?? {};
    return WeatherModel(
      latitude: (json['latitude'] as num).toDouble(),
      longitude: (json['longitude'] as num).toDouble(),
      timezone: json['timezone']?.toString() ?? 'Asia/Jakarta',
      hourlyUnits: Map<String, String>.from(json['hourly_units'] ?? {}),
      time: List<String>.from(hourly['time'] ?? const []),
      temperature2m: _parseDoubles(hourly['temperature_2m']),
      rain: _parseDoubles(hourly['rain']),
      weatherCode: _parseInts(hourly['weather_code']),
      relativeHumidity2m: _parseInts(hourly['relative_humidity_2m']),
      shortwaveRadiation: _parseDoubles(hourly['shortwave_radiation']),
      windSpeed10m: _parseDoubles(hourly['wind_speed_10m']),
      surfacePressure: _parseDoubles(hourly['surface_pressure']),
    );
  }

  String getWeatherDescription(int code, String timeOfDay) {
    return wmoStandardDescriptionIcon[code]?[timeOfDay]?['description'] ??
        'Unknown';
  }

  String getWeatherIcon(int code, String timeOfDay) {
    return wmoStandardDescriptionIcon[code]?[timeOfDay]?['image'] ?? '';
  }
}
