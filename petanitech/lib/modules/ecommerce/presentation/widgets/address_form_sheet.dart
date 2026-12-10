import 'package:flutter/material.dart';
import '../../logic/controllers/address_controller.dart';
import '../../logic/models/checkout_model.dart';

Future<AddressModel?> showAddressFormSheet(
  BuildContext context, {
  AddressModel? existing,
  String? defaultReceiver,
  String? defaultPhone,
}) {
  return showModalBottomSheet<AddressModel>(
    context: context,
    isScrollControlled: true,
    backgroundColor: Colors.white,
    shape: const RoundedRectangleBorder(
      borderRadius: BorderRadius.vertical(top: Radius.circular(22)),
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

  @override
  void dispose() {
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
    return Padding(
      padding: EdgeInsets.only(bottom: MediaQuery.viewInsetsOf(context).bottom),
      child: SafeArea(
        child: SingleChildScrollView(
          padding: const EdgeInsets.fromLTRB(18, 16, 18, 20),
          child: Column(
            mainAxisSize: MainAxisSize.min,
            crossAxisAlignment: CrossAxisAlignment.start,
            children: [
              Row(
                mainAxisAlignment: MainAxisAlignment.spaceBetween,
                children: [
                  Expanded(
                    child: Text(
                      _isEdit
                          ? 'Edit Alamat Pengiriman'
                          : 'Tambah Alamat Pengiriman',
                      style: const TextStyle(
                        fontSize: 16,
                        fontWeight: FontWeight.w800,
                      ),
                    ),
                  ),
                  IconButton(
                    onPressed: _isSaving ? null : () => _closeSheet(),
                    icon: const Icon(Icons.close_rounded),
                  ),
                ],
              ),
              const Divider(),
              const SizedBox(height: 6),
              const Text(
                'Label Alamat',
                style: TextStyle(fontSize: 12, fontWeight: FontWeight.w700),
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
                        label: Text(
                          preset,
                          style: TextStyle(
                            fontSize: 11.5,
                            fontWeight:
                                selected ? FontWeight.w700 : FontWeight.w500,
                            color: selected ? _darkGreen : Colors.black87,
                          ),
                        ),
                        selected: selected,
                        selectedColor: _lightGreen,
                        onSelected: (_) {
                          setState(() {
                            _labelCtrl.text = preset;
                          });
                        },
                      );
                    }).toList(),
              ),
              const SizedBox(height: 8),
              TextField(
                controller: _labelCtrl,
                onChanged: (_) => setState(() {}),
                decoration: InputDecoration(
                  hintText: 'Contoh: Rumah, Kebun, Kantor',
                  hintStyle: TextStyle(
                    color: Colors.grey.shade400,
                    fontSize: 12.5,
                  ),
                  isDense: true,
                  filled: true,
                  fillColor: const Color(0xFFFAF9F6),
                  border: OutlineInputBorder(
                    borderRadius: BorderRadius.circular(12),
                    borderSide: BorderSide.none,
                  ),
                ),
              ),
              const SizedBox(height: 12),
              const Text(
                'Nama Penerima',
                style: TextStyle(fontSize: 12, fontWeight: FontWeight.w700),
              ),
              const SizedBox(height: 6),
              TextField(
                controller: _receiverCtrl,
                decoration: InputDecoration(
                  hintText: 'Nama lengkap penerima',
                  hintStyle: TextStyle(
                    color: Colors.grey.shade400,
                    fontSize: 12.5,
                  ),
                  isDense: true,
                  filled: true,
                  fillColor: const Color(0xFFFAF9F6),
                  border: OutlineInputBorder(
                    borderRadius: BorderRadius.circular(12),
                    borderSide: BorderSide.none,
                  ),
                ),
              ),
              const SizedBox(height: 12),
              const Text(
                'Nomor Telepon / WhatsApp',
                style: TextStyle(fontSize: 12, fontWeight: FontWeight.w700),
              ),
              const SizedBox(height: 6),
              TextField(
                controller: _phoneCtrl,
                keyboardType: TextInputType.phone,
                decoration: InputDecoration(
                  hintText: '08...',
                  hintStyle: TextStyle(
                    color: Colors.grey.shade400,
                    fontSize: 12.5,
                  ),
                  isDense: true,
                  filled: true,
                  fillColor: const Color(0xFFFAF9F6),
                  border: OutlineInputBorder(
                    borderRadius: BorderRadius.circular(12),
                    borderSide: BorderSide.none,
                  ),
                ),
              ),
              const SizedBox(height: 12),
              const Text(
                'Alamat Lengkap',
                style: TextStyle(fontSize: 12, fontWeight: FontWeight.w700),
              ),
              const SizedBox(height: 6),
              TextField(
                controller: _fullAddressCtrl,
                maxLines: 3,
                decoration: InputDecoration(
                  hintText:
                      'Nama jalan, No. rumah, RT/RW, Desa, Kecamatan, Kabupaten/Kota',
                  hintStyle: TextStyle(
                    color: Colors.grey.shade400,
                    fontSize: 12.5,
                  ),
                  isDense: true,
                  filled: true,
                  fillColor: const Color(0xFFFAF9F6),
                  border: OutlineInputBorder(
                    borderRadius: BorderRadius.circular(12),
                    borderSide: BorderSide.none,
                  ),
                ),
              ),
              const SizedBox(height: 10),
              CheckboxListTile(
                value: _makeDefault,
                activeColor: _primaryGreen,
                contentPadding: EdgeInsets.zero,
                controlAffinity: ListTileControlAffinity.leading,
                title: const Text(
                  'Jadikan sebagai alamat utama',
                  style: TextStyle(fontSize: 12.5, fontWeight: FontWeight.w600),
                ),
                onChanged: (val) {
                  setState(() {
                    _makeDefault = val ?? false;
                  });
                },
              ),
              const SizedBox(height: 12),
              if (_errorMessage != null) ...[
                Container(
                  width: double.infinity,
                  padding: const EdgeInsets.all(10),
                  decoration: BoxDecoration(
                    color: Colors.red.shade50,
                    borderRadius: BorderRadius.circular(10),
                    border: Border.all(color: Colors.red.shade200),
                  ),
                  child: Text(
                    _errorMessage!,
                    style: TextStyle(
                      fontSize: 12,
                      color: Colors.red.shade700,
                      fontWeight: FontWeight.w600,
                    ),
                  ),
                ),
                const SizedBox(height: 10),
              ],
              SizedBox(
                width: double.infinity,
                height: 46,
                child: ElevatedButton(
                  onPressed: _isSaving ? null : _saveAddress,
                  style: ElevatedButton.styleFrom(
                    backgroundColor: _primaryGreen,
                    foregroundColor: Colors.white,
                    shape: const StadiumBorder(),
                  ),
                  child:
                      _isSaving
                          ? const SizedBox(
                            width: 20,
                            height: 20,
                            child: CircularProgressIndicator(
                              strokeWidth: 2,
                              color: Colors.white,
                            ),
                          )
                          : Text(
                            _isEdit ? 'Simpan Perubahan' : 'Simpan Alamat',
                            style: const TextStyle(
                              fontSize: 13,
                              fontWeight: FontWeight.w800,
                            ),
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
