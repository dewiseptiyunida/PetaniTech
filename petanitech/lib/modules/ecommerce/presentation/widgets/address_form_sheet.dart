import 'package:flutter/material.dart';
import 'package:petanitech_mobile/presentation/components/button.dart';
import 'package:petanitech_mobile/presentation/components/textfield.dart';
import '../../logic/controllers/address_controller.dart';
import '../../logic/models/checkout_model.dart';

Future<AddressModel?> showAddressFormSheet(
  BuildContext context, {
  AddressModel? existing,
  String? defaultReceiver,
  String? defaultPhone,
  bool useRootNavigator = false,
}) {
  return showModalBottomSheet<AddressModel>(
    context: context,
    useRootNavigator: useRootNavigator,
    isScrollControlled: true,
    backgroundColor: const Color(0xFFFAF9F6),
    shape: const RoundedRectangleBorder(
      borderRadius: BorderRadius.vertical(top: Radius.circular(28)),
    ),
    builder: (sheetContext) {
      return _AddressFormSheet(
        existing: existing,
        defaultReceiver: defaultReceiver,
        defaultPhone: defaultPhone,
      );
    },
  );
}

class _AddressFormSheet extends StatefulWidget {
  final AddressModel? existing;
  final String? defaultReceiver;
  final String? defaultPhone;

  const _AddressFormSheet({
    this.existing,
    this.defaultReceiver,
    this.defaultPhone,
  });

  @override
  State<_AddressFormSheet> createState() => _AddressFormSheetState();
}

class _AddressFormSheetState extends State<_AddressFormSheet> {
  static const Color _primaryGreen = Color(0xFF40916C);
  static const Color _darkGreen = Color(0xFF40916C);
  static const Color _lightGreen = Color(0xFFEAF4EE);
  static const List<String> _labelPresets = [
    'Rumah',
    'Kebun / Lahan',
    'Kantor',
    'Gudang',
  ];

  late final TextEditingController _labelCtrl;
  late final TextEditingController _receiverCtrl;
  late final TextEditingController _phoneCtrl;
  late final TextEditingController _fullAddressCtrl;

  late bool _makeDefault;
  bool _isSaving = false;
  String? _errorMessage;

  bool get _isEdit => widget.existing != null;

  @override
  void initState() {
    super.initState();
    final existing = widget.existing;
    _labelCtrl = TextEditingController(text: existing?.label ?? 'Rumah');
    _labelCtrl.addListener(_onLabelChanged);
    _receiverCtrl = TextEditingController(
      text: existing?.receiver ?? (widget.defaultReceiver ?? ''),
    );
    _phoneCtrl = TextEditingController(
      text: existing?.phone ?? (widget.defaultPhone ?? ''),
    );
    _fullAddressCtrl = TextEditingController(
      text: existing?.fullAddress ?? '',
    );
    _makeDefault =
        existing != null
            ? existing.isDefault
            : !AddressController.instance.hasAddress;
  }

  void _onLabelChanged() {
    if (mounted) setState(() {});
  }

  @override
  void dispose() {
    _labelCtrl.removeListener(_onLabelChanged);
    _labelCtrl.dispose();
    _receiverCtrl.dispose();
    _phoneCtrl.dispose();
    _fullAddressCtrl.dispose();
    super.dispose();
  }

  void _closeSheet([AddressModel? result]) {
    FocusManager.instance.primaryFocus?.unfocus();
    Navigator.pop(context, result);
  }

  Future<void> _saveAddress() async {
    if (_isSaving) return;

    final receiver = _receiverCtrl.text.trim();
    final phone = _phoneCtrl.text.trim();
    final fullAddr = _fullAddressCtrl.text.trim();
    final label =
        _labelCtrl.text.trim().isEmpty ? 'Rumah' : _labelCtrl.text.trim();

    if (receiver.isEmpty || phone.isEmpty || fullAddr.isEmpty) {
      setState(() {
        _errorMessage =
            'Nama penerima, nomor telepon, dan alamat lengkap wajib diisi.';
      });
      return;
    }

    FocusManager.instance.primaryFocus?.unfocus();
    setState(() {
      _isSaving = true;
      _errorMessage = null;
    });

    AddressModel? saved;
    if (_isEdit) {
      saved = await AddressController.instance.updateAddress(
        id: widget.existing!.id,
        label: label,
        receiver: receiver,
        phone: phone,
        fullAddress: fullAddr,
        isDefault: _makeDefault,
      );
    } else {
      saved = await AddressController.instance.addAddress(
        label: label,
        receiver: receiver,
        phone: phone,
        fullAddress: fullAddr,
        isDefault: _makeDefault,
      );
    }

    if (!mounted) return;
    setState(() => _isSaving = false);

    if (saved != null) {
      _closeSheet(saved);
    } else {
      setState(() {
        _errorMessage =
            AddressController.instance.lastError ??
            'Gagal menyimpan alamat. Coba lagi.';
      });
    }
  }

  @override
  Widget build(BuildContext context) {
    final bottomInset = MediaQuery.viewInsetsOf(context).bottom;
    final bottomSafe = MediaQuery.paddingOf(context).bottom;

    return SafeArea(
      top: false,
      child: ConstrainedBox(
        constraints: BoxConstraints(
          maxHeight: MediaQuery.sizeOf(context).height * 0.90,
        ),
        child: Padding(
          padding: EdgeInsets.only(
            top: 12,
            left: 20,
            right: 20,
            bottom: bottomInset > 0 ? bottomInset + 16 : bottomSafe + 16,
          ),
          child: Column(
            mainAxisSize: MainAxisSize.min,
            crossAxisAlignment: CrossAxisAlignment.stretch,
            children: [
              Center(
                child: Container(
                  height: 4,
                  width: 42,
                  margin: const EdgeInsets.only(bottom: 10),
                  decoration: BoxDecoration(
                    color: const Color(0xFFCCCCCC),
                    borderRadius: BorderRadius.circular(100),
                  ),
                ),
              ),
              Row(
                children: [
                  const Icon(
                    Icons.local_shipping_outlined,
                    color: _primaryGreen,
                    size: 22,
                  ),
                  const SizedBox(width: 8),
                  Expanded(
                    child: Text(
                      _isEdit
                          ? 'Edit Alamat Pengiriman'
                          : 'Tambah Alamat Pengiriman',
                      style: const TextStyle(
                        fontSize: 17,
                        fontWeight: FontWeight.w800,
                        color: Color(0xFF183326),
                      ),
                    ),
                  ),
                  IconButton(
                    onPressed: _isSaving ? null : () => _closeSheet(),
                    icon: const Icon(
                      Icons.close_rounded,
                      color: Colors.black45,
                    ),
                    padding: EdgeInsets.zero,
                    constraints: const BoxConstraints(
                      minWidth: 36,
                      minHeight: 36,
                    ),
                  ),
                ],
              ),
              const SizedBox(height: 8),
              Flexible(
                child: SingleChildScrollView(
                  keyboardDismissBehavior:
                      ScrollViewKeyboardDismissBehavior.onDrag,
                  physics: const AlwaysScrollableScrollPhysics(),
                  child: Column(
                    mainAxisSize: MainAxisSize.min,
                    crossAxisAlignment: CrossAxisAlignment.stretch,
                    children: [
                      Container(
                        padding: const EdgeInsets.all(12),
                        decoration: BoxDecoration(
                          color: Colors.white,
                          borderRadius: BorderRadius.circular(22),
                          border: Border.all(color: const Color(0xFFDDE8E0)),
                        ),
                        child: Column(
                          crossAxisAlignment: CrossAxisAlignment.start,
                          children: [
                            const Text(
                              'Label Alamat',
                              style: TextStyle(
                                fontSize: 13.5,
                                fontWeight: FontWeight.w800,
                                color: Color(0xFF183326),
                              ),
                            ),
                            const SizedBox(height: 8),
                            Wrap(
                              spacing: 8,
                              runSpacing: 6,
                              children:
                                  _labelPresets.map((preset) {
                                    final selected =
                                        _labelCtrl.text.trim().toLowerCase() ==
                                        preset.toLowerCase();
                                    return ChoiceChip(
                                      visualDensity: VisualDensity.compact,
                                      label: Text(
                                        preset,
                                        style: TextStyle(
                                          fontSize: 11.5,
                                          fontWeight:
                                              selected
                                                  ? FontWeight.w700
                                                  : FontWeight.w500,
                                          color:
                                              selected
                                                  ? _darkGreen
                                                  : const Color(0xFF183326),
                                        ),
                                      ),
                                      selected: selected,
                                      selectedColor: _lightGreen,
                                      backgroundColor: const Color(0xFFFAF9F6),
                                      side: BorderSide(
                                        color:
                                            selected
                                                ? _primaryGreen
                                                : const Color(0xFFDDE8E0),
                                      ),
                                      onSelected: (_) {
                                        setState(() {
                                          _labelCtrl.text = preset;
                                        });
                                      },
                                    );
                                  }).toList(),
                            ),
                          ],
                        ),
                      ),
                      const SizedBox(height: 12),
                      Container(
                        padding: const EdgeInsets.all(12),
                        decoration: BoxDecoration(
                          color: Colors.white,
                          borderRadius: BorderRadius.circular(22),
                          border: Border.all(color: const Color(0xFFDDE8E0)),
                        ),
                        child: Column(
                          crossAxisAlignment: CrossAxisAlignment.stretch,
                          children: [
                            const Text(
                              'Detail Penerima & Alamat',
                              style: TextStyle(
                                fontSize: 13.5,
                                fontWeight: FontWeight.w800,
                                color: Color(0xFF183326),
                              ),
                            ),
                            const SizedBox(height: 10),
                            PTTextField(
                              icon: Icons.person_outline_rounded,
                              controller: _receiverCtrl,
                              hintText: 'Nama Lengkap Penerima',
                            ),
                            const SizedBox(height: 8),
                            PTTextField(
                              icon: Icons.phone_outlined,
                              controller: _phoneCtrl,
                              hintText: 'Nomor Telepon / WhatsApp (08...)',
                              keyboardType: TextInputType.phone,
                            ),
                            const SizedBox(height: 8),
                            TextField(
                              controller: _fullAddressCtrl,
                              maxLines: 3,
                              minLines: 2,
                              style: const TextStyle(
                                fontSize: 14,
                                color: Color(0xFF183326),
                              ),
                              decoration: InputDecoration(
                                filled: true,
                                fillColor: Colors.white,
                                prefixIcon: Padding(
                                  padding: const EdgeInsets.all(10),
                                  child: Container(
                                    padding: const EdgeInsets.all(6),
                                    decoration: BoxDecoration(
                                      color: _lightGreen,
                                      borderRadius: BorderRadius.circular(10),
                                    ),
                                    child: const Icon(
                                      Icons.home_outlined,
                                      color: _primaryGreen,
                                      size: 18,
                                    ),
                                  ),
                                ),
                                hintText:
                                    'Alamat Lengkap (Jalan, No. Rumah, RT/RW, Desa, Kec., Kab./Kota)',
                                hintStyle: const TextStyle(
                                  color: Color(0xFF7E9180),
                                  fontSize: 13.5,
                                ),
                                contentPadding: const EdgeInsets.symmetric(
                                  vertical: 12,
                                  horizontal: 16,
                                ),
                                enabledBorder: OutlineInputBorder(
                                  borderSide: const BorderSide(
                                    color: Color(0xFFDDE8E0),
                                  ),
                                  borderRadius: BorderRadius.circular(14),
                                ),
                                focusedBorder: OutlineInputBorder(
                                  borderSide: const BorderSide(
                                    color: _primaryGreen,
                                    width: 1.5,
                                  ),
                                  borderRadius: BorderRadius.circular(14),
                                ),
                              ),
                            ),
                            const SizedBox(height: 6),
                            CheckboxListTile(
                              value: _makeDefault,
                              activeColor: _primaryGreen,
                              contentPadding: EdgeInsets.zero,
                              controlAffinity: ListTileControlAffinity.leading,
                              title: const Text(
                                'Jadikan sebagai alamat utama',
                                style: TextStyle(
                                  fontSize: 13,
                                  fontWeight: FontWeight.w600,
                                  color: Color(0xFF183326),
                                ),
                              ),
                              onChanged: (val) {
                                setState(() {
                                  _makeDefault = val ?? false;
                                });
                              },
                            ),
                            if (_errorMessage != null) ...[
                              const SizedBox(height: 8),
                              Container(
                                width: double.infinity,
                                padding: const EdgeInsets.symmetric(
                                  horizontal: 12,
                                  vertical: 10,
                                ),
                                decoration: BoxDecoration(
                                  color: const Color(0xFFFEF2F2),
                                  borderRadius: BorderRadius.circular(14),
                                  border: Border.all(
                                    color: const Color(0xFFFECACA),
                                  ),
                                ),
                                child: Row(
                                  children: [
                                    const Icon(
                                      Icons.error_outline_rounded,
                                      size: 18,
                                      color: Color(0xFFB91C1C),
                                    ),
                                    const SizedBox(width: 8),
                                    Expanded(
                                      child: Text(
                                        _errorMessage!,
                                        style: const TextStyle(
                                          fontSize: 12.5,
                                          color: Color(0xFFB91C1C),
                                          fontWeight: FontWeight.w600,
                                        ),
                                      ),
                                    ),
                                  ],
                                ),
                              ),
                            ],
                            const SizedBox(height: 14),
                            PTButton(
                              label:
                                  _isSaving
                                      ? 'Menyimpan...'
                                      : (_isEdit
                                          ? 'Simpan Perubahan'
                                          : 'Simpan Alamat'),
                              onPressed: _isSaving ? () {} : _saveAddress,
                              styleBuilder: PrimaryButtonStyleBuilder(),
                            ),
                          ],
                        ),
                      ),
                      const SizedBox(height: 12),
                    ],
                  ),
                ),
              ),
            ],
          ),
        ),
      ),
    );
  }
}
