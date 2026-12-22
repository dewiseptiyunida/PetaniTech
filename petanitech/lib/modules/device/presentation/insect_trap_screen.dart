import 'dart:async';
import 'package:flutter/material.dart';
import 'package:intl/intl.dart';
import 'package:petanitech_mobile/core/app_theme.dart';
import 'package:petanitech_mobile/modules/device/models/insect_detection_model.dart';
import 'package:petanitech_mobile/modules/device/services/insect_service.dart';

class InsectTrapScreen extends StatefulWidget {
  const InsectTrapScreen({super.key});

  @override
  State<InsectTrapScreen> createState() => _InsectTrapScreenState();
}

class _InsectTrapScreenState extends State<InsectTrapScreen>
    with SingleTickerProviderStateMixin {
  final InsectService _insectService = InsectService();
  Timer? _pollingTimer;
  Timer? _blowerCountdownTimer;

  bool _isLoading = true;
  bool _isConnected = true;
  InsectDashboardModel? _dashboardData;
  int? _lastProcessedDetectionId;

  // Filter tampilan arsip riwayat log
  String _selectedDayFilter = 'Hari Ini'; // Default 'Hari Ini' (H-0), 'Kemarin' (H-1), 'H-2', 'H-3', 'Pilih Tanggal', 'Semua (30 Hari)'
  DateTime? _selectedCustomDate;
  String _selectedStatusFilter = 'Semua Status'; // 'Semua Status', 'Mati Tersedot', 'Hama Kabur', 'Gangguan Objek'

  // Controller Animasi Kipas Blower
  late AnimationController _fanAnimController;
  bool _isBlowerActive = false;
  int _blowerSecondsRemaining = 0;

  @override
  void initState() {
    super.initState();
    _fanAnimController = AnimationController(
      vsync: this,
      duration: const Duration(milliseconds: 650),
    );

    _pollData(isInitial: true);

    // 1. Polling otomatis setiap 3 detik ke backend
    _pollingTimer = Timer.periodic(const Duration(seconds: 3), (_) {
      _pollData();
    });
  }

  @override
  void dispose() {
    _pollingTimer?.cancel();
    _blowerCountdownTimer?.cancel();
    _fanAnimController.dispose();
    super.dispose();
  }

  Future<void> _pollData({bool isInitial = false}) async {
    if (isInitial) {
      setState(() => _isLoading = true);
    }

    final data = await _insectService.getDashboard();
    if (!mounted) return;

    if (data != null) {
      final latestId = data.latestDetection?.id;
      final isNewDetection = latestId != null &&
          _lastProcessedDetectionId != null &&
          latestId != _lastProcessedDetectionId;

      setState(() {
        _dashboardData = data;
        _isConnected = true;
        _isLoading = false;
        if (latestId != null) {
          _lastProcessedDetectionId = latestId;
        }
      });

      // 2. Sinkronisasi status Blower 10 detik otomatis
      if (data.isBlowerActive && data.blowerRemainingSec > 0) {
        _startBlowerCycle(data.blowerRemainingSec);
      } else if (isNewDetection) {
        _startBlowerCycle(10);
      } else if (!_isBlowerActive) {
        _stopBlowerCycle();
      }
    } else {
      setState(() {
        _isConnected = false;
        _isLoading = false;
      });
    }
  }

  void _startBlowerCycle(int seconds) {
    _blowerCountdownTimer?.cancel();
    setState(() {
      _isBlowerActive = true;
      _blowerSecondsRemaining = seconds > 0 ? seconds : 10;
    });

    if (!_fanAnimController.isAnimating) {
      _fanAnimController.repeat();
    }

    _blowerCountdownTimer = Timer.periodic(const Duration(seconds: 1), (timer) {
      if (!mounted) return;
      if (_blowerSecondsRemaining <= 1) {
        timer.cancel();
        _stopBlowerCycle();
      } else {
        setState(() {
          _blowerSecondsRemaining -= 1;
        });
      }
    });
  }

  void _stopBlowerCycle() {
    _blowerCountdownTimer?.cancel();
    if (_fanAnimController.isAnimating) {
      _fanAnimController.stop();
    }
    if (mounted) {
      setState(() {
        _isBlowerActive = false;
        _blowerSecondsRemaining = 0;
      });
    }
  }

  @override
  Widget build(BuildContext context) {
    return Scaffold(
      backgroundColor: const Color(0xFFFAF9F6),
      appBar: AppBar(
        backgroundColor: const Color(0xFFFAF9F6),
        surfaceTintColor: const Color(0xFFFAF9F6),
        foregroundColor: const Color(0xFF183326),
        elevation: 0,
        scrolledUnderElevation: 0,
        leading: Padding(
          padding: const EdgeInsets.all(7),
          child: Material(
            color: Colors.white,
            shape: const CircleBorder(
              side: BorderSide(color: Color(0xFFDDE8E0)),
            ),
            child: InkWell(
              customBorder: const CircleBorder(),
              onTap: () => Navigator.maybePop(context),
              child: const Icon(
                Icons.arrow_back_ios_new_rounded,
                color: Color(0xFF183326),
                size: 18,
              ),
            ),
          ),
        ),
        title: Column(
          crossAxisAlignment: CrossAxisAlignment.start,
          children: [
            const Text(
              'Smart Trap Padi',
              maxLines: 1,
              overflow: TextOverflow.ellipsis,
              style: TextStyle(
                color: Color(0xFF183326),
                fontSize: 17,
                fontWeight: FontWeight.w800,
              ),
            ),
            Row(
              children: [
                Container(
                  width: 8,
                  height: 8,
                  decoration: BoxDecoration(
                    color: _isConnected
                        ? (_isBlowerActive ? Colors.amberAccent : const Color(0xFF396F49))
                        : Colors.redAccent,
                    shape: BoxShape.circle,
                  ),
                ),
                const SizedBox(width: 5),
                Expanded(
                  child: Text(
                    !_isConnected
                        ? 'Terputus dari server'
                        : (_isBlowerActive
                            ? 'Blower Aktif Menyedot (${_blowerSecondsRemaining}s)'
                            : 'Sistem Siaga Otomatis (Standby)'),
                    maxLines: 1,
                    overflow: TextOverflow.ellipsis,
                    style: const TextStyle(color: Color(0xFF64746A), fontSize: 11),
                  ),
                ),
              ],
            ),
          ],
        ),
        actions: [
          Padding(
            padding: const EdgeInsets.only(right: 6),
            child: Material(
              color: Colors.white,
              shape: const CircleBorder(
                side: BorderSide(color: Color(0xFFDDE8E0)),
              ),
              child: IconButton(
                tooltip: 'Kelola Alat IoT',
                icon: const Icon(Icons.qr_code_2_rounded, color: Color(0xFF396F49), size: 20),
                onPressed: _showDevicePairingDialog,
              ),
            ),
          ),
          Padding(
            padding: const EdgeInsets.only(right: 12),
            child: Material(
              color: Colors.white,
              shape: const CircleBorder(
                side: BorderSide(color: Color(0xFFDDE8E0)),
              ),
              child: IconButton(
                tooltip: 'Segarkan Data',
                icon: const Icon(Icons.refresh_rounded, color: Color(0xFF396F49), size: 20),
                onPressed: () => _pollData(isInitial: true),
              ),
            ),
          ),
        ],
      ),
      body: _isLoading
          ? const Center(child: CircularProgressIndicator())
          : RefreshIndicator(
              onRefresh: () => _pollData(),
              child: SingleChildScrollView(
                physics: const AlwaysScrollableScrollPhysics(),
                padding: const EdgeInsets.symmetric(horizontal: 16.0, vertical: 16.0),
                child: Column(
                  crossAxisAlignment: CrossAxisAlignment.start,
                  children: [
                    _buildDevicePairingBanner(),
                    const SizedBox(height: 12),

                    // 1. Indikator Status Blower 10 Detik
                    _buildBlowerStatusCard(),
                    const SizedBox(height: 16),

                    // 2. Dua Card Perbandingan (Rekapitulasi Harian - Reset Otomatis 1 Hari)
                    _buildComparisonSection(),
                    const SizedBox(height: 16),

                    // 3. Card Tingkat Kerawanan Sawah & Rekomendasi AI
                    _buildDangerLevelCard(),
                    const SizedBox(height: 20),

                    // 4. Arsip Riwayat Deteksi Keseluruhan (ListView Lengkap)
                    _buildArchiveHistorySection(),
                    const SizedBox(height: 24),
                  ],
                ),
              ),
            ),
    );
  }

  // ── 1. INDIKATOR STATUS BLOWER AKTIF (10 DETIK) ───────────────────────────
  Widget _buildBlowerStatusCard() {
    final bool isActive = _isBlowerActive;
    final int sec = _blowerSecondsRemaining;
    final double progress = isActive ? (sec / 10.0) : 0.0;

    return Container(
      decoration: BoxDecoration(
        color: Colors.white,
        borderRadius: BorderRadius.circular(22),
        border: Border.all(
          color: isActive ? Colors.orange.shade400 : Colors.green.shade200,
          width: isActive ? 2 : 1,
        ),
        boxShadow: [
          BoxShadow(
            color: isActive
                ? Colors.orange.withValues(alpha: 0.18)
                : Colors.black.withValues(alpha: 0.04),
            blurRadius: 10,
            offset: const Offset(0, 4),
          ),
        ],
      ),
      padding: const EdgeInsets.all(16.0),
      child: Column(
        crossAxisAlignment: CrossAxisAlignment.start,
        children: [
          Row(
            children: [
              // Animasi Baling-Baling Kipas Blower
              RotationTransition(
                turns: _fanAnimController,
                child: Container(
                  padding: const EdgeInsets.all(12),
                  decoration: BoxDecoration(
                    color: isActive ? Colors.orange.shade50 : Colors.green.shade50,
                    shape: BoxShape.circle,
                  ),
                  child: Icon(
                    Icons.air_rounded,
                    size: 32,
                    color: isActive ? Colors.orange.shade800 : Colors.green.shade700,
                  ),
                ),
              ),
              const SizedBox(width: 14),
              Expanded(
                child: Column(
                  crossAxisAlignment: CrossAxisAlignment.start,
                  children: [
                    Row(
                      children: [
                        Flexible(
                          child: Text(
                            isActive ? 'BLOWER MENYEDOT (AKTIF)' : 'BLOWER STANDBY',
                            maxLines: 1,
                            overflow: TextOverflow.ellipsis,
                            style: TextStyle(
                              fontSize: 14.5,
                              fontWeight: FontWeight.bold,
                              color: isActive
                                  ? Colors.orange.shade900
                                  : Colors.green.shade800,
                            ),
                          ),
                        ),
                        const SizedBox(width: 6),
                        if (isActive)
                          Container(
                            padding: const EdgeInsets.symmetric(
                              horizontal: 6,
                              vertical: 2,
                            ),
                            decoration: BoxDecoration(
                              color: Colors.orange.shade800,
                              borderRadius: BorderRadius.circular(6),
                            ),
                            child: Text(
                              '${sec}s',
                              style: const TextStyle(
                                color: Colors.white,
                                fontSize: 11,
                                fontWeight: FontWeight.bold,
                              ),
                            ),
                          ),
                      ],
                    ),
                    const SizedBox(height: 4),
                    Text(
                      isActive
                          ? 'Relay (Pin 26) & LED (Pin 25) aktif menyedot hama ke penampungan.'
                          : 'Siaga otomatis. Blower akan menyala 10 detik saat sensor LDR mendeteksi hama.',
                      style: const TextStyle(fontSize: 12, color: Colors.black54),
                    ),
                  ],
                ),
              ),
            ],
          ),
          if (isActive) ...[
            const SizedBox(height: 14),
            ClipRRect(
              borderRadius: BorderRadius.circular(8),
              child: LinearProgressIndicator(
                value: progress.clamp(0.0, 1.0),
                minHeight: 8,
                backgroundColor: Colors.orange.shade100,
                valueColor: AlwaysStoppedAnimation<Color>(Colors.orange.shade700),
              ),
            ),
            const SizedBox(height: 6),
            Row(
              mainAxisAlignment: MainAxisAlignment.spaceBetween,
              children: [
                const Text(
                  'Siklus Penyedotan Fisik:',
                  style: TextStyle(fontSize: 11, color: Colors.black45),
                ),
                Text(
                  'Sisa $sec detik dari total 10 detik',
                  style: TextStyle(
                    fontSize: 11,
                    fontWeight: FontWeight.bold,
                    color: Colors.orange.shade800,
                  ),
                ),
              ],
            ),
          ],
        ],
      ),
    );
  }

  // ── 2. DUA CARD PERBANDINGAN UTAMA (REKAPITULASI RESET OTOMATIS 1 HARI) ────
  Widget _buildComparisonSection() {
    // Nilai rekapitulasi harian (ter-reset otomatis setiap satu hari / 24 jam)
    final int todayLdr = _dashboardData?.todaySensorDetected ?? 0;
    final int todayAi = _dashboardData?.todayAiDead ?? 0;
    final int todayEscaped = _dashboardData?.todayEscaped ?? 0;
    final int todayAnomaly = _dashboardData?.todayAnomaly ?? 0;
    final double todayRate = _dashboardData?.todayEffectiveness ?? 0.0;

    // Nilai kumulatif keseluruhan arsip
    final int allLdr = _dashboardData?.totalSensorDetected ?? 0;
    final int allAi = _dashboardData?.totalAiDead ?? 0;

    return Column(
      children: [
        IntrinsicHeight(
          child: Row(
            crossAxisAlignment: CrossAxisAlignment.stretch,
            children: [
              // Card 1: Terdeteksi Sensor LDR (Rekapitulasi Hari Ini)
              Expanded(
                child: _buildMetricCard(
                  title: 'Terdeteksi Sensor LDR',
                  subtitle: 'Hari Ini | Pin 27 Corong',
                  count: todayLdr,
                  icon: Icons.sensors_rounded,
                  iconColor: const Color(0xFF1976D2),
                  bgTint: const Color(0xFFE3F2FD),
                  badgeText: 'Reset 24 Jam',
                  footerText: 'Siklus 30 Hari: ${_dashboardData?.cycleSensorDetected ?? allLdr}',
                ),
              ),
              const SizedBox(width: 12),
              // Card 2: Hama Mati Tersedot (Validasi AI Decision Tree Hari Ini)
              Expanded(
                child: _buildMetricCard(
                  title: 'Hama Mati Tersedot',
                  subtitle: 'Validasi AI Decision Tree',
                  count: todayAi,
                  icon: Icons.psychology_rounded,
                  iconColor: const Color(0xFF396F49),
                  bgTint: const Color(0xFFE8F5E9),
                  badgeText: 'Class 1 (Valid)',
                  footerText: 'Siklus 30 Hari: ${_dashboardData?.cycleAiDead ?? allAi}',
                ),
              ),
            ],
          ),
        ),
        const SizedBox(height: 10),
        // Bar Rincian Rekapitulasi Harian
        Container(
          padding: const EdgeInsets.symmetric(horizontal: 14, vertical: 10),
          decoration: BoxDecoration(
            color: Colors.white,
            borderRadius: BorderRadius.circular(12),
            border: Border.all(color: Colors.grey.shade200),
          ),
          child: Row(
            children: [
              Icon(Icons.calendar_today_rounded, size: 18, color: Colors.green.shade800),
              const SizedBox(width: 8),
              Expanded(
                child: Text(
                  'Rekap Hari Ini: Efektivitas $todayRate%  |  Kabur: $todayEscaped  |  Objek Lain: $todayAnomaly',
                  style: TextStyle(
                    fontSize: 11.5,
                    fontWeight: FontWeight.w600,
                    color: Colors.blueGrey.shade800,
                  ),
                ),
              ),
            ],
          ),
        ),
      ],
    );
  }

  Widget _buildMetricCard({
    required String title,
    required String subtitle,
    required int count,
    required IconData icon,
    required Color iconColor,
    required Color bgTint,
    required String badgeText,
    required String footerText,
  }) {
    return Container(
      padding: const EdgeInsets.all(14),
      decoration: BoxDecoration(
        color: Colors.white,
        borderRadius: BorderRadius.circular(22),
        border: Border.all(color: Colors.grey.shade200),
        boxShadow: [
          BoxShadow(
            color: Colors.black.withValues(alpha: 0.03),
            blurRadius: 8,
            offset: const Offset(0, 2),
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
                padding: const EdgeInsets.all(8),
                decoration: BoxDecoration(
                  color: bgTint,
                  borderRadius: BorderRadius.circular(10),
                ),
                child: Icon(icon, color: iconColor, size: 22),
              ),
              const SizedBox(width: 6),
              Flexible(
                child: Container(
                  padding: const EdgeInsets.symmetric(horizontal: 6, vertical: 2),
                  decoration: BoxDecoration(
                    color: bgTint,
                    borderRadius: BorderRadius.circular(6),
                  ),
                  child: Text(
                    badgeText,
                    maxLines: 1,
                    overflow: TextOverflow.ellipsis,
                    style: TextStyle(
                      fontSize: 10,
                      fontWeight: FontWeight.bold,
                      color: iconColor,
                    ),
                  ),
                ),
              ),
            ],
          ),
          const SizedBox(height: 12),
          Text(
            '$count',
            style: const TextStyle(
              fontSize: 28,
              fontWeight: FontWeight.bold,
              color: Colors.black87,
            ),
          ),
          const SizedBox(height: 4),
          Text(
            title,
            style: const TextStyle(
              fontSize: 13,
              fontWeight: FontWeight.w700,
              color: Colors.black87,
            ),
          ),
          Text(
            subtitle,
            style: const TextStyle(fontSize: 11, color: Colors.black45),
          ),
          const SizedBox(height: 6),
          const Divider(height: 8),
          Text(
            footerText,
            style: TextStyle(fontSize: 10.5, color: Colors.grey.shade600, fontWeight: FontWeight.w500),
          ),
        ],
      ),
    );
  }

  // ── 3. TINGKAT KERAWANAN SAWAH & REKOMENDASI AI ───────────────────────────
  Widget _buildDangerLevelCard() {
    final dangerLevel = _dashboardData?.dangerLevel ?? 'AMAN';
    final dangerBadge = _dashboardData?.dangerBadge ?? 'Populasi Terkendali';
    final recommendation = _dashboardData?.recommendation ??
        'Kondisi sawah aman dari serangan hama penggerek. Pertahankan pemantauan rutin.';
    final color = _dashboardData?.dangerColorParsed ?? const Color(0xFF396F49);

    IconData dangerIcon;
    if (dangerLevel == 'BAHAYA') {
      dangerIcon = Icons.dangerous_rounded;
    } else if (dangerLevel == 'WASPADA') {
      dangerIcon = Icons.warning_rounded;
    } else {
      dangerIcon = Icons.shield_rounded;
    }

    return Container(
      decoration: BoxDecoration(
        color: Colors.white,
        borderRadius: BorderRadius.circular(22),
        border: Border.all(color: color.withValues(alpha: 0.35), width: 1.5),
        boxShadow: [
          BoxShadow(
            color: color.withValues(alpha: 0.08),
            blurRadius: 10,
            offset: const Offset(0, 3),
          ),
        ],
      ),
      padding: const EdgeInsets.all(16.0),
      child: Column(
        crossAxisAlignment: CrossAxisAlignment.start,
        children: [
          Row(
            children: [
              Container(
                padding: const EdgeInsets.all(8),
                decoration: BoxDecoration(
                  color: color.withValues(alpha: 0.12),
                  borderRadius: BorderRadius.circular(10),
                ),
                child: Icon(dangerIcon, color: color, size: 24),
              ),
              const SizedBox(width: 12),
              Expanded(
                child: Column(
                  crossAxisAlignment: CrossAxisAlignment.start,
                  children: [
                    const Text(
                      'Tingkat Kerawanan Sawah (Hari Ini)',
                      style: TextStyle(
                        fontSize: 12,
                        color: Colors.black54,
                        fontWeight: FontWeight.w600,
                      ),
                    ),
                    Wrap(
                      crossAxisAlignment: WrapCrossAlignment.center,
                      spacing: 8,
                      runSpacing: 2,
                      children: [
                        Text(
                          dangerLevel,
                          style: TextStyle(
                            fontSize: 18,
                            fontWeight: FontWeight.bold,
                            color: color,
                          ),
                        ),
                        Text(
                          '($dangerBadge)',
                          style: const TextStyle(
                            fontSize: 12,
                            color: Colors.black45,
                          ),
                        ),
                      ],
                    ),
                  ],
                ),
              ),
            ],
          ),
          const SizedBox(height: 12),
          const Divider(height: 1),
          const SizedBox(height: 10),
          Row(
            crossAxisAlignment: CrossAxisAlignment.start,
            children: [
              Icon(Icons.lightbulb_rounded, size: 18, color: color),
              const SizedBox(width: 8),
              Expanded(
                child: Column(
                  crossAxisAlignment: CrossAxisAlignment.start,
                  children: [
                    const Text(
                      'Rekomendasi AI Pengendali Hama:',
                      style: TextStyle(
                        fontSize: 12,
                        fontWeight: FontWeight.bold,
                        color: Colors.black87,
                      ),
                    ),
                    const SizedBox(height: 4),
                    Text(
                      recommendation,
                      style: const TextStyle(
                        fontSize: 12,
                        color: Colors.black87,
                        height: 1.4,
                      ),
                    ),
                  ],
                ),
              ),
            ],
          ),
        ],
      ),
    );
  }

  // ── 4. ARSIP RIWAYAT DETEKSI SIKLUS 30 HARI ────────────────────────────────
  Widget _buildArchiveHistorySection() {
    final allList = _dashboardData?.allDetections ?? [];

    // Hitung jumlah log untuk masing-masing filter hari
    final int countToday = allList.where((i) => i.daysAgo == 0).length;
    final int countYesterday = allList.where((i) => i.daysAgo == 1).length;
    final int countH2 = allList.where((i) => i.daysAgo == 2).length;
    final int countH3 = allList.where((i) => i.daysAgo == 3).length;
    final int countCustom = _selectedCustomDate != null
        ? allList.where((i) => i.isSameDay(_selectedCustomDate!)).length
        : 0;
    final int countAll30 = allList.length;

    // Filter 1: Penyaringan Waktu / Hari Mundur
    List<InsectDetectionModel> dayFilteredList;
    switch (_selectedDayFilter) {
      case 'Hari Ini':
        dayFilteredList = allList.where((i) => i.daysAgo == 0).toList();
        break;
      case 'Kemarin':
        dayFilteredList = allList.where((i) => i.daysAgo == 1).toList();
        break;
      case '2 Hari Lalu':
        dayFilteredList = allList.where((i) => i.daysAgo == 2).toList();
        break;
      case '3 Hari Lalu':
        dayFilteredList = allList.where((i) => i.daysAgo == 3).toList();
        break;
      case 'Pilih Tanggal':
        if (_selectedCustomDate != null) {
          dayFilteredList = allList.where((i) => i.isSameDay(_selectedCustomDate!)).toList();
        } else {
          dayFilteredList = allList.where((i) => i.daysAgo == 0).toList();
        }
        break;
      case 'Semua (30 Hari)':
      default:
        dayFilteredList = allList;
        break;
    }

    // Hitung jumlah log status berdasarkan list yang sudah difilter hari (berdampingan)
    final int countStatusAll = dayFilteredList.length;
    final int countStatusDead = dayFilteredList.where((i) => i.isDead).length;
    final int countStatusEscaped = dayFilteredList.where((i) => i.isEscaped).length;
    final int countStatusAnomaly = dayFilteredList.where((i) => i.isAnomaly).length;

    // Filter 2: Penyaringan Status Validasi AI
    List<InsectDetectionModel> displayList;
    switch (_selectedStatusFilter) {
      case 'Mati Tersedot':
        displayList = dayFilteredList.where((i) => i.isDead).toList();
        break;
      case 'Hama Kabur':
        displayList = dayFilteredList.where((i) => i.isEscaped).toList();
        break;
      case 'Gangguan Objek':
        displayList = dayFilteredList.where((i) => i.isAnomaly).toList();
        break;
      case 'Semua Status':
      default:
        displayList = dayFilteredList;
        break;
    }

    return Column(
      crossAxisAlignment: CrossAxisAlignment.start,
      children: [
        // 4.1 Card Banner Siklus 30 Hari & Reset Otomatis
        _buildCycleInfoBanner(),
        const SizedBox(height: 16),

        // 4.2 Header Riwayat Deteksi
        Row(
          children: [
            Expanded(
              child: Column(
                crossAxisAlignment: CrossAxisAlignment.start,
                children: [
                  const Text(
                    'Arsip Riwayat Deteksi',
                    maxLines: 1,
                    overflow: TextOverflow.ellipsis,
                    style: TextStyle(
                      fontSize: 16,
                      fontWeight: FontWeight.bold,
                      color: Colors.black87,
                    ),
                  ),
                  Text(
                    'Menampilkan data: $_selectedDayFilter (${displayList.length} log aktif)',
                    maxLines: 1,
                    overflow: TextOverflow.ellipsis,
                    style: const TextStyle(fontSize: 12, color: Colors.black45),
                  ),
                ],
              ),
            ),
            const SizedBox(width: 10),
            Container(
              padding: const EdgeInsets.symmetric(horizontal: 10, vertical: 5),
              decoration: BoxDecoration(
                color: Colors.green.shade50,
                borderRadius: BorderRadius.circular(8),
                border: Border.all(color: Colors.green.shade200),
              ),
              child: Text(
                '${displayList.length} Log Ditampilkan',
                style: TextStyle(
                  fontSize: 12,
                  fontWeight: FontWeight.bold,
                  color: Colors.green.shade800,
                ),
              ),
            ),
          ],
        ),
        const SizedBox(height: 12),

        // 4.3 Baris Filter 1: Pilihan Hari Mundur & Rentang Siklus
        const Text(
          'Filter Waktu / Hari:',
          style: TextStyle(fontSize: 11.5, fontWeight: FontWeight.bold, color: Colors.black54),
        ),
        const SizedBox(height: 6),
        SingleChildScrollView(
          scrollDirection: Axis.horizontal,
          child: Row(
            children: [
              _buildDayChip('Hari Ini', countToday),
              const SizedBox(width: 8),
              _buildDayChip('Kemarin', countYesterday),
              const SizedBox(width: 8),
              _buildDayChip('2 Hari Lalu', countH2),
              const SizedBox(width: 8),
              _buildDayChip('3 Hari Lalu', countH3),
              const SizedBox(width: 8),
              _buildCustomDateChip(countCustom),
              const SizedBox(width: 8),
              _buildDayChip('Semua (30 Hari)', countAll30),
            ],
          ),
        ),
        const SizedBox(height: 10),

        // 4.4 Baris Filter 2: Status Validasi AI (Bekerja Berdampingan)
        const Text(
          'Filter Validasi AI:',
          style: TextStyle(fontSize: 11.5, fontWeight: FontWeight.bold, color: Colors.black54),
        ),
        const SizedBox(height: 6),
        SingleChildScrollView(
          scrollDirection: Axis.horizontal,
          child: Row(
            children: [
              _buildStatusChip('Semua Status', countStatusAll, null),
              const SizedBox(width: 8),
              _buildStatusChip(
                'Mati Tersedot',
                countStatusDead,
                const Color(0xFF396F49),
                icon: Icons.check_circle_rounded,
              ),
              const SizedBox(width: 8),
              _buildStatusChip(
                'Hama Kabur',
                countStatusEscaped,
                const Color(0xFFE65100),
                icon: Icons.exit_to_app_rounded,
              ),
              const SizedBox(width: 8),
              _buildStatusChip(
                'Gangguan Objek',
                countStatusAnomaly,
                const Color(0xFF757575),
                icon: Icons.warning_amber_rounded,
              ),
            ],
          ),
        ),
        const SizedBox(height: 14),

        // 4.5 ListView Log Deteksi Terfilter
        if (displayList.isEmpty)
          Container(
            width: double.infinity,
            padding: const EdgeInsets.all(28),
            decoration: BoxDecoration(
              color: Colors.white,
              borderRadius: BorderRadius.circular(12),
              border: Border.all(color: Colors.grey.shade200),
            ),
            child: Column(
              children: [
                Icon(Icons.event_busy_rounded, size: 42, color: Colors.grey.shade400),
                const SizedBox(height: 10),
                Text(
                  'Tidak ada data deteksi pada pilihan filter:\n"$_selectedDayFilter" | "$_selectedStatusFilter"',
                  style: const TextStyle(color: Colors.black54, fontSize: 13, height: 1.4),
                  textAlign: TextAlign.center,
                ),
                const SizedBox(height: 8),
                Text(
                  'Data diperbarui otomatis setiap ESP32 mendeteksi serangga di lapangan.',
                  style: TextStyle(color: Colors.grey.shade500, fontSize: 11.5),
                  textAlign: TextAlign.center,
                ),
              ],
            ),
          )
        else
          ListView.separated(
            shrinkWrap: true,
            physics: const NeverScrollableScrollPhysics(),
            itemCount: displayList.length,
            separatorBuilder: (_, __) => const SizedBox(height: 8),
            itemBuilder: (ctx, index) {
              final item = displayList[index];
              final timeFormat = DateFormat('HH:mm:ss  |  dd MMM yyyy');
              final daysAgo = item.daysAgo;

              String dayBadgeLabel;
              Color dayBadgeColor;
              if (daysAgo == 0) {
                dayBadgeLabel = 'Hari Ini';
                dayBadgeColor = Colors.green.shade700;
              } else if (daysAgo == 1) {
                dayBadgeLabel = 'Kemarin';
                dayBadgeColor = Colors.blueGrey.shade600;
              } else {
                dayBadgeLabel = 'H-$daysAgo';
                dayBadgeColor = Colors.grey.shade600;
              }

              return Container(
                padding: const EdgeInsets.symmetric(horizontal: 14, vertical: 12),
                decoration: BoxDecoration(
                  color: Colors.white,
                  borderRadius: BorderRadius.circular(12),
                  border: Border.all(
                    color: daysAgo == 0 ? Colors.green.shade300 : Colors.grey.shade200,
                    width: daysAgo == 0 ? 1.2 : 1.0,
                  ),
                  boxShadow: [
                    BoxShadow(
                      color: Colors.black.withValues(alpha: 0.02),
                      blurRadius: 4,
                      offset: const Offset(0, 2),
                    ),
                  ],
                ),
                child: Row(
                  children: [
                    // Icon Status Validasi AI
                    Container(
                      padding: const EdgeInsets.all(8),
                      decoration: BoxDecoration(
                        color: item.statusColor.withValues(alpha: 0.12),
                        shape: BoxShape.circle,
                      ),
                      child: Icon(
                        item.statusIcon,
                        color: item.statusColor,
                        size: 20,
                      ),
                    ),
                    const SizedBox(width: 12),
                    // Detail Log Deteksi
                    Expanded(
                      child: Column(
                        crossAxisAlignment: CrossAxisAlignment.start,
                        children: [
                          Row(
                            mainAxisAlignment: MainAxisAlignment.spaceBetween,
                            children: [
                              Expanded(
                                child: Row(
                                  children: [
                                    Flexible(
                                      child: Text(
                                        item.aiStatusLabel,
                                        maxLines: 1,
                                        overflow: TextOverflow.ellipsis,
                                        style: TextStyle(
                                          fontWeight: FontWeight.bold,
                                          fontSize: 14,
                                          color: item.statusColor,
                                        ),
                                      ),
                                    ),
                                    const SizedBox(width: 6),
                                    Container(
                                      padding: const EdgeInsets.symmetric(
                                        horizontal: 5,
                                        vertical: 1.5,
                                      ),
                                      decoration: BoxDecoration(
                                        color: dayBadgeColor,
                                        borderRadius: BorderRadius.circular(4),
                                      ),
                                      child: Text(
                                        dayBadgeLabel,
                                        style: const TextStyle(
                                          color: Colors.white,
                                          fontSize: 9.5,
                                          fontWeight: FontWeight.bold,
                                        ),
                                      ),
                                    ),
                                  ],
                                ),
                              ),
                              const SizedBox(width: 6),
                              Container(
                                padding: const EdgeInsets.symmetric(
                                  horizontal: 6,
                                  vertical: 2,
                                ),
                                decoration: BoxDecoration(
                                  color: Colors.grey.shade100,
                                  borderRadius: BorderRadius.circular(4),
                                ),
                                child: Text(
                                  'Class ${item.aiPredictionClass}',
                                  style: const TextStyle(
                                    fontSize: 10,
                                    fontWeight: FontWeight.w600,
                                    color: Colors.black54,
                                  ),
                                ),
                              ),
                            ],
                          ),
                          const SizedBox(height: 4),
                          Text(
                            'Durasi Halangan: ${item.durasiHalanganMs} ms  |  Blower: ${item.blowerSec}s',
                            style: const TextStyle(
                              fontSize: 12,
                              color: Colors.black87,
                            ),
                          ),
                          const SizedBox(height: 2),
                          Text(
                            timeFormat.format(item.detectedAt.toLocal()),
                            style: const TextStyle(
                              fontSize: 11,
                              color: Colors.black45,
                            ),
                          ),
                        ],
                      ),
                    ),
                  ],
                ),
              );
            },
          ),
      ],
    );
  }

  // ── Banner Info Siklus 30 Hari Aktif ─────────────────────────────────────
  Widget _buildCycleInfoBanner() {
    final cycleDays = _dashboardData?.cycleDays ?? 30;
    final cycleTotal = _dashboardData?.cycleSensorDetected ?? 0;
    final cycleDead = _dashboardData?.cycleAiDead ?? 0;
    final cycleRate = _dashboardData?.cycleEffectiveness ?? 0.0;

    final now = DateTime.now();
    final startDate = _dashboardData?.cycleStartDate ?? now.subtract(const Duration(days: 29));
    final dateFormat = DateFormat('dd MMM yyyy');

    return Container(
      padding: const EdgeInsets.all(12),
      decoration: BoxDecoration(
        gradient: LinearGradient(
          colors: [
            Colors.green.shade50,
            Colors.teal.shade50.withValues(alpha: 0.6),
          ],
          begin: Alignment.topLeft,
          end: Alignment.bottomRight,
        ),
        borderRadius: BorderRadius.circular(12),
        border: Border.all(color: Colors.green.shade200),
      ),
      child: Column(
        crossAxisAlignment: CrossAxisAlignment.start,
        children: [
          Row(
            children: [
              Icon(Icons.autorenew_rounded, size: 18, color: Colors.green.shade800),
              const SizedBox(width: 8),
              Expanded(
                child: Text(
                  'Siklus Aktif $cycleDays Hari (Reset Otomatis Berjalan)',
                  style: TextStyle(
                    fontSize: 12.5,
                    fontWeight: FontWeight.bold,
                    color: Colors.green.shade900,
                  ),
                ),
              ),
              Container(
                padding: const EdgeInsets.symmetric(horizontal: 6, vertical: 2),
                decoration: BoxDecoration(
                  color: Colors.green.shade700,
                  borderRadius: BorderRadius.circular(6),
                ),
                child: const Text(
                  'Aktif',
                  style: TextStyle(
                    color: Colors.white,
                    fontSize: 10,
                    fontWeight: FontWeight.bold,
                  ),
                ),
              ),
            ],
          ),
          const SizedBox(height: 6),
          Text(
            'Periode: ${dateFormat.format(startDate.toLocal())} – ${dateFormat.format(now.toLocal())}',
            style: const TextStyle(fontSize: 11, color: Colors.black54),
          ),
          const SizedBox(height: 6),
          Row(
            mainAxisAlignment: MainAxisAlignment.spaceBetween,
            children: [
              Flexible(
                child: Text(
                  'Total Sensor: $cycleTotal | Valid AI: $cycleDead ekor',
                  maxLines: 1,
                  overflow: TextOverflow.ellipsis,
                  style: TextStyle(
                    fontSize: 11,
                    fontWeight: FontWeight.w600,
                    color: Colors.blueGrey.shade800,
                  ),
                ),
              ),
              const SizedBox(width: 8),
              Text(
                'Efektivitas: $cycleRate%',
                style: TextStyle(
                  fontSize: 11,
                  fontWeight: FontWeight.bold,
                  color: Colors.green.shade800,
                ),
              ),
            ],
          ),
          const SizedBox(height: 4),
          Text(
            '*Data riwayat di luar siklus 30 hari otomatis diarsipkan & dibersihkan dari siklus aktif tanpa tombol manual.',
            style: TextStyle(
              fontSize: 9.5,
              fontStyle: FontStyle.italic,
              color: Colors.grey.shade600,
            ),
          ),
        ],
      ),
    );
  }

  // ── Chip Pemilih Hari ────────────────────────────────────────────────────
  Widget _buildDayChip(String label, int count) {
    final bool isSelected = _selectedDayFilter == label;
    return ChoiceChip(
      label: Text('$label ($count)'),
      selected: isSelected,
      selectedColor: AppTheme.accentColor.withValues(alpha: 0.18),
      labelStyle: TextStyle(
        fontSize: 12,
        fontWeight: isSelected ? FontWeight.bold : FontWeight.normal,
        color: isSelected ? AppTheme.accentColor : Colors.black87,
      ),
      side: BorderSide(
        color: isSelected ? AppTheme.accentColor : Colors.grey.shade300,
      ),
      onSelected: (val) {
        if (val) {
          setState(() {
            _selectedDayFilter = label;
          });
        }
      },
    );
  }

  // ── Chip Pemilih Tanggal Kustom (DatePicker) ─────────────────────────────
  Widget _buildCustomDateChip(int count) {
    final bool isSelected = _selectedDayFilter == 'Pilih Tanggal';
    final String label = _selectedCustomDate != null
        ? '${DateFormat('dd MMM').format(_selectedCustomDate!)} ($count)'
        : 'Pilih Tanggal';

    return ActionChip(
      avatar: Icon(
        Icons.calendar_month_rounded,
        size: 16,
        color: isSelected ? AppTheme.accentColor : Colors.black54,
      ),
      label: Text(label),
      backgroundColor: isSelected
          ? AppTheme.accentColor.withValues(alpha: 0.18)
          : Colors.white,
      labelStyle: TextStyle(
        fontSize: 12,
        fontWeight: isSelected ? FontWeight.bold : FontWeight.normal,
        color: isSelected ? AppTheme.accentColor : Colors.black87,
      ),
      side: BorderSide(
        color: isSelected ? AppTheme.accentColor : Colors.grey.shade300,
      ),
      onPressed: () => _pickCustomDate(context),
    );
  }

  // ── DatePicker untuk Memilih Tanggal dalam Rentang Siklus 30 Hari ─────────
  Future<void> _pickCustomDate(BuildContext context) async {
    final now = DateTime.now();
    final earliest = now.subtract(const Duration(days: 29));
    final initial = _selectedCustomDate ?? now;

    final picked = await showDatePicker(
      context: context,
      initialDate: initial.isBefore(earliest)
          ? earliest
          : (initial.isAfter(now) ? now : initial),
      firstDate: DateTime(earliest.year, earliest.month, earliest.day),
      lastDate: DateTime(now.year, now.month, now.day),
      helpText: 'PILIH TANGGAL (RENTANG SIKLUS 30 HARI)',
      confirmText: 'TERAPKAN',
      cancelText: 'BATAL',
      builder: (ctx, child) {
        return Theme(
          data: Theme.of(ctx).copyWith(
            colorScheme: ColorScheme.light(
              primary: AppTheme.accentColor,
              onPrimary: Colors.white,
              onSurface: Colors.black87,
            ),
          ),
          child: child!,
        );
      },
    );

    if (picked != null) {
      setState(() {
        _selectedCustomDate = picked;
        _selectedDayFilter = 'Pilih Tanggal';
      });
    }
  }

  // ── Chip Pemilih Status Validasi AI ──────────────────────────────────────
  Widget _buildStatusChip(String label, int count, Color? chipColor, {IconData? icon}) {
    final bool isSelected = _selectedStatusFilter == label;
    final Color activeColor = chipColor ?? AppTheme.accentColor;

    return ChoiceChip(
      avatar: icon != null
          ? Icon(
              icon,
              size: 15,
              color: isSelected ? activeColor : Colors.black54,
            )
          : null,
      label: Text('$label ($count)'),
      selected: isSelected,
      selectedColor: activeColor.withValues(alpha: 0.16),
      labelStyle: TextStyle(
        fontSize: 12,
        fontWeight: isSelected ? FontWeight.bold : FontWeight.normal,
        color: isSelected ? activeColor : Colors.black87,
      ),
      side: BorderSide(
        color: isSelected ? activeColor : Colors.grey.shade300,
      ),
      onSelected: (val) {
        if (val) {
          setState(() {
            _selectedStatusFilter = label;
          });
        }
      },
    );
  }

  Widget _buildDevicePairingBanner() {
    final data = _dashboardData;
    final hasDevice = data?.hasDevice ?? true;
    final devices = data?.devices ?? const <String>[];

    if (!hasDevice) {
      return Container(
        width: double.infinity,
        padding: const EdgeInsets.all(14),
        decoration: BoxDecoration(
          color: const Color(0xFFFFF8E1),
          borderRadius: BorderRadius.circular(16),
          border: Border.all(color: const Color(0xFFFFCC80)),
        ),
        child: Row(
          children: [
            const Icon(Icons.link_off_rounded, color: Color(0xFFE65100), size: 24),
            const SizedBox(width: 12),
            const Expanded(
              child: Column(
                crossAxisAlignment: CrossAxisAlignment.start,
                children: [
                  Text(
                    'Belum Ada Alat Terhubung',
                    style: TextStyle(
                      fontSize: 13.5,
                      fontWeight: FontWeight.w800,
                      color: Color(0xFF183326),
                    ),
                  ),
                  SizedBox(height: 2),
                  Text(
                    'Hubungkan ID alat (contoh: esp32_trap_01) ke akun ini untuk melihat data perangkap Anda.',
                    style: TextStyle(fontSize: 11.5, color: Color(0xFF5D4037)),
                  ),
                ],
              ),
            ),
            const SizedBox(width: 8),
            ElevatedButton(
              onPressed: _showDevicePairingDialog,
              style: ElevatedButton.styleFrom(
                backgroundColor: const Color(0xFF396F49),
                foregroundColor: Colors.white,
                elevation: 0,
                padding: const EdgeInsets.symmetric(horizontal: 12, vertical: 8),
                shape: RoundedRectangleBorder(
                  borderRadius: BorderRadius.circular(10),
                ),
              ),
              child: const Text(
                'Hubungkan',
                style: TextStyle(fontSize: 12, fontWeight: FontWeight.w700),
              ),
            ),
          ],
        ),
      );
    }

    final label =
        devices.isNotEmpty
            ? devices.join(', ')
            : (data?.deviceId.isNotEmpty == true ? data!.deviceId : 'esp32_trap_01');
    return InkWell(
      onTap: _showDevicePairingDialog,
      borderRadius: BorderRadius.circular(12),
      child: Container(
        padding: const EdgeInsets.symmetric(horizontal: 12, vertical: 8),
        decoration: BoxDecoration(
          color: Colors.white,
          borderRadius: BorderRadius.circular(12),
          border: Border.all(color: const Color(0xFFDDE8E0)),
        ),
        child: Row(
          children: [
            const Icon(Icons.sensors_rounded, color: Color(0xFF396F49), size: 18),
            const SizedBox(width: 8),
            Expanded(
              child: Text(
                'Alat Terhubung: $label',
                maxLines: 1,
                overflow: TextOverflow.ellipsis,
                style: const TextStyle(
                  fontSize: 12,
                  fontWeight: FontWeight.w700,
                  color: Color(0xFF183326),
                ),
              ),
            ),
            const Text(
              'Kelola',
              style: TextStyle(
                fontSize: 11.5,
                fontWeight: FontWeight.w700,
                color: Color(0xFF396F49),
              ),
            ),
            const SizedBox(width: 2),
            const Icon(Icons.chevron_right_rounded, color: Color(0xFF396F49), size: 18),
          ],
        ),
      ),
    );
  }

  Future<void> _showDevicePairingDialog() async {
    final idController = TextEditingController(text: 'esp32_trap_01');
    final nameController = TextEditingController();
    List<Map<String, dynamic>> myDevices = await _insectService.getMyDevices();
    if (!mounted) return;

    await showDialog<void>(
      context: context,
      builder: (ctx) {
        bool isSubmitting = false;
        String? errorText;
        return StatefulBuilder(
          builder: (ctx, setDialogState) {
            return AlertDialog(
              title: const Text(
                'Kelola Alat Smart Trap',
                style: TextStyle(fontSize: 16, fontWeight: FontWeight.w800),
              ),
              content: SingleChildScrollView(
                child: Column(
                  mainAxisSize: MainAxisSize.min,
                  crossAxisAlignment: CrossAxisAlignment.start,
                  children: [
                    if (myDevices.isNotEmpty) ...[
                      const Text(
                        'Alat Terhubung di Akun Ini:',
                        style: TextStyle(fontSize: 12, fontWeight: FontWeight.w700),
                      ),
                      const SizedBox(height: 6),
                      ...myDevices.map((d) {
                        final devId = d['device_id']?.toString() ?? '';
                        final devName = d['device_name']?.toString() ?? 'Smart Trap Padi';
                        return Container(
                          margin: const EdgeInsets.only(bottom: 6),
                          padding: const EdgeInsets.symmetric(horizontal: 10, vertical: 6),
                          decoration: BoxDecoration(
                            color: const Color(0xFFF3F8F4),
                            borderRadius: BorderRadius.circular(10),
                            border: Border.all(color: const Color(0xFFDDE8E0)),
                          ),
                          child: Row(
                            children: [
                              Expanded(
                                child: Column(
                                  crossAxisAlignment: CrossAxisAlignment.start,
                                  children: [
                                    Text(
                                      devName,
                                      style: const TextStyle(
                                        fontSize: 12,
                                        fontWeight: FontWeight.w700,
                                      ),
                                    ),
                                    Text(
                                      'ID: $devId',
                                      style: const TextStyle(
                                        fontSize: 11,
                                        color: Color(0xFF64746A),
                                      ),
                                    ),
                                  ],
                                ),
                              ),
                              IconButton(
                                tooltip: 'Lepas Alat',
                                icon: const Icon(
                                  Icons.link_off_rounded,
                                  size: 18,
                                  color: Colors.redAccent,
                                ),
                                onPressed: isSubmitting
                                    ? null
                                    : () async {
                                        setDialogState(() {
                                          isSubmitting = true;
                                          errorText = null;
                                        });
                                        final err = await _insectService.unclaimDevice(devId);
                                        if (err != null) {
                                          setDialogState(() {
                                            isSubmitting = false;
                                            errorText = err;
                                          });
                                          return;
                                        }
                                        myDevices = await _insectService.getMyDevices();
                                        setDialogState(() => isSubmitting = false);
                                        _pollData(isInitial: true);
                                      },
                              ),
                            ],
                          ),
                        );
                      }),
                      const Divider(height: 18),
                    ],
                    const Text(
                      'Hubungkan Alat Baru',
                      style: TextStyle(fontSize: 12, fontWeight: FontWeight.w700),
                    ),
                    const SizedBox(height: 8),
                    TextField(
                      controller: idController,
                      decoration: const InputDecoration(
                        labelText: 'ID Alat (device_id)',
                        hintText: 'Contoh: esp32_trap_01',
                        border: OutlineInputBorder(),
                        isDense: true,
                      ),
                    ),
                    const SizedBox(height: 8),
                    TextField(
                      controller: nameController,
                      decoration: const InputDecoration(
                        labelText: 'Nama Lokasi / Lahan (Opsional)',
                        hintText: 'Contoh: Sawah Blok A',
                        border: OutlineInputBorder(),
                        isDense: true,
                      ),
                    ),
                    if (errorText != null) ...[
                      const SizedBox(height: 8),
                      Text(
                        errorText!,
                        style: const TextStyle(fontSize: 11.5, color: Colors.redAccent),
                      ),
                    ],
                  ],
                ),
              ),
              actions: [
                TextButton(
                  onPressed: isSubmitting ? null : () => Navigator.pop(ctx),
                  child: const Text('Tutup'),
                ),
                ElevatedButton(
                  onPressed: isSubmitting
                      ? null
                      : () async {
                          final devId = idController.text.trim();
                          if (devId.isEmpty) {
                            setDialogState(() => errorText = 'ID alat wajib diisi.');
                            return;
                          }
                          setDialogState(() {
                            isSubmitting = true;
                            errorText = null;
                          });
                          final err = await _insectService.claimDevice(
                            devId,
                            deviceName: nameController.text.trim(),
                          );
                          if (err != null) {
                            setDialogState(() {
                              isSubmitting = false;
                              errorText = err;
                            });
                            return;
                          }
                          if (ctx.mounted) Navigator.pop(ctx);
                          _pollData(isInitial: true);
                        },
                  style: ElevatedButton.styleFrom(
                    backgroundColor: const Color(0xFF396F49),
                    foregroundColor: Colors.white,
                  ),
                  child: isSubmitting
                      ? const SizedBox(
                          width: 16,
                          height: 16,
                          child: CircularProgressIndicator(
                            strokeWidth: 2,
                            color: Colors.white,
                          ),
                        )
                      : const Text('Hubungkan'),
                ),
              ],
            );
          },
        );
      },
    );
  }
}