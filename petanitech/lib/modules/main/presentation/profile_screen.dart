import 'dart:typed_data';
import 'package:cached_network_image/cached_network_image.dart';
import 'package:easy_localization/easy_localization.dart';
import 'package:flutter/material.dart';
import 'package:flutter_bloc/flutter_bloc.dart';
import 'package:flutter_modular/flutter_modular.dart';
import 'package:image_picker/image_picker.dart';
import 'package:petanitech_mobile/core/app_module.dart';
import 'package:petanitech_mobile/core/consts.dart';
import 'package:petanitech_mobile/core/app_theme.dart';
import 'package:petanitech_mobile/data/models/user_model.dart';
import 'package:petanitech_mobile/logic/blocs/user/user_bloc.dart';
import 'package:petanitech_mobile/logic/blocs/notification/notification_bloc.dart';
import 'package:petanitech_mobile/logic/blocs/notification/notification_event.dart';
import 'package:petanitech_mobile/modules/auth/auth_module.dart';
import 'package:petanitech_mobile/modules/ecommerce/logic/controllers/address_controller.dart';
import 'package:petanitech_mobile/modules/ecommerce/logic/controllers/order_controller.dart';
import 'package:petanitech_mobile/modules/ecommerce/logic/controllers/shopping_cart_controller.dart';
import 'package:petanitech_mobile/modules/ecommerce/logic/models/checkout_model.dart';
import 'package:petanitech_mobile/modules/ecommerce/logic/models/order_model.dart';
import 'package:petanitech_mobile/modules/ecommerce/presentation/order_history_screen.dart';
import 'package:petanitech_mobile/modules/ecommerce/presentation/widgets/address_form_sheet.dart';
import 'package:petanitech_mobile/presentation/components/button.dart';
import 'package:petanitech_mobile/presentation/components/textfield.dart';
import 'package:petanitech_mobile/utils/client/api_client.dart';

const _green = Color(0xFF24613B);
const _lightGreen = Color(0xFFEAF5EE);
const _darkGreen = Color(0xFF24613B);

class ProfileScreen extends StatefulWidget {
  const ProfileScreen({super.key});

  @override
  State<ProfileScreen> createState() => _ProfileScreenState();
}

class _ProfileScreenState extends State<ProfileScreen> {
  final OrderController _orderCtrl = orderController;
  final AddressController _addressCtrl = AddressController.instance;

  @override
  void initState() {
    super.initState();
    _orderCtrl.addListener(_refresh);
    _addressCtrl.addListener(_refresh);
    _addressCtrl.loadAddresses();
  }

  @override
  void dispose() {
    _orderCtrl.removeListener(_refresh);
    _addressCtrl.removeListener(_refresh);
    super.dispose();
  }

  void _refresh() {
    if (mounted) setState(() {});
  }

  @override
  Widget build(BuildContext context) {
    return Scaffold(
      backgroundColor: const Color(0xFFF2F8F5),
      body: BlocListener<UserBloc, UserState>(
        bloc: Modular.get<UserBloc>(),
        listener: (context, state) {
          if (state is UserLoaded) {
            _addressCtrl.loadAddresses();
          }
        },
        child: BlocBuilder<UserBloc, UserState>(
          bloc: Modular.get<UserBloc>(),
          builder: (context, state) {
            if (state is UserLoaded) {
              final user = state.user;
              return SingleChildScrollView(
                physics: const BouncingScrollPhysics(),
                child: Column(
                  children: [
                    const SizedBox(height: 16),
                    _profileHeader(context, user),
                    const SizedBox(height: 16),
                    _myOrdersSection(context, _orderCtrl),
                    const SizedBox(height: 20),
                    _personalInformation(context, user),
                    const SizedBox(height: 20),
                    _savedAddressesSection(context, user, _addressCtrl),
                    const SizedBox(height: 24),
                    _utilitiesPanel(context),
                    const SizedBox(height: 120),
                  ],
                ),
              );
            } else if (state is UserError) {
              return Center(
                child: Padding(
                  padding: const EdgeInsets.all(24.0),
                  child: Column(
                    mainAxisAlignment: MainAxisAlignment.center,
                    children: [
                      const Icon(
                        Icons.person_off_outlined,
                        size: 48,
                        color: Colors.grey,
                      ),
                      const SizedBox(height: 12),
                      Text(
                        state.message,
                        textAlign: TextAlign.center,
                        style: const TextStyle(color: Colors.grey),
                      ),
                      const SizedBox(height: 16),
                      ElevatedButton(
                        onPressed:
                            () => Modular.get<UserBloc>().add(LoadUser()),
                        child: const Text('Muat Ulang Profil'),
                      ),
                    ],
                  ),
                ),
              );
            } else {
              return const Center(
                child: Padding(
                  padding: EdgeInsets.all(40.0),
                  child: CircularProgressIndicator(color: Color(0xFF24613B)),
                ),
              );
            }
          },
        ),
      ),
    );
  }
}

Widget _profileHeader(BuildContext context, UserModel user) {
  final fullName = '${user.firstName ?? ''} ${user.lastName ?? ''}'.trim();
  final displayName = fullName.isEmpty ? (user.email ?? 'Petani') : fullName;
  final email = user.email?.trim();

  return Padding(
    padding: const EdgeInsets.symmetric(horizontal: Consts.padding16),
    child: Container(
      width: double.infinity,
      padding: const EdgeInsets.symmetric(vertical: 22, horizontal: 16),
      decoration: BoxDecoration(
        color: Colors.white,
        borderRadius: BorderRadius.circular(24),
        border: Border.all(color: const Color(0xFFE8EFEA)),
        boxShadow: [
          BoxShadow(
            color: Colors.black.withValues(alpha: 0.04),
            blurRadius: 12,
            offset: const Offset(0, 4),
          ),
        ],
      ),
      child: Row(
        children: [
          GestureDetector(
            onTap: () => _showEditProfileSheet(context),
            child: Stack(
              children: [
                Container(
                  decoration: BoxDecoration(
                    shape: BoxShape.circle,
                    border: Border.all(
                      width: 3,
                      color: const Color(0xFFEAF5EE),
                    ),
                    color: const Color(0xFFF4F8F5),
                  ),
                  child: CircleAvatar(
                    radius: 34,
                    backgroundColor: const Color(0xFFEAF5EE),
                    backgroundImage:
                        (user.avatar != null && user.avatar!.trim().isNotEmpty)
                            ? CachedNetworkImageProvider(
                              ApiClient.getAsset(user.avatar!.trim()),
                            )
                            : null,
                    child:
                        (user.avatar == null || user.avatar!.trim().isEmpty)
                            ? const Icon(
                              Icons.person_rounded,
                              size: 34,
                              color: Color(0xFF24613B),
                            )
                            : null,
                  ),
                ),
                Positioned(
                  bottom: 0,
                  right: 0,
                  child: Container(
                    padding: const EdgeInsets.all(6),
                    decoration: BoxDecoration(
                      color: const Color(0xFFEAF5EE),
                      shape: BoxShape.circle,
                      border: Border.all(color: Colors.white, width: 2),
                    ),
                    child: const Icon(
                      Icons.edit_rounded,
                      size: 13,
                      color: Color(0xFF24613B),
                    ),
                  ),
                ),
              ],
            ),
          ),
          const SizedBox(width: 16),
          Expanded(
            child: Column(
              mainAxisSize: MainAxisSize.min,
              crossAxisAlignment: CrossAxisAlignment.start,
              children: [
                Text(
                  displayName,
                  maxLines: 2,
                  overflow: TextOverflow.ellipsis,
                  style: const TextStyle(
                    color: Color(0xFF163A24),
                    fontSize: 18,
                    fontWeight: FontWeight.w800,
                    letterSpacing: -0.2,
                  ),
                ),
                if (email != null &&
                    email.isNotEmpty &&
                    email != displayName) ...[
                  const SizedBox(height: 4),
                  Text(
                    email,
                    maxLines: 2,
                    overflow: TextOverflow.ellipsis,
                    style: const TextStyle(
                      color: Color(0xFF6B7D72),
                      fontSize: 12.5,
                      fontWeight: FontWeight.w500,
                    ),
                  ),
                ],
              ],
            ),
          ),
        ],
      ),
    ),
  );
}

// ─── My Orders Section ────────────────────────────────────────────────────────

Widget _myOrdersSection(BuildContext context, OrderController ctrl) {
  final awaitingCount = ctrl.countByStatus(OrderStatus.awaitingPayment);
  final processingCount = ctrl.countByStatus(OrderStatus.processing);
  final shippedCount = ctrl.countByStatus(OrderStatus.shipped);
  final reviewCount = ctrl.unreviewedCompletedOrders.length;

  void goToHistory([OrderStatus? status]) {
    Navigator.of(context, rootNavigator: true).push(
      MaterialPageRoute(
        builder:
            (_) => OrderHistoryScreen(initialStatus: status, controller: ctrl),
      ),
    );
  }

  return Padding(
    padding: const EdgeInsets.symmetric(horizontal: Consts.padding16),
    child: Container(
      decoration: BoxDecoration(
        color: Colors.white,
        borderRadius: BorderRadius.circular(24),
        border: Border.all(color: const Color(0xFFE8EFEA)),
        boxShadow: [
          BoxShadow(
            color: Colors.black.withValues(alpha: 0.04),
            blurRadius: 12,
            offset: const Offset(0, 4),
          ),
        ],
      ),
      child: Column(
        children: [
          // Header row
          Padding(
            padding: const EdgeInsets.fromLTRB(16, 16, 14, 10),
            child: Row(
              children: [
                Container(
                  padding: const EdgeInsets.all(8),
                  decoration: BoxDecoration(
                    color: const Color(0xFFEAF5EE),
                    borderRadius: BorderRadius.circular(12),
                  ),
                  child: const Icon(
                    Icons.receipt_long_rounded,
                    color: Color(0xFF24613B),
                    size: 20,
                  ),
                ),
                const SizedBox(width: 10),
                const Text(
                  'Pesanan Saya',
                  style: TextStyle(
                    fontWeight: FontWeight.w800,
                    fontSize: 15,
                    color: Color(0xFF163A24),
                  ),
                ),
                const Spacer(),
                GestureDetector(
                  onTap: () => goToHistory(),
                  child: const Row(
                    children: [
                      Text(
                        'Lihat Riwayat',
                        style: TextStyle(
                          color: Color(0xFF24613B),
                          fontWeight: FontWeight.w700,
                          fontSize: 12.5,
                        ),
                      ),
                      SizedBox(width: 2),
                      Icon(
                        Icons.chevron_right,
                        color: Color(0xFF24613B),
                        size: 16,
                      ),
                    ],
                  ),
                ),
              ],
            ),
          ),

          // Shortcut row
          Padding(
            padding: const EdgeInsets.fromLTRB(8, 4, 8, 16),
            child: Row(
              children: [
                _orderShortcut(
                  icon: Icons.payment_rounded,
                  label: 'Belum Bayar',
                  badge: awaitingCount,
                  badgeColor: const Color(0xFFE69B26),
                  bgColor: const Color(0xFFFEF6E6),
                  iconColor: const Color(0xFFB7791F),
                  onTap: () => goToHistory(OrderStatus.awaitingPayment),
                ),
                _orderShortcut(
                  icon: Icons.inventory_2_outlined,
                  label: 'Diproses',
                  badge: processingCount,
                  badgeColor: const Color(0xFF3978C5),
                  bgColor: const Color(0xFFEAF2FE),
                  iconColor: const Color(0xFF2B6CB0),
                  onTap: () => goToHistory(OrderStatus.processing),
                ),
                _orderShortcut(
                  icon: Icons.local_shipping_outlined,
                  label: 'Dikirim',
                  badge: shippedCount,
                  badgeColor: const Color(0xFF24613B),
                  bgColor: const Color(0xFFEAF5EE),
                  iconColor: const Color(0xFF24613B),
                  onTap: () => goToHistory(OrderStatus.shipped),
                ),
                _orderShortcut(
                  icon: Icons.star_outline_rounded,
                  label: 'Beri Penilaian',
                  badge: reviewCount,
                  badgeColor: const Color(0xFFC93B3B),
                  bgColor: const Color(0xFFFDECEC),
                  iconColor: const Color(0xFFC93B3B),
                  onTap: () => goToHistory(OrderStatus.completed),
                ),
              ],
            ),
          ),
        ],
      ),
    ),
  );
}

Widget _orderShortcut({
  required IconData icon,
  required String label,
  required int badge,
  required Color badgeColor,
  required Color bgColor,
  required Color iconColor,
  required VoidCallback onTap,
}) {
  return Expanded(
    child: GestureDetector(
      onTap: onTap,
      behavior: HitTestBehavior.opaque,
      child: Padding(
        padding: const EdgeInsets.symmetric(horizontal: 4),
        child: Column(
          mainAxisSize: MainAxisSize.min,
          children: [
            Stack(
              clipBehavior: Clip.none,
              children: [
                Container(
                  padding: const EdgeInsets.all(13),
                  decoration: BoxDecoration(
                    color: bgColor,
                    borderRadius: BorderRadius.circular(14),
                  ),
                  child: Icon(icon, size: 24, color: iconColor),
                ),
                if (badge > 0)
                  Positioned(
                    top: -5,
                    right: -5,
                    child: Container(
                      padding: const EdgeInsets.all(4),
                      decoration: BoxDecoration(
                        color: badgeColor,
                        shape: BoxShape.circle,
                      ),
                      constraints: const BoxConstraints(
                        minWidth: 18,
                        minHeight: 18,
                      ),
                      child: Text(
                        badge > 99 ? '99+' : '$badge',
                        style: const TextStyle(
                          color: Colors.white,
                          fontSize: 10,
                          fontWeight: FontWeight.w800,
                        ),
                        textAlign: TextAlign.center,
                      ),
                    ),
                  ),
              ],
            ),
            const SizedBox(height: 8),
            Text(
              label,
              textAlign: TextAlign.center,
              style: const TextStyle(
                fontSize: 11,
                fontWeight: FontWeight.w600,
                color: Color(0xFF163A24),
              ),
              maxLines: 2,
              overflow: TextOverflow.ellipsis,
            ),
          ],
        ),
      ),
    ),
  );
}

Widget _personalInformation(BuildContext context, UserModel user) {
  final phone = user.phone?.trim() ?? '';
  final address = user.location?.trim() ?? '';

  final phoneIncomplete = phone.isEmpty || phone == '-';
  final addressIncomplete = address.isEmpty || address == '-';
  final profileIncomplete = phoneIncomplete || addressIncomplete;

  return Container(
    margin: const EdgeInsets.symmetric(horizontal: Consts.padding16),
    padding: const EdgeInsets.fromLTRB(16, 16, 16, 12),
    decoration: BoxDecoration(
      color: Colors.white,
      borderRadius: BorderRadius.circular(24),
      border: Border.all(color: const Color(0xFFE2ECE6)),
      boxShadow: [
        BoxShadow(
          color: const Color(0xFF163A24).withValues(alpha: 0.04),
          blurRadius: 12,
          offset: const Offset(0, 4),
        ),
      ],
    ),
    child: Column(
      crossAxisAlignment: CrossAxisAlignment.start,
      children: [
        _sectionTitle(
          tr('profile.personal_information'),
          trailing: GestureDetector(
            onTap: () => _showEditProfileSheet(context),
            child: Container(
              padding: const EdgeInsets.symmetric(horizontal: 10, vertical: 6),
              decoration: BoxDecoration(
                color: const Color(0xFFEAF5EE),
                borderRadius: BorderRadius.circular(999),
              ),
              child: Row(
                mainAxisSize: MainAxisSize.min,
                children: [
                  const Icon(
                    Icons.edit_rounded,
                    color: Color(0xFF24613B),
                    size: 13,
                  ),
                  const SizedBox(width: 4),
                  Text(
                    tr('profile.edit'),
                    style: const TextStyle(
                      color: Color(0xFF24613B),
                      fontWeight: FontWeight.w700,
                      fontSize: 12,
                    ),
                  ),
                ],
              ),
            ),
          ),
        ),
        const SizedBox(height: 8),

        _infoTile(
          Icons.email,
          tr('profile.email'),
          user.email?.trim().isNotEmpty == true ? user.email!.trim() : '-',
        ),
        const Divider(height: 1, color: Color(0xFFEAF0EB)),

        _infoTile(
          Icons.phone_android,
          tr('profile.phone'),
          phoneIncomplete ? 'Belum diisi' : phone,
        ),
        const Divider(height: 1, color: Color(0xFFEAF0EB)),

        _infoTile(
          Icons.location_on,
          tr('profile.address'),
          addressIncomplete ? 'Belum diisi' : address,
        ),

        if (profileIncomplete) ...[
          const SizedBox(height: 12),
          Container(
            width: double.infinity,
            padding: const EdgeInsets.all(12),
            decoration: BoxDecoration(
              color: const Color(0xFFFFF7E8),
              borderRadius: BorderRadius.circular(14),
              border: Border.all(color: const Color(0xFFF3D9A5)),
            ),
            child: Row(
              crossAxisAlignment: CrossAxisAlignment.start,
              children: [
                const Icon(
                  Icons.info_outline_rounded,
                  color: Color(0xFFB7791F),
                  size: 20,
                ),
                const SizedBox(width: 10),
                Expanded(
                  child: Text(
                    'Silakan lengkapi data diri Anda, '
                    'agar dapat melakukan pemesanan produk.',
                    style: const TextStyle(
                      fontSize: 12,
                      height: 1.5,
                      color: Color(0xFF79551D),
                      fontWeight: FontWeight.w500,
                    ),
                  ),
                ),
              ],
            ),
          ),
        ],
      ],
    ),
  );
}

Widget _infoTile(IconData icon, String label, String value) {
  return Padding(
    padding: const EdgeInsets.symmetric(vertical: 12),
    child: Row(
      children: [
        Container(
          width: 42,
          height: 42,
          decoration: BoxDecoration(
            color: const Color(0xFFEAF5EE),
            borderRadius: BorderRadius.circular(13),
          ),
          child: Icon(icon, color: const Color(0xFF24613B), size: 19),
        ),
        const SizedBox(width: 12),
        Expanded(
          child: Column(
            crossAxisAlignment: CrossAxisAlignment.start,
            children: [
              Text(
                label,
                style: const TextStyle(
                  fontSize: 12,
                  color: Color(0xFF7B8B81),
                  fontWeight: FontWeight.w500,
                ),
              ),
              const SizedBox(height: 3),
              Text(
                value,
                style: const TextStyle(
                  fontSize: 13.5,
                  fontWeight: FontWeight.w600,
                  color: Color(0xFF163A24),
                ),
                overflow: TextOverflow.ellipsis,
                maxLines: 1,
              ),
            ],
          ),
        ),
      ],
    ),
  );
}

Widget _savedAddressesSection(
  BuildContext context,
  UserModel user,
  AddressController addressCtrl,
) {
  final defaultReceiver =
      '${user.firstName ?? ''} ${user.lastName ?? ''}'.trim();
  final defaultPhone = user.phone?.trim();
  final addresses = addressCtrl.addresses;

  return Container(
    margin: const EdgeInsets.symmetric(horizontal: Consts.padding16),
    padding: const EdgeInsets.all(16),
    decoration: BoxDecoration(
      color: Colors.white,
      borderRadius: BorderRadius.circular(24),
      border: Border.all(color: const Color(0xFFE2ECE6)),
      boxShadow: [
        BoxShadow(
          color: const Color(0xFF163A24).withValues(alpha: 0.04),
          blurRadius: 12,
          offset: const Offset(0, 4),
        ),
      ],
    ),
    child: Column(
      crossAxisAlignment: CrossAxisAlignment.start,
      children: [
        Row(
          children: [
            const Expanded(
              child: Text(
                'Alamat Pengiriman',
                style: TextStyle(
                  color: Color(0xFF163A24),
                  fontSize: 17,
                  fontWeight: FontWeight.w800,
                ),
              ),
            ),
            const SizedBox(width: 8),
            Flexible(
              child: TextButton.icon(
                onPressed: () {
                  showAddressFormSheet(
                    context,
                    defaultReceiver:
                        defaultReceiver.isNotEmpty ? defaultReceiver : null,
                    defaultPhone:
                        (defaultPhone != null && defaultPhone.isNotEmpty)
                            ? defaultPhone
                            : null,
                  );
                },
                style: TextButton.styleFrom(
                  backgroundColor: const Color(0xFFEAF5EE),
                  foregroundColor: const Color(0xFF24613B),
                  padding: const EdgeInsets.symmetric(
                    horizontal: 8,
                    vertical: 6,
                  ),
                  minimumSize: Size.zero,
                  tapTargetSize: MaterialTapTargetSize.shrinkWrap,
                ),
                icon: const Icon(Icons.add_location_alt_outlined, size: 15),
                label: const Text(
                  'Tambah Alamat',
                  maxLines: 1,
                  overflow: TextOverflow.ellipsis,
                  style: TextStyle(fontSize: 12, fontWeight: FontWeight.w700),
                ),
              ),
            ),
          ],
        ),
        const SizedBox(height: 10),
        if (addressCtrl.isLoading && addresses.isEmpty)
          const Padding(
            padding: EdgeInsets.symmetric(vertical: 16),
            child: Center(
              child: CircularProgressIndicator(color: Color(0xFF24613B)),
            ),
          )
        else if (addresses.isEmpty)
          Container(
            width: double.infinity,
            padding: const EdgeInsets.all(14),
            decoration: BoxDecoration(
              color: const Color(0xFFF4F8F5),
              borderRadius: BorderRadius.circular(16),
              border: Border.all(color: const Color(0xFFE2ECE6)),
            ),
            child: Column(
              crossAxisAlignment: CrossAxisAlignment.start,
              children: [
                Row(
                  children: [
                    Icon(
                      Icons.info_outline_rounded,
                      size: 18,
                      color: Colors.orange.shade800,
                    ),
                    const SizedBox(width: 8),
                    const Expanded(
                      child: Text(
                        'Belum ada alamat tersimpan',
                        style: TextStyle(
                          fontSize: 13,
                          fontWeight: FontWeight.w700,
                        ),
                      ),
                    ),
                  ],
                ),
                const SizedBox(height: 4),
                Text(
                  'Isi alamat pengiriman Anda di sini agar dapat melakukan pemesanan produk.',
                  style: TextStyle(fontSize: 12, color: Colors.grey.shade700),
                ),
              ],
            ),
          )
        else
          ...addresses.map((AddressModel addr) {
            return Container(
              margin: const EdgeInsets.only(bottom: 8),
              padding: const EdgeInsets.all(12),
              decoration: BoxDecoration(
                color: addr.isDefault ? _lightGreen : const Color(0xFFF3F3F5),
                borderRadius: BorderRadius.circular(12),
                border: Border.all(
                  color: addr.isDefault ? _green : Colors.transparent,
                ),
              ),
              child: Column(
                crossAxisAlignment: CrossAxisAlignment.start,
                children: [
                  Row(
                    children: [
                      Container(
                        padding: const EdgeInsets.symmetric(
                          horizontal: 8,
                          vertical: 2,
                        ),
                        decoration: BoxDecoration(
                          color: Colors.white,
                          borderRadius: BorderRadius.circular(6),
                        ),
                        child: Text(
                          addr.label,
                          style: const TextStyle(
                            fontSize: 11,
                            fontWeight: FontWeight.w700,
                            color: _darkGreen,
                          ),
                        ),
                      ),
                      if (addr.isDefault) ...[
                        const SizedBox(width: 6),
                        Container(
                          padding: const EdgeInsets.symmetric(
                            horizontal: 8,
                            vertical: 2,
                          ),
                          decoration: BoxDecoration(
                            color: _green,
                            borderRadius: BorderRadius.circular(6),
                          ),
                          child: const Text(
                            'Utama',
                            style: TextStyle(
                              fontSize: 10.5,
                              fontWeight: FontWeight.w700,
                              color: Colors.white,
                            ),
                          ),
                        ),
                      ],
                      const Spacer(),
                      if (!addr.isDefault)
                        TextButton(
                          onPressed: () => addressCtrl.setDefaultAddress(addr),
                          style: TextButton.styleFrom(
                            padding: const EdgeInsets.symmetric(horizontal: 6),
                            minimumSize: Size.zero,
                            tapTargetSize: MaterialTapTargetSize.shrinkWrap,
                          ),
                          child: const Text(
                            'Jadikan Utama',
                            style: TextStyle(
                              fontSize: 11,
                              color: _darkGreen,
                              fontWeight: FontWeight.w700,
                            ),
                          ),
                        ),
                      IconButton(
                        onPressed: () {
                          showAddressFormSheet(
                            context,
                            existing: addr,
                            defaultReceiver:
                                defaultReceiver.isNotEmpty
                                    ? defaultReceiver
                                    : null,
                            defaultPhone:
                                (defaultPhone != null &&
                                        defaultPhone.isNotEmpty)
                                    ? defaultPhone
                                    : null,
                          );
                        },
                        icon: const Icon(
                          Icons.edit_outlined,
                          size: 18,
                          color: _darkGreen,
                        ),
                        constraints: const BoxConstraints(),
                        padding: const EdgeInsets.all(4),
                      ),
                      IconButton(
                        onPressed: () => addressCtrl.deleteAddress(addr.id),
                        icon: const Icon(
                          Icons.delete_outline_rounded,
                          size: 18,
                          color: Colors.redAccent,
                        ),
                        constraints: const BoxConstraints(),
                        padding: const EdgeInsets.all(4),
                      ),
                    ],
                  ),
                  const SizedBox(height: 6),
                  Text(
                    '${addr.receiver} | ${addr.phone}',
                    style: const TextStyle(
                      fontSize: 13,
                      fontWeight: FontWeight.w700,
                      color: Colors.black87,
                    ),
                  ),
                  const SizedBox(height: 3),
                  Text(
                    addr.fullAddress,
                    style: TextStyle(
                      fontSize: 12,
                      color: Colors.grey.shade700,
                      height: 1.35,
                    ),
                  ),
                ],
              ),
            );
          }),
      ],
    ),
  );
}

Widget _utilitiesPanel(BuildContext context) {
  return Container(
    padding: EdgeInsets.symmetric(horizontal: Consts.padding16),
    child: Column(
      crossAxisAlignment: CrossAxisAlignment.start,
      children: [
        _sectionTitle(tr('profile.other')),
        const SizedBox(height: 8),
        _utilityTile(
          Icons.help_outline,
          tr('profile.help'),
          onTap: () {
            debugPrint(tr('profile.help'));
          },
        ),
        _utilityTile(
          Icons.info_outline,
          tr('profile.about_app'),
          onTap: () {
            debugPrint('clicks');
          },
        ),
        _utilityTile(
          Icons.logout,
          tr('profile.logout'),
          onTap: () async {
            try {
              await ApiClient.clearTokens();
              OrderController.instance.resetForNewSession();
              AddressController.instance.resetForNewSession();
              ShoppingCartController.instance.resetForNewSession();
              Modular.get<NotificationBloc>().add(ResetNotificationEvent());
            } catch (error) {
              debugPrint('[PROFILE LOGOUT] Failed to clear session: $error');
              if (!context.mounted) return;
              ScaffoldMessenger.of(context)
                ..hideCurrentSnackBar()
                ..showSnackBar(
                  const SnackBar(
                    content: Text('Tidak dapat keluar. Silakan coba lagi.'),
                  ),
                );
              return;
            }

            if (!context.mounted) return;
            Modular.to.navigate(AppModule.authRoute + AuthModule.loginRoute);
          },
        ),
      ],
    ),
  );
}

Widget _utilityTile(IconData icon, String label, {VoidCallback? onTap}) {
  final bool isLogout = icon == Icons.logout || label.toLowerCase() == 'logout';

  return GestureDetector(
    onTap: onTap,
    child: Container(
      margin: const EdgeInsets.symmetric(vertical: 4),
      decoration: BoxDecoration(
        color: Colors.white,
        borderRadius: BorderRadius.circular(18),
        border: Border.all(
          color: isLogout ? const Color(0xFFF8D7DA) : const Color(0xFFE8EFEA),
        ),
      ),
      padding: const EdgeInsets.symmetric(horizontal: 14, vertical: 12),
      child: Row(
        children: [
          Container(
            padding: const EdgeInsets.all(9),
            decoration: BoxDecoration(
              color:
                  isLogout ? const Color(0xFFFDECEC) : const Color(0xFFEAF5EE),
              borderRadius: BorderRadius.circular(12),
            ),
            child: Icon(
              icon,
              color:
                  isLogout ? const Color(0xFFC93B3B) : const Color(0xFF24613B),
              size: 19,
            ),
          ),
          const SizedBox(width: 14),
          Expanded(
            child: Text(
              label,
              style: TextStyle(
                color:
                    isLogout
                        ? const Color(0xFFC93B3B)
                        : const Color(0xFF163A24),
                fontSize: 14,
                fontWeight: isLogout ? FontWeight.w700 : FontWeight.w600,
              ),
            ),
          ),
          Icon(
            Icons.chevron_right_rounded,
            color: isLogout ? const Color(0xFFC93B3B) : const Color(0xFF7B8B81),
          ),
        ],
      ),
    ),
  );
}

Widget _sectionTitle(String title, {Widget? trailing}) {
  return Row(
    mainAxisAlignment: MainAxisAlignment.spaceBetween,
    children: [
      Text(
        title,
        style: const TextStyle(
          color: Color(0xFF163A24),
          fontSize: 17,
          fontWeight: FontWeight.w800,
        ),
      ),
      if (trailing != null) trailing,
    ],
  );
}

void _showEditProfileSheet(BuildContext context) {
  final userBloc = Modular.get<UserBloc>();
  if (userBloc.state is! UserLoaded) return;
  final user = (userBloc.state as UserLoaded).user;

  showModalBottomSheet(
    context: context,
    backgroundColor: const Color(0xFFF2F8F5),
    isScrollControlled: true,
    useSafeArea: true,
    enableDrag: true,
    isDismissible: true,
    shape: const RoundedRectangleBorder(
      borderRadius: BorderRadius.vertical(top: Radius.circular(28)),
    ),
    builder: (context) => _EditProfileSheet(user: user),
  );
}

class _EditProfileSheet extends StatefulWidget {
  final UserModel user;
  const _EditProfileSheet({required this.user});

  @override
  State<_EditProfileSheet> createState() => _EditProfileSheetState();
}

class _EditProfileSheetState extends State<_EditProfileSheet> {
  late final TextEditingController nameController;
  late final TextEditingController phoneController;
  late final TextEditingController locationController;

  XFile? _selectedImage;
  Uint8List? _selectedBytes;
  bool _isLoading = false;

  @override
  void initState() {
    super.initState();

    final user = widget.user;

    nameController = TextEditingController(
      text: '${user.firstName ?? ''} ${user.lastName ?? ''}'.trim(),
    );

    phoneController = TextEditingController(text: user.phone ?? '');

    locationController = TextEditingController(text: user.location ?? '');
  }

  @override
  void dispose() {
    nameController.dispose();
    phoneController.dispose();
    locationController.dispose();
    super.dispose();
  }

  Future<void> _pickImage() async {
    try {
      final ImagePicker picker = ImagePicker();

      final XFile? image = await picker.pickImage(
        source: ImageSource.gallery,
        maxWidth: 1024,
        maxHeight: 1024,
        imageQuality: 85,
      );

      if (image != null) {
        final bytes = await image.readAsBytes();

        if (!mounted) return;

        setState(() {
          _selectedImage = image;
          _selectedBytes = bytes;
        });
      }
    } catch (e) {
      if (mounted) {
        ScaffoldMessenger.of(
          context,
        ).showSnackBar(SnackBar(content: Text('Gagal memilih gambar: $e')));
      }
    }
  }

  Future<void> _saveProfile() async {
    if (_isLoading) return;

    final userBloc = Modular.get<UserBloc>();

    final trimmed = nameController.text.trim();
    final names = trimmed.isNotEmpty ? trimmed.split(' ') : <String>[];

    final firstName = names.isNotEmpty ? names.first : '';
    final lastName = names.length > 1 ? names.sublist(1).join(' ') : '';

    setState(() {
      _isLoading = true;
    });

    final resultFuture = userBloc.stream.firstWhere(
      (state) => state is UserLoaded || state is UserError,
    );

    userBloc.add(
      UpdateUser(
        firstName: firstName,
        lastName: lastName,
        phone: phoneController.text.trim(),
        avatar: widget.user.avatar,
        avatarFile: _selectedImage,
        location: locationController.text.trim(),
      ),
    );

    final resultState = await resultFuture;

    if (!mounted) return;

    setState(() {
      _isLoading = false;
    });

    if (resultState is UserLoaded) {
      Navigator.pop(context);

      ScaffoldMessenger.of(context).showSnackBar(
        const SnackBar(content: Text('Profil berhasil diperbarui')),
      );
    } else if (resultState is UserError) {
      ScaffoldMessenger.of(context).showSnackBar(
        SnackBar(
          content: Text('Gagal memperbarui profil: ${resultState.message}'),
          backgroundColor: Colors.redAccent,
        ),
      );
    }
  }

  @override
  Widget build(BuildContext context) {
    final user = widget.user;

    final hasCurrentAvatar =
        user.avatar != null && user.avatar!.trim().isNotEmpty;

    final screenHeight = MediaQuery.of(context).size.height;
    final keyboardHeight = MediaQuery.of(context).viewInsets.bottom;

    return AnimatedPadding(
      duration: const Duration(milliseconds: 200),
      curve: Curves.easeOut,
      padding: EdgeInsets.only(bottom: keyboardHeight),
      child: SizedBox(
        height: screenHeight * 0.90,
        child: Padding(
          padding: const EdgeInsets.fromLTRB(
            Consts.padding16,
            Consts.padding16,
            Consts.padding16,
            12,
          ),
          child: Column(
            children: [
              // HANDLE SHEET
              Container(
                height: 4,
                width: 42,
                margin: const EdgeInsets.only(bottom: 16),
                decoration: BoxDecoration(
                  color: const Color(0xCCCCCCCC),
                  borderRadius: BorderRadius.circular(100),
                ),
              ),

              // HEADER
              Row(
                mainAxisAlignment: MainAxisAlignment.spaceBetween,
                children: [
                  Row(
                    children: [
                      const Icon(
                        Icons.edit,
                        color: AppTheme.accentColor,
                        size: 18,
                      ),
                      const SizedBox(width: 8),
                      Text(
                        tr('profile.edit'),
                        style: const TextStyle(
                          fontWeight: FontWeight.bold,
                          fontSize: 18,
                        ),
                      ),
                    ],
                  ),
                  GestureDetector(
                    onTap: () => Navigator.pop(context),
                    child: const Icon(Icons.close, color: Color(0xCCCCCCCC)),
                  ),
                ],
              ),

              const SizedBox(height: 16),

              // FORM SCROLL AREA
              Expanded(
                child: SingleChildScrollView(
                  physics: const BouncingScrollPhysics(),
                  padding: const EdgeInsets.only(bottom: 20),
                  child: Column(
                    mainAxisSize: MainAxisSize.min,
                    children: [
                      // FOTO PROFIL
                      Center(
                        child: Column(
                          children: [
                            GestureDetector(
                              onTap: _pickImage,
                              child: Stack(
                                children: [
                                  Container(
                                    decoration: BoxDecoration(
                                      shape: BoxShape.circle,
                                      border: Border.all(
                                        width: 3,
                                        color: AppTheme.accentColor,
                                      ),
                                    ),
                                    child: CircleAvatar(
                                      radius: 46,
                                      backgroundColor: Colors.grey[200],
                                      backgroundImage:
                                          _selectedBytes != null
                                              ? MemoryImage(_selectedBytes!)
                                              : hasCurrentAvatar
                                              ? CachedNetworkImageProvider(
                                                ApiClient.getAsset(
                                                  user.avatar!.trim(),
                                                ),
                                              )
                                              : null,
                                      child:
                                          _selectedBytes == null &&
                                                  !hasCurrentAvatar
                                              ? const Icon(
                                                Icons.person,
                                                size: 46,
                                                color: Colors.grey,
                                              )
                                              : null,
                                    ),
                                  ),
                                  Positioned(
                                    bottom: 0,
                                    right: 0,
                                    child: Container(
                                      padding: const EdgeInsets.all(6),
                                      decoration: const BoxDecoration(
                                        color: AppTheme.accentColor,
                                        shape: BoxShape.circle,
                                      ),
                                      child: const Icon(
                                        Icons.camera_alt,
                                        size: 18,
                                        color: Colors.white,
                                      ),
                                    ),
                                  ),
                                ],
                              ),
                            ),

                            const SizedBox(height: 8),

                            TextButton.icon(
                              onPressed: _pickImage,
                              icon: const Icon(
                                Icons.photo_library_outlined,
                                size: 16,
                                color: AppTheme.accentColor,
                              ),
                              label: Text(
                                _selectedImage != null
                                    ? 'Ubah Gambar (${_selectedImage!.name})'
                                    : 'Pilih Foto dari Galeri',
                                style: const TextStyle(
                                  fontSize: 13,
                                  color: AppTheme.accentColor,
                                  fontWeight: FontWeight.w600,
                                ),
                              ),
                            ),
                          ],
                        ),
                      ),

                      const SizedBox(height: 16),

                      // NAMA
                      PTTextField(
                        hintText: tr('profile.name'),
                        icon: Icons.person,
                        controller: nameController,
                      ),

                      const SizedBox(height: 16),

                      // TELEPON
                      PTTextField(
                        hintText: tr('profile.phone'),
                        icon: Icons.phone,
                        controller: phoneController,
                      ),

                      const SizedBox(height: 16),

                      // LOKASI
                      PTTextField(
                        hintText: tr('profile.location'),
                        icon: Icons.location_city,
                        controller: locationController,
                      ),

                      const SizedBox(height: 24),

                      // SIMPAN PROFIL
                      PTButton(
                        label: _isLoading ? 'Menyimpan...' : tr('profile.save'),
                        onPressed: _isLoading ? () {} : _saveProfile,
                        styleBuilder: PrimaryButtonStyleBuilder(),
                      ),

                      const SizedBox(height: 16),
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
