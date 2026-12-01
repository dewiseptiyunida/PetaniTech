import 'package:flutter/material.dart';
import 'package:petanitech_mobile/modules/monitoring/presentation/components/realtime_chart.dart';

class MonitoringScreen extends StatefulWidget {
  const MonitoringScreen({super.key});

  @override
  State<MonitoringScreen> createState() => _MonitoringScreenState();
}

class _MonitoringScreenState extends State<MonitoringScreen> {
  @override
  Widget build(BuildContext context) {
    return Scaffold(
      backgroundColor: const Color(0xFFF2F8F5),
      appBar: AppBar(
        backgroundColor: const Color(0xFFF2F8F5),
        foregroundColor: const Color(0xFF163A24),
        surfaceTintColor: const Color(0xFFF2F8F5),
        elevation: 0,
        scrolledUnderElevation: 0,
        title: const Text(
          'Monitoring',
          style: TextStyle(
            color: Color(0xFF163A24),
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
                side: BorderSide(color: Color(0xFFE2ECE6)),
              ),
              child: InkWell(
                customBorder: const CircleBorder(),
                onTap: () {},
                child: const SizedBox(
                  width: 40,
                  height: 40,
                  child: Icon(Icons.refresh, color: Color(0xFF24613B)),
                ),
              ),
            ),
          ),
        ],
      ),
      body: SingleChildScrollView(
        child: Column(
          children: [
            Container(
              margin: const EdgeInsets.fromLTRB(16, 12, 16, 0),
              padding: const EdgeInsets.all(16),
              decoration: BoxDecoration(
                color: Colors.white,
                borderRadius: BorderRadius.circular(24),
                border: Border.all(color: const Color(0xFFE2ECE6)),
                boxShadow: [
                  BoxShadow(
                    color: Colors.black.withValues(alpha: 0.04),
                    blurRadius: 12,
                    offset: const Offset(0, 4),
                  ),
                ],
              ),
              child: Column(children: [RealtimeFarmChart()]),
            ),
            const SizedBox(height: 20),

            Padding(
              padding: EdgeInsets.symmetric(horizontal: 16.0),
              child: GridView.count(
                shrinkWrap: true,
                physics: const NeverScrollableScrollPhysics(),
                crossAxisCount: 2,
                crossAxisSpacing: 16,
                mainAxisSpacing: 16,
                childAspectRatio: 1.5,
                children: [
                  _buildSensorCard(
                    icon: Icons.thermostat,
                    title: 'Temperature',
                    value: '26.5',
                    unit: "°C",
                    trend: Icons.trending_up,
                  ),
                  _buildSensorCard(
                    icon: Icons.water_drop,
                    title: 'Humidity',
                    value: '65',
                    unit: "%",
                    trend: Icons.trending_flat,
                  ),
                  _buildSensorCard(
                    icon: Icons.grass,
                    title: 'Soil Moisture',
                    value: '42',
                    unit: "%",
                    trend: Icons.trending_down,
                  ),
                  _buildSensorCard(
                    icon: Icons.wb_sunny,
                    title: 'Light Intensity',
                    value: '1200',
                    unit: "lux",
                    trend: Icons.trending_up,
                  ),
                  _buildSensorCard(
                    icon: Icons.air,
                    title: 'Wind Speed',
                    value: '8',
                    unit: "km/h",
                    trend: Icons.trending_flat,
                  ),
                  _buildSensorCard(
                    icon: Icons.opacity,
                    title: 'Rainfall',
                    value: '0',
                    unit: "mm",
                    trend: Icons.trending_down,
                  ),
                  _buildSensorCard(
                    icon: Icons.navigation,
                    title: 'Wind Direction',
                    value: 'SE',
                    unit: "",
                    trend: Icons.trending_flat,
                  ),
                  _buildSensorCard(
                    icon: Icons.wb_sunny_outlined,
                    title: 'Solar Radiation',
                    value: '200',
                    unit: "W/m\u00B2",
                    trend: Icons.trending_up,
                  ),
                  _buildSensorCard(
                    icon: Icons.speed,
                    title: 'Pressure',
                    value: '1013',
                    unit: "hPa",
                    trend: Icons.trending_down,
                  ),
                ],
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
    required IconData trend,
  }) {
    return Container(
      decoration: BoxDecoration(
        borderRadius: BorderRadius.circular(20),
        color: Colors.white,
        border: Border.all(color: const Color(0xFFE2ECE6)),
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
            Icon(icon, size: 20, color: Colors.black.withAlpha(150)),
            Text(
              title,
              style: const TextStyle(fontSize: 12, fontWeight: FontWeight.w300),
            ),
            Row(
              mainAxisAlignment: MainAxisAlignment.start,
              crossAxisAlignment: CrossAxisAlignment.end,
              children: [
                Text(
                  value,
                  style: TextStyle(fontSize: 24, fontWeight: FontWeight.w600),
                ),
                const SizedBox(width: 4),
                Text(
                  unit,
                  style: TextStyle(
                    fontSize: 20,
                    fontWeight: FontWeight.w300,
                    color: Colors.grey[400],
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

class ChartData {
  final DateTime time;
  final double value;

  ChartData(this.time, this.value);
}
