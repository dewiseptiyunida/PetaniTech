import 'package:flutter/material.dart';
import 'package:flutter_bloc/flutter_bloc.dart';
import 'package:flutter_modular/flutter_modular.dart';
import 'package:infinite_scroll_pagination/infinite_scroll_pagination.dart';
import 'package:petanitech_mobile/data/models/farm_model.dart';
import 'package:petanitech_mobile/modules/farm/logic/blocs/farm/farm_bloc.dart';
import 'package:petanitech_mobile/modules/farm/logic/blocs/farm/farm_event.dart';
import 'package:petanitech_mobile/modules/farm/presentation/components/item_farm.dart';
import 'package:petanitech_mobile/modules/farm/presentation/farm_create_screen.dart';
import 'package:petanitech_mobile/utils/coordinate/coordinate_helper.dart';

class FarmScreen extends StatefulWidget {
  const FarmScreen({super.key});

  @override
  State<FarmScreen> createState() => _FarmScreenState();
}

class _FarmScreenState extends State<FarmScreen> {
  @override
  void initState() {
    super.initState();
    Modular.get<FarmBloc>().add(LoadFarms());
  }

  @override
  Widget build(BuildContext context) {
    return Scaffold(
      backgroundColor: const Color(0xFFFAF9F6),
      appBar: AppBar(
        title: const Text(
          'Lahan',
          style: TextStyle(
            color: Color(0xFF183326),
            fontWeight: FontWeight.w800,
          ),
        ),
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
                onTap: () {
                  Navigator.push(
                    context,
                    MaterialPageRoute(builder: (_) => const FarmCreateScreen()),
                  ).then((_) {
                    Modular.get<FarmBloc>().add(RefreshFarms());
                  });
                },
                child: const SizedBox(
                  width: 40,
                  height: 40,
                  child: Icon(Icons.add, color: Color(0xFF40916C)),
                ),
              ),
            ),
          ),
        ],
        backgroundColor: const Color(0xFFFAF9F6),
        foregroundColor: const Color(0xFF183326),
        surfaceTintColor: const Color(0xFFFAF9F6),
        elevation: 0,
        scrolledUnderElevation: 0,
      ),
      body: Container(
        padding: const EdgeInsets.symmetric(horizontal: 16.0),
        child: Column(
          crossAxisAlignment: CrossAxisAlignment.start,
          children: [
            const SizedBox(height: 16),
            TextField(
              decoration: InputDecoration(
                hintText: 'Cari',
                prefixIcon: const Icon(Icons.search, color: Color(0xFF40916C)),
                filled: true,
                fillColor: Colors.white,
                border: OutlineInputBorder(
                  borderRadius: BorderRadius.circular(18),
                  borderSide: const BorderSide(color: Color(0xFFDDE8E0)),
                ),
                enabledBorder: OutlineInputBorder(
                  borderRadius: BorderRadius.circular(18),
                  borderSide: const BorderSide(color: Color(0xFFDDE8E0)),
                ),
                focusedBorder: OutlineInputBorder(
                  borderRadius: BorderRadius.circular(18),
                  borderSide: const BorderSide(color: Color(0xFF40916C)),
                ),
                contentPadding: const EdgeInsets.symmetric(vertical: 8.0),
              ),
            ),
            const SizedBox(height: 16),
            Expanded(
              child: BlocBuilder<FarmBloc, PagingState<int, FarmModel>>(
                bloc: Modular.get<FarmBloc>(),
                builder: (context, state) {
                  return RefreshIndicator(
                    onRefresh: () async {
                      Future.sync(
                        () => Modular.get<FarmBloc>().add(RefreshFarms()),
                      );
                    },
                    child: PagedGridView(
                      state: state,
                      padding: const EdgeInsets.only(bottom: 116),
                      fetchNextPage: () {
                        Modular.get<FarmBloc>().add(LoadFarms());
                      },
                      gridDelegate:
                          const SliverGridDelegateWithFixedCrossAxisCount(
                            childAspectRatio: 100 / 135,
                            crossAxisSpacing: 16.0,
                            mainAxisSpacing: 16.0,
                            crossAxisCount: 2,
                          ),
                      builderDelegate: PagedChildBuilderDelegate<FarmModel>(
                        itemBuilder:
                            (context, item, index) => ItemFarm(
                              title: item.name ?? '',
                              address: item.address ?? '',
                              size:
                                  double.tryParse(
                                    item.areaSize ?? '0',
                                  )?.toStringAsFixed(2) ??
                                  (item.areaSize ?? '0'),
                              unit:
                                  (item.areaUnit != null &&
                                          item.areaUnit!.isNotEmpty)
                                      ? (item.areaUnit == 'm2'
                                          ? 'mÂ²'
                                          : item.areaUnit!)
                                      : 'mÂ²',
                              polygon:
                                  (item.location?.coordinates != null &&
                                          item
                                              .location!
                                              .coordinates!
                                              .isNotEmpty)
                                      ? CoordinateHelper.convertToLatLng(
                                        item.location!.coordinates![0],
                                      )
                                      : [],
                            ),
                      ),
                    ),
                  );
                },
              ),
            ),
          ],
        ),
      ),
    );
  }
}
