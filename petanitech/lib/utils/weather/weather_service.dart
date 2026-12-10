// lib/utils/weather/weather_service.dart
import 'dart:convert';
import 'package:dio/dio.dart';
import 'package:geolocator/geolocator.dart';
import 'package:petanitech_mobile/core/config.dart';

class DailyWeatherForecast {
  final DateTime date;
  final double precipitationMm;
  final int precipitationProbability;
  final double tempMax;
  final double tempMin;
  final int weatherCode;
  final double windSpeedMax;

  const DailyWeatherForecast({
    required this.date,
    required this.precipitationMm,
    required this.precipitationProbability,
    required this.tempMax,
    required this.tempMin,
    required this.weatherCode,
    required this.windSpeedMax,
  });

  factory DailyWeatherForecast.fromJson(Map<String, dynamic> json) {
    return DailyWeatherForecast(
      date: DateTime.tryParse(json['date']?.toString() ?? '') ?? DateTime.now(),
      precipitationMm: (json['precipitation_mm'] as num?)?.toDouble() ?? 0.0,
      precipitationProbability:
          (json['precipitation_probability'] as num?)?.toInt() ?? 0,
      tempMax: (json['temp_max'] as num?)?.toDouble() ?? 0.0,
      tempMin: (json['temp_min'] as num?)?.toDouble() ?? 0.0,
      weatherCode: (json['weather_code'] as num?)?.toInt() ?? 0,
      windSpeedMax: (json['wind_speed_max'] as num?)?.toDouble() ?? 0.0,
    );
  }
}

class WeatherForecastResult {
  final String locationName;
  final double latitude;
  final double longitude;
  final double currentTemp;
  final double currentHumidity;
  final double currentRainMm;
  final double currentWindKmh;
  final int currentWeatherCode;
  final List<DailyWeatherForecast> daily;
  final String source;

  const WeatherForecastResult({
    required this.locationName,
    required this.latitude,
    required this.longitude,
    required this.currentTemp,
    required this.currentHumidity,
    required this.currentRainMm,
    required this.currentWindKmh,
    required this.currentWeatherCode,
    required this.daily,
    required this.source,
  });

  List<double> get precipitationList =>
      daily.map((d) => d.precipitationMm).toList();
}

class WeatherService {
  static const double defaultLat = -6.3276; // Indramayu, Jawa Barat
  static const double defaultLon = 108.3249;

  static Future<({double lat, double lon})> resolveCoordinates() async {
    try {
      final serviceEnabled = await Geolocator.isLocationServiceEnabled();
      if (!serviceEnabled) {
        return (lat: defaultLat, lon: defaultLon);
      }
      var permission = await Geolocator.checkPermission();
      if (permission == LocationPermission.denied) {
        permission = await Geolocator.requestPermission();
      }
      if (permission == LocationPermission.denied ||
          permission == LocationPermission.deniedForever) {
        return (lat: defaultLat, lon: defaultLon);
      }
      final pos = await Geolocator.getCurrentPosition().timeout(
        const Duration(seconds: 4),
      );
      return (lat: pos.latitude, lon: pos.longitude);
    } catch (_) {
      return (lat: defaultLat, lon: defaultLon);
    }
  }

  static Future<WeatherForecastResult> getDetailedForecast({
    int days = 16,
  }) async {
    final coords = await resolveCoordinates();
    final safeDays = days.clamp(1, 16);

    final dio = Dio(
      BaseOptions(
        connectTimeout: const Duration(seconds: 10),
        receiveTimeout: const Duration(seconds: 12),
      ),
    );

    // 1. Try Go backend proxy endpoint first (provides Open-Meteo + reverse geocoding)
    try {
      final res = await dio.get(
        '$appUrl/weather/forecast',
        queryParameters: {
          'lat': coords.lat,
          'lon': coords.lon,
          'days': safeDays,
        },
      );
      if (res.statusCode == 200) {
        final decoded =
            res.data is String ? json.decode(res.data as String) : res.data;
        if (decoded is Map && decoded['daily'] is List) {
          final current =
              (decoded['current'] is Map)
                  ? Map<String, dynamic>.from(decoded['current'] as Map)
                  : <String, dynamic>{};
          final dailyList =
              (decoded['daily'] as List)
                  .whereType<Map>()
                  .map(
                    (e) => DailyWeatherForecast.fromJson(
                      Map<String, dynamic>.from(e),
                    ),
                  )
                  .toList();
          if (dailyList.isNotEmpty) {
            return WeatherForecastResult(
              locationName:
                  decoded['location_name']?.toString() ?? 'Lokasi Anda',
              latitude: (decoded['latitude'] as num?)?.toDouble() ?? coords.lat,
              longitude:
                  (decoded['longitude'] as num?)?.toDouble() ?? coords.lon,
              currentTemp: (current['temp'] as num?)?.toDouble() ?? dailyList.first.tempMax,
              currentHumidity: (current['humidity'] as num?)?.toDouble() ?? 0.0,
              currentRainMm:
                  (current['rain_mm'] as num?)?.toDouble() ??
                  dailyList.first.precipitationMm,
              currentWindKmh:
                  (current['wind_kmh'] as num?)?.toDouble() ??
                  dailyList.first.windSpeedMax,
              currentWeatherCode:
                  (current['weatherCode'] as num?)?.toInt() ??
                  dailyList.first.weatherCode,
              daily: dailyList,
              source: decoded['source']?.toString() ?? 'open-meteo',
            );
          }
        }
      }
    } catch (_) {
      // Fall back directly to Open-Meteo below
    }

    // 2. Direct Open-Meteo fallback (real live weather API, no API key needed)
    final omRes = await dio.get(
      'https://api.open-meteo.com/v1/forecast',
      queryParameters: {
        'latitude': coords.lat,
        'longitude': coords.lon,
        'current':
            'temperature_2m,relative_humidity_2m,precipitation,weather_code,wind_speed_10m',
        'daily':
            'precipitation_sum,precipitation_probability_max,temperature_2m_max,temperature_2m_min,weather_code,wind_speed_10m_max',
        'forecast_days': safeDays,
        'timezone': 'Asia/Jakarta',
      },
    );
    if (omRes.statusCode != 200) {
      throw Exception('Gagal memuat prakiraan cuaca (${omRes.statusCode})');
    }

    final body =
        omRes.data is String ? json.decode(omRes.data as String) : omRes.data;
    if (body is! Map || body['daily'] is! Map) {
      throw Exception('Format respons prakiraan cuaca tidak valid');
    }

    final daily = Map<String, dynamic>.from(body['daily'] as Map);
    final times = (daily['time'] as List?) ?? [];
    final rains = (daily['precipitation_sum'] as List?) ?? [];
    final probs = (daily['precipitation_probability_max'] as List?) ?? [];
    final tMaxs = (daily['temperature_2m_max'] as List?) ?? [];
    final tMins = (daily['temperature_2m_min'] as List?) ?? [];
    final wCodes = (daily['weather_code'] as List?) ?? [];
    final winds = (daily['wind_speed_10m_max'] as List?) ?? [];

    final List<DailyWeatherForecast> list = [];
    for (int i = 0; i < times.length; i++) {
      list.add(
        DailyWeatherForecast(
          date: DateTime.tryParse(times[i].toString()) ?? DateTime.now().add(Duration(days: i)),
          precipitationMm: i < rains.length ? ((rains[i] as num?)?.toDouble() ?? 0.0) : 0.0,
          precipitationProbability: i < probs.length ? ((probs[i] as num?)?.toInt() ?? 0) : 0,
          tempMax: i < tMaxs.length ? ((tMaxs[i] as num?)?.toDouble() ?? 0.0) : 0.0,
          tempMin: i < tMins.length ? ((tMins[i] as num?)?.toDouble() ?? 0.0) : 0.0,
          weatherCode: i < wCodes.length ? ((wCodes[i] as num?)?.toInt() ?? 0) : 0,
          windSpeedMax: i < winds.length ? ((winds[i] as num?)?.toDouble() ?? 0.0) : 0.0,
        ),
      );
    }

    final current =
        (body['current'] is Map)
            ? Map<String, dynamic>.from(body['current'] as Map)
            : <String, dynamic>{};

    return WeatherForecastResult(
      locationName:
          coords.lat == defaultLat && coords.lon == defaultLon
              ? 'Indramayu, Jawa Barat'
              : '${coords.lat.toStringAsFixed(2)}, ${coords.lon.toStringAsFixed(2)}',
      latitude: coords.lat,
      longitude: coords.lon,
      currentTemp: (current['temperature_2m'] as num?)?.toDouble() ?? (list.isNotEmpty ? list.first.tempMax : 0.0),
      currentHumidity: (current['relative_humidity_2m'] as num?)?.toDouble() ?? 0.0,
      currentRainMm: (current['precipitation'] as num?)?.toDouble() ?? (list.isNotEmpty ? list.first.precipitationMm : 0.0),
      currentWindKmh: (current['wind_speed_10m'] as num?)?.toDouble() ?? (list.isNotEmpty ? list.first.windSpeedMax : 0.0),
      currentWeatherCode: (current['weather_code'] as num?)?.toInt() ?? (list.isNotEmpty ? list.first.weatherCode : 0),
      daily: list,
      source: 'open-meteo',
    );
  }

  static Future<List<double>> getForecast() async {
    final detailed = await getDetailedForecast(days: 16);
    return detailed.precipitationList;
  }

  static Future<double?> getTomorrowPrediction() async {
    final detailed = await getDetailedForecast(days: 2);
    if (detailed.daily.length > 1) {
      return detailed.daily[1].precipitationMm;
    }
    return detailed.daily.isNotEmpty ? detailed.daily.first.precipitationMm : null;
  }
}
