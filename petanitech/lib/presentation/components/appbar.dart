import 'package:cached_network_image/cached_network_image.dart';
import 'package:flutter/material.dart';
import 'package:flutter_bloc/flutter_bloc.dart';
import 'package:flutter_modular/flutter_modular.dart';
import 'package:petanitech_mobile/core/app_module.dart';
import 'package:petanitech_mobile/core/assets.dart';
import 'package:petanitech_mobile/core/consts.dart';
import 'package:petanitech_mobile/logic/blocs/navigation/navigation_bloc.dart';
import 'package:petanitech_mobile/logic/blocs/navigation/navigation_event.dart';
import 'package:petanitech_mobile/logic/blocs/navigation/navigation_state.dart';
import 'package:petanitech_mobile/logic/blocs/notification/notification_bloc.dart';
import 'package:petanitech_mobile/logic/blocs/notification/notification_event.dart';
import 'package:petanitech_mobile/logic/blocs/notification/notification_state.dart';
import 'package:petanitech_mobile/logic/blocs/user/user_bloc.dart';
import 'package:petanitech_mobile/modules/main/main_module.dart';
import 'package:petanitech_mobile/modules/main/presentation/notification_screen.dart';
import 'package:petanitech_mobile/utils/client/api_client.dart';
import 'package:shimmer/shimmer.dart';

class PTAppBar extends StatefulWidget implements PreferredSizeWidget {
  const PTAppBar({super.key});

  @override
  State<PTAppBar> createState() => _PTAppBarState();

  @override
  Size get preferredSize => const Size.fromHeight(kToolbarHeight);
}

class _PTAppBarState extends State<PTAppBar> {
  late final UserBloc _userBloc;
  late final NotificationBloc _notificationBloc;
  late final NavigationBloc _navigationBloc;

  @override
  void initState() {
    super.initState();
    _userBloc = Modular.get<UserBloc>();
    _notificationBloc = Modular.get<NotificationBloc>();
    _navigationBloc = Modular.get<NavigationBloc>();

    if (_userBloc.state is UserInitial && !_userBloc.isClosed) {
      _userBloc.add(LoadUser());
    }
    if (_notificationBloc.state.notificationType == NotificationType.initial &&
        !_notificationBloc.isClosed) {
      final uid =
          _userBloc.state is UserLoaded
              ? (_userBloc.state as UserLoaded).user.id
              : null;
      _notificationBloc.add(GetNotificationEvent(userId: uid));
    }
  }

  @override
  Widget build(BuildContext context) {
    final userBloc = _userBloc;
    final notificationBloc = _notificationBloc;

    return BlocProvider.value(
      value: userBloc,
      child: BlocBuilder<UserBloc, UserState>(
        bloc: userBloc,
        builder: (context, state) {
          return AppBar(
            backgroundColor: const Color(0xFFEAF2EC),
            surfaceTintColor: Colors.transparent,
            scrolledUnderElevation: 0,
            title: Row(
              mainAxisSize: MainAxisSize.min,
              children: [
                ClipRRect(
                  borderRadius: BorderRadius.circular(8),
                  child: Image.asset(
                    PTAsset.logo,
                    width: 28,
                    height: 28,
                    fit: BoxFit.contain,
                  ),
                ),
                const SizedBox(width: 8),
                const Text(
                  "Petanitech",
                  style: TextStyle(
                    color: Color(0xFF183326),
                    fontWeight: FontWeight.w800,
                    fontSize: 20,
                    letterSpacing: -0.3,
                  ),
                ),
              ],
            ),
            shape: const Border(bottom: BorderSide.none),
            elevation: 0,
            actions: [
              Center(
                child: BlocBuilder<NotificationBloc, NotificationState>(
                  bloc: notificationBloc,
                  builder: (context, notifState) {
                    final unread = notifState.unreadCount;
                    return Stack(
                      clipBehavior: Clip.none,
                      children: [
                        Material(
                          color: Colors.white,
                          shape: const CircleBorder(
                            side: BorderSide(color: Color(0xFFDDE8E0), width: 1.2),
                          ),
                          child: InkWell(
                            onTap: () {
                              Navigator.of(context, rootNavigator: true)
                                  .push(
                                    MaterialPageRoute(
                                      builder: (_) => const NotificationScreen(),
                                    ),
                                  )
                                  .then((_) {
                                    final uid =
                                        userBloc.state is UserLoaded
                                            ? (userBloc.state as UserLoaded)
                                                .user
                                                .id
                                            : null;
                                    notificationBloc.add(
                                      GetNotificationEvent(userId: uid),
                                    );
                                  });
                            },
                            customBorder: const CircleBorder(),
                            child: const SizedBox(
                              width: 40,
                              height: 40,
                              child: Icon(
                                Icons.notifications_outlined,
                                color: Color(0xFF396F49),
                                size: 20,
                              ),
                            ),
                          ),
                        ),
                        if (unread > 0)
                          Positioned(
                            right: -3,
                            top: -3,
                            child: IgnorePointer(
                              child: Container(
                                padding: const EdgeInsets.symmetric(
                                  horizontal: 5,
                                  vertical: 1.5,
                                ),
                                decoration: BoxDecoration(
                                  color: const Color(0xFFDC2626),
                                  borderRadius: BorderRadius.circular(100),
                                  border: Border.all(
                                    color: Colors.white,
                                    width: 1.5,
                                  ),
                                ),
                                constraints: const BoxConstraints(
                                  minWidth: 18,
                                  minHeight: 18,
                                ),
                                alignment: Alignment.center,
                                child: Text(
                                  unread > 99 ? '99+' : '$unread',
                                  style: const TextStyle(
                                    color: Colors.white,
                                    fontSize: 9.5,
                                    fontWeight: FontWeight.bold,
                                  ),
                                ),
                              ),
                            ),
                          ),
                      ],
                    );
                  },
                ),
              ),
              const SizedBox(width: 8),
              BlocBuilder<NavigationBloc, NavigationState>(
                bloc: _navigationBloc,
                builder: (context, stateNav) {
                  if (stateNav.currentTab != NavigationTab.profile) {
                    if (state is UserLoaded) {
                      final hasAvatar = state.user.avatar != null &&
                          state.user.avatar!.trim().isNotEmpty;
                      return Center(
                        child: GestureDetector(
                          onTap: () {
                            if (!_navigationBloc.isClosed) {
                              _navigationBloc.add(
                                const NavigationSelectTab(
                                  tab: NavigationTab.profile,
                                ),
                              );
                            }
                            Modular.to.navigate(
                              '${AppModule.mainRoute}${MainModule.profileRoute}',
                            );
                          },
                          child: Container(
                            width: 40,
                            height: 40,
                            margin: const EdgeInsets.only(
                              right: Consts.padding16,
                            ),
                            decoration: BoxDecoration(
                              color: Colors.white,
                              shape: BoxShape.circle,
                              border: Border.all(
                                color: const Color(0xFFDDE8E0),
                              ),
                            ),
                            child: CircleAvatar(
                              radius: 19,
                              backgroundColor: Colors.white,
                              backgroundImage: hasAvatar
                                  ? CachedNetworkImageProvider(
                                      ApiClient.getAsset(
                                        state.user.avatar!.trim(),
                                      ),
                                    )
                                  : null,
                              child: !hasAvatar
                                  ? const Icon(
                                      Icons.person_outline_rounded,
                                      color: Color(0xFF396F49),
                                      size: 20,
                                    )
                                  : null,
                            ),
                          ),
                        ),
                      );
                    } else {
                      return Center(
                        child: Container(
                          width: 40,
                          height: 40,
                          margin: const EdgeInsets.only(
                            right: Consts.padding16,
                          ),
                          child: Shimmer.fromColors(
                            baseColor: const Color(0xFFDDE8E0),
                            highlightColor: const Color(0xFFFAF9F6),
                            child: const CircleAvatar(
                              radius: 20,
                              backgroundColor: Colors.white,
                            ),
                          ),
                        ),
                      );
                    }
                  } else {
                    return const SizedBox(width: 8);
                  }
                },
              ),
            ],
          );
        },
      ),
    );
  }
}
