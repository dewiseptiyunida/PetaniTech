import 'package:flutter/material.dart';

/// Model deteksi serangga dari ESP32 Smart Trap
class InsectDetectionModel {
  final int id;
  final String deviceId;
  final int sensorCount;
  final double durasiHalanganMs;
  final int blowerSec;
  final int aiPredictionClass; // 0 atau 1
  final String aiStatusLabel; // "Mati Tersedot", "Hama Kabur", "Gangguan Objek"
  final DateTime detectedAt;

  InsectDetectionModel({
    required this.id,
    required this.deviceId,
    required this.sensorCount,
    required this.durasiHalanganMs,
    required this.blowerSec,
    required this.aiPredictionClass,
    required this.aiStatusLabel,
    required this.detectedAt,
  });

  factory InsectDetectionModel.fromJson(Map<String, dynamic> json) {
    return InsectDetectionModel(
      id: (json['id'] as num?)?.toInt() ?? 0,
      deviceId: json['device_id']?.toString() ?? 'esp32_trap_01',
      sensorCount: (json['sensor_count'] as num?)?.toInt() ?? 1,
      durasiHalanganMs: (json['durasi_halangan_ms'] as num?)?.toDouble() ?? 0.0,
      blowerSec: (json['blower_sec'] as num?)?.toInt() ?? 10,
      aiPredictionClass: (json['ai_prediction_class'] as num?)?.toInt() ?? 0,
      aiStatusLabel: json['ai_status_label']?.toString() ?? 'Tidak Diketahui',
      detectedAt: json['detected_at'] != null
          ? DateTime.tryParse(json['detected_at'].toString()) ?? DateTime.now()
          : DateTime.now(),
    );
  }

  bool get isDead => aiPredictionClass == 1;
  bool get isEscaped => aiStatusLabel == 'Hama Kabur';
  bool get isAnomaly => aiStatusLabel == 'Gangguan Objek';

  /// Memeriksa apakah log deteksi ini terjadi pada hari ini (00:00 - 23:59)
  bool get isToday {
    final now = DateTime.now();
    final local = detectedAt.toLocal();
    return local.year == now.year && local.month == now.month && local.day == now.day;
  }

  /// Memeriksa apakah log deteksi ini terjadi pada hari yang sama dengan [other]
  bool isSameDay(DateTime other) {
    final local = detectedAt.toLocal();
    final otherLocal = other.toLocal();
    return local.year == otherLocal.year &&
        local.month == otherLocal.month &&
        local.day == otherLocal.day;
  }

  /// Jumlah hari mundur relatif terhadap hari ini (0 = Hari ini, 1 = Kemarin, 2 = 2 hari lalu)
  int get daysAgo {
    final now = DateTime.now();
    final local = detectedAt.toLocal();
    final dateOnlyNow = DateTime(now.year, now.month, now.day);
    final dateOnlyItem = DateTime(local.year, local.month, local.day);
    return dateOnlyNow.difference(dateOnlyItem).inDays;
  }

  Color get statusColor {
    if (isDead) return const Color(0xFF396F49); // Hijau Tua
    if (isEscaped) return const Color(0xFFE65100); // Oranye
    return const Color(0xFF757575); // Abu-abu
  }

  IconData get statusIcon {
    if (isDead) return Icons.check_circle_rounded;
    if (isEscaped) return Icons.exit_to_app_rounded;
    return Icons.warning_amber_rounded;
  }
}

/// Model agregasi dashboard deteksi serangga & status blower
class InsectDashboardModel {
  final String deviceId;
  final bool hasDevice;
  final List<String> devices;

  // 1. Rekapitulasi HARI INI (Otomatis ter-reset setiap 1 hari / 24 jam)
  final int todaySensorDetected;
  final int todayAiDead;
  final int todayEscaped;
  final int todayAnomaly;
  final double todayEffectiveness;

  // 2. Siklus 30 Hari Aktif (Otomatis ter-reset setiap 30 hari berjalan)
  final int cycleDays;
  final DateTime? cycleStartDate;
  final int cycleSensorDetected;
  final int cycleAiDead;
  final int cycleEscaped;
  final int cycleAnomaly;
  final double cycleEffectiveness;

  // 3. Rekapitulasi KESELURUHAN (ALL-TIME dari seluruh arsip log)
  final int totalSensorDetected;
  final int totalAiDead;
  final int totalEscaped;
  final int totalAnomaly;
  final double effectivenessRate;

  // 4. Status Blower 10 Detik
  final bool isBlowerActive;
  final int blowerRemainingSec;
  final int blowerStandardSec;

  // 5. Tingkat Kerawanan Sawah & Rekomendasi AI
  final String dangerLevel; // "AMAN", "WASPADA", "BAHAYA"
  final String dangerColor;
  final String dangerBadge;
  final String recommendation;

  // 6. Arsip Catatan Log Siklus 30 Hari & Deteksi Terakhir
  final InsectDetectionModel? latestDetection;
  final List<InsectDetectionModel> allDetections;
  final List<InsectDetectionModel> recentDetections; // alias
  final DateTime serverTime;

  InsectDashboardModel({
    required this.deviceId,
    this.hasDevice = true,
    this.devices = const [],
    required this.todaySensorDetected,
    required this.todayAiDead,
    required this.todayEscaped,
    required this.todayAnomaly,
    required this.todayEffectiveness,
    required this.cycleDays,
    this.cycleStartDate,
    required this.cycleSensorDetected,
    required this.cycleAiDead,
    required this.cycleEscaped,
    required this.cycleAnomaly,
    required this.cycleEffectiveness,
    required this.totalSensorDetected,
    required this.totalAiDead,
    required this.totalEscaped,
    required this.totalAnomaly,
    required this.effectivenessRate,
    required this.isBlowerActive,
    required this.blowerRemainingSec,
    required this.blowerStandardSec,
    required this.dangerLevel,
    required this.dangerColor,
    required this.dangerBadge,
    required this.recommendation,
    this.latestDetection,
    required this.allDetections,
    required this.recentDetections,
    required this.serverTime,
  });

  factory InsectDashboardModel.fromJson(Map<String, dynamic> json) {
    // Parsing seluruh riwayat arsip deteksi
    var rawList = json['all_detections'] ?? json['recent_detections'];
    List<InsectDetectionModel> items = [];
    if (rawList is List) {
      items = rawList
          .map((e) => InsectDetectionModel.fromJson(Map<String, dynamic>.from(e)))
          .toList();
    }

    // Perhitungan lokal hari ini sebagai pengaman jika hari berganti saat aplikasi tetap terbuka
    final todayItems = items.where((i) => i.isToday).toList();
    final localTodayCount = todayItems.length;
    final localTodayDead = todayItems.where((i) => i.isDead).length;
    final localTodayEscaped = todayItems.where((i) => i.isEscaped).length;
    final localTodayAnomaly = todayItems.where((i) => i.isAnomaly).length;
    final double localTodayRate = localTodayCount > 0
        ? ((localTodayDead / localTodayCount) * 1000).round() / 10
        : 0.0;

    // Nilai rekap harian dari server (dengan fallback pengaman lokal)
    final int todaySensor = json['today_sensor_detected'] != null
        ? (json['today_sensor_detected'] as num).toInt()
        : localTodayCount;
    final int todayDead = json['today_ai_dead'] != null
        ? (json['today_ai_dead'] as num).toInt()
        : localTodayDead;
    final int todayEsc = json['today_escaped'] != null
        ? (json['today_escaped'] as num).toInt()
        : localTodayEscaped;
    final int todayAnom = json['today_anomaly'] != null
        ? (json['today_anomaly'] as num).toInt()
        : localTodayAnomaly;
    final double todayEff = json['today_effectiveness'] != null
        ? (json['today_effectiveness'] as num).toDouble()
        : localTodayRate;

    // Nilai Siklus 30 Hari Aktif
    final int cDays = (json['cycle_days'] as num?)?.toInt() ?? 30;
    DateTime? cStartDate;
    if (json['cycle_start_date'] != null) {
      cStartDate = DateTime.tryParse(json['cycle_start_date'].toString());
    }
    cStartDate ??= DateTime.now().subtract(const Duration(days: 29));

    final int cSensor = json['cycle_sensor_detected'] != null
        ? (json['cycle_sensor_detected'] as num).toInt()
        : items.length;
    final int cDead = json['cycle_ai_dead'] != null
        ? (json['cycle_ai_dead'] as num).toInt()
        : items.where((i) => i.isDead).length;
    final int cEsc = json['cycle_escaped'] != null
        ? (json['cycle_escaped'] as num).toInt()
        : items.where((i) => i.isEscaped).length;
    final int cAnom = json['cycle_anomaly'] != null
        ? (json['cycle_anomaly'] as num).toInt()
        : items.where((i) => i.isAnomaly).length;
    final double cEff = json['cycle_effectiveness'] != null
        ? (json['cycle_effectiveness'] as num).toDouble()
        : (cSensor > 0 ? ((cDead / cSensor) * 1000).round() / 10 : 0.0);

    // Deteksi Terakhir
    InsectDetectionModel? latest;
    if (json['latest_detection'] != null && json['latest_detection'] is Map) {
      final map = Map<String, dynamic>.from(json['latest_detection']);
      if (map['id'] != null && (map['id'] as num) > 0) {
        latest = InsectDetectionModel.fromJson(map);
      }
    } else if (items.isNotEmpty) {
      latest = items.first;
    }

    final int allSensor = (json['total_sensor_detected'] as num?)?.toInt() ?? items.length;
    final int allDead = (json['total_ai_dead'] as num?)?.toInt() ??
        items.where((i) => i.isDead).length;
    final int allEsc = (json['total_escaped'] as num?)?.toInt() ??
        items.where((i) => i.isEscaped).length;
    final int allAnom = (json['total_anomaly'] as num?)?.toInt() ??
        items.where((i) => i.isAnomaly).length;
    final double allRate = (json['effectiveness_rate'] as num?)?.toDouble() ??
        (allSensor > 0 ? ((allDead / allSensor) * 1000).round() / 10 : 0.0);

    final rawDevices = json['devices'];
    final deviceList =
        rawDevices is List
            ? rawDevices.map((e) => e.toString()).where((e) => e.isNotEmpty).toList()
            : <String>[];

    return InsectDashboardModel(
      deviceId: json['device_id']?.toString() ?? 'esp32_trap_01',
      hasDevice: json['has_device'] != false,
      devices: deviceList,
      todaySensorDetected: todaySensor,
      todayAiDead: todayDead,
      todayEscaped: todayEsc,
      todayAnomaly: todayAnom,
      todayEffectiveness: todayEff,
      cycleDays: cDays,
      cycleStartDate: cStartDate,
      cycleSensorDetected: cSensor,
      cycleAiDead: cDead,
      cycleEscaped: cEsc,
      cycleAnomaly: cAnom,
      cycleEffectiveness: cEff,
      totalSensorDetected: allSensor,
      totalAiDead: allDead,
      totalEscaped: allEsc,
      totalAnomaly: allAnom,
      effectivenessRate: allRate,
      isBlowerActive: json['is_blower_active'] == true,
      blowerRemainingSec: (json['blower_remaining_sec'] as num?)?.toInt() ?? 0,
      blowerStandardSec: (json['blower_standard_sec'] as num?)?.toInt() ?? 10,
      dangerLevel: json['danger_level']?.toString() ?? 'AMAN',
      dangerColor: json['danger_color']?.toString() ?? '#4CAF50',
      dangerBadge: json['danger_badge']?.toString() ?? 'Populasi Rendah',
      recommendation: json['recommendation']?.toString() ??
          'Populasi hama penggerek padi dalam kondisi terkendali. Pertahankan monitoring.',
      latestDetection: latest,
      allDetections: items,
      recentDetections: items,
      serverTime: json['server_time'] != null
          ? DateTime.tryParse(json['server_time'].toString()) ?? DateTime.now()
          : DateTime.now(),
    );
  }

  Color get dangerColorParsed {
    try {
      final hex = dangerColor.replaceAll('#', '');
      if (hex.length == 6) {
        return Color(int.parse('FF$hex', radix: 16));
      }
    } catch (_) {}
    if (dangerLevel == 'BAHAYA') return const Color(0xFFD32F2F);
    if (dangerLevel == 'WASPADA') return const Color(0xFFF57C00);
    return const Color(0xFF388E3C);
  }
}
