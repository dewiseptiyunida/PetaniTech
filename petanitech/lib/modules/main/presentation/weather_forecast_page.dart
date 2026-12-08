// lib/modules/main/presentation/weather_forecast_page.dart
import 'dart:math';
import 'package:flutter/material.dart';
import 'package:intl/intl.dart';
import 'package:petanitech_mobile/utils/weather/weather_service.dart';

class WeatherForecastPage extends StatefulWidget {
  const WeatherForecastPage({Key? key}) : super(key: key);

  @override
  _WeatherForecastPageState createState() => _WeatherForecastPageState();
}

class _WeatherForecastPageState extends State<WeatherForecastPage> {
  List<double>? _predictions;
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
      final p = await WeatherService.getForecast();
      setState(() => _predictions = p);
    } catch (e) {
      setState(() {
        _error = e.toString();
        _predictions = [];
      });
    } finally {
      if (mounted) setState(() => _loading = false);
    }
  }

  /// Rule: Cerah (<1.0), Mendung (1.0..4.99), Hujan (>=5.0)
  Map<String, dynamic> _ruleFor(double mm) {
    if (mm < 1.0) {
      return {
        'icon': Icons.wb_sunny,
        'label': 'Cerah',
        'color': Colors.orange.shade700,
      };
    } else if (mm < 5.0) {
      return {
        'icon': Icons.cloud,
        'label': 'Mendung',
        'color': Colors.blueGrey,
      };
    } else {
      return {
        'icon': Icons.umbrella,
        'label': 'Hujan',
        'color': Colors.blue.shade700,
      };
    }
  }

  Widget _timeOfDayIcon(String label, double mm) {
    final rule = _ruleFor(mm);
    return Column(
      mainAxisSize: MainAxisSize.min,
      children: [
        Container(
          height: 36,
          width: 36,
          decoration: BoxDecoration(
            color: const Color(0xFFEAF5EE),
            borderRadius: BorderRadius.circular(12),
          ),
          child: Icon(rule['icon'], color: rule['color'], size: 19),
        ),
        const SizedBox(height: 6),
        Text(
          label,
          style: const TextStyle(
            fontSize: 11.5,
            color: Color(0xFF5D6F63),
            fontWeight: FontWeight.w500,
          ),
        ),
      ],
    );
  }

  @override
  Widget build(BuildContext context) {
    final today = DateTime.now();
    final dayNumFmt = DateFormat.d('id');
    final preds = _predictions ?? [];
    final todayMm = preds.isNotEmpty ? max(0.0, preds[0]) : 0.0;
    final todayRule = _ruleFor(todayMm);

    return Scaffold(
      backgroundColor: const Color(0xFFF2F8F5),
      appBar: AppBar(
        centerTitle: true,
        title: const Text(
          'Prediksi Cuaca',
          style: TextStyle(
            fontWeight: FontWeight.w800,
            fontSize: 20,
            color: Color(0xFF163A24),
          ),
        ),
        backgroundColor: const Color(0xFFF2F8F5),
        foregroundColor: const Color(0xFF24613B),
        elevation: 0,
        scrolledUnderElevation: 0,
      ),
      body: SafeArea(
        bottom: false,
        child:
            _loading
                ? const Center(
                  child: CircularProgressIndicator(color: Color(0xFF24613B)),
                )
                : (preds.isEmpty)
                ? Center(
                  child: Text(
                    _error ?? 'Tidak ada data prediksi.',
                    style: const TextStyle(color: Color(0xFF5D6F63)),
                  ),
                )
                : SingleChildScrollView(
                  physics: const BouncingScrollPhysics(),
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
                          border: Border.all(color: const Color(0xFFE2ECE6)),
                          boxShadow: [
                            BoxShadow(
                              color: const Color(
                                0xFF163A24,
                              ).withValues(alpha: 0.04),
                              blurRadius: 12,
                              offset: const Offset(0, 4),
                            ),
                          ],
                        ),
                        child: Column(
                          crossAxisAlignment: CrossAxisAlignment.start,
                          children: [
                            Container(
                              padding: const EdgeInsets.symmetric(
                                horizontal: 10,
                                vertical: 4,
                              ),
                              decoration: BoxDecoration(
                                color: const Color(0xFFEBF79C),
                                borderRadius: BorderRadius.circular(999),
                              ),
                              child: const Text(
                                'PRAKIRAAN CUACA',
                                style: TextStyle(
                                  color: Color(0xFF163A24),
                                  fontSize: 10.5,
                                  fontWeight: FontWeight.w700,
                                ),
                              ),
                            ),
                            const SizedBox(height: 10),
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
                                          color: Color(0xFF163A24),
                                          fontWeight: FontWeight.w800,
                                          fontSize: 18,
                                        ),
                                      ),
                                      const SizedBox(height: 4),
                                      Text(
                                        DateFormat.yMMMMd('id').format(today),
                                        style: const TextStyle(
                                          color: Color(0xFF7B8B81),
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
                                          color: const Color(0xFFEAF5EE),
                                          borderRadius: BorderRadius.circular(
                                            999,
                                          ),
                                        ),
                                        child: Text(
                                          todayRule['label'],
                                          style: const TextStyle(
                                            color: Color(0xFF24613B),
                                            fontWeight: FontWeight.w700,
                                            fontSize: 11,
                                          ),
                                        ),
                                      ),
                                    ],
                                  ),
                                ),
                                Container(
                                  width: 40,
                                  height: 40,
                                  decoration: BoxDecoration(
                                    color: const Color(0xFFF4F8F5),
                                    shape: BoxShape.circle,
                                    border: Border.all(
                                      color: const Color(0xFFE2ECE6),
                                    ),
                                  ),
                                  child: Icon(
                                    todayRule['icon'],
                                    color: const Color(0xFF24613B),
                                    size: 21,
                                  ),
                                ),
                              ],
                            ),
                            const SizedBox(height: 18),
                            Row(
                              crossAxisAlignment: CrossAxisAlignment.center,
                              children: [
                                Container(
                                  padding: const EdgeInsets.all(14),
                                  decoration: BoxDecoration(
                                    color: const Color(0xFFEAF5EE),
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
                                        color: Color(0xFF163A24),
                                        fontWeight: FontWeight.w800,
                                        fontSize: 30,
                                        letterSpacing: -0.5,
                                      ),
                                    ),
                                    const Text(
                                      'Curah hujan harian',
                                      style: TextStyle(
                                        color: Color(0xFF5D6F63),
                                        fontSize: 12,
                                      ),
                                    ),
                                  ],
                                ),
                              ],
                            ),
                            const SizedBox(height: 18),
                            Container(
                              height: 1,
                              color: const Color(0xFFEAF0EB),
                            ),
                            const SizedBox(height: 14),
                            Row(
                              mainAxisAlignment: MainAxisAlignment.spaceBetween,
                              children: [
                                _timeOfDayIcon('Pagi', todayMm),
                                _timeOfDayIcon('Siang', todayMm),
                                _timeOfDayIcon('Sore', todayMm),
                                _timeOfDayIcon('Malam', todayMm),
                              ],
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
                              'Tindakan Petani',
                              style: TextStyle(
                                color: Color(0xFF163A24),
                                fontWeight: FontWeight.w800,
                                fontSize: 16,
                              ),
                            ),
                            const SizedBox(height: 12),
                            _actionRow(
                              icon: Icons.wb_sunny_rounded,
                              bgColor: const Color(0xFFFEF6E6),
                              iconColor: const Color(0xFFB7791F),
                              title: 'Cerah',
                              desc: 'Pemberian pestisida atau panen',
                            ),
                            const Divider(height: 18, color: Color(0xFFEDF2EE)),
                            _actionRow(
                              icon: Icons.cloud_rounded,
                              bgColor: const Color(0xFFEAF5EE),
                              iconColor: const Color(0xFF24613B),
                              title: 'Mendung',
                              desc: 'Pantau hama dan kelembapan',
                            ),
                            const Divider(height: 18, color: Color(0xFFEDF2EE)),
                            _actionRow(
                              icon: Icons.umbrella_rounded,
                              bgColor: const Color(0xFFEAF2FE),
                              iconColor: const Color(0xFF2B6CB0),
                              title: 'Hujan',
                              desc: 'Periksa drainase dan penutup tanah',
                            ),
                          ],
                        ),
                      ),

                      const SizedBox(height: 18),

                      const Text(
                        'Prakiraan Harian',
                        style: TextStyle(
                          color: Color(0xFF163A24),
                          fontWeight: FontWeight.w800,
                          fontSize: 16,
                        ),
                      ),
                      const SizedBox(height: 10),

                      // Grid (4 kolom)
                      GridView.builder(
                        shrinkWrap: true,
                        physics: const NeverScrollableScrollPhysics(),
                        itemCount: min(preds.length, 30),
                        gridDelegate:
                            const SliverGridDelegateWithFixedCrossAxisCount(
                              crossAxisCount: 4,
                              crossAxisSpacing: 8,
                              mainAxisSpacing: 8,
                              childAspectRatio: 0.48,
                            ),
                        itemBuilder: (ctx, i) {
                          final raw = preds[i];
                          final mm =
                              raw.isNaN || raw.isInfinite ? 0.0 : max(0.0, raw);
                          final date = today.add(Duration(days: i));
                          final rule = _ruleFor(mm);

                          return Container(
                            decoration: BoxDecoration(
                              color: Colors.white,
                              borderRadius: BorderRadius.circular(20),
                              border: Border.all(
                                color: const Color(0xFFE8EFEA),
                              ),
                              boxShadow: [
                                BoxShadow(
                                  color: const Color(
                                    0xFF163A24,
                                  ).withValues(alpha: 0.035),
                                  blurRadius: 12,
                                  offset: const Offset(0, 4),
                                ),
                              ],
                            ),
                            padding: const EdgeInsets.symmetric(
                              horizontal: 6,
                              vertical: 10,
                            ),
                            child: Column(
                              mainAxisAlignment: MainAxisAlignment.center,
                              children: [
                                Text(
                                  DateFormat.E('id').format(date),
                                  style: const TextStyle(
                                    fontWeight: FontWeight.w700,
                                    fontSize: 12,
                                    color: Color(0xFF163A24),
                                  ),
                                ),
                                const SizedBox(height: 2),
                                Text(
                                  dayNumFmt.format(date),
                                  style: const TextStyle(
                                    fontSize: 13,
                                    color: Color(0xFF5D6F63),
                                    fontWeight: FontWeight.w600,
                                  ),
                                ),
                                const SizedBox(height: 8),
                                Container(
                                  padding: const EdgeInsets.all(7),
                                  decoration: BoxDecoration(
                                    color: const Color(0xFFEAF5EE),
                                    borderRadius: BorderRadius.circular(12),
                                  ),
                                  child: Icon(
                                    rule['icon'],
                                    color: rule['color'],
                                    size: 20,
                                  ),
                                ),
                                const SizedBox(height: 8),
                                Text(
                                  rule['label'],
                                  style: TextStyle(
                                    color: rule['color'],
                                    fontSize: 11,
                                    fontWeight: FontWeight.w600,
                                  ),
                                  maxLines: 1,
                                  overflow: TextOverflow.ellipsis,
                                ),
                                const SizedBox(height: 4),
                                Text(
                                  '${mm.toStringAsFixed(1)} mm',
                                  style: const TextStyle(
                                    fontWeight: FontWeight.w700,
                                    fontSize: 11.5,
                                    color: Color(0xFF163A24),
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
                  color: Color(0xFF163A24),
                  fontWeight: FontWeight.w700,
                  fontSize: 13.5,
                ),
              ),
              const SizedBox(height: 2),
              Text(
                desc,
                style: const TextStyle(
                  color: Color(0xFF5D6F63),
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
