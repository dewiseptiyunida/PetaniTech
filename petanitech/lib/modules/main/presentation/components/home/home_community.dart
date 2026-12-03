import 'package:easy_localization/easy_localization.dart';
import 'package:flutter/material.dart';
import 'package:flutter_bloc/flutter_bloc.dart';
import 'package:flutter_modular/flutter_modular.dart';
import 'package:petanitech_mobile/core/app_module.dart';
import 'package:petanitech_mobile/core/consts.dart';
import 'package:petanitech_mobile/data/models/community_model.dart';
import 'package:petanitech_mobile/logic/blocs/navigation/navigation_bloc.dart';
import 'package:petanitech_mobile/logic/blocs/navigation/navigation_event.dart';
import 'package:petanitech_mobile/logic/blocs/navigation/navigation_state.dart';
import 'package:petanitech_mobile/modules/main/logic/blocs/home/home_bloc.dart';
import 'package:petanitech_mobile/modules/main/logic/blocs/home/home_state.dart';
import 'package:petanitech_mobile/modules/main/main_module.dart';
import 'package:petanitech_mobile/utils/client/api_client.dart';
import 'package:shimmer/shimmer.dart';

class HomeCommunity extends StatefulWidget {
  const HomeCommunity({super.key, this.showPageHeader = false});

  final bool showPageHeader;

  @override
  State<HomeCommunity> createState() => _HomeCommunityState();
}

class _HomeCommunityState extends State<HomeCommunity> {
  @override
  Widget build(BuildContext context) {
    return Column(
      crossAxisAlignment: CrossAxisAlignment.start,
      mainAxisSize: MainAxisSize.min,
      children: [
        if (widget.showPageHeader)
          _pageHeader()
        else
          const Padding(
            padding: EdgeInsets.only(
              left: Consts.padding16,
              right: Consts.padding16,
              top: 22.0,
              bottom: 10,
            ),
            child: Text(
              "Komunitas",
              style: TextStyle(
                color: Color(0xFF163A24),
                fontWeight: FontWeight.w800,
                fontSize: 17,
              ),
            ),
          ),
        BlocBuilder<HomeBloc, HomeState>(
          bloc: Modular.get<HomeBloc>(),
          builder:
              (context, state) =>
                  state is HomeLoaded
                      ? _listCommunity(state.communities)
                      : _shimmerList(),
        ),
        const SizedBox(height: 6),
        Padding(
          padding: const EdgeInsets.symmetric(horizontal: 16.0),
          child: ElevatedButton(
            onPressed: () {
              Modular.get<NavigationBloc>().add(
                NavigationSelectTab(tab: NavigationTab.community),
              );
              Modular.to.navigate(
                AppModule.mainRoute + MainModule.communityRoute,
              );
            },
            style: ElevatedButton.styleFrom(
              backgroundColor: const Color(0xFF24613B),
              foregroundColor: Colors.white,
              shape: RoundedRectangleBorder(
                borderRadius: BorderRadius.circular(999),
              ),
              padding: const EdgeInsets.symmetric(vertical: 13),
              elevation: 0,
            ),
            child: const Center(
              child: Text(
                'Lihat Semua Komunitas',
                style: TextStyle(
                  color: Colors.white,
                  fontWeight: FontWeight.w700,
                  fontSize: 14,
                ),
              ),
            ),
          ),
        ),
      ],
    );
  }

  Widget _pageHeader() {
    return Container(
      margin: const EdgeInsets.fromLTRB(16, 16, 16, 14),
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
                    'RUANG TANI',
                    style: TextStyle(
                      color: Color(0xFF163A24),
                      fontSize: 10.5,
                      fontWeight: FontWeight.w700,
                    ),
                  ),
                ),
                const SizedBox(height: 9),
                const Text(
                  'Komunitas',
                  style: TextStyle(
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
              Icons.groups_rounded,
              color: Color(0xFF24613B),
              size: 21,
            ),
          ),
        ],
      ),
    );
  }

  Widget _listCommunity(List<CommunityModel> communities) {
    return ListView.builder(
      physics: const NeverScrollableScrollPhysics(),
      shrinkWrap: true,
      padding: const EdgeInsets.symmetric(horizontal: Consts.padding16),
      itemCount: communities.length,
      itemBuilder: (context, index) {
        final community = communities[index];
        return _itemList(community);
      },
    );
  }

  Widget _itemList(CommunityModel community) {
    return Container(
      margin: const EdgeInsets.only(bottom: 12),
      padding: const EdgeInsets.all(12),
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
      child: Row(
        crossAxisAlignment: CrossAxisAlignment.center,
        children: [
          Container(
            padding: const EdgeInsets.all(2),
            decoration: BoxDecoration(
              shape: BoxShape.circle,
              color: const Color(0xFFEAF5EE),
              border: Border.all(color: const Color(0xFFD2E7D9)),
            ),
            child: CircleAvatar(
              radius: 23,
              backgroundColor: const Color(0xFFEAF5EE),
              backgroundImage: NetworkImage(
                ApiClient.getAsset(community.image),
              ),
            ),
          ),
          const SizedBox(width: 12),
          Expanded(
            child: Column(
              mainAxisAlignment: MainAxisAlignment.center,
              crossAxisAlignment: CrossAxisAlignment.start,
              children: [
                Text(
                  community.name,
                  style: const TextStyle(
                    fontWeight: FontWeight.w700,
                    fontSize: 14,
                    color: Color(0xFF163A24),
                  ),
                  maxLines: 1,
                  overflow: TextOverflow.ellipsis,
                ),
                const SizedBox(height: 4),
                Row(
                  children: [
                    Text(
                      tr(community.visibility.trim()),
                      style: const TextStyle(
                        color: Color(0xFF6B7D72),
                        fontSize: 12,
                      ),
                    ),
                    const SizedBox(width: 5),
                    const Icon(Icons.circle, size: 4, color: Color(0xFF6B7D72)),
                    const SizedBox(width: 5),
                    Flexible(
                      child: Text(
                        '${(community.membersCount != null && community.membersCount!.trim().isNotEmpty) ? community.membersCount!.trim() : '0'} Anggota',
                        maxLines: 1,
                        overflow: TextOverflow.ellipsis,
                        style: const TextStyle(
                          color: Color(0xFF6B7D72),
                          fontSize: 12,
                        ),
                      ),
                    ),
                  ],
                ),
              ],
            ),
          ),
          const SizedBox(width: 10),
          OutlinedButton(
            onPressed: () {
              showDialog(
                context: context,
                builder: (ctx) {
                  return Dialog(
                    child: Padding(
                      padding: const EdgeInsets.all(16.0),
                      child: Text(
                        'Anda belum bisa bergabung dengan komunitas ini',
                      ),
                    ),
                  );
                },
              );
            },
            style: OutlinedButton.styleFrom(
              backgroundColor: const Color(0xFFEAF5EE),
              foregroundColor: const Color(0xFF24613B),
              padding: const EdgeInsets.symmetric(horizontal: 14, vertical: 8),
              minimumSize: Size.zero,
              tapTargetSize: MaterialTapTargetSize.shrinkWrap,
              side: const BorderSide(color: Color(0xFFD2E7D9)),
              shape: RoundedRectangleBorder(
                borderRadius: BorderRadius.circular(999),
              ),
            ),
            child: const Text(
              'Gabung',
              style: TextStyle(
                fontSize: 12,
                fontWeight: FontWeight.w700,
                color: Color(0xFF24613B),
              ),
            ),
          ),
        ],
      ),
    );
  }

  Widget _shimmerList() {
    return Shimmer.fromColors(
      baseColor: const Color(0xFFE2ECE6),
      highlightColor: const Color(0xFFF2F8F5),
      child: Container(
        margin: const EdgeInsets.only(bottom: 12, left: 16.0, right: 16.0),
        padding: const EdgeInsets.all(12),
        decoration: BoxDecoration(
          color: Colors.white,
          borderRadius: BorderRadius.circular(20),
        ),
        child: Row(
          crossAxisAlignment: CrossAxisAlignment.center,
          children: [
            const CircleAvatar(radius: 25, backgroundColor: Colors.white),
            const SizedBox(width: 12),
            Expanded(
              child: Column(
                mainAxisAlignment: MainAxisAlignment.center,
                crossAxisAlignment: CrossAxisAlignment.start,
                children: [
                  Container(
                    width: 120,
                    height: 14,
                    decoration: BoxDecoration(
                      color: Colors.white,
                      borderRadius: BorderRadius.circular(8),
                    ),
                  ),
                  const SizedBox(height: 6),
                  Container(
                    width: 80,
                    height: 12,
                    decoration: BoxDecoration(
                      color: Colors.white,
                      borderRadius: BorderRadius.circular(8),
                    ),
                  ),
                ],
              ),
            ),
            const SizedBox(width: 12),
            Container(
              width: 72,
              height: 32,
              decoration: BoxDecoration(
                borderRadius: BorderRadius.circular(999),
                color: Colors.white,
              ),
            ),
          ],
        ),
      ),
    );
  }
}
