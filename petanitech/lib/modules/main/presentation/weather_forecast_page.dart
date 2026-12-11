// lib/modules/main/presentation/weather_forecast_page.dart
import 'dart:math';
import 'package:flutter/material.dart';
import 'package:intl/intl.dart';
import 'package:petanitech_mobile/utils/weather/weather_service.dart';

class WeatherForecastPage extends StatefulWidget {
  const WeatherForecastPage({super.key});

  @override
  State<WeatherForecastPage> createState() => _WeatherForecastPageState();
}

class _WeatherForecastPageState extends State<WeatherForecastPage> {
  WeatherForecastResult? _forecast;
  bool _loading = true;
  String? _error;

  @override
  void initState() {
    super.initState();
    _load();
  }

  Future<void> _load() async {
    setState(() {
      _loading = true;
      _error = null;
    });
    try {
      final result = await WeatherService.getDetailedForecast(days: 16);
      if (mounted) {
        setState(() => _forecast = result);
      }
    } catch (e) {
      if (mounted) {
        setState(() {
          _error = 'Gagal memuat prakiraan cuaca: $e';
          _forecast = null;
        });
      }
    } finally {
      if (mounted) setState(() => _loading = false);
    }
  }

  Map<String, dynamic> _ruleFor(double mm, {int? wmoCode}) {
    if (wmoCode != null) {
      if (wmoCode >= 95) {
        return {
          'icon': Icons.thunderstorm_rounded,
          'label': 'Badai Petir',
          'color': Colors.indigo.shade700,
        };
      }
      if (wmoCode >= 61 && wmoCode <= 82) {
        return {
          'icon': Icons.umbrella_rounded,
          'label': mm >= 5.0 ? 'Hujan Lebat' : 'Hujan',
          'color': Colors.blue.shade700,
        };
      }
      if (wmoCode >= 51 && wmoCode <= 57) {
        return {
          'icon': Icons.grain_rounded,
          'label': 'Gerimis',
          'color': Colors.blue.shade500,
        };
      }
      if (wmoCode == 2 || wmoCode == 3 || wmoCode == 45 || wmoCode == 48) {
        return {
          'icon': Icons.cloud_rounded,
          'label': 'Mendung',
          'color': Colors.blueGrey.shade600,
        };
      }
      if (wmoCode == 0 || wmoCode == 1) {
        if (mm >= 5.0) {
          return {
            'icon': Icons.umbrella_rounded,
            'label': 'Hujan',
            'color': Colors.blue.shade700,
          };
        }
        return {
          'icon': Icons.wb_sunny_rounded,
          'label': 'Cerah',
          'color': Colors.orange.shade700,
        };
      }
    }

    if (mm < 1.0) {
      return {
        'icon': Icons.wb_sunny_rounded,
        'label': 'Cerah',
        'color': Colors.orange.shade700,
      };
    } else if (mm < 5.0) {
      return {
        'icon': Icons.cloud_rounded,
        'label': 'Mendung',
        'color': Colors.blueGrey.shade600,
      };
    } else {
      return {
        'icon': Icons.umbrella_rounded,
        'label': 'Hujan',
        'color': Colors.blue.shade700,
      };
    }
  }

  String _todayAdvice(DailyWeatherForecast? today) {
    if (today == null) return 'Pantau kondisi lahan secara berkala.';
    if (today.precipitationMm >= 5.0 || today.precipitationProbability >= 70) {
      return 'Perkiraan turun hujan cukup lebat hari ini. Sebaiknya periksa saluran air lahan agar tidak tergenang dan tunda penyemprotan pupuk daun atau pestisida.';
    }
    if (today.precipitationMm >= 1.0 || today.precipitationProbability >= 40) {
      return 'Cuaca cenderung berawan hingga gerimis ringan. Cukup baik untuk pemupukan susulan, namun tetap pantau kelembapan daun dan hama.';
    }
    return 'Cuaca cerah (${today.tempMin.toStringAsFixed(0)}Ã‚\u00B0Ã¢â‚¬â€œ${today.tempMax.toStringAsFixed(0)}Ã‚\u00B0C). Sangat baik untuk penyemprotan tanaman, penyiangan, dan panen.';
  }

  Widget _metricChip(IconData icon, String label) {
    return Container(
      padding: const EdgeInsets.symmetric(horizontal: 10, vertical: 6),
      decoration: BoxDecoration(
        color: const Color(0xFFF2FBF5),
        borderRadius: BorderRadius.circular(12),
        border: Border.all(color: const Color(0xFFDDE8E0)),
      ),
      child: Row(
        mainAxisSize: MainAxisSize.min,
        children: [
          Icon(icon, size: 15, color: const Color(0xFF40916C)),
          const SizedBox(width: 5),
          Text(
            label,
            style: const TextStyle(
              fontSize: 11.5,
              fontWeight: FontWeight.w600,
              color: Color(0xFF183326),
            ),
          ),
        ],
      ),
    );
  }

  @override
  Widget build(BuildContext context) {
    final today = DateTime.now();
    final dayNumFmt = DateFormat.d('id');
    final daily = _forecast?.daily ?? [];
    final todayForecast = daily.isNotEmpty ? daily.first : null;
    final todayMm = max(0.0, todayForecast?.precipitationMm ?? 0.0);
    final todayRule = _ruleFor(todayMm, wmoCode: todayForecast?.weatherCode);

    return Scaffold(
      backgroundColor: const Color(0xFFFAF9F6),
      appBar: AppBar(
        centerTitle: true,
        title: const Text(
          'Prediksi Cuaca',
          style: TextStyle(
            fontWeight: FontWeight.w800,
            fontSize: 20,
            color: Color(0xFF183326),
          ),
        ),
        backgroundColor: const Color(0xFFFAF9F6),
        foregroundColor: const Color(0xFF40916C),
        elevation: 0,
        scrolledUnderElevation: 0,
        actions: [
          IconButton(
            onPressed: _loading ? null : _load,
            tooltip: 'Segarkan cuaca',
            icon: const Icon(Icons.refresh_rounded),
          ),
        ],
      ),
      body: SafeArea(
        bottom: false,
        child:
            _loading
                ? const Center(
                  child: Column(
                    mainAxisSize: MainAxisSize.min,
                    children: [
                      CircularProgressIndicator(color: Color(0xFF40916C)),
                      SizedBox(height: 12),
                      Text(
                        'Memuat prakiraan cuaca real-time...',
                        style: TextStyle(color: Color(0xFF64746A), fontSize: 13),
                      ),
                    ],
                  ),
                )
                : (_forecast == null || daily.isEmpty)
                ? Center(
                  child: Padding(
                    padding: const EdgeInsets.all(24),
                    child: Column(
                      mainAxisSize: MainAxisSize.min,
                      children: [
                        const Icon(
                          Icons.cloud_off_rounded,
                          size: 48,
                          color: Color(0xFF7E9180),
                        ),
                        const SizedBox(height: 12),
                        Text(
                          _error ?? 'Tidak ada data prediksi cuaca.',
                          textAlign: TextAlign.center,
                          style: const TextStyle(color: Color(0xFF64746A)),
                        ),
                        const SizedBox(height: 14),
                        ElevatedButton.icon(
                          onPressed: _load,
                          style: ElevatedButton.styleFrom(
                            backgroundColor: const Color(0xFF40916C),
                            foregroundColor: Colors.white,
                          ),
                          icon: const Icon(Icons.refresh_rounded, size: 18),
                          label: const Text('Coba Lagi'),
                        ),
                      ],
                    ),
                  ),
                )
                : RefreshIndicator(
                  color: const Color(0xFF40916C),
                  onRefresh: _load,
                  child: SingleChildScrollView(
                    physics: const AlwaysScrollableScrollPhysics(
                      parent: BouncingScrollPhysics(),
                    ),
                    padding: const EdgeInsets.symmetric(horizontal: 16),
                    child: Column(
                      crossAxisAlignment: CrossAxisAlignment.stretch,
                      children: [
                        const SizedBox(height: 8),
                        // Kartu Cuaca Utama
                        Container(
                          padding: const EdgeInsets.all(20),
                          decoration: BoxDecoration(
                            color: Colors.white,
                            borderRadius: BorderRadius.circular(24),
                            border: Border.all(color: const Color(0xFFDDE8E0)),
                            boxShadow: [
                              BoxShadow(
                                color: const Color(
                                  0xFF183326,
                                ).withValues(alpha: 0.04),
                                blurRadius: 12,
                                offset: const Offset(0, 4),
                              ),
                            ],
                          ),
                          child: Column(
                            crossAxisAlignment: CrossAxisAlignment.start,
                            children: [
                              Row(
                                mainAxisAlignment: MainAxisAlignment.spaceBetween,
                                children: [
                                  Container(
                                    padding: const EdgeInsets.symmetric(
                                      horizontal: 10,
                                      vertical: 4,
                                    ),
                                    decoration: BoxDecoration(
                                      color: const Color(0xFFEAF4EE),
                                      borderRadius: BorderRadius.circular(999),
                                    ),
                                    child: const Text(
                                      'CUACA LAHAN SAAT INI',
                                      style: TextStyle(
                                        color: Color(0xFF40916C),
                                        fontSize: 10.5,
                                        fontWeight: FontWeight.w700,
                                      ),
                                    ),
                                  ),
                                  Flexible(
                                    child: Row(
                                      mainAxisSize: MainAxisSize.min,
                                      children: [
                                        const Icon(
                                          Icons.location_on_rounded,
                                          size: 14,
                                          color: Color(0xFF40916C),
                                        ),
                                        const SizedBox(width: 4),
                                        Flexible(
                                          child: Text(
                                            _forecast!.locationName,
                                            overflow: TextOverflow.ellipsis,
                                            style: const TextStyle(
                                              fontSize: 12,
                                              fontWeight: FontWeight.w600,
                                              color: Color(0xFF64746A),
                                            ),
                                          ),
                                        ),
                                      ],
                                    ),
                                  ),
                                ],
                              ),
                              const SizedBox(height: 12),
                              Row(
                                crossAxisAlignment: CrossAxisAlignment.start,
                                children: [
                                  Expanded(
                                    child: Column(
                                      crossAxisAlignment:
                                          CrossAxisAlignment.start,
                                      children: [
                                        const Text(
                                          'Cuaca Hari Ini',
                                          style: TextStyle(
                                            color: Color(0xFF183326),
                                            fontWeight: FontWeight.w800,
                                            fontSize: 18,
                                          ),
                                        ),
                                        const SizedBox(height: 4),
                                        Text(
                                          DateFormat.yMMMMd('id').format(today),
                                          style: const TextStyle(
                                            color: Color(0xFF7E9180),
                                            fontSize: 12.5,
                                          ),
                                        ),
                                        const SizedBox(height: 7),
                                        Container(
                                          padding: const EdgeInsets.symmetric(
                                            horizontal: 10,
                                            vertical: 4,
                                          ),
                                          decoration: BoxDecoration(
                                            color: const Color(0xFFEAF4EE),
                                            borderRadius: BorderRadius.circular(
                                              999,
                                            ),
                                          ),
                                          child: Text(
                                            todayRule['label'],
                                            style: const TextStyle(
                                              color: Color(0xFF40916C),
                                              fontWeight: FontWeight.w700,
                                              fontSize: 11,
                                            ),
                                          ),
                                        ),
                                      ],
                                    ),
                                  ),
                                  Column(
                                    crossAxisAlignment: CrossAxisAlignment.end,
                                    children: [
                                      Text(
                                        '${_forecast!.currentTemp.toStringAsFixed(1)}Ã‚\u00B0C',
                                        style: const TextStyle(
                                          fontSize: 28,
                                          fontWeight: FontWeight.w800,
                                          color: Color(0xFF183326),
                                        ),
                                      ),
                                      if (todayForecast != null)
                                        Text(
                                          '${todayForecast.tempMin.toStringAsFixed(0)}Ã‚\u00B0 / ${todayForecast.tempMax.toStringAsFixed(0)}Ã‚\u00B0C',
                                          style: const TextStyle(
                                            fontSize: 11.5,
                                            color: Color(0xFF64746A),
                                            fontWeight: FontWeight.w600,
                                          ),
                                        ),
                                    ],
                                  ),
                                ],
                              ),
                              const SizedBox(height: 16),
                              Row(
                                crossAxisAlignment: CrossAxisAlignment.center,
                                children: [
                                  Container(
                                    padding: const EdgeInsets.all(14),
                                    decoration: BoxDecoration(
                                      color: const Color(0xFFEAF4EE),
                                      borderRadius: BorderRadius.circular(18),
                                    ),
                                    child: Icon(
                                      todayRule['icon'],
                                      size: 36,
                                      color: todayRule['color'],
                                    ),
                                  ),
                                  const SizedBox(width: 16),
                                  Column(
                                    crossAxisAlignment: CrossAxisAlignment.start,
                                    children: [
                                      Text(
                                        '${todayMm.toStringAsFixed(1)} mm',
                                        style: const TextStyle(
                                          color: Color(0xFF183326),
                                          fontWeight: FontWeight.w800,
                                          fontSize: 28,
                                          letterSpacing: -0.5,
                                        ),
                                      ),
                                      Text(
                                        'Perkiraan Hujan \u2022 Peluang ${todayForecast?.precipitationProbability ?? 0}%',
                                        style: const TextStyle(
                                          color: Color(0xFF64746A),
                                          fontSize: 12,
                                        ),
                                      ),
                                    ],
                                  ),
                                ],
                              ),
                              const SizedBox(height: 16),
                              Wrap(
                                spacing: 8,
                                runSpacing: 8,
                                children: [
                                  _metricChip(
                                    Icons.water_drop_outlined,
                                    'Kelembapan ${_forecast!.currentHumidity.toStringAsFixed(0)}%',
                                  ),
                                  _metricChip(
                                    Icons.air_rounded,
                                    'Angin ${_forecast!.currentWindKmh.toStringAsFixed(1)} km/j',
                                  ),
                                ],
                              ),
                              const SizedBox(height: 14),
                              Container(
                                width: double.infinity,
                                padding: const EdgeInsets.all(12),
                                decoration: BoxDecoration(
                                  color: const Color(0xFFEAF4EE),
                                  borderRadius: BorderRadius.circular(14),
                                ),
                                child: Row(
                                  crossAxisAlignment: CrossAxisAlignment.start,
                                  children: [
                                    const Icon(
                                      Icons.eco_rounded,
                                      size: 18,
                                      color: Color(0xFF40916C),
                                    ),
                                    const SizedBox(width: 8),
                                    Expanded(
                                      child: Text(
                                        _todayAdvice(todayForecast),
                                        style: const TextStyle(
                                          fontSize: 12,
                                          height: 1.4,
                                          color: Color(0xFF183326),
                                          fontWeight: FontWeight.w600,
                                        ),
                                      ),
                                    ),
                                  ],
                                ),
                              ),
                            ],
                          ),
                        ),

                        const SizedBox(height: 16),

                        // Kartu Tindakan Petani
                        Container(
                          padding: const EdgeInsets.all(18),
                          decoration: BoxDecoration(
                            color: Colors.white,
                            borderRadius: BorderRadius.circular(24),
                            border: Border.all(color: const Color(0xFFE8EFEA)),
                            boxShadow: [
                              BoxShadow(
                                color: Colors.black.withValues(alpha: 0.04),
                                blurRadius: 12,
                                offset: const Offset(0, 4),
                              ),
                            ],
                          ),
                          child: Column(
                            crossAxisAlignment: CrossAxisAlignment.start,
                            children: [
                              const Text(
                                'Panduan Tindakan Petani',
                                style: TextStyle(
                                  color: Color(0xFF183326),
                                  fontWeight: FontWeight.w800,
                                  fontSize: 16,
                                ),
                              ),
                              const SizedBox(height: 12),
                              _actionRow(
                                icon: Icons.wb_sunny_rounded,
                                bgColor: const Color(0xFFFEF6E6),
                                iconColor: const Color(0xFFB7791F),
                                title: 'Cerah / Tidak Hujan',
                                desc: 'Cocok untuk menyemprot hama, menyiangi rumput, menjemur, atau panen',
                              ),
                              const Divider(height: 18, color: Color(0xFFEDF2EE)),
                              _actionRow(
                                icon: Icons.cloud_rounded,
                                bgColor: const Color(0xFFEAF4EE),
                                iconColor: const Color(0xFF40916C),
                                title: 'Berawan / Gerimis Ringan',
                                desc: 'Baik untuk memupuk tanaman, tetap pantau hama dan kelembapan daun',
                              ),
                              const Divider(height: 18, color: Color(0xFFEDF2EE)),
                              _actionRow(
                                icon: Icons.umbrella_rounded,
                                bgColor: const Color(0xFFEAF2FE),
                                iconColor: const Color(0xFF2B6CB0),
                                title: 'Hujan Sedang hingga Lebat',
                                desc: 'Tunda penyemprotan, bersihkan saluran air lahan, dan lindungi tanaman muda',
                              ),
                            ],
                          ),
                        ),

                        const SizedBox(height: 18),

                        Text(
                          'Prakiraan ${daily.length} Hari Ke Depan',
                          style: const TextStyle(
                            color: Color(0xFF183326),
                            fontWeight: FontWeight.w800,
                            fontSize: 16,
                          ),
                        ),
                        const SizedBox(height: 10),

                        // Grid (4 kolom)
                        GridView.builder(
                          shrinkWrap: true,
                          physics: const NeverScrollableScrollPhysics(),
                          itemCount: daily.length,
                          gridDelegate:
                              const SliverGridDelegateWithFixedCrossAxisCount(
                                crossAxisCount: 4,
                                crossAxisSpacing: 8,
                                mainAxisSpacing: 8,
                                childAspectRatio: 0.50,
                              ),
                          itemBuilder: (ctx, i) {
                            final item = daily[i];
                            final mm = max(0.0, item.precipitationMm);
                            final rule = _ruleFor(mm, wmoCode: item.weatherCode);

                            return Container(
                              decoration: BoxDecoration(
                                color: Colors.white,
                                borderRadius: BorderRadius.circular(22),
                                border: Border.all(
                                  color: i == 0
                                      ? const Color(0xFF40916C)
                                      : const Color(0xFFE8EFEA),
                                  width: i == 0 ? 1.5 : 1,
                                ),
                                boxShadow: [
                                  BoxShadow(
                                    color: const Color(
                                      0xFF183326,
                                    ).withValues(alpha: 0.035),
                                    blurRadius: 12,
                                    offset: const Offset(0, 4),
                                  ),
                                ],
                              ),
                              padding: const EdgeInsets.symmetric(
                                horizontal: 6,
                                vertical: 9,
                              ),
                              child: Column(
                                mainAxisAlignment: MainAxisAlignment.center,
                                children: [
                                  Text(
                                    i == 0 ? 'Hari Ini' : DateFormat.E('id').format(item.date),
                                    style: const TextStyle(
                                      fontWeight: FontWeight.w700,
                                      fontSize: 11,
                                      color: Color(0xFF183326),
                                    ),
                                  ),
                                  const SizedBox(height: 2),
                                  Text(
                                    dayNumFmt.format(item.date),
                                    style: const TextStyle(
                                      fontSize: 12.5,
                                      color: Color(0xFF64746A),
                                      fontWeight: FontWeight.w600,
                                    ),
                                  ),
                                  const SizedBox(height: 6),
                                  Container(
                                    padding: const EdgeInsets.all(6),
                                    decoration: BoxDecoration(
                                      color: const Color(0xFFEAF4EE),
                                      borderRadius: BorderRadius.circular(12),
                                    ),
                                    child: Icon(
                                      rule['icon'],
                                      color: rule['color'],
                                      size: 19,
                                    ),
                                  ),
                                  const SizedBox(height: 6),
                                  Text(
                                    rule['label'],
                                    style: TextStyle(
                                      color: rule['color'],
                                      fontSize: 10.5,
                                      fontWeight: FontWeight.w600,
                                    ),
                                    maxLines: 1,
                                    overflow: TextOverflow.ellipsis,
                                  ),
                                  const SizedBox(height: 3),
                                  Text(
                                    '${mm.toStringAsFixed(1)} mm',
                                    style: const TextStyle(
                                      fontWeight: FontWeight.w700,
                                      fontSize: 11,
                                      color: Color(0xFF183326),
                                    ),
                                  ),
                                  Text(
                                    '${item.tempMin.toStringAsFixed(0)}Ã‚\u00B0-${item.tempMax.toStringAsFixed(0)}Ã‚\u00B0',
                                    style: const TextStyle(
                                      fontSize: 10,
                                      color: Color(0xFF7E9180),
                                    ),
                                  ),
                                ],
                              ),
                            );
                          },
                        ),

                        const SizedBox(height: 110),
                      ],
                    ),
                  ),
                ),
      ),
    );
  }

  Widget _actionRow({
    required IconData icon,
    required Color bgColor,
    required Color iconColor,
    required String title,
    required String desc,
  }) {
    return Row(
      children: [
        Container(
          padding: const EdgeInsets.all(9),
          decoration: BoxDecoration(
            color: bgColor,
            borderRadius: BorderRadius.circular(12),
          ),
          child: Icon(icon, color: iconColor, size: 18),
        ),
        const SizedBox(width: 12),
        Expanded(
          child: Column(
            crossAxisAlignment: CrossAxisAlignment.start,
            children: [
              Text(
                title,
                style: const TextStyle(
                  color: Color(0xFF183326),
                  fontWeight: FontWeight.w700,
                  fontSize: 13.5,
                ),
              ),
              const SizedBox(height: 2),
              Text(
                desc,
                style: const TextStyle(
                  color: Color(0xFF64746A),
                  fontSize: 12.5,
                ),
              ),
            ],
          ),
        ),
      ],
    );
  }
}