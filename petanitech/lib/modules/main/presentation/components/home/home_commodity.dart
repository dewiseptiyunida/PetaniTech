import 'package:flutter/material.dart';
import 'package:flutter_bloc/flutter_bloc.dart';
import 'package:flutter_modular/flutter_modular.dart';
import 'package:petanitech_mobile/core/consts.dart';
import 'package:petanitech_mobile/data/models/commodity_model.dart';
import 'package:petanitech_mobile/modules/main/logic/blocs/home/home_bloc.dart';
import 'package:petanitech_mobile/modules/main/logic/blocs/home/home_state.dart';
import 'package:petanitech_mobile/utils/client/api_client.dart';
import 'package:shimmer/shimmer.dart';

class HomeCommodity extends StatelessWidget {
  const HomeCommodity({super.key});

  @override
  Widget build(BuildContext context) {
    return BlocProvider.value(
      value: Modular.get<HomeBloc>(),
      child: BlocBuilder<HomeBloc, HomeState>(
        builder: (context, state) {
          return Column(
            crossAxisAlignment: CrossAxisAlignment.start,
            mainAxisAlignment: MainAxisAlignment.start,
            children: [
              const Padding(
                padding: EdgeInsets.only(
                  left: Consts.padding16,
                  right: Consts.padding16,
                  top: 18,
                  bottom: 10,
                ),
                child: Align(
                  alignment: Alignment.centerLeft,
                  child: Text(
                    "Komoditas",
                    style: TextStyle(
                      color: Color(0xFF163A24),
                      fontWeight: FontWeight.w800,
                      fontSize: 17,
                    ),
                  ),
                ),
              ),
              state is HomeLoaded
                  ? _listCommodities(state.commodities)
                  : _shimmerListCommodities(state is! HomeLoaded),
            ],
          );
        },
      ),
    );
  }
}

Widget _listCommodities(List<CommodityModel> commodities) {
  return SingleChildScrollView(
    scrollDirection: Axis.horizontal,
    physics: const BouncingScrollPhysics(),
    child: Row(
      children: List.generate(
        commodities.length,
        (index) => Container(
          width: 96,
          margin: EdgeInsets.only(
            top: 2,
            bottom: 6,
            left: index == 0 ? 16 : 6,
            right: index == commodities.length - 1 ? 16 : 6,
          ),
          padding: const EdgeInsets.all(10),
          decoration: BoxDecoration(
            color: Colors.white,
            borderRadius: BorderRadius.circular(20),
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
            mainAxisSize: MainAxisSize.min,
            crossAxisAlignment: CrossAxisAlignment.center,
            mainAxisAlignment: MainAxisAlignment.start,
            children: [
              Container(
                width: 60,
                height: 60,
                padding: const EdgeInsets.all(8.0),
                decoration: BoxDecoration(
                  color: const Color(0xFFEAF5EE),
                  borderRadius: BorderRadius.circular(14),
                ),
                child: commodities[index].image.trim().isNotEmpty
                    ? Image.network(
                      ApiClient.getAsset(commodities[index].image),
                      width: 44,
                      height: 44,
                      fit: BoxFit.contain,
                      errorBuilder:
                          (_, __, ___) => const Icon(
                            Icons.eco_rounded,
                            color: Color(0xFF24613B),
                            size: 28,
                          ),
                    )
                    : const Icon(
                      Icons.eco_rounded,
                      color: Color(0xFF24613B),
                      size: 28,
                    ),
              ),
              const SizedBox(height: 8),
              SizedBox(
                height: 32,
                child: Center(
                  child: Text(
                    commodities[index].name,
                    maxLines: 2,
                    overflow: TextOverflow.ellipsis,
                    textAlign: TextAlign.center,
                    style: const TextStyle(
                      fontSize: 11.5,
                      fontWeight: FontWeight.w600,
                      color: Color(0xFF163A24),
                      height: 1.2,
                    ),
                  ),
                ),
              ),
            ],
          ),
        ),
      ),
    ),
  );
}

Widget _shimmerListCommodities(bool enable) {
  return Shimmer.fromColors(
    enabled: enable,
    baseColor: const Color(0xFFE2ECE6),
    highlightColor: const Color(0xFFF2F8F5),
    child: SingleChildScrollView(
      scrollDirection: Axis.horizontal,
      child: Row(
        mainAxisAlignment: MainAxisAlignment.spaceEvenly,
        children: List.generate(5, (index) {
          return Container(
            width: 96,
            height: 120,
            margin: EdgeInsets.only(
              top: 2,
              bottom: 6,
              left: index == 0 ? 16 : 6,
              right: index == 5 - 1 ? 16 : 6,
            ),
            decoration: BoxDecoration(
              color: Colors.white,
              borderRadius: BorderRadius.circular(20),
            ),
          );
        }),
      ),
    ),
  );
}
