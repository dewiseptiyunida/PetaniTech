import 'package:flutter/material.dart';
import 'package:petanitech_mobile/modules/main/presentation/components/home/home_community.dart';

class CommunityScreen extends StatelessWidget {
  const CommunityScreen({super.key});

  @override
  Widget build(BuildContext context) {
    return Scaffold(
      backgroundColor: const Color(0xFFF2F8F5),
      body: SafeArea(
        top: false,
        bottom: false,
        child: SingleChildScrollView(
          physics: const BouncingScrollPhysics(),
          child: const HomeCommunity(showPageHeader: true),
        ),
      ),
    );
  }
}
