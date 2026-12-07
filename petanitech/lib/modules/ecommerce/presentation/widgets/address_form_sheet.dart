import 'package:flutter/material.dart';
import '../../logic/controllers/address_controller.dart';
import '../../logic/models/checkout_model.dart';

Future<AddressModel?> showAddressFormSheet(
  BuildContext context, {
  AddressModel? existing,
  String? defaultReceiver,
  String? defaultPhone,
}) {
  final isEdit = existing != null;
  final labelCtrl = TextEditingController(
    text: existing?.label ?? 'Rumah',
  );
  final receiverCtrl = TextEditingController(
    text: existing?.receiver ?? (defaultReceiver ?? ''),
  );
  final phoneCtrl = TextEditingController(
    text: existing?.phone ?? (defaultPhone ?? ''),
  );
  final fullAddressCtrl = TextEditingController(
    text: existing?.fullAddress ?? '',
  );

  bool makeDefault =
      isEdit ? existing.isDefault : !AddressController.instance.hasAddress;
  bool isSaving = false;
  String? errorMessage;

  const primaryGreen = Color(0xFF24613B);
  const darkGreen = Color(0xFF24613B);
  const lightGreen = Color(0xFFEAF5EE);

  final labelPresets = ['Rumah', 'Kebun / Lahan', 'Kantor', 'Gudang'];

  return showModalBottomSheet<AddressModel>(
    context: context,
    isScrollControlled: true,
    backgroundColor: Colors.white,
    shape: const RoundedRectangleBorder(
      borderRadius: BorderRadius.vertical(top: Radius.circular(22)),
    ),
    builder: (sheetContext) {
      return StatefulBuilder(
        builder: (modalContext, setModalState) {
          return Padding(
            padding: EdgeInsets.only(
              bottom: MediaQuery.of(sheetContext).viewInsets.bottom,
            ),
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
                            isEdit
                                ? 'Edit Alamat Pengiriman'
                                : 'Tambah Alamat Pengiriman',
                            style: const TextStyle(
                              fontSize: 16,
                              fontWeight: FontWeight.w800,
                            ),
                          ),
                        ),
                        IconButton(
                          onPressed: () => Navigator.pop(sheetContext),
                          icon: const Icon(Icons.close_rounded),
                        ),
                      ],
                    ),
                    const Divider(),
                    const SizedBox(height: 6),
                    const Text(
                      'Label Alamat',
                      style: TextStyle(
                        fontSize: 12,
                        fontWeight: FontWeight.w700,
                      ),
                    ),
                    const SizedBox(height: 8),
                    Wrap(
                      spacing: 8,
                      runSpacing: 6,
                      children: labelPresets.map((preset) {
                        final selected =
                            labelCtrl.text.trim().toLowerCase() ==
                            preset.toLowerCase();
                        return ChoiceChip(
                          label: Text(
                            preset,
                            style: TextStyle(
                              fontSize: 11.5,
                              fontWeight:
                                  selected ? FontWeight.w700 : FontWeight.w500,
                              color: selected ? darkGreen : Colors.black87,
                            ),
                          ),
                          selected: selected,
                          selectedColor: lightGreen,
                          onSelected: (_) {
                            setModalState(() {
                              labelCtrl.text = preset;
                            });
                          },
                        );
                      }).toList(),
                    ),
                    const SizedBox(height: 8),
                    TextField(
                      controller: labelCtrl,
                      onChanged: (_) => setModalState(() {}),
                      decoration: InputDecoration(
                        hintText: 'Contoh: Rumah, Kebun, Kantor',
                        hintStyle: TextStyle(
                          color: Colors.grey.shade400,
                          fontSize: 12.5,
                        ),
                        isDense: true,
                        filled: true,
                        fillColor: const Color(0xFFF2F8F5),
                        border: OutlineInputBorder(
                          borderRadius: BorderRadius.circular(12),
                          borderSide: BorderSide.none,
                        ),
                      ),
                    ),
                    const SizedBox(height: 12),
                    const Text(
                      'Nama Penerima',
                      style: TextStyle(
                        fontSize: 12,
                        fontWeight: FontWeight.w700,
                      ),
                    ),
                    const SizedBox(height: 6),
                    TextField(
                      controller: receiverCtrl,
                      decoration: InputDecoration(
                        hintText: 'Nama lengkap penerima',
                        hintStyle: TextStyle(
                          color: Colors.grey.shade400,
                          fontSize: 12.5,
                        ),
                        isDense: true,
                        filled: true,
                        fillColor: const Color(0xFFF2F8F5),
                        border: OutlineInputBorder(
                          borderRadius: BorderRadius.circular(12),
                          borderSide: BorderSide.none,
                        ),
                      ),
                    ),
                    const SizedBox(height: 12),
                    const Text(
                      'Nomor Telepon / WhatsApp',
                      style: TextStyle(
                        fontSize: 12,
                        fontWeight: FontWeight.w700,
                      ),
                    ),
                    const SizedBox(height: 6),
                    TextField(
                      controller: phoneCtrl,
                      keyboardType: TextInputType.phone,
                      decoration: InputDecoration(
                        hintText: '08...',
                        hintStyle: TextStyle(
                          color: Colors.grey.shade400,
                          fontSize: 12.5,
                        ),
                        isDense: true,
                        filled: true,
                        fillColor: const Color(0xFFF2F8F5),
                        border: OutlineInputBorder(
                          borderRadius: BorderRadius.circular(12),
                          borderSide: BorderSide.none,
                        ),
                      ),
                    ),
                    const SizedBox(height: 12),
                    const Text(
                      'Alamat Lengkap',
                      style: TextStyle(
                        fontSize: 12,
                        fontWeight: FontWeight.w700,
                      ),
                    ),
                    const SizedBox(height: 6),
                    TextField(
                      controller: fullAddressCtrl,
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
                        fillColor: const Color(0xFFF2F8F5),
                        border: OutlineInputBorder(
                          borderRadius: BorderRadius.circular(12),
                          borderSide: BorderSide.none,
                        ),
                      ),
                    ),
                    const SizedBox(height: 10),
                    CheckboxListTile(
                      value: makeDefault,
                      activeColor: primaryGreen,
                      contentPadding: EdgeInsets.zero,
                      controlAffinity: ListTileControlAffinity.leading,
                      title: const Text(
                        'Jadikan sebagai alamat utama',
                        style: TextStyle(
                          fontSize: 12.5,
                          fontWeight: FontWeight.w600,
                        ),
                      ),
                      onChanged: (val) {
                        setModalState(() {
                          makeDefault = val ?? false;
                        });
                      },
                    ),
                    const SizedBox(height: 12),
                    if (errorMessage != null) ...[
                      Container(
                        width: double.infinity,
                        padding: const EdgeInsets.all(10),
                        decoration: BoxDecoration(
                          color: Colors.red.shade50,
                          borderRadius: BorderRadius.circular(10),
                          border: Border.all(color: Colors.red.shade200),
                        ),
                        child: Text(
                          errorMessage!,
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
                        onPressed:
                            isSaving
                                ? null
                                : () async {
                                  final receiver = receiverCtrl.text.trim();
                                  final phone = phoneCtrl.text.trim();
                                  final fullAddr = fullAddressCtrl.text.trim();
                                  final label =
                                      labelCtrl.text.trim().isEmpty
                                          ? 'Rumah'
                                          : labelCtrl.text.trim();

                                  if (receiver.isEmpty ||
                                      phone.isEmpty ||
                                      fullAddr.isEmpty) {
                                    setModalState(() {
                                      errorMessage =
                                          'Nama penerima, nomor telepon, dan alamat lengkap wajib diisi.';
                                    });
                                    return;
                                  }

                                  setModalState(() {
                                    isSaving = true;
                                    errorMessage = null;
                                  });

                                  AddressModel? saved;
                                  if (isEdit) {
                                    saved = await AddressController.instance
                                        .updateAddress(
                                          id: existing.id,
                                          label: label,
                                          receiver: receiver,
                                          phone: phone,
                                          fullAddress: fullAddr,
                                          isDefault: makeDefault,
                                        );
                                  } else {
                                    saved = await AddressController.instance
                                        .addAddress(
                                          label: label,
                                          receiver: receiver,
                                          phone: phone,
                                          fullAddress: fullAddr,
                                          isDefault: makeDefault,
                                        );
                                  }

                                  if (!sheetContext.mounted) return;
                                  setModalState(() => isSaving = false);

                                  if (saved != null) {
                                    Navigator.pop(sheetContext, saved);
                                  } else {
                                    setModalState(() {
                                      errorMessage =
                                          AddressController.instance.lastError ??
                                          'Gagal menyimpan alamat. Coba lagi.';
                                    });
                                  }
                                },
                        style: ElevatedButton.styleFrom(
                          backgroundColor: primaryGreen,
                          foregroundColor: Colors.white,
                          shape: RoundedRectangleBorder(
                            borderRadius: BorderRadius.circular(14),
                          ),
                        ),
                        child:
                            isSaving
                                ? const SizedBox(
                                  width: 20,
                                  height: 20,
                                  child: CircularProgressIndicator(
                                    strokeWidth: 2,
                                    color: Colors.white,
                                  ),
                                )
                                : Text(
                                  isEdit
                                      ? 'Simpan Perubahan'
                                      : 'Simpan Alamat',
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
        },
      );
    },
  ).whenComplete(() {
    labelCtrl.dispose();
    receiverCtrl.dispose();
    phoneCtrl.dispose();
    fullAddressCtrl.dispose();
  });
}
