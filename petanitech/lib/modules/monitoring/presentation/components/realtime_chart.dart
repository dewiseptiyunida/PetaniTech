import 'package:flutter/material.dart';
import 'package:syncfusion_flutter_charts/charts.dart';

class RealtimeFarmChart extends StatelessWidget {
  final List<SensorData> temperatureData;
  final List<SensorData> humidityData;
  final List<SensorData> radiationData;
  final double? currentTemp;
  final double? currentHumidity;
  final double? currentRadiation;
  final bool isLoading;

  const RealtimeFarmChart({
    super.key,
    this.temperatureData = const [],
    this.humidityData = const [],
    this.radiationData = const [],
    this.currentTemp,
    this.currentHumidity,
    this.currentRadiation,
    this.isLoading = false,
  });

  @override
  Widget build(BuildContext context) {
    if (isLoading) {
      return const SizedBox(
        height: 260,
        child: Center(child: CircularProgressIndicator()),
      );
    }

    if (temperatureData.isEmpty && humidityData.isEmpty) {
      return const SizedBox(
        height: 220,
        child: Center(
          child: Text(
            'Data grafik cuaca real-time belum tersedia.',
            style: TextStyle(fontSize: 13, color: Colors.black54),
          ),
        ),
      );
    }

    return Column(
      children: [
        const SizedBox(height: 10),
        SizedBox(
          height: 250,
          child: SfCartesianChart(
            plotAreaBorderWidth: 0,
            primaryXAxis: DateTimeAxis(
              intervalType: DateTimeIntervalType.hours,
              axisLine: const AxisLine(width: 0),
              majorGridLines: const MajorGridLines(width: 0),
              labelStyle: const TextStyle(
                fontSize: 10,
                color: Color(0xFF7E9180),
              ),
            ),
            primaryYAxis: NumericAxis(
              labelFormat: '{value}',
              axisLine: const AxisLine(width: 0),
              majorTickLines: const MajorTickLines(size: 0),
              labelStyle: const TextStyle(
                fontSize: 10,
                color: Color(0xFF7E9180),
              ),
            ),
            legend: Legend(
              isVisible: true,
              position: LegendPosition.bottom,
              textStyle: const TextStyle(fontSize: 12, color: Color(0xFF183326)),
            ),
            tooltipBehavior: TooltipBehavior(
              enable: true,
              format: 'point.x : point.y',
            ),
            series: <CartesianSeries<dynamic, dynamic>>[
              LineSeries<SensorData, DateTime>(
                dataSource: temperatureData,
                xValueMapper: (SensorData data, _) => data.time,
                yValueMapper: (SensorData data, _) => data.value,
                name: 'Suhu Udara (\u00B0C)',
                color: const Color(0xFF40916C),
                width: 2.5,
                markerSettings: const MarkerSettings(isVisible: true),
                animationDuration: 500,
              ),
              LineSeries<SensorData, DateTime>(
                dataSource: humidityData,
                xValueMapper: (SensorData data, _) => data.time,
                yValueMapper: (SensorData data, _) => data.value,
                name: 'Kelembapan Udara (%)',
                color: const Color(0xFF5F9E87),
                width: 2.5,
                markerSettings: const MarkerSettings(isVisible: true),
                animationDuration: 500,
              ),
              if (radiationData.isNotEmpty)
                LineSeries<SensorData, DateTime>(
                  dataSource: radiationData,
                  xValueMapper: (SensorData data, _) => data.time,
                  yValueMapper: (SensorData data, _) => data.value,
                  name: 'Radiasi (/10 W/mÂ²)',
                  color: const Color(0xFFB18A36),
                  width: 2.0,
                  markerSettings: const MarkerSettings(isVisible: false),
                  animationDuration: 500,
                ),
            ],
          ),
        ),
        const SizedBox(height: 8),
        Row(
          mainAxisAlignment: MainAxisAlignment.spaceAround,
          children: [
            _ChartStatistic(
              title: 'Suhu Saat Ini',
              value:
                  currentTemp != null
                      ? '${currentTemp!.toStringAsFixed(1)}\u00B0C'
                      : '-',
              color: const Color(0xFF40916C),
            ),
            _ChartStatistic(
              title: 'Kelembapan',
              value:
                  currentHumidity != null
                      ? '${currentHumidity!.toStringAsFixed(0)}%'
                      : '-',
              color: const Color(0xFF5F9E87),
            ),
            _ChartStatistic(
              title: 'Radiasi Cahaya',
              value:
                  currentRadiation != null
                      ? '${currentRadiation!.toStringAsFixed(0)} W/mÂ²'
                      : '-',
              color: const Color(0xFFB18A36),
            ),
          ],
        ),
      ],
    );
  }
}

class SensorData {
  final DateTime time;
  final double value;

  SensorData({required this.time, required this.value});
}

class _ChartStatistic extends StatelessWidget {
  final String title;
  final String value;
  final Color color;

  const _ChartStatistic({
    required this.title,
    required this.value,
    required this.color,
  });

  @override
  Widget build(BuildContext context) {
    return Column(
      children: [
        Text(
          title,
          style: const TextStyle(fontSize: 12, color: Color(0xFF7E9180)),
        ),
        const SizedBox(height: 4),
        Text(
          value,
          style: TextStyle(
            fontSize: 14,
            fontWeight: FontWeight.bold,
            color: color,
          ),
        ),
      ],
    );
  }
}
