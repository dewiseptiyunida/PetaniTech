import 'dart:async';
import 'package:flutter/material.dart';
import 'package:flutter_modular/flutter_modular.dart';
import 'package:petanitech_mobile/logic/blocs/notification/notification_bloc.dart';
import 'package:petanitech_mobile/logic/blocs/notification/notification_event.dart';
import 'package:petanitech_mobile/logic/blocs/user/user_bloc.dart';
import 'package:petanitech_mobile/presentation/components/appbar.dart';
import 'package:petanitech_mobile/presentation/components/navigation.dart';

class MainScreen extends StatefulWidget {
  const MainScreen({super.key});

  @override
  State<MainScreen> createState() => _MainScreenState();
}

class _MainScreenState extends State<MainScreen> {
  Timer? _notifTimer;

  @override
  void initState() {
    super.initState();
    final userBloc = Modular.get<UserBloc>();
    userBloc.add(LoadUser());
    _refreshNotifications();
    _notifTimer = Timer.periodic(
      const Duration(seconds: 20),
      (_) => _refreshNotifications(),
    );
  }

  void _refreshNotifications() {
    if (!mounted) return;
    final userState = Modular.get<UserBloc>().state;
    final uid = userState is UserLoaded ? userState.user.id : null;
    Modular.get<NotificationBloc>().add(GetNotificationEvent(userId: uid));
  }

  @override
  void dispose() {
    _notifTimer?.cancel();
    super.dispose();
  }

  @override
  Widget build(BuildContext context) {
    return Scaffold(
      extendBody: true,
      appBar: PTAppBar(),
      body: RouterOutlet(),
      bottomNavigationBar: PTNavigation(),
    );
  }
}
