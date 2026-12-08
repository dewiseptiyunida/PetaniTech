import 'dart:async';
import 'package:flutter/material.dart';
import 'package:flutter_modular/flutter_modular.dart';
import 'package:petanitech_mobile/logic/blocs/notification/notification_bloc.dart';
import 'package:petanitech_mobile/logic/blocs/notification/notification_event.dart';
import 'package:petanitech_mobile/logic/blocs/user/user_bloc.dart';
import 'package:petanitech_mobile/modules/ecommerce/logic/controllers/address_controller.dart';
import 'package:petanitech_mobile/modules/ecommerce/logic/controllers/order_controller.dart';
import 'package:petanitech_mobile/modules/ecommerce/logic/controllers/shopping_cart_controller.dart';
import 'package:petanitech_mobile/presentation/components/appbar.dart';
import 'package:petanitech_mobile/presentation/components/navigation.dart';
import 'package:petanitech_mobile/utils/client/api_client.dart';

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
    orderController.resetForNewSession();
    ShoppingCartController.instance.resetForNewSession();
    AddressController.instance.resetForNewSession();
    Modular.get<NotificationBloc>().add(ResetNotificationEvent());
    final userBloc = Modular.get<UserBloc>();
    userBloc.add(LoadUser());
    unawaited(_loadAccountData());
    _notifTimer = Timer.periodic(
      const Duration(seconds: 20),
      (_) => _refreshNotifications(),
    );
  }

  Future<void> _loadAccountData() async {
    final userId = await ApiClient.authenticatedUserId();
    if (!mounted) return;
    Modular.get<NotificationBloc>().add(ResetNotificationEvent(userId: userId));
    Modular.get<NotificationBloc>().add(GetNotificationEvent(userId: userId));
    await Future.wait([
      orderController.loadFromStorage(),
      ShoppingCartController.instance.loadFromStorage(),
      AddressController.instance.loadAddresses(),
    ]);
  }

  Future<void> _refreshNotifications() async {
    final userId = await ApiClient.authenticatedUserId();
    if (!mounted) return;
    Modular.get<NotificationBloc>().add(GetNotificationEvent(userId: userId));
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
