import 'package:flutter/material.dart';
import 'slider/slider.dart';

class HomeSlider extends StatefulWidget {
  const HomeSlider({super.key});

  @override
  HomeSliderState createState() => HomeSliderState();
}

class HomeSliderState extends State<HomeSlider> {
  int _currentPage = 0;
  final List<Widget> _items = [
    SliderWeather(),
    // SliderDummy(index: 1),
    // SliderDummy(index: 2),
  ];

  @override
  Widget build(BuildContext context) {
    return Column(
      children: [
        SizedBox(
          height: 188,
          child: PageView.builder(
            itemCount: _items.length,
            onPageChanged: (index) {
              setState(() {
                _currentPage = index;
              });
            },
            itemBuilder: (context, index) => _items[index],
          ),
        ),
        const SizedBox(height: 6.0),
        Row(
          mainAxisAlignment: MainAxisAlignment.center,
          children: List.generate(
            _items.length,
            (index) => AnimatedContainer(
              duration: const Duration(milliseconds: 200),
              margin: const EdgeInsets.symmetric(horizontal: 3.0),
              width: _currentPage == index ? 20.0 : 6.0,
              height: 6.0,
              decoration: BoxDecoration(
                borderRadius: BorderRadius.circular(999),
                color:
                    _currentPage == index
                        ? const Color(0xFF40916C)
                        : const Color(0xFFCFE0D6),
              ),
            ),
          ),
        ),
        const SizedBox(height: 4.0),
      ],
    );
  }
}
