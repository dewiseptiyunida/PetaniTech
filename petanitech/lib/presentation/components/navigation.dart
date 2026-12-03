import 'dart:math' as math;

import 'package:flutter/material.dart';
import 'package:flutter_bloc/flutter_bloc.dart';
import 'package:flutter_modular/flutter_modular.dart';
import 'package:petanitech_mobile/core/app_module.dart';
import 'package:petanitech_mobile/core/consts.dart';
import 'package:petanitech_mobile/logic/blocs/navigation/navigation_bloc.dart';
import 'package:petanitech_mobile/logic/blocs/navigation/navigation_event.dart';
import 'package:petanitech_mobile/logic/blocs/navigation/navigation_state.dart';

class PTNavigation extends StatefulWidget {
  const PTNavigation({super.key});

  @override
  State<PTNavigation> createState() => _PTNavigationState();
}

class _PTNavigationState extends State<PTNavigation> {
  int _tabIndex = 0;

  @override
  void initState() {
    super.initState();
    final currentTab = Modular.get<NavigationBloc>().state.currentTab;
    final index = NavigationTab.values.indexOf(currentTab);
    if (index != -1 && index < Consts.bottomNavigation.length) {
      _tabIndex = index;
    }
  }

  @override
  Widget build(BuildContext context) {
    return BlocListener<NavigationBloc, NavigationState>(
      bloc: Modular.get<NavigationBloc>(),
      listener: (context, state) {
        final index = NavigationTab.values.indexOf(state.currentTab);
        if (index != -1 &&
            index < Consts.bottomNavigation.length &&
            index != _tabIndex) {
          setState(() {
            _tabIndex = index;
          });
        }
      },
      child: SafeArea(
        top: false,
        child: Padding(
          padding: const EdgeInsets.fromLTRB(12, 0, 12, 8),
          child: Container(
            height: 60,
            padding: const EdgeInsets.symmetric(horizontal: 6, vertical: 8),
            decoration: BoxDecoration(
              color: const Color(0xFFF6FAF7),
              borderRadius: BorderRadius.circular(999),
              border: Border.all(color: const Color(0xFFE2ECE6)),
              boxShadow: [
                BoxShadow(
                  color: const Color(0xFF163A24).withValues(alpha: 0.12),
                  blurRadius: 18,
                  offset: const Offset(0, 6),
                ),
              ],
            ),
            child: LayoutBuilder(
              builder: (context, constraints) {
                final itemCount = Consts.bottomNavigation.length;
                final minGapWidth = (itemCount + 1) * 2.0;
                final maxInactiveWidth = math.max(
                  0.0,
                  (constraints.maxWidth - 100 - minGapWidth) / (itemCount - 1),
                );
                final inactiveWidth = math.min(28.0, maxInactiveWidth);
                final activeWidth = math.min(
                  112.0,
                  math.max(
                    0.0,
                    constraints.maxWidth -
                        inactiveWidth * (itemCount - 1) -
                        minGapWidth,
                  ),
                );

                return Row(
                  mainAxisAlignment: MainAxisAlignment.spaceEvenly,
                  children: List.generate(itemCount, (index) {
                    final item = Consts.bottomNavigation[index];
                    final selected = index == _tabIndex;
                    final icon = (item["active"] as Icon).icon!;
                    final label = item["name"] as String;

                    return Material(
                      color: Colors.transparent,
                      child: InkWell(
                        borderRadius: BorderRadius.circular(999),
                        onTap: () {
                          setState(() {
                            _tabIndex = index;
                          });
                          Modular.get<NavigationBloc>().add(
                            NavigationSelectTab(
                              tab: NavigationTab.values[index],
                            ),
                          );
                          Modular.to.navigate(
                            AppModule.mainRoute + item["url"]!,
                          );
                        },
                        child: AnimatedContainer(
                          duration: const Duration(milliseconds: 300),
                          curve: Curves.easeInOutCubic,
                          width: selected ? activeWidth : inactiveWidth,
                          height: 42,
                          padding: EdgeInsets.symmetric(
                            horizontal: selected ? 8 : 0,
                          ),
                          decoration: BoxDecoration(
                            color:
                                selected
                                    ? const Color(0xFF24613B)
                                    : Colors.transparent,
                            borderRadius: BorderRadius.circular(999),
                          ),
                          child: Center(
                            child:
                                selected
                                    ? Row(
                                      mainAxisSize: MainAxisSize.min,
                                      children: [
                                        Icon(
                                          icon,
                                          color: Colors.white,
                                          size: 18,
                                        ),
                                        const SizedBox(width: 4),
                                        Flexible(
                                          child: FittedBox(
                                            fit: BoxFit.scaleDown,
                                            child: Text(
                                              label,
                                              maxLines: 1,
                                              softWrap: false,
                                              style: const TextStyle(
                                                color: Colors.white,
                                                fontSize: 10,
                                                fontWeight: FontWeight.w700,
                                              ),
                                            ),
                                          ),
                                        ),
                                      ],
                                    )
                                    : Icon(
                                      icon,
                                      color: const Color(0xFF64756B),
                                      size: math.min(20.0, inactiveWidth),
                                    ),
                          ),
                        ),
                      ),
                    );
                  }),
                );
              },
            ),
          ),
        ),
      ),
    );
  }
}
