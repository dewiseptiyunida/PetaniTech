import 'package:flutter/material.dart';
import 'package:flutter/cupertino.dart';

class CustomDropdown<T> extends StatefulWidget {
  final List<DropdownMenuItem<T>> items;
  final T? value;
  final ValueChanged<T?>? onChanged;
  final String hintText;
  final EdgeInsetsGeometry? padding;
  final Color? iconColor;

  const CustomDropdown({
    super.key,
    required this.items,
    this.value,
    this.onChanged,
    this.hintText = 'Pilih opsi',
    this.padding,
    this.iconColor,
  });

  @override
  State<CustomDropdown> createState() => _CustomDropdownState<T>();
}

class _CustomDropdownState<T> extends State<CustomDropdown<T>> {
  bool _isExpanded = false;

  @override
  Widget build(BuildContext context) {
    return Column(
      mainAxisSize: MainAxisSize.min,
      children: [
        GestureDetector(
          onTap: () {
            setState(() {
              _isExpanded = !_isExpanded;
            });
          },
          child: Container(
            padding:
                widget.padding ??
                const EdgeInsets.symmetric(horizontal: 16, vertical: 12),
            decoration: BoxDecoration(
              border: Border.all(color: const Color(0xFFE2ECE6)),
              color: Colors.white,
              borderRadius: BorderRadius.circular(14),
            ),
            child: Row(
              mainAxisAlignment: MainAxisAlignment.spaceBetween,
              children: [
                Builder(
                  builder: (context) {
                    final matched = widget.items.where((item) => item.value == widget.value);
                    if (matched.isNotEmpty) {
                      return DefaultTextStyle(
                        style: const TextStyle(
                          fontSize: 15,
                          color: Color(0xFF163A24),
                          fontWeight: FontWeight.w500,
                        ),
                        child: matched.first.child,
                      );
                    }
                    return Text(
                      widget.hintText,
                      style: const TextStyle(
                        fontSize: 15,
                        color: Color(0xFF7B8B81),
                      ),
                    );
                  },
                ),
                AnimatedRotation(
                  duration: const Duration(milliseconds: 200),
                  turns: _isExpanded ? 0.5 : 0,
                  child: Icon(
                    CupertinoIcons.chevron_down,
                    size: 16,
                    color: widget.iconColor ?? const Color(0xFF24613B),
                  ),
                ),
              ],
            ),
          ),
        ),
        if (_isExpanded) ...[
          const SizedBox(height: 6),
          Container(
            decoration: BoxDecoration(
              color: Colors.white,
              borderRadius: BorderRadius.circular(14),
              border: Border.all(color: const Color(0xFFE2ECE6)),
              boxShadow: [
                BoxShadow(
                  color: const Color(0xFF163A24).withOpacity(0.06),
                  blurRadius: 10,
                  offset: const Offset(0, 4),
                ),
              ],
            ),
            child: Column(
              children:
                  widget.items.map((item) {
                    return GestureDetector(
                      onTap: () {
                        widget.onChanged?.call(item.value);
                        setState(() {
                          _isExpanded = false;
                        });
                      },
                      child: Container(
                        width: double.infinity,
                        padding: const EdgeInsets.symmetric(
                          vertical: 12,
                          horizontal: 16,
                        ),
                        decoration: BoxDecoration(
                          border: Border(
                            bottom: BorderSide(
                              color: CupertinoColors.systemGrey.withOpacity(
                                0.2,
                              ),
                              width: 0.5,
                            ),
                          ),
                        ),
                        child: item.child,
                      ),
                    );
                  }).toList(),
            ),
          ),
        ],
      ],
    );
  }
}
