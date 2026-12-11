import 'package:flutter/material.dart';
import 'package:flutter_modular/flutter_modular.dart';
import 'package:petanitech_mobile/logic/blocs/user/user_bloc.dart';
import 'package:petanitech_mobile/modules/main/logic/blocs/home/home_bloc.dart';
import 'package:petanitech_mobile/modules/main/logic/blocs/home/home_event.dart';
import 'package:petanitech_mobile/modules/main/presentation/components/home/home_commodity.dart';
import 'package:petanitech_mobile/modules/main/presentation/components/home/home_community.dart';
import 'package:petanitech_mobile/modules/main/presentation/components/home/home_post.dart';
import 'package:petanitech_mobile/modules/main/presentation/components/home/home_slider.dart';
import 'package:petanitech_mobile/presentation/components/seller_ambient_background.dart';

class HomeScreen extends StatefulWidget {
  const HomeScreen({super.key});

  @override
  State<HomeScreen> createState() => _HomeScreenState();
}

class _HomeScreenState extends State<HomeScreen> {
  @override
  void initState() {
    super.initState();
    Modular.get<HomeBloc>().add(RequestAll());
    Modular.get<UserBloc>().add(LoadUser());
  }

  Future<void> onRefresh() async {
    Modular.get<HomeBloc>().add(RequestAll());
    Modular.get<UserBloc>().add(LoadUser());
  }

  @override
  Widget build(BuildContext context) {
    return Scaffold(
      backgroundColor: const Color(0xFFEAF2EC),
      body: SellerAmbientBackground(
        child: RefreshIndicator.adaptive(
          color: const Color(0xFF40916C),
          onRefresh: onRefresh,
          child: const SingleChildScrollView(
            physics: AlwaysScrollableScrollPhysics(
              parent: BouncingScrollPhysics(),
            ),
            child: Column(
              children: [
                Padding(
                  padding: EdgeInsets.only(top: 8),
                  child: HomeSlider(),
                ),
                HomeCommodity(),
                HomePost(),
                HomeCommunity(),
                SizedBox(height: 110),
              ],
            ),
          ),
        ),
      ),
    );
  }
}
