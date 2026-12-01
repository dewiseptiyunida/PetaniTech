import 'package:flutter/material.dart';

class SliderDummy extends StatelessWidget {
  final int index;
  const SliderDummy({super.key, this.index = 0});
  @override
  Widget build(BuildContext context) {
    return Padding(
      padding: const EdgeInsets.symmetric(horizontal: 16.0),
      child: Align(
        alignment: Alignment.center,
        child: Container(
          width: MediaQuery.of(context).size.width,
          decoration: BoxDecoration(
            borderRadius: BorderRadius.circular(10),
            color:
                index == 0
                    ? const Color(0xFF24613B)
                    : index == 1
                    ? const Color(0xFFEBF79C)
                    : const Color(0xFFEAF5EE),
          ),
          child: Center(
            child: Text(
              'Slide ${index + 1}',
              style: TextStyle(
                color: index == 0 ? Colors.white : const Color(0xFF163A24),
                fontSize: 24,
                fontWeight: FontWeight.w700,
              ),
            ),
          ),
        ),
      ),
    );
  }
}
