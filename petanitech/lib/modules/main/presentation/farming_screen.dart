import 'package:dropdown_button2/dropdown_button2.dart';
import 'package:easy_localization/easy_localization.dart';
import 'package:flutter/material.dart';
import 'package:flutter_modular/flutter_modular.dart';
import 'package:petanitech_mobile/core/app_module.dart';
import 'package:petanitech_mobile/presentation/components/seller_ambient_background.dart';
import 'package:petanitech_mobile/data/models/farm_model.dart';
import 'package:petanitech_mobile/data/repositories/farm_repository.dart';
import 'package:petanitech_mobile/modules/device/device_module.dart';
import 'package:petanitech_mobile/modules/disesase/disease_modul.dart';
import 'package:petanitech_mobile/modules/farm/farm_module.dart';
import 'package:petanitech_mobile/modules/monitoring/monitoring_module.dart';
import 'package:petanitech_mobile/utils/weather/weather_service.dart';
import 'weather_forecast_page.dart';

class FarmingScreen extends StatefulWidget {
  const FarmingScreen({super.key});

  @override
  State<FarmingScreen> createState() => _FarmingScreenState();
}

class _FarmingScreenState extends State<FarmingScreen> {
  static const String _allFarmsKey = '__ALL__';

  final FarmRepository _farmRepository = FarmRepository();
  List<FarmModel> _farms = [];
  String _selectedFarmKey = _allFarmsKey;
  bool _isLoadingFarms = true;

  @override
  void initState() {
    super.initState();
    _loadFarms();
  }

  Future<void> _loadFarms() async {
    if (mounted) {
      setState(() => _isLoadingFarms = true);
    }
    try {
      final result = await _farmRepository.getFarms(offset: 0, limit: 100);
      if (!mounted) return;
      result.fold(
        (err) {
          debugPrint('[FarmingScreen] Gagal memuat lahan: $err');
          setState(() => _isLoadingFarms = false);
        },
        (farms) {
          setState(() {
            _farms = farms;
            if (_selectedFarmKey != _allFarmsKey &&
                !farms.any((f) => f.id == _selectedFarmKey)) {
              _selectedFarmKey = _allFarmsKey;
            }
            _isLoadingFarms = false;
          });
        },
      );
    } catch (e) {
      debugPrint('[FarmingScreen] Error memuat lahan: $e');
      if (mounted) {
        setState(() => _isLoadingFarms = false);
      }
    }
  }

  double _areaInHectares(FarmModel farm) {
    final rawSize = (farm.areaSize ?? '0').trim().replaceAll(',', '.');
    final size = double.tryParse(rawSize) ?? 0.0;
    if (size <= 0) return 0.0;

    final unit = (farm.areaUnit ?? 'm2').toLowerCase().trim();
    if (unit == 'ha' || unit == 'hektar' || unit == 'hectare') {
      return size;
    } else if (unit == 'bata' || unit == 'tumbak') {
      return (size * 14.0) / 10000.0;
    }
    // Default m2 / mÃ‚Â²
    return size / 10000.0;
  }

  String _formatAreaLabel(FarmModel farm) {
    final rawSize = (farm.areaSize ?? '0').trim().replaceAll(',', '.');
    final size = double.tryParse(rawSize);
    final sizeStr =
        size != null
            ? _formatNumber(size.round())
            : (farm.areaSize ?? '0');
    final rawUnit = (farm.areaUnit ?? 'm2').trim();
    final unitStr = rawUnit.toLowerCase() == 'm2' ? 'mÃ‚Â²' : rawUnit;
    return '$sizeStr $unitStr';
  }

  String _formatNumber(int value) {
    final s = value.abs().toString();
    final buf = StringBuffer();
    for (int i = 0; i < s.length; i++) {
      if (i > 0 && (s.length - i) % 3 == 0) {
        buf.write('.');
      }
      buf.write(s[i]);
    }
    return value < 0 ? '-${buf.toString()}' : buf.toString();
  }

  String _formatCurrencyShort(double amount) {
    if (amount <= 0) return 'Rp 0';
    if (amount >= 1000000) {
      final jt = amount / 1000000;
      String formatted = jt.toStringAsFixed(1).replaceAll('.', ',');
      if (formatted.endsWith(',0')) {
        formatted = formatted.substring(0, formatted.length - 2);
      }
      return '$formatted JT';
    } else if (amount >= 1000) {
      final rb = amount / 1000;
      String formatted = rb.toStringAsFixed(0);
      return '$formatted RB';
    }
    return 'Rp ${_formatNumber(amount.round())}';
  }

  List<FarmModel> get _selectedFarms {
    if (_selectedFarmKey == _allFarmsKey) {
      return _farms;
    }
    return _farms.where((f) => f.id == _selectedFarmKey).toList();
  }

  @override
  Widget build(BuildContext context) {
    return Scaffold(
      backgroundColor: const Color(0xFFEAF2EC),
      body: SellerAmbientBackground(
        child: RefreshIndicator(
          color: const Color(0xFF40916C),
          onRefresh: _loadFarms,
          child: SingleChildScrollView(
            physics: const AlwaysScrollableScrollPhysics(
              parent: BouncingScrollPhysics(),
            ),
            child: Column(
              crossAxisAlignment: CrossAxisAlignment.start,
              children: [
                _deepPanel(),
                _buttonPanel(),
              ],
            ),
          ),
        ),
      ),
    );
  }

  Widget _deepPanel() {
    final List<Map<String, String>> dropdownItems = [
      {
        'value': _allFarmsKey,
        'label':
            _farms.isEmpty
                ? 'Belum ada lahan aktif'
                : 'Semua Lahan (${_farms.length} aktif)',
      },
      ..._farms
          .where((f) => (f.id ?? '').isNotEmpty)
          .map(
            (farm) => {
              'value': farm.id!,
              'label':
                  '${farm.name?.trim().isNotEmpty == true ? farm.name!.trim() : "Lahan"} (${_formatAreaLabel(farm)})',
            },
          ),
    ];

    return Column(
      crossAxisAlignment: CrossAxisAlignment.start,
      children: [
        Container(
          margin: const EdgeInsets.fromLTRB(16, 12, 16, 0),
          padding: const EdgeInsets.all(18),
          decoration: BoxDecoration(
            color: Colors.white,
            borderRadius: BorderRadius.circular(24),
            border: Border.all(color: const Color(0xFFDDE8E0)),
            boxShadow: [
              BoxShadow(
                color: const Color(0xFF183326).withValues(alpha: 0.04),
                blurRadius: 12,
                offset: const Offset(0, 4),
              ),
            ],
          ),
          child: Row(
            children: [
              Expanded(
                child: Column(
                  crossAxisAlignment: CrossAxisAlignment.start,
                  children: [
                    Container(
                      padding: const EdgeInsets.symmetric(
                        horizontal: 10,
                        vertical: 4,
                      ),
                      decoration: BoxDecoration(
                        color: const Color(0xFFECF39E),
                        borderRadius: BorderRadius.circular(999),
                      ),
                      child: const Text(
                        'PERTANIAN',
                        style: TextStyle(
                          color: Color(0xFF183326),
                          fontSize: 10.5,
                          fontWeight: FontWeight.w700,
                        ),
                      ),
                    ),
                    const SizedBox(height: 9),
                    Text(
                      "Lahan".tr(),
                      style: const TextStyle(
                        color: Color(0xFF183326),
                        fontSize: 22,
                        fontWeight: FontWeight.w800,
                        letterSpacing: -0.3,
                      ),
                    ),
                  ],
                ),
              ),
              const SizedBox(width: 12),
              Container(
                width: 40,
                height: 40,
                decoration: BoxDecoration(
                  color: const Color(0xFFF2FBF5),
                  shape: BoxShape.circle,
                  border: Border.all(color: const Color(0xFFDDE8E0)),
                ),
                child: const Icon(
                  Icons.agriculture_rounded,
                  color: Color(0xFF40916C),
                  size: 21,
                ),
              ),
            ],
          ),
        ),
        Padding(
          padding: const EdgeInsets.fromLTRB(16, 12, 16, 18),
          child: Column(
            crossAxisAlignment: CrossAxisAlignment.start,
            children: [
              DropdownSearch(
                items: dropdownItems,
                selectedValue: _selectedFarmKey,
                onChanged: (value) {
                  if (value != null) {
                    setState(() => _selectedFarmKey = value);
                  }
                },
              ),
              const SizedBox(height: 16),
              _gridCardPanel(),
            ],
          ),
        ),
      ],
    );
  }

  Widget _gridCardPanel() {
    final activeFarms = _selectedFarms;
    final farmCount = activeFarms.length;
    final totalHa = activeFarms.fold<double>(
      0.0,
      (sum, farm) => sum + _areaInHectares(farm),
    );

    // Estimasi agronomi berbasis luas lahan aktual dari database (per hektar):
    // - Hasil panen padi rata-rata: 6.000 Kg / ha
    // - Kebutuhan pupuk dasar: 300 Kg / ha
    // - Biaya operasional & perawatan: Rp 10.000.000 / ha
    // - Estimasi harga jual gabah: Rp 6.500 / Kg (Rp 39.000.000 / ha)
    final double estHarvestKg = totalHa * 6000.0;
    final double estFertilizerKg = totalHa * 300.0;
    final double estCostIdr = totalHa * 10000000.0;
    final double estRevenueIdr = estHarvestKg * 6500.0;

    final String harvestText =
        _isLoadingFarms ? '...' : '${_formatNumber(estHarvestKg.round())} Kg';
    final String fertilizerText =
        _isLoadingFarms
            ? '...'
            : '${_formatNumber(estFertilizerKg.round())} Kg';
    final String costText =
        _isLoadingFarms ? '...' : _formatCurrencyShort(estCostIdr);
    final String revenueText =
        _isLoadingFarms ? '...' : _formatCurrencyShort(estRevenueIdr);
    final String countStr = _isLoadingFarms ? '-' : '$farmCount';

    return SizedBox(
      width: double.infinity,
      child: Column(
        children: [
          Row(
            children: [
              Expanded(
                child: _itemGridCardPanel(
                  const Icon(
                    Icons.calculate,
                    color: Color(0xFF40916C),
                    size: 16,
                  ),
                  const Color(0xFF40916C),
                  "Hasil Panen (Est)",
                  harvestText,
                  countStr,
                ),
              ),
              const SizedBox(width: 12),
              Expanded(
                child: _itemGridCardPanel(
                  const Icon(
                    Icons.health_and_safety,
                    color: Color(0xFFDC2626),
                    size: 16,
                  ),
                  const Color(0xFFDC2626),
                  "Total Pupuk (Est)",
                  fertilizerText,
                  countStr,
                ),
              ),
            ],
          ),
          const SizedBox(height: 12),
          Row(
            children: [
              Expanded(
                child: _itemGridCardPanel(
                  const Icon(
                    Icons.wallet,
                    color: Color(0xFFD97706),
                    size: 16,
                  ),
                  const Color(0xFFD97706),
                  "Biaya (Est)",
                  costText,
                  countStr,
                ),
              ),
              const SizedBox(width: 12),
              Expanded(
                child: _itemGridCardPanel(
                  const Icon(
                    Icons.shopping_cart_checkout,
                    color: Color(0xFF2563EB),
                    size: 16,
                  ),
                  const Color(0xFF2563EB),
                  "Harga Jual (Est)",
                  revenueText,
                  countStr,
                ),
              ),
            ],
          ),
        ],
      ),
    );
  }

  Widget _buttonPanel() {
    return Builder(
      builder: (context) {
        return Container(
          width: double.infinity,
          decoration: BoxDecoration(
            borderRadius: const BorderRadius.vertical(top: Radius.circular(28)),
            color: Colors.white,
            border: Border.all(color: const Color(0xFFE8EFEA)),
            boxShadow: [
              BoxShadow(
                color: Colors.black.withValues(alpha: 0.04),
                blurRadius: 12,
                offset: const Offset(0, -2),
              ),
            ],
          ),
          child: Column(
            children: [
              Container(
                width: 44,
                height: 5,
                margin: const EdgeInsets.symmetric(vertical: 16.0),
                decoration: BoxDecoration(
                  borderRadius: BorderRadius.circular(100),
                  color: const Color(0xFFD5E2DA),
                ),
              ),
              Container(
                padding: const EdgeInsets.symmetric(horizontal: 16.0),
                child: GridView.count(
                  crossAxisCount: 3,
                  shrinkWrap: true,
                  mainAxisSpacing: 12,
                  crossAxisSpacing: 12,
                  childAspectRatio: 1.05,
                  physics: const NeverScrollableScrollPhysics(),
                  children: [
                    _menuItem("Lahan", Icons.grid_3x3, () {
                      Modular.to
                          .pushNamed(
                            AppModule.areaRoute + FarmModule.indexRoute,
                          )
                          .then((_) => _loadFarms());
                    }),
                    _menuItem("Device", Icons.device_hub, () {
                      Modular.to.pushNamed(
                        AppModule.deviceRoute + DeviceModule.indexRoute,
                      );
                    }),
                    _menuItem("Monitoring", Icons.bar_chart, () {
                      Modular.to.pushNamed(
                        AppModule.monitoringRoute +
                            MonitoringModule.indexRoute,
                      );
                    }),
                    _menuItem("Penyakit", Icons.healing, () {
                      Modular.to.pushNamed(
                        '/disease${DiseaseModule.predictionChatRoute}',
                      );
                    }),
                    _menuItem("Keuangan", Icons.wallet_rounded, () {}),
                    _menuItem("Jual Beli", Icons.handshake, () {}),
                    _menuItem("Prediksi Cuaca", Icons.cloud, () {
                      showModalBottomSheet(
                        context: context,
                        isScrollControlled: true,
                        backgroundColor: Colors.transparent,
                        builder:
                            (context) => DraggableScrollableSheet(
                              expand: false,
                              initialChildSize: 0.65,
                              minChildSize: 0.4,
                              maxChildSize: 0.95,
                              builder: (context, scrollController) {
                                return Container(
                                  decoration: const BoxDecoration(
                                    color: Colors.white,
                                    borderRadius: BorderRadius.vertical(
                                      top: Radius.circular(24),
                                    ),
                                  ),
                                  padding: EdgeInsets.only(
                                    top: 16,
                                    left: 16,
                                    right: 16,
                                    bottom:
                                        MediaQuery.of(context)
                                            .viewInsets
                                            .bottom +
                                        16,
                                  ),
                                  child: SingleChildScrollView(
                                    controller: scrollController,
                                    child: _WeatherPredictionPanel(),
                                  ),
                                );
                              },
                            ),
                      );
                    }),
                    _menuItem("Tanya Ahli", Icons.question_answer, () {}),
                    _menuItem("Toko Tani", Icons.store, () {}),
                  ],
                ),
              ),
              const SizedBox(height: 110),
            ],
          ),
        );
      },
    );
  }
}

class _WeatherPredictionPanel extends StatefulWidget {
  @override
  __WeatherPredictionPanelState createState() =>
      __WeatherPredictionPanelState();
}

class __WeatherPredictionPanelState extends State<_WeatherPredictionPanel> {
  int _daysAhead = 7;
  bool _loading = false;
  String? _error;
  WeatherForecastResult? _forecast;
  List<DailyWeatherForecast> _data = [];

  @override
  void initState() {
    super.initState();
    _fetch();
  }

  Future<void> _fetch() async {
    setState(() {
      _loading = true;
      _error = null;
    });
    try {
      final result = await WeatherService.getDetailedForecast(days: _daysAhead);
      if (mounted) {
        setState(() {
          _forecast = result;
          _data = result.daily.take(_daysAhead).toList();
        });
      }
    } catch (e) {
      if (mounted) {
        setState(() {
          _error = 'Gagal memuat data cuaca: $e';
        });
      }
    } finally {
      if (mounted) {
        setState(() => _loading = false);
      }
    }
  }

  @override
  Widget build(BuildContext context) {
    return Padding(
      padding: const EdgeInsets.all(16),
      child: Column(
        crossAxisAlignment: CrossAxisAlignment.start,
        children: [
          Row(
            children: [
              const Expanded(
                child: Text(
                  'Prediksi Cuaca Real-Time',
                  style: TextStyle(fontSize: 18, fontWeight: FontWeight.bold, color: Color(0xFF183326)),
                ),
              ),
              TextButton.icon(
                onPressed: () {
                  Navigator.pop(context);
                  Navigator.of(context, rootNavigator: true).push(
                    MaterialPageRoute(
                      builder: (_) => const WeatherForecastPage(),
                    ),
                  );
                },
                icon: const Icon(Icons.open_in_new_rounded, size: 16, color: Color(0xFF40916C)),
                label: const Text(
                  'Detail',
                  style: TextStyle(color: Color(0xFF40916C), fontWeight: FontWeight.w700),
                ),
              ),
            ],
          ),
          if (_forecast != null) ...[
            const SizedBox(height: 2),
            Row(
              children: [
                const Icon(Icons.location_on_rounded, size: 14, color: Color(0xFF40916C)),
                const SizedBox(width: 4),
                Text(
                  '${_forecast!.locationName} \u2022 ${_forecast!.currentTemp.toStringAsFixed(1)}Ã‚\u00B0C \u2022 Kelembapan ${_forecast!.currentHumidity.toStringAsFixed(0)}%',
                  style: const TextStyle(fontSize: 12, color: Color(0xFF64746A), fontWeight: FontWeight.w600),
                ),
              ],
            ),
          ],
          const SizedBox(height: 12),
          Wrap(
            spacing: 8,
            children:
                [1, 7, 14, 16].map((d) {
                  return ChoiceChip(
                    label: Text('$d hari'),
                    selected: _daysAhead == d,
                    onSelected: (_) {
                      setState(() => _daysAhead = d);
                      _fetch();
                    },
                  );
                }).toList(),
          ),
          const SizedBox(height: 16),
          if (_loading)
            const Center(
              child: Padding(
                padding: EdgeInsets.symmetric(vertical: 24),
                child: CircularProgressIndicator(color: Color(0xFF40916C)),
              ),
            )
          else if (_error != null)
            Column(
              crossAxisAlignment: CrossAxisAlignment.start,
              children: [
                Text(_error!, style: const TextStyle(color: Colors.redAccent)),
                const SizedBox(height: 8),
                ElevatedButton(onPressed: _fetch, child: const Text('Coba Lagi')),
              ],
            )
          else if (_data.isEmpty)
            const Text('Tidak ada data prakiraan cuaca.')
          else
            _buildList(),
        ],
      ),
    );
  }

  Widget _buildList() {
    final maxRain = _data.map((d) => d.precipitationMm).reduce((a, b) => a > b ? a : b);
    final totalRain = _data.map((d) => d.precipitationMm).reduce((a, b) => a + b);

    String advice;
    if (maxRain < 1.0) {
      advice = 'Cuaca dominan cerah, cocok untuk penyemprotan pestisida dan panen.';
    } else if (maxRain < 5.0) {
      advice = 'Hujan ringan-sedang, baik untuk pemupukan dan pantau kelembapan.';
    } else {
      advice = 'Potensi hujan lebat, pastikan sistem drainase lahan bekerja baik.';
    }

    final tiles = List.generate(_data.length, (i) {
      final item = _data[i];
      final mm = item.precipitationMm;
      final icon = _getIcon(mm);
      final label = _getLabel(mm);
      final formatter = DateFormat('EEEE, dd MMM', 'id');

      return ListTile(
        contentPadding: EdgeInsets.zero,
        leading: Icon(icon, color: mm >= 5.0 ? Colors.blue.shade700 : (mm >= 1.0 ? Colors.blueGrey : Colors.orange.shade700)),
        title: Text(formatter.format(item.date)),
        subtitle: Text(
          '$label (${mm.toStringAsFixed(1)} mm \u2022 Peluang ${item.precipitationProbability}% \u2022 ${item.tempMin.toStringAsFixed(0)}Ã‚\u00B0-${item.tempMax.toStringAsFixed(0)}Ã‚\u00B0C)',
        ),
      );
    });

    return Column(
      crossAxisAlignment: CrossAxisAlignment.start,
      children: [
        ...tiles,
        const SizedBox(height: 12),
        const Divider(),
        Text(
          'Total curah hujan $_daysAhead hari: ${totalRain.toStringAsFixed(1)} mm',
          style: const TextStyle(fontWeight: FontWeight.w600),
        ),
        const SizedBox(height: 4),
        Text(
          'Saran: $advice',
          style: const TextStyle(fontStyle: FontStyle.italic),
        ),
        const SizedBox(height: 100),
      ],
    );
  }

  IconData _getIcon(double mm) {
    if (mm < 1.0) return Icons.wb_sunny;
    if (mm < 2.0) return Icons.cloud;
    if (mm < 5.0) return Icons.cloud_queue;
    return Icons.thunderstorm;
  }

  String _getLabel(double mm) {
    if (mm < 1.0) return 'Cerah';
    if (mm < 2.0) return 'Hujan ringan';
    if (mm < 5.0) return 'Hujan sedang';
    return 'Hujan lebat';
  }
}

Widget _itemGridCardPanel(
  Icon icon,
  Color color,
  String title,
  String value,
  String farm,
) {
  Color pastelBg = const Color(0xFFEAF4EE);
  if (color == Colors.red || color == const Color(0xFFDC2626)) {
    pastelBg = const Color(0xFFFDECEC);
  } else if (color == Colors.orange || color == const Color(0xFFD97706)) {
    pastelBg = const Color(0xFFFEF6E6);
  } else if (color == Colors.blue || color == const Color(0xFF2563EB)) {
    pastelBg = const Color(0xFFEAF2FE);
  }

  return Container(
    decoration: BoxDecoration(
      color: Colors.white,
      borderRadius: BorderRadius.circular(22),
      border: Border.all(color: const Color(0xFFE8EFEA)),
      boxShadow: [
        BoxShadow(
          color: Colors.black.withValues(alpha: 0.04),
          blurRadius: 12,
          offset: const Offset(0, 4),
        ),
      ],
    ),
    height: 124,
    padding: const EdgeInsets.all(14),
    child: Column(
      crossAxisAlignment: CrossAxisAlignment.start,
      children: [
        Row(
          children: [
            Container(
              width: 28,
              height: 28,
              decoration: BoxDecoration(
                color: pastelBg,
                borderRadius: BorderRadius.circular(10),
              ),
              child: Center(child: icon),
            ),
            const SizedBox(width: 8),
            Expanded(
              child: Text(
                title,
                maxLines: 1,
                overflow: TextOverflow.ellipsis,
                style: const TextStyle(
                  fontWeight: FontWeight.w600,
                  fontSize: 12,
                  color: Color(0xFF4B5E52),
                ),
              ),
            ),
          ],
        ),
        Expanded(
          child: Align(
            alignment: Alignment.centerLeft,
            child: Text(
              value,
              maxLines: 1,
              overflow: TextOverflow.ellipsis,
              style: const TextStyle(
                fontSize: 21,
                fontWeight: FontWeight.w800,
                color: Color(0xFF183326),
                letterSpacing: -0.3,
              ),
            ),
          ),
        ),
        Text(
          "dari $farm lahan aktif",
          maxLines: 1,
          overflow: TextOverflow.ellipsis,
          style: const TextStyle(
            fontSize: 11.5,
            fontWeight: FontWeight.w500,
            color: Color(0xFF6B7C72),
          ),
        ),
      ],
    ),
  );
}

Widget _menuItem(String title, IconData icon, VoidCallback onTap) {
  return GestureDetector(
    onTap: onTap,
    child: Container(
      padding: const EdgeInsets.symmetric(horizontal: 6, vertical: 10),
      decoration: BoxDecoration(
        borderRadius: BorderRadius.circular(22),
        color: const Color(0xFFF2FBF5),
        border: Border.all(color: const Color(0xFFDDE8E0)),
      ),
      child: Column(
        mainAxisAlignment: MainAxisAlignment.center,
        children: [
          Icon(icon, size: 28, color: const Color(0xFF40916C)),
          const SizedBox(height: 8),
          Text(
            title,
            maxLines: 2,
            overflow: TextOverflow.ellipsis,
            style: const TextStyle(
              color: Color(0xFF183326),
              fontSize: 12.5,
              fontWeight: FontWeight.w600,
              height: 1.2,
            ),
            textAlign: TextAlign.center,
          ),
        ],
      ),
    ),
  );
}

class DropdownSearch extends StatefulWidget {
  const DropdownSearch({
    super.key,
    required this.items,
    required this.onChanged,
    this.selectedValue,
  });

  final List<Map<String, String>> items;
  final ValueChanged<String?> onChanged;
  final String? selectedValue;

  @override
  State<DropdownSearch> createState() => _DropdownSearchState();
}

class _DropdownSearchState extends State<DropdownSearch> {
  late final TextEditingController _textEditingController;

  @override
  void initState() {
    super.initState();
    _textEditingController = TextEditingController();
  }

  @override
  void dispose() {
    _textEditingController.dispose();
    super.dispose();
  }

  @override
  Widget build(BuildContext context) {
    final validSelected =
        widget.items.any((item) => item['value'] == widget.selectedValue)
            ? widget.selectedValue
            : (widget.items.isNotEmpty ? widget.items.first['value'] : null);

    return Container(
      width: double.infinity,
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
      padding: const EdgeInsets.symmetric(vertical: 4.0),
      child: DropdownButtonHideUnderline(
        child: DropdownButton2<String>(
          isExpanded: true,
          hint: const Text(
            'Pilih Lahan',
            style: TextStyle(fontSize: 13.5, color: Color(0xFF8A9A90)),
          ),
          style: const TextStyle(
            fontSize: 14,
            fontWeight: FontWeight.w600,
            color: Color(0xFF183326),
          ),
          iconStyleData: const IconStyleData(
            icon: Icon(
              Icons.keyboard_arrow_down_rounded,
              color: Color(0xFF40916C),
            ),
            iconSize: 22,
          ),
          items:
              widget.items
                  .map(
                    (item) => DropdownMenuItem<String>(
                      value: item['value'],
                      child: Text(
                        item['label'] ?? '',
                        style: const TextStyle(
                          fontSize: 14,
                          color: Color(0xFF183326),
                        ),
                        overflow: TextOverflow.ellipsis,
                      ),
                    ),
                  )
                  .toList(),
          value: validSelected,
          onChanged: (value) {
            widget.onChanged(value);
          },
          buttonStyleData: const ButtonStyleData(
            padding: EdgeInsets.symmetric(horizontal: 16),
            height: 44,
            width: 200,
          ),
          dropdownStyleData: DropdownStyleData(
            maxHeight: 220,
            decoration: BoxDecoration(
              color: Colors.white,
              borderRadius: BorderRadius.circular(22),
              border: Border.all(color: const Color(0xFFDDE8E0)),
            ),
          ),
          menuItemStyleData: const MenuItemStyleData(height: 40),
          dropdownSearchData: DropdownSearchData(
            searchController: _textEditingController,
            searchInnerWidgetHeight: 50,
            searchInnerWidget: Container(
              height: 50,
              padding: const EdgeInsets.only(
                top: 8,
                bottom: 4,
                right: 8,
                left: 8,
              ),
              child: TextFormField(
                expands: true,
                maxLines: null,
                controller: _textEditingController,
                decoration: InputDecoration(
                  isDense: true,
                  contentPadding: const EdgeInsets.symmetric(
                    horizontal: 10,
                    vertical: 8,
                  ),
                  hintText: 'Cari lahan...',
                  hintStyle: const TextStyle(fontSize: 12),
                  border: OutlineInputBorder(
                    borderRadius: BorderRadius.circular(12),
                    borderSide: const BorderSide(color: Color(0xFFDDE8E0)),
                  ),
                ),
              ),
            ),
            searchMatchFn: (item, searchValue) {
              final label =
                  widget.items
                      .firstWhere(
                        (e) => e['value'] == item.value,
                        orElse: () => {'label': ''},
                      )['label']
                      ?.toLowerCase() ??
                  '';
              return label.contains(searchValue.toLowerCase());
            },
          ),
          onMenuStateChange: (isOpen) {
            if (!isOpen) _textEditingController.clear();
          },
        ),
      ),
    );
  }
}