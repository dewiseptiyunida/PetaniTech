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
          padding: const EdgeInsets.fromLTRB(12, 0, 12, 16),
          child: Container(
            height: 64,
            padding: const EdgeInsets.symmetric(horizontal: 6, vertical: 7),
            decoration: BoxDecoration(
              gradient: const LinearGradient(
                begin: Alignment.topLeft,
                end: Alignment.bottomRight,
                colors: [Colors.white, Color(0xFFEAF3ED)],
              ),
              borderRadius: BorderRadius.circular(999),
              border: Border.all(color: const Color(0xFFE2ECE6)),
              boxShadow: [
                BoxShadow(
                  color: const Color(0xFF163A24).withValues(alpha: 0.12),
                  blurRadius: 20,
                  offset: const Offset(0, 7),
                ),
              ],
            ),
            child: Row(
              children: List.generate(Consts.bottomNavigation.length, (index) {
                final item = Consts.bottomNavigation[index];
                final selected = index == _tabIndex;
                final icon = (item["active"] as Icon).icon!;
                final label = item["name"] as String;

                return Expanded(
                  child: Material(
                    color: Colors.transparent,
                    child: InkWell(
                      borderRadius: BorderRadius.circular(999),
                      onTap: () {
                        setState(() {
                          _tabIndex = index;
                        });

                        Modular.get<NavigationBloc>().add(
                          NavigationSelectTab(tab: NavigationTab.values[index]),
                        );

                        Modular.to.navigate(AppModule.mainRoute + item["url"]!);
                      },
                      child: AnimatedContainer(
                        duration: const Duration(milliseconds: 220),
                        curve: Curves.easeInOut,
                        height: 46,
                        margin: const EdgeInsets.symmetric(horizontal: 2),
                        padding: const EdgeInsets.symmetric(horizontal: 2),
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
                                    mainAxisAlignment: MainAxisAlignment.center,
                                    mainAxisSize: MainAxisSize.min,
                                    children: [
                                      Icon(icon, color: Colors.white, size: 19),
                                      const SizedBox(width: 3),
                                      Flexible(
                                        child: Text(
                                          label,
                                          maxLines: 1,
                                          overflow: TextOverflow.ellipsis,
                                          textAlign: TextAlign.center,
                                          style: const TextStyle(
                                            color: Colors.white,
                                            fontSize: 10,
                                            fontWeight: FontWeight.w700,
                                          ),
                                        ),
                                      ),
                                    ],
                                  )
                                  : Icon(
                                    icon,
                                    color: const Color(0xFF5D6F63),
                                    size: 19,
                                  ),
                        ),
                      ),
                    ),
                  ),
                );
              }),
            ),
          ),
        ),
      ),
    );
  }
}
