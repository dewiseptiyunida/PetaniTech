import 'package:dio/dio.dart';
import 'package:flutter/material.dart';
import 'package:petanitech_mobile/data/models/farm_model.dart';
import 'package:petanitech_mobile/data/repositories/farm_repository.dart';
import 'package:petanitech_mobile/modules/monitoring/presentation/components/realtime_chart.dart';
import 'package:petanitech_mobile/utils/weather/openmeteo/models/weather_model.dart';
import 'package:petanitech_mobile/utils/weather/openmeteo/openmeteo.dart';

class MonitoringScreen extends StatefulWidget {
  const MonitoringScreen({super.key});

  @override
  State<MonitoringScreen> createState() => _MonitoringScreenState();
}

class _MonitoringScreenState extends State<MonitoringScreen> {
  final FarmRepository _farmRepository = FarmRepository();
  final OpenMeteoService _openMeteoService = OpenMeteoService();

  bool _isLoading = true;
  String? _errorMessage;
  List<FarmModel> _farms = [];
  FarmModel? _selectedFarm;
  WeatherModel? _weather;
  int _currentHourIndex = 0;

  @override
  void initState() {
    super.initState();
    _loadFarmsAndWeather();
  }

  Future<void> _loadFarmsAndWeather() async {
    setState(() {
      _isLoading = true;
      _errorMessage = null;
    });

    final farmResult = await _farmRepository.getFarms(limit: 20);
    await farmResult.fold(
      (err) async {
        if (mounted) {
          setState(() {
            _isLoading = false;
            _errorMessage = err;
          });
        }
      },
      (farms) async {
        _farms = farms;
        if (farms.isEmpty) {
          if (mounted) {
            setState(() {
              _selectedFarm = null;
              _weather = null;
              _isLoading = false;
            });
          }
          return;
        }
        _selectedFarm ??= farms.first;
        await _fetchWeatherForSelectedFarm();
      },
    );
  }

  Future<(double, double)?> _resolveFarmCoordinates(FarmModel farm) async {
    final coords = farm.location?.coordinates;
    if (coords != null &&
        coords.isNotEmpty &&
        coords.first.isNotEmpty &&
        coords.first.first.length >= 2) {
      final points = coords.first;
      double sumLon = 0;
      double sumLat = 0;
      for (final pt in points) {
        if (pt.length >= 2) {
          sumLon += pt[0];
          sumLat += pt[1];
        }
      }
      return (sumLat / points.length, sumLon / points.length);
    }

    final address = (farm.address ?? '').trim();
    if (address.isNotEmpty) {
      try {
        final dio = Dio();
        final resp = await dio.get(
          'https://nominatim.openstreetmap.org/search',
          queryParameters: {'format': 'json', 'limit': 1, 'q': address},
          options: Options(headers: {'User-Agent': 'PetaniTech-Mobile/1.0'}),
        );
        if (resp.statusCode == 200 &&
            resp.data is List &&
            (resp.data as List).isNotEmpty) {
          final first = (resp.data as List).first as Map;
          final lat = double.tryParse(first['lat']?.toString() ?? '');
          final lon = double.tryParse(first['lon']?.toString() ?? '');
          if (lat != null && lon != null) {
            return (lat, lon);
          }
        }
      } catch (_) {}
    }

    return null;
  }

  Future<void> _fetchWeatherForSelectedFarm() async {
    final farm = _selectedFarm;
    if (farm == null) return;

    setState(() {
      _isLoading = true;
      _errorMessage = null;
    });

    try {
      final resolved = await _resolveFarmCoordinates(farm);
      if (resolved == null) {
        if (mounted) {
          setState(() {
            _weather = null;
            _isLoading = false;
            _errorMessage =
                'Koordinat lokasi untuk lahan "${farm.name ?? '-'}" belum tersedia.';
          });
        }
        return;
      }

      final weather = await _openMeteoService.getWeather(
        latitude: resolved.$1,
        longitude: resolved.$2,
        parameters: const [
          'temperature_2m',
          'relative_humidity_2m',
          'rain',
          'weather_code',
          'shortwave_radiation',
          'wind_speed_10m',
          'surface_pressure',
        ],
        timezone: 'Asia/Jakarta',
      );

      final nowHourPrefix =
          '${DateTime.now().year.toString().padLeft(4, '0')}-${DateTime.now().month.toString().padLeft(2, '0')}-${DateTime.now().day.toString().padLeft(2, '0')}T${DateTime.now().hour.toString().padLeft(2, '0')}';
      var idx = weather.time.indexWhere((t) => t.startsWith(nowHourPrefix));
      if (idx < 0) idx = 0;

      if (mounted) {
        setState(() {
          _weather = weather;
          _currentHourIndex = idx;
          _isLoading = false;
        });
      }
    } catch (e) {
      if (mounted) {
        setState(() {
          _isLoading = false;
          _errorMessage = 'Gagal mengambil data cuaca Open-Meteo: $e';
        });
      }
    }
  }

  List<SensorData> _buildSeries(List<double> values) {
    final w = _weather;
    if (w == null || values.isEmpty || w.time.isEmpty) return [];
    final start = _currentHourIndex;
    final end = (start + 12).clamp(0, w.time.length).clamp(0, values.length);
    final result = <SensorData>[];
    for (int i = start; i < end; i++) {
      final dt = DateTime.tryParse(w.time[i]);
      if (dt != null) {
        result.add(SensorData(time: dt, value: values[i]));
      }
    }
    return result;
  }

  List<SensorData> _buildIntSeries(List<int> values) {
    return _buildSeries(values.map((e) => e.toDouble()).toList());
  }

  String _valAt(List<double> values, int decimals) {
    if (_weather == null || _currentHourIndex >= values.length) return '-';
    return values[_currentHourIndex].toStringAsFixed(decimals);
  }

  String _intAt(List<int> values) {
    if (_weather == null || _currentHourIndex >= values.length) return '-';
    return values[_currentHourIndex].toString();
  }

  @override
  Widget build(BuildContext context) {
    final tempSeries = _weather != null ? _buildSeries(_weather!.temperature2m) : <SensorData>[];
    final humSeries = _weather != null ? _buildIntSeries(_weather!.relativeHumidity2m) : <SensorData>[];
    final radSeries =
        _weather != null
            ? _buildSeries(
              _weather!.shortwaveRadiation.map((v) => v / 10.0).toList(),
            )
            : <SensorData>[];

    final currentTemp =
        _weather != null && _currentHourIndex < _weather!.temperature2m.length
            ? _weather!.temperature2m[_currentHourIndex]
            : null;
    final currentHum =
        _weather != null &&
                _currentHourIndex < _weather!.relativeHumidity2m.length
            ? _weather!.relativeHumidity2m[_currentHourIndex].toDouble()
            : null;
    final currentRad =
        _weather != null &&
                _currentHourIndex < _weather!.shortwaveRadiation.length
            ? _weather!.shortwaveRadiation[_currentHourIndex]
            : null;

    return Scaffold(
      backgroundColor: const Color(0xFFFAF9F6),
      appBar: AppBar(
        backgroundColor: const Color(0xFFFAF9F6),
        foregroundColor: const Color(0xFF183326),
        surfaceTintColor: const Color(0xFFFAF9F6),
        elevation: 0,
        scrolledUnderElevation: 0,
        title: const Text(
          'Monitoring Lahan',
          style: TextStyle(
            color: Color(0xFF183326),
            fontWeight: FontWeight.w800,
          ),
        ),
        centerTitle: false,
        actions: [
          Padding(
            padding: const EdgeInsets.only(right: 16),
            child: Material(
              color: Colors.white,
              shape: const CircleBorder(
                side: BorderSide(color: Color(0xFFDDE8E0)),
              ),
              child: InkWell(
                customBorder: const CircleBorder(),
                onTap: _loadFarmsAndWeather,
                child: const SizedBox(
                  width: 40,
                  height: 40,
                  child: Icon(Icons.refresh, color: Color(0xFF40916C)),
                ),
              ),
            ),
          ),
        ],
      ),
      body: SingleChildScrollView(
        physics: const BouncingScrollPhysics(),
        child: Column(
          children: [
            if (_farms.isNotEmpty)
              Container(
                margin: const EdgeInsets.fromLTRB(16, 12, 16, 0),
                padding: const EdgeInsets.symmetric(horizontal: 14, vertical: 6),
                decoration: BoxDecoration(
                  color: Colors.white,
                  borderRadius: BorderRadius.circular(22),
                  border: Border.all(color: const Color(0xFFDDE8E0)),
                  boxShadow: [
                    BoxShadow(
                      color: Colors.black.withValues(alpha: 0.04),
                      blurRadius: 12,
                      offset: const Offset(0, 4),
                    ),
                  ],
                ),
                child: DropdownButtonHideUnderline(
                  child: DropdownButton<FarmModel>(
                    isExpanded: true,
                    value: _selectedFarm,
                    icon: const Icon(
                      Icons.keyboard_arrow_down_rounded,
                      color: Color(0xFF40916C),
                    ),
                    items:
                        _farms
                            .map(
                              (f) => DropdownMenuItem(
                                value: f,
                                child: Text(
                                  '${f.name ?? 'Lahan'} (${f.address ?? '-'})',
                                  overflow: TextOverflow.ellipsis,
                                  style: const TextStyle(
                                    color: Color(0xFF183326),
                                    fontWeight: FontWeight.w600,
                                    fontSize: 14,
                                  ),
                                ),
                              ),
                            )
                            .toList(),
                    onChanged: (farm) {
                      if (farm != null) {
                        setState(() => _selectedFarm = farm);
                        _fetchWeatherForSelectedFarm();
                      }
                    },
                  ),
                ),
              ),
            if (_errorMessage != null)
              Container(
                width: double.infinity,
                margin: const EdgeInsets.fromLTRB(16, 12, 16, 0),
                padding: const EdgeInsets.all(12),
                decoration: BoxDecoration(
                  color: Colors.orange.shade50,
                  borderRadius: BorderRadius.circular(22),
                  border: Border.all(color: Colors.orange.shade200),
                ),
                child: Text(
                  _errorMessage!,
                  style: TextStyle(fontSize: 12, color: Colors.orange.shade900),
                ),
              ),
            Container(
              margin: const EdgeInsets.fromLTRB(16, 12, 16, 0),
              padding: const EdgeInsets.all(16.0),
              decoration: BoxDecoration(
                color: Colors.white,
                borderRadius: BorderRadius.circular(24),
                border: Border.all(color: const Color(0xFFDDE8E0)),
                boxShadow: [
                  BoxShadow(
                    color: Colors.black.withValues(alpha: 0.04),
                    blurRadius: 12,
                    offset: const Offset(0, 4),
                  ),
                ],
              ),
              child: RealtimeFarmChart(
                temperatureData: tempSeries,
                humidityData: humSeries,
                radiationData: radSeries,
                currentTemp: currentTemp,
                currentHumidity: currentHum,
                currentRadiation: currentRad,
                isLoading: _isLoading,
              ),
            ),
            const SizedBox(height: 16),
            Padding(
              padding: const EdgeInsets.symmetric(horizontal: 16.0),
              child: GridView.count(
                shrinkWrap: true,
                physics: const NeverScrollableScrollPhysics(),
                crossAxisCount: 2,
                crossAxisSpacing: 16,
                mainAxisSpacing: 16,
                childAspectRatio: 1.45,
                children: [
                  _buildSensorCard(
                    icon: Icons.thermostat,
                    title: 'Suhu Udara (Open-Meteo)',
                    value: _weather != null ? _valAt(_weather!.temperature2m, 1) : '-',
                    unit: 'Ã‚\u00B0C',
                  ),
                  _buildSensorCard(
                    icon: Icons.water_drop,
                    title: 'Kelembapan Udara',
                    value: _weather != null ? _intAt(_weather!.relativeHumidity2m) : '-',
                    unit: '%',
                  ),
                  _buildSensorCard(
                    icon: Icons.wb_sunny_outlined,
                    title: 'Radiasi Cahaya',
                    value: _weather != null ? _valAt(_weather!.shortwaveRadiation, 0) : '-',
                    unit: 'W/mÃ‚Â²',
                  ),
                  _buildSensorCard(
                    icon: Icons.air,
                    title: 'Kecepatan Angin',
                    value: _weather != null ? _valAt(_weather!.windSpeed10m, 1) : '-',
                    unit: 'km/h',
                  ),
                  _buildSensorCard(
                    icon: Icons.opacity,
                    title: 'Curah Hujan',
                    value: _weather != null ? _valAt(_weather!.rain, 1) : '-',
                    unit: 'mm',
                  ),
                  _buildSensorCard(
                    icon: Icons.speed,
                    title: 'Tekanan Udara',
                    value: _weather != null ? _valAt(_weather!.surfacePressure, 0) : '-',
                    unit: 'hPa',
                  ),
                ],
              ),
            ),
            const SizedBox(height: 16),
            // Parameter fisik tanah yang belum memiliki perangkat IoT fisik
            Padding(
              padding: const EdgeInsets.symmetric(horizontal: 16.0),
              child: Container(
                width: double.infinity,
                padding: const EdgeInsets.all(16),
                decoration: BoxDecoration(
                  color: Colors.white,
                  borderRadius: BorderRadius.circular(22),
                  border: Border.all(color: const Color(0xFFDDE8E0)),
                  boxShadow: [
                    BoxShadow(
                      color: Colors.black.withValues(alpha: 0.04),
                      blurRadius: 12,
                      offset: const Offset(0, 4),
                    ),
                  ],
                ),
                child: Row(
                  children: [
                    Container(
                      padding: const EdgeInsets.all(10),
                      decoration: BoxDecoration(
                        color: const Color(0xFFEAF4EE),
                        borderRadius: BorderRadius.circular(12),
                      ),
                      child: const Icon(Icons.grass, color: Color(0xFF40916C)),
                    ),
                    const SizedBox(width: 12),
                    const Expanded(
                      child: Column(
                        crossAxisAlignment: CrossAxisAlignment.start,
                        children: [
                          Text(
                            'Sensor Kelembapan & Kondisi Tanah',
                            style: TextStyle(
                              fontSize: 13,
                              fontWeight: FontWeight.w700,
                              color: Color(0xFF183326),
                            ),
                          ),
                          SizedBox(height: 4),
                          Text(
                            'Belum ada sensor tanah terhubung',
                            style: TextStyle(
                              fontSize: 12,
                              color: Color(0xFF64746A),
                            ),
                          ),
                        ],
                      ),
                    ),
                  ],
                ),
              ),
            ),
            const SizedBox(height: 116),
          ],
        ),
      ),
    );
  }

  Widget _buildSensorCard({
    required IconData icon,
    required String title,
    required String value,
    required String unit,
  }) {
    return Container(
      decoration: BoxDecoration(
        borderRadius: BorderRadius.circular(22),
        color: Colors.white,
        border: Border.all(color: const Color(0xFFDDE8E0)),
        boxShadow: [
          BoxShadow(
            color: Colors.black.withValues(alpha: 0.04),
            blurRadius: 12,
            offset: const Offset(0, 4),
          ),
        ],
      ),
      child: Padding(
        padding: const EdgeInsets.all(16.0),
        child: Column(
          mainAxisAlignment: MainAxisAlignment.spaceEvenly,
          crossAxisAlignment: CrossAxisAlignment.start,
          children: [
            Icon(icon, size: 20, color: const Color(0xFF40916C)),
            Text(
              title,
              maxLines: 1,
              overflow: TextOverflow.ellipsis,
              style: const TextStyle(
                fontSize: 12,
                fontWeight: FontWeight.w400,
                color: Color(0xFF64746A),
              ),
            ),
            Row(
              mainAxisAlignment: MainAxisAlignment.start,
              crossAxisAlignment: CrossAxisAlignment.end,
              children: [
                Text(
                  value,
                  style: const TextStyle(
                    fontSize: 22,
                    fontWeight: FontWeight.w700,
                    color: Color(0xFF183326),
                  ),
                ),
                const SizedBox(width: 4),
                Text(
                  unit,
                  style: const TextStyle(
                    fontSize: 15,
                    fontWeight: FontWeight.w400,
                    color: Color(0xFF7E9180),
                  ),
                ),
              ],
            ),
          ],
        ),
      ),
    );
  }
}