import 'package:dropdown_button2/dropdown_button2.dart';
import 'package:easy_localization/easy_localization.dart';
import 'package:flutter/material.dart';
import 'package:flutter_modular/flutter_modular.dart';
import 'package:petanitech_mobile/core/app_module.dart';
import 'package:petanitech_mobile/modules/farm/farm_module.dart';
import 'package:petanitech_mobile/modules/main/main_module.dart';
import 'package:petanitech_mobile/modules/monitoring/monitoring_module.dart';
import 'package:petanitech_mobile/utils/weather/weather_service.dart';

class FarmingScreen extends StatefulWidget {
  const FarmingScreen({super.key});

  @override
  State<FarmingScreen> createState() => _FarmingScreenState();
}

class _FarmingScreenState extends State<FarmingScreen> {
  @override
  Widget build(BuildContext context) {
    return Scaffold(
      backgroundColor: const Color(0xFFF2F8F5),
      body: SingleChildScrollView(
        physics: const BouncingScrollPhysics(),
        child: Column(
          crossAxisAlignment: CrossAxisAlignment.start,
          children: [_deepPanel(), _buttonPanel()],
        ),
      ),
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
  List<double>? _data;

  @override
  void initState() {
    super.initState();
    _fetch();
  }

  Future<void> _fetch() async {
    setState(() => _loading = true);
    try {
      final all = await WeatherService.getForecast();
      setState(() {
        _data = all.take(_daysAhead).toList();
      });
    } catch (e) {
      print('Error fetching forecast: $e');
    } finally {
      setState(() => _loading = false);
    }
  }

  @override
  Widget build(BuildContext context) {
    return Padding(
      padding: const EdgeInsets.all(16),
      child: Column(
        crossAxisAlignment: CrossAxisAlignment.start,
        children: [
          const Text(
            'Prediksi Cuaca',
            style: TextStyle(fontSize: 18, fontWeight: FontWeight.bold),
          ),
          const SizedBox(height: 12),
          Wrap(
            spacing: 8,
            children:
                [1, 7, 14, 30].map((d) {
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
            const Center(child: CircularProgressIndicator())
          else if (_data == null || _data!.isEmpty)
            const Text('Tidak ada data.')
          else
            _buildList(),
        ],
      ),
    );
  }

  Widget _buildList() {
    final today = DateTime.now();
    final maxRain = _data!.reduce((a, b) => a > b ? a : b);
    final totalRain = _data!.reduce((a, b) => a + b);

    String advice;
    if (maxRain == 0) {
      advice = 'Cuaca cerah, cocok untuk penyemprotan pestisida dan panen.';
    } else if (maxRain < 2) {
      advice = 'Hujan ringan, baik untuk pemupukan.';
    } else if (maxRain < 5) {
      advice = 'Hujan sedang, pastikan sistem drainase bekerja baik.';
    } else {
      advice = 'Hujan lebat, hindari aktivitas berat di lahan.';
    }

    final tiles = List.generate(_data!.length, (i) {
      final date = today.add(Duration(days: i + 1));
      final mm = _data![i];
      final icon = _getIcon(mm);
      final label = _getLabel(mm);
      final formatter = DateFormat('EEEE, dd MMM', 'id');

      return ListTile(
        leading: Icon(icon, color: Colors.blue),
        title: Text(formatter.format(date)),
        subtitle: Text('$label (${mm.toStringAsFixed(1)} mm)'),
      );
    });

    return Column(
      crossAxisAlignment: CrossAxisAlignment.start,
      children: [
        ...tiles,
        const SizedBox(height: 12),
        Divider(),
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
    if (mm == 0) return Icons.wb_sunny;
    if (mm < 2) return Icons.cloud;
    if (mm < 5) return Icons.cloud_queue;
    return Icons.thunderstorm;
  }

  String _getLabel(double mm) {
    if (mm == 0) return 'Cerah';
    if (mm < 2) return 'Hujan ringan';
    if (mm < 5) return 'Hujan sedang';
    return 'Hujan lebat';
  }
}

Widget _deepPanel() {
  final List<String> items = [
    'Lahan Padi',
    'Lahan Jagung',
    'Lahan Gandum',
    'Lahan Kedelai',
    'Lahan Kentang',
    'Lahan Tomat',
    'Lahan Cabai',
    'Lahan Terong',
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
          border: Border.all(color: const Color(0xFFE2ECE6)),
          boxShadow: [
            BoxShadow(
              color: const Color(0xFF163A24).withValues(alpha: 0.04),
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
                      color: const Color(0xFFEBF79C),
                      borderRadius: BorderRadius.circular(999),
                    ),
                    child: const Text(
                      'PERTANIAN',
                      style: TextStyle(
                        color: Color(0xFF163A24),
                        fontSize: 10.5,
                        fontWeight: FontWeight.w700,
                      ),
                    ),
                  ),
                  const SizedBox(height: 9),
                  Text(
                    "Lahan".tr(),
                    style: const TextStyle(
                      color: Color(0xFF163A24),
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
                color: const Color(0xFFF4F8F5),
                shape: BoxShape.circle,
                border: Border.all(color: const Color(0xFFE2ECE6)),
              ),
              child: const Icon(
                Icons.agriculture_rounded,
                color: Color(0xFF24613B),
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
            DropdownSearch(items: items, onChanged: (item) {}),
            const SizedBox(height: 16),
            _gridCardPanel(),
          ],
        ),
      ),
    ],
  );
}

Widget _gridCardPanel() {
  return SizedBox(
    width: double.infinity,
    child: Column(
      children: [
        Row(
          children: [
            Expanded(
              child: _itemGridCardPanel(
                const Icon(Icons.calculate, color: Color(0xFF24613B), size: 16),
                const Color(0xFF24613B),
                "Hasil Panen (Est)",
                "102.000 Kg",
                "2",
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
                "100 Kg",
                "2",
              ),
            ),
          ],
        ),
        const SizedBox(height: 12),
        Row(
          children: [
            Expanded(
              child: _itemGridCardPanel(
                const Icon(Icons.wallet, color: Color(0xFFD97706), size: 16),
                const Color(0xFFD97706),
                "Biaya (Est)",
                "5,1 JT",
                "2",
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
                "68 JT",
                "2",
              ),
            ),
          ],
        ),
      ],
    ),
  );
}

Widget _itemGridCardPanel(
  Icon icon,
  Color color,
  String title,
  String value,
  String farm,
) {
  Color pastelBg = const Color(0xFFEAF5EE);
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
                color: Color(0xFF163A24),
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
                    Modular.to.pushNamed(
                      AppModule.areaRoute + FarmModule.indexRoute,
                    );
                  }),
                  _menuItem("Device", Icons.device_hub, () {}),
                  _menuItem("Monitoring", Icons.bar_chart, () {
                    Modular.to.pushNamed(
                      AppModule.monitoringRoute + MonitoringModule.indexRoute,
                    );
                  }),
                  _menuItem("Penyakit", Icons.healing, () {}),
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
                                      MediaQuery.of(context).viewInsets.bottom +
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

Widget _menuItem(String title, IconData icon, VoidCallback onTap) {
  return GestureDetector(
    onTap: onTap,
    child: Container(
      padding: const EdgeInsets.symmetric(horizontal: 6, vertical: 10),
      decoration: BoxDecoration(
        borderRadius: BorderRadius.circular(20),
        color: const Color(0xFFF4F8F5),
        border: Border.all(color: const Color(0xFFE2ECE6)),
      ),
      child: Column(
        mainAxisAlignment: MainAxisAlignment.center,
        children: [
          Icon(icon, size: 28, color: const Color(0xFF24613B)),
          const SizedBox(height: 8),
          Text(
            title,
            maxLines: 2,
            overflow: TextOverflow.ellipsis,
            style: const TextStyle(
              color: Color(0xFF163A24),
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
  });

  final List<String> items;
  final ValueChanged<String?> onChanged;

  @override
  State<DropdownSearch> createState() => _DropdownSearchState();
}

class _DropdownSearchState extends State<DropdownSearch> {
  late final TextEditingController _textEditingController;
  String? _selectedValue;

  @override
  void initState() {
    super.initState();
    _textEditingController = TextEditingController();
  }

  @override
  Widget build(BuildContext context) {
    return Container(
      width: double.infinity,
      decoration: BoxDecoration(
        color: Colors.white,
        borderRadius: BorderRadius.circular(20),
        border: Border.all(color: const Color(0xFFE2ECE6)),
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
            'Select Item',
            style: TextStyle(fontSize: 13.5, color: Color(0xFF8A9A90)),
          ),
          style: const TextStyle(
            fontSize: 14,
            fontWeight: FontWeight.w600,
            color: Color(0xFF163A24),
          ),
          iconStyleData: const IconStyleData(
            icon: Icon(
              Icons.keyboard_arrow_down_rounded,
              color: Color(0xFF24613B),
            ),
            iconSize: 22,
          ),
          items:
              widget.items
                  .map(
                    (item) => DropdownMenuItem(
                      value: item,
                      child: Text(
                        item,
                        style: const TextStyle(
                          fontSize: 14,
                          color: Color(0xFF163A24),
                        ),
                      ),
                    ),
                  )
                  .toList(),
          value: _selectedValue,
          onChanged: (value) {
            setState(() => _selectedValue = value);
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
              borderRadius: BorderRadius.circular(18),
              border: Border.all(color: const Color(0xFFE2ECE6)),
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
                  hintText: 'Search for an item...',
                  hintStyle: const TextStyle(fontSize: 12),
                  border: OutlineInputBorder(
                    borderRadius: BorderRadius.circular(12),
                    borderSide: const BorderSide(color: Color(0xFFE2ECE6)),
                  ),
                ),
              ),
            ),
            searchMatchFn:
                (item, searchValue) =>
                    item.value.toString().contains(searchValue),
          ),
          onMenuStateChange: (isOpen) {
            if (!isOpen) _textEditingController.clear();
          },
        ),
      ),
    );
  }
}
