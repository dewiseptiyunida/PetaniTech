import 'package:flutter/material.dart';
import 'package:flutter_bloc/flutter_bloc.dart';
import 'package:flutter_modular/flutter_modular.dart';
import 'package:geolocator/geolocator.dart';
import 'package:marquee/marquee.dart';
import 'package:petanitech_mobile/core/consts.dart';
import 'package:petanitech_mobile/modules/main/presentation/weather_forecast_page.dart';
import 'package:petanitech_mobile/utils/weather/weather.dart';
import 'package:shimmer/shimmer.dart';

class SliderWeather extends StatefulWidget {
  const SliderWeather({super.key});

  @override
  State<SliderWeather> createState() => _SliderWeatherState();
}

class _SliderWeatherState extends State<SliderWeather> {
  Future<Position> _determinePosition() async {
    bool serviceEnabled;
    LocationPermission permission;

    serviceEnabled = await Geolocator.isLocationServiceEnabled();
    if (!serviceEnabled) {
      return Future.error('Location services are disabled.');
    }

    permission = await Geolocator.checkPermission();
    if (permission == LocationPermission.denied) {
      permission = await Geolocator.requestPermission();
      if (permission == LocationPermission.denied) {
        return Future.error('Location permissions are denied');
      }
    }

    if (permission == LocationPermission.deniedForever) {
      return Future.error(
        'Location permissions are permanently denied, we cannot request permissions.',
      );
    }
    return await Geolocator.getCurrentPosition();
  }

  @override
  void initState() {
    super.initState();
    _determinePosition()
        .timeout(const Duration(seconds: 4))
        .then((v) {
          Modular.get<WeatherBloc>().add(
            WeatherEventLoadWeather(
              latitude: v.latitude,
              longitude: v.longitude,
              parameters: [
                'temperature_2m',
                'rain',
                'weather_code',
                'relative_humidity_2m',
              ],
              timezone: 'Asia/Jakarta',
            ),
          );
        })
        .onError((error, stackTrace) {
          debugPrint('[POSITION] Fallback to Indramayu due to: $error');
          Modular.get<WeatherBloc>().add(
            WeatherEventLoadWeather(
              latitude: -6.3276,
              longitude: 108.3249,
              parameters: [
                'temperature_2m',
                'rain',
                'weather_code',
                'relative_humidity_2m',
              ],
              timezone: 'Asia/Jakarta',
            ),
          );
        });
  }

  @override
  Widget build(BuildContext context) {
    return BlocBuilder<WeatherBloc, WeatherState>(
      bloc: Modular.get<WeatherBloc>(),
      builder: (context, state) {
        if (state.status == WeatherStatus.success && state.weather != null) {
          return _a(context, state.weather!, state.geocoding);
        } else if (state.status == WeatherStatus.failure) {
          return Container(
            margin: const EdgeInsets.symmetric(horizontal: 16.0, vertical: 6.0),
            padding: const EdgeInsets.all(16.0),
            decoration: BoxDecoration(
              color: Colors.white,
              borderRadius: BorderRadius.circular(24.0),
              border: Border.all(color: const Color(0xFFE6EFEA)),
              boxShadow: [
                BoxShadow(
                  color: Colors.black.withValues(alpha: 0.04),
                  blurRadius: 12.0,
                  offset: const Offset(0, 4),
                ),
              ],
            ),
            child: Center(
              child: Text(
                'Error: ${state.error}',
                style: const TextStyle(color: Color(0xFF64746A)),
              ),
            ),
          );
        } else {
          return Shimmer.fromColors(
            baseColor: const Color(0xFFDDE8E0),
            highlightColor: const Color(0xFFFAF9F6),
            child: Container(
              margin: const EdgeInsets.symmetric(
                horizontal: 16.0,
                vertical: 6.0,
              ),
              height: 176,
              width: double.infinity,
              decoration: BoxDecoration(
                color: Colors.white,
                borderRadius: BorderRadius.circular(24.0),
              ),
            ),
          );
        }
      },
    );
  }
}

Widget _a(
  BuildContext context,
  WeatherModel weatherData,
  NominatimModel? geocodingData,
) {
  final hasCode = weatherData.weatherCode.isNotEmpty;
  final index = hasCode
      ? DateTime.now().hour.clamp(0, weatherData.weatherCode.length - 1)
      : 0;
  final timeOfDay = index > 18 ? 'night' : 'day';
  final weatherCode = hasCode ? weatherData.weatherCode[index] : 0;
  final iconUrl = weatherData.getWeatherIcon(weatherCode, timeOfDay);
  final description = weatherData.getWeatherDescription(weatherCode, timeOfDay);
  final rainVal = index < weatherData.rain.length ? weatherData.rain[index] : 0.0;
  final tempVal =
      index < weatherData.temperature2m.length
          ? weatherData.temperature2m[index].toString()
          : '--';
  final humidityVal =
      index < weatherData.relativeHumidity2m.length
          ? weatherData.relativeHumidity2m[index].toString()
          : '--';
  final tipText =
      rainVal >= 2.0
          ? 'Ada perkiraan hujan hari ini — tunda penyemprotan & cek saluran air lahan · '
          : 'Cuaca mendukung untuk pemupukan dan perawatan tanaman, ketuk untuk prakiraan 16 hari · ';
  final locParts = [
    geocodingData?.address.village ?? '',
    geocodingData?.address.county ?? '',
    geocodingData?.address.country ?? '',
  ].where((e) => e.trim().isNotEmpty).join(' ');
  final locDisplay = locParts.isNotEmpty ? locParts : 'Indramayu Indonesia';

  return GestureDetector(
    onTap: () {
      Navigator.of(context, rootNavigator: true).push(
        MaterialPageRoute(builder: (_) => const WeatherForecastPage()),
      );
    },
    child: Container(
    margin: const EdgeInsets.symmetric(horizontal: 16.0, vertical: 6.0),
    decoration: BoxDecoration(
      color: Colors.white,
      borderRadius: BorderRadius.circular(24.0),
      border: Border.all(color: const Color(0xFFE6EFEA)),
      boxShadow: [
        BoxShadow(
          color: Colors.black.withValues(alpha: 0.04),
          blurRadius: 12.0,
          offset: const Offset(0, 4),
        ),
      ],
    ),
    child: Padding(
      padding: const EdgeInsets.all(16.0),
      child: Column(
        crossAxisAlignment: CrossAxisAlignment.start,
        children: [
          Row(
            children: [
              const Icon(
                Icons.location_on_rounded,
                color: Color(0xFF396F49),
                size: 16,
              ),
              const SizedBox(width: 5.0),
              Expanded(
                child: SizedBox(
                  width: double.infinity,
                  child: Text(
                    '$locDisplay, ${DateTime.now().toLocal().day} ${Consts.months[DateTime.now().toLocal().month - 1]} ${DateTime.now().toLocal().year}',
                    style: const TextStyle(
                      fontSize: 13.0,
                      fontWeight: FontWeight.w500,
                      color: Color(0xFF64746A),
                    ),
                    maxLines: 1,
                    overflow: TextOverflow.ellipsis,
                  ),
                ),
              ),
            ],
          ),
          Expanded(
            child: Row(
              children: [
                Expanded(
                  child: Column(
                    crossAxisAlignment: CrossAxisAlignment.start,
                    mainAxisAlignment: MainAxisAlignment.center,
                    children: [
                      Row(
                        children: [
                          const Icon(
                            Icons.thermostat_rounded,
                            color: Color(0xFF396F49),
                            size: 24,
                          ),
                          const SizedBox(width: 6.0),
                          Text(
                            '$tempVal °C',
                            style: const TextStyle(
                              fontSize: 28.0,
                              fontWeight: FontWeight.w800,
                              color: Color(0xFF183326),
                            ),
                          ),
                        ],
                      ),
                      const SizedBox(height: 6.0),
                      Row(
                        children: [
                          const SizedBox(width: 4.0),
                          const Icon(
                            Icons.water_drop_rounded,
                            color: Color(0xFF396F49),
                            size: 13,
                          ),
                          const SizedBox(width: 6.0),
                          Text(
                            'Kelembapan $humidityVal%',
                            style: const TextStyle(
                              fontSize: 12.0,
                              fontWeight: FontWeight.w500,
                              color: Color(0xFF64746A),
                            ),
                          ),
                        ],
                      ),
                    ],
                  ),
                ),
                SizedBox(
                  width: 100,
                  child: Stack(
                    alignment: Alignment.centerRight,
                    children: [
                      Positioned(
                        top: -15,
                        right: 0,
                        child: ClipRect(
                          child: Image.network(
                            iconUrl,
                            width: 96,
                            height: 96,
                            fit: BoxFit.fitHeight,
                            errorBuilder:
                                (_, __, ___) => const Icon(
                                  Icons.wb_sunny_rounded,
                                  size: 48,
                                  color: Color(0xFF396F49),
                                ),
                          ),
                        ),
                      ),
                      Positioned(
                        bottom: 4,
                        left: 0,
                        right: 0,
                        child: Text(
                          description,
                          maxLines: 1,
                          overflow: TextOverflow.ellipsis,
                          style: const TextStyle(
                            fontSize: 11.5,
                            fontWeight: FontWeight.w600,
                            color: Color(0xFF183326),
                          ),
                          textAlign: TextAlign.center,
                        ),
                      ),
                    ],
                  ),
                ),
              ],
            ),
          ),
          Container(
            width: double.infinity,
            decoration: BoxDecoration(
              color: const Color(0xFFEAF4EE),
              borderRadius: BorderRadius.circular(14.0),
              border: Border.all(color: const Color(0xFFD2E7D9)),
            ),
            child: Padding(
              padding: const EdgeInsets.symmetric(
                horizontal: 10.0,
                vertical: 4.0,
              ),
              child: Row(
                children: [
                  const Icon(
                    Icons.eco_rounded,
                    color: Color(0xFF396F49),
                    size: 15,
                  ),
                  const SizedBox(width: 6),
                  Expanded(
                    child: SizedBox(
                      width: double.infinity,
                      height: 20,
                      child: Marquee(
                        text: tipText,
                        style: const TextStyle(
                          fontSize: 11.5,
                          fontWeight: FontWeight.w500,
                          color: Color(0xFF183326),
                        ),
                        velocity: 30.0,
                        blankSpace: 0,
                        numberOfRounds: 1,
                        scrollAxis: Axis.horizontal,
                      ),
                    ),
                  ),
                ],
              ),
            ),
          ),
        ],
      ),
    ),
    ),
  );
}
