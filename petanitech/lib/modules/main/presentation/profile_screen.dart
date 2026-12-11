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
import 'package:petanitech_mobile/presentation/components/seller_ambient_background.dart';
import 'package:petanitech_mobile/data/models/user_model.dart';
import 'package:petanitech_mobile/logic/blocs/user/user_bloc.dart';
import 'package:petanitech_mobile/modules/auth/auth_module.dart';
import 'package:petanitech_mobile/modules/auth/data/repositories/auth_repository.dart';
import 'package:petanitech_mobile/modules/auth/presentation/forgot_password_screen.dart';
import 'package:petanitech_mobile/modules/ecommerce/logic/controllers/address_controller.dart';
import 'package:petanitech_mobile/modules/ecommerce/logic/controllers/order_controller.dart';
import 'package:petanitech_mobile/modules/ecommerce/logic/models/checkout_model.dart';
import 'package:petanitech_mobile/modules/ecommerce/logic/models/order_model.dart';
import 'package:petanitech_mobile/modules/ecommerce/presentation/order_history_screen.dart';
import 'package:petanitech_mobile/modules/ecommerce/presentation/widgets/address_form_sheet.dart';
import 'package:petanitech_mobile/presentation/components/button.dart';
import 'package:petanitech_mobile/presentation/components/textfield.dart';
import 'package:petanitech_mobile/utils/client/api_client.dart';

const _green = Color(0xFF40916C);
const _lightGreen = Color(0xFFEAF4EE);
const _darkGreen = Color(0xFF40916C);

class ProfileScreen extends StatefulWidget {
  const ProfileScreen({super.key});

  @override
  State<ProfileScreen> createState() => _ProfileScreenState();
}

class _ProfileScreenState extends State<ProfileScreen> {
  final OrderController _orderCtrl = orderController;
  final AddressController _addressCtrl = AddressController.instance;
  late final UserBloc _userBloc;
  UserModel? _lastLoadedUser;

  @override
  void initState() {
    super.initState();
    _userBloc = Modular.get<UserBloc>();
    _orderCtrl.addListener(_refresh);
    _addressCtrl.addListener(_refresh);
    final currentUserState = _userBloc.state;
    if (currentUserState is UserLoaded) {
      _lastLoadedUser = currentUserState.user;
    }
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
      backgroundColor: const Color(0xFFEAF2EC),
      body: SellerAmbientBackground(
        child: BlocListener<UserBloc, UserState>(
        bloc: _userBloc,
        listener: (context, state) {
          if (state is UserLoaded) {
            _lastLoadedUser = state.user;
            if (!_addressCtrl.isLoading) {
              _addressCtrl.loadAddresses();
            }
          }
        },
        child: BlocBuilder<UserBloc, UserState>(
          bloc: _userBloc,
          builder: (context, state) {
            final UserModel? activeUser =
                state is UserLoaded ? state.user : _lastLoadedUser;
            if (activeUser != null) {
              final user = activeUser;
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
                    _utilitiesPanel(context, user),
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
                        onPressed: () {
                          if (!_userBloc.isClosed) {
                            _userBloc.add(LoadUser());
                          }
                        },
                        child: const Text('Muat Ulang Profil'),
                      ),
                      const SizedBox(height: 12),
                      OutlinedButton.icon(
                        onPressed: () async {
                          try {
                            await ApiClient.clearTokens();
                          } catch (_) {}
                          if (!context.mounted) return;
                          Modular.to.navigate(
                            AppModule.authRoute + AuthModule.loginRoute,
                          );
                        },
                        icon: const Icon(Icons.logout, size: 18),
                        label: Text(tr('profile.logout')),
                      ),
                    ],
                  ),
                ),
              );
            } else {
              return const Center(
                child: Padding(
                  padding: EdgeInsets.all(40.0),
                  child: CircularProgressIndicator(color: Color(0xFF40916C)),
                ),
              );
            }
          },
        ),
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
                      color: const Color(0xFFEAF4EE),
                    ),
                    color: const Color(0xFFF2FBF5),
                  ),
                  child: CircleAvatar(
                    radius: 34,
                    backgroundColor: const Color(0xFFEAF4EE),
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
                              color: Color(0xFF40916C),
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
                      color: const Color(0xFFEAF4EE),
                      shape: BoxShape.circle,
                      border: Border.all(color: Colors.white, width: 2),
                    ),
                    child: const Icon(
                      Icons.edit_rounded,
                      size: 13,
                      color: Color(0xFF40916C),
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
                    color: Color(0xFF183326),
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

// Ã¢â€â‚¬Ã¢â€â‚¬Ã¢â€â‚¬ My Orders Section Ã¢â€â‚¬Ã¢â€â‚¬Ã¢â€â‚¬Ã¢â€â‚¬Ã¢â€â‚¬Ã¢â€â‚¬Ã¢â€â‚¬Ã¢â€â‚¬Ã¢â€â‚¬Ã¢â€â‚¬Ã¢â€â‚¬Ã¢â€â‚¬Ã¢â€â‚¬Ã¢â€â‚¬Ã¢â€â‚¬Ã¢â€â‚¬Ã¢â€â‚¬Ã¢â€â‚¬Ã¢â€â‚¬Ã¢â€â‚¬Ã¢â€â‚¬Ã¢â€â‚¬Ã¢â€â‚¬Ã¢â€â‚¬Ã¢â€â‚¬Ã¢â€â‚¬Ã¢â€â‚¬Ã¢â€â‚¬Ã¢â€â‚¬Ã¢â€â‚¬Ã¢â€â‚¬Ã¢â€â‚¬Ã¢â€â‚¬Ã¢â€â‚¬Ã¢â€â‚¬Ã¢â€â‚¬Ã¢â€â‚¬Ã¢â€â‚¬Ã¢â€â‚¬Ã¢â€â‚¬Ã¢â€â‚¬Ã¢â€â‚¬Ã¢â€â‚¬Ã¢â€â‚¬Ã¢â€â‚¬Ã¢â€â‚¬Ã¢â€â‚¬Ã¢â€â‚¬Ã¢â€â‚¬Ã¢â€â‚¬Ã¢â€â‚¬Ã¢â€â‚¬Ã¢â€â‚¬Ã¢â€â‚¬Ã¢â€â‚¬Ã¢â€â‚¬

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
                    color: const Color(0xFFEAF4EE),
                    borderRadius: BorderRadius.circular(12),
                  ),
                  child: const Icon(
                    Icons.receipt_long_rounded,
                    color: Color(0xFF40916C),
                    size: 20,
                  ),
                ),
                const SizedBox(width: 10),
                const Text(
                  'Pesanan Saya',
                  style: TextStyle(
                    fontWeight: FontWeight.w800,
                    fontSize: 15,
                    color: Color(0xFF183326),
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
                          color: Color(0xFF40916C),
                          fontWeight: FontWeight.w700,
                          fontSize: 12.5,
                        ),
                      ),
                      SizedBox(width: 2),
                      Icon(
                        Icons.chevron_right,
                        color: Color(0xFF40916C),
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
                  badgeColor: const Color(0xFF40916C),
                  bgColor: const Color(0xFFEAF4EE),
                  iconColor: const Color(0xFF40916C),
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
                color: Color(0xFF183326),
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
  return Container(
    margin: const EdgeInsets.symmetric(horizontal: Consts.padding16),
    padding: const EdgeInsets.fromLTRB(16, 16, 16, 8),
    decoration: BoxDecoration(
      color: Colors.white,
      borderRadius: BorderRadius.circular(24),
      border: Border.all(color: const Color(0xFFDDE8E0)),
      boxShadow: [
        BoxShadow(
          color: const Color(0xFF183326).withValues(alpha: 0.04),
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
                color: const Color(0xFFEAF4EE),
                borderRadius: BorderRadius.circular(999),
              ),
              child: Row(
                mainAxisSize: MainAxisSize.min,
                children: [
                  const Icon(
                    Icons.edit_rounded,
                    color: Color(0xFF40916C),
                    size: 13,
                  ),
                  const SizedBox(width: 4),
                  Text(
                    tr('profile.edit'),
                    style: const TextStyle(
                      color: Color(0xFF40916C),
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
        _infoTile(Icons.email, tr('profile.email'), '${user.email}'),
        const Divider(height: 1, color: Color(0xFFEAF0EB)),
        _infoTile(Icons.phone_android, tr('profile.phone'), user.phone ?? '-'),
        const Divider(height: 1, color: Color(0xFFEAF0EB)),
        _infoTile(
          Icons.location_on,
          tr('profile.address'),
          user.location ?? '-',
        ),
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
            color: const Color(0xFFEAF4EE),
            borderRadius: BorderRadius.circular(13),
          ),
          child: Icon(icon, color: const Color(0xFF40916C), size: 19),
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
                  color: Color(0xFF7E9180),
                  fontWeight: FontWeight.w500,
                ),
              ),
              const SizedBox(height: 3),
              Text(
                value,
                style: const TextStyle(
                  fontSize: 13.5,
                  fontWeight: FontWeight.w600,
                  color: Color(0xFF183326),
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
      border: Border.all(color: const Color(0xFFDDE8E0)),
      boxShadow: [
        BoxShadow(
          color: const Color(0xFF183326).withValues(alpha: 0.04),
          blurRadius: 12,
          offset: const Offset(0, 4),
        ),
      ],
    ),
    child: Column(
      crossAxisAlignment: CrossAxisAlignment.start,
      children: [
        Row(
          mainAxisAlignment: MainAxisAlignment.spaceBetween,
          children: [
            const Text(
              'Alamat Pengiriman',
              style: TextStyle(
                color: Color(0xFF183326),
                fontSize: 17,
                fontWeight: FontWeight.w800,
              ),
            ),
            TextButton.icon(
              onPressed: () {
                showAddressFormSheet(
                  context,
                  useRootNavigator: true,
                  defaultReceiver:
                      defaultReceiver.isNotEmpty ? defaultReceiver : null,
                  defaultPhone:
                      (defaultPhone != null && defaultPhone.isNotEmpty)
                          ? defaultPhone
                          : null,
                );
              },
              style: TextButton.styleFrom(
                backgroundColor: const Color(0xFFEAF4EE),
                foregroundColor: const Color(0xFF40916C),
                padding: const EdgeInsets.symmetric(
                  horizontal: 10,
                  vertical: 6,
                ),
                minimumSize: Size.zero,
                tapTargetSize: MaterialTapTargetSize.shrinkWrap,
                shape: RoundedRectangleBorder(
                  borderRadius: BorderRadius.circular(999),
                ),
              ),
              icon: const Icon(
                Icons.add_location_alt_outlined,
                size: 15,
                color: Color(0xFF40916C),
              ),
              label: const Text(
                'Tambah Alamat',
                style: TextStyle(
                  color: Color(0xFF40916C),
                  fontSize: 12,
                  fontWeight: FontWeight.w700,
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
              child: CircularProgressIndicator(color: Color(0xFF40916C)),
            ),
          )
        else if (addresses.isEmpty)
          Container(
            width: double.infinity,
            padding: const EdgeInsets.all(14),
            decoration: BoxDecoration(
              color: const Color(0xFFF2FBF5),
              borderRadius: BorderRadius.circular(22),
              border: Border.all(color: const Color(0xFFDDE8E0)),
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
                            useRootNavigator: true,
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

Widget _utilitiesPanel(BuildContext context, UserModel user) {
  return Container(
    padding: EdgeInsets.symmetric(horizontal: Consts.padding16),
    child: Column(
      crossAxisAlignment: CrossAxisAlignment.start,
      children: [
        _sectionTitle(tr('profile.other')),
        const SizedBox(height: 8),
        _utilityTile(
          Icons.lock_reset_rounded,
          'Lupa / Reset Kata Sandi',
          onTap: () => _showPasswordOptionsSheet(context, user),
        ),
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
  final bool isLogout =
      icon == Icons.logout || label.toLowerCase() == 'logout';

  return MouseRegion(
    cursor: onTap != null ? SystemMouseCursors.click : SystemMouseCursors.basic,
    child: GestureDetector(
      behavior: HitTestBehavior.opaque,
      onTap: onTap,
      child: Container(
      margin: const EdgeInsets.symmetric(vertical: 4),
      decoration: BoxDecoration(
        color: Colors.white,
        borderRadius: BorderRadius.circular(22),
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
                  isLogout ? const Color(0xFFFDECEC) : const Color(0xFFEAF4EE),
              borderRadius: BorderRadius.circular(12),
            ),
            child: Icon(
              icon,
              color:
                  isLogout ? const Color(0xFFC93B3B) : const Color(0xFF40916C),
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
                        : const Color(0xFF183326),
                fontSize: 14,
                fontWeight: isLogout ? FontWeight.w700 : FontWeight.w600,
              ),
            ),
          ),
          Icon(
            Icons.chevron_right_rounded,
            color:
                isLogout ? const Color(0xFFC93B3B) : const Color(0xFF7E9180),
          ),
        ],
      ),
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
          color: Color(0xFF183326),
          fontSize: 17,
          fontWeight: FontWeight.w800,
        ),
      ),
      if (trailing != null) trailing,
    ],
  );
}

void _showPasswordOptionsSheet(BuildContext context, UserModel user) {
  showModalBottomSheet(
    context: context,
    useRootNavigator: true,
    backgroundColor: const Color(0xFFFAF9F6),
    isScrollControlled: true,
    shape: const RoundedRectangleBorder(
      borderRadius: BorderRadius.vertical(top: Radius.circular(28)),
    ),
    builder: (sheetCtx) => _PasswordManagementSheet(user: user),
  );
}

class _PasswordManagementSheet extends StatefulWidget {
  final UserModel user;
  const _PasswordManagementSheet({required this.user});

  @override
  State<_PasswordManagementSheet> createState() => _PasswordManagementSheetState();
}

class _PasswordManagementSheetState extends State<_PasswordManagementSheet> {
  final _currentPassCtrl = TextEditingController();
  final _newPassCtrl = TextEditingController();
  final _confirmPassCtrl = TextEditingController();
  final AuthRepository _authRepo = AuthRepository();
  bool _isSaving = false;

  @override
  void dispose() {
    _currentPassCtrl.dispose();
    _newPassCtrl.dispose();
    _confirmPassCtrl.dispose();
    _authRepo.dispose();
    super.dispose();
  }

  Future<bool> _showConfirmChangePasswordDialog() async {
    final result = await showDialog<bool>(
      context: context,
      useRootNavigator: true,
      builder: (dialogCtx) => AlertDialog(
        shape: RoundedRectangleBorder(borderRadius: BorderRadius.circular(20)),
        title: const Row(
          children: [
            Icon(Icons.lock_reset_rounded, color: _green, size: 22),
            SizedBox(width: 8),
            Expanded(
              child: Text(
                'Konfirmasi Ubah Kata Sandi',
                style: TextStyle(
                  fontSize: 16.5,
                  fontWeight: FontWeight.w800,
                  color: Color(0xFF183326),
                ),
              ),
            ),
          ],
        ),
        content: const Text(
          'Apakah Anda yakin ingin mengubah kata sandi akun Anda? Pastikan Anda mengingat kata sandi baru yang akan disimpan.',
          style: TextStyle(
            fontSize: 13.5,
            color: Color(0xFF4B5E53),
            height: 1.45,
          ),
        ),
        actions: [
          TextButton(
            onPressed: () => Navigator.of(dialogCtx).pop(false),
            child: const Text(
              'Batal',
              style: TextStyle(
                color: Color(0xFF64746A),
                fontWeight: FontWeight.w700,
              ),
            ),
          ),
          ElevatedButton(
            onPressed: () => Navigator.of(dialogCtx).pop(true),
            style: ElevatedButton.styleFrom(
              backgroundColor: _green,
              foregroundColor: Colors.white,
              shape: const StadiumBorder(),
            ),
            child: const Text(
              'Ya, Ubah',
              style: TextStyle(fontWeight: FontWeight.w700),
            ),
          ),
        ],
      ),
    );
    return result == true;
  }

  Future<void> _showPasswordResultDialog({
    required bool isSuccess,
    required String title,
    required String message,
  }) async {
    await showDialog<void>(
      context: context,
      useRootNavigator: true,
      builder: (dialogCtx) => AlertDialog(
        shape: RoundedRectangleBorder(borderRadius: BorderRadius.circular(20)),
        title: Row(
          children: [
            Icon(
              isSuccess
                  ? Icons.check_circle_rounded
                  : Icons.error_outline_rounded,
              color: isSuccess ? _green : Colors.red.shade600,
              size: 24,
            ),
            const SizedBox(width: 8),
            Expanded(
              child: Text(
                title,
                style: const TextStyle(
                  fontSize: 16.5,
                  fontWeight: FontWeight.w800,
                  color: Color(0xFF183326),
                ),
              ),
            ),
          ],
        ),
        content: Text(
          message,
          style: const TextStyle(
            fontSize: 13.5,
            color: Color(0xFF4B5E53),
            height: 1.45,
          ),
        ),
        actions: [
          ElevatedButton(
            onPressed: () => Navigator.of(dialogCtx).pop(),
            style: ElevatedButton.styleFrom(
              backgroundColor: isSuccess ? _green : Colors.red.shade600,
              foregroundColor: Colors.white,
              shape: const StadiumBorder(),
            ),
            child: const Text(
              'OK',
              style: TextStyle(fontWeight: FontWeight.w700),
            ),
          ),
        ],
      ),
    );
  }

  Future<void> _submitChangePassword() async {
    if (_isSaving) return;
    final current = _currentPassCtrl.text;
    final next = _newPassCtrl.text;
    final confirm = _confirmPassCtrl.text;

    if (next.length < 6) {
      await _showPasswordResultDialog(
        isSuccess: false,
        title: 'Validasi Kata Sandi',
        message: 'Kata sandi baru minimal 6 karakter.',
      );
      return;
    }
    if (next != confirm) {
      await _showPasswordResultDialog(
        isSuccess: false,
        title: 'Validasi Kata Sandi',
        message: 'Konfirmasi kata sandi baru tidak cocok.',
      );
      return;
    }

    FocusManager.instance.primaryFocus?.unfocus();
    final confirmed = await _showConfirmChangePasswordDialog();
    if (!confirmed || !mounted) return;

    setState(() => _isSaving = true);
    final res = await _authRepo.changePassword(
      currentPassword: current,
      newPassword: next,
    );
    if (!mounted) return;
    setState(() => _isSaving = false);

    await res.fold(
      (err) async {
        await _showPasswordResultDialog(
          isSuccess: false,
          title: 'Gagal Mengubah Kata Sandi',
          message: err,
        );
      },
      (msg) async {
        final messenger = ScaffoldMessenger.of(context);
        await _showPasswordResultDialog(
          isSuccess: true,
          title: 'Kata Sandi Diperbarui',
          message: msg,
        );
        if (!mounted) return;
        Navigator.pop(context);
        messenger.showSnackBar(
          SnackBar(
            backgroundColor: _green,
            content: Text(msg),
          ),
        );
      },
    );
  }

  @override
  Widget build(BuildContext context) {
    final bottomInset = MediaQuery.viewInsetsOf(context).bottom;
    final bottomSafe = MediaQuery.paddingOf(context).bottom;

    return SafeArea(
      top: false,
      child: ConstrainedBox(
        constraints: BoxConstraints(
          maxHeight: MediaQuery.sizeOf(context).height * 0.88,
        ),
        child: Padding(
          padding: EdgeInsets.only(
            top: 16,
            left: 20,
            right: 20,
            bottom: bottomInset > 0 ? bottomInset + 16 : bottomSafe + 20,
          ),
          child: SingleChildScrollView(
            keyboardDismissBehavior: ScrollViewKeyboardDismissBehavior.onDrag,
            physics: const AlwaysScrollableScrollPhysics(),
            child: Column(
              mainAxisSize: MainAxisSize.min,
              crossAxisAlignment: CrossAxisAlignment.stretch,
              children: [
                Center(
                  child: Container(
                    height: 4,
                    width: 42,
                    margin: const EdgeInsets.only(bottom: 16),
                    decoration: BoxDecoration(
                      color: const Color(0xFFCCCCCC),
                      borderRadius: BorderRadius.circular(100),
                    ),
                  ),
                ),
                Row(
                  children: [
                    const Icon(Icons.lock_reset_rounded, color: _green, size: 22),
                    const SizedBox(width: 8),
                    const Expanded(
                      child: Text(
                        'Keamanan & Kata Sandi',
                        style: TextStyle(
                          fontSize: 17,
                          fontWeight: FontWeight.w800,
                          color: Color(0xFF183326),
                        ),
                      ),
                    ),
                    IconButton(
                      onPressed: () => Navigator.pop(context),
                      icon: const Icon(Icons.close, color: Colors.black45),
                    ),
                  ],
                ),
                const SizedBox(height: 8),
                Container(
                  padding: const EdgeInsets.all(14),
                  decoration: BoxDecoration(
                    color: Colors.white,
                    borderRadius: BorderRadius.circular(22),
                    border: Border.all(color: const Color(0xFFDDE8E0)),
                  ),
                  child: Column(
                    crossAxisAlignment: CrossAxisAlignment.start,
                    children: [
                      const Text(
                        'Lupa Kata Sandi Saat Ini?',
                        style: TextStyle(
                          fontSize: 13.5,
                          fontWeight: FontWeight.w800,
                          color: Color(0xFF183326),
                        ),
                      ),
                      const SizedBox(height: 4),
                      const Text(
                        'Kirim kode verifikasi 6 digit ke email akun Anda untuk mereset kata sandi tanpa perlu mengingat sandi lama.',
                        style: TextStyle(fontSize: 12, color: Color(0xFF64746A), height: 1.4),
                      ),
                      const SizedBox(height: 10),
                      SizedBox(
                        width: double.infinity,
                        child: OutlinedButton.icon(
                          onPressed: () {
                            Navigator.pop(context);
                            Navigator.of(context, rootNavigator: true).push(
                              MaterialPageRoute(
                                builder: (_) => ForgotPasswordScreen(
                                  initialEmail: widget.user.email,
                                  fromProfile: true,
                                ),
                              ),
                            );
                          },
                          icon: const Icon(Icons.mark_email_read_outlined, size: 18, color: _green),
                          label: const Text(
                            'Reset via Email (Forgot Password)',
                            style: TextStyle(color: _green, fontWeight: FontWeight.w700),
                          ),
                          style: OutlinedButton.styleFrom(
                            side: const BorderSide(color: _green),
                            shape: const StadiumBorder(),
                          ),
                        ),
                      ),
                    ],
                  ),
                ),
                const SizedBox(height: 14),
                Container(
                  padding: const EdgeInsets.all(14),
                  decoration: BoxDecoration(
                    color: Colors.white,
                    borderRadius: BorderRadius.circular(22),
                    border: Border.all(color: const Color(0xFFDDE8E0)),
                  ),
                  child: Column(
                    crossAxisAlignment: CrossAxisAlignment.stretch,
                    children: [
                      const Text(
                        'Ubah Kata Sandi Langsung',
                        style: TextStyle(
                          fontSize: 13.5,
                          fontWeight: FontWeight.w800,
                          color: Color(0xFF183326),
                        ),
                      ),
                      const SizedBox(height: 12),
                      PTTextField(
                        icon: Icons.lock_outline_rounded,
                        controller: _currentPassCtrl,
                        hintText: 'Kata Sandi Saat Ini',
                        isPassword: true,
                      ),
                      const SizedBox(height: 10),
                      PTTextField(
                        icon: Icons.lock_rounded,
                        controller: _newPassCtrl,
                        hintText: 'Kata Sandi Baru (min. 6 karakter)',
                        isPassword: true,
                      ),
                      const SizedBox(height: 10),
                      PTTextField(
                        icon: Icons.lock_reset_rounded,
                        controller: _confirmPassCtrl,
                        hintText: 'Konfirmasi Kata Sandi Baru',
                        isPassword: true,
                      ),
                      const SizedBox(height: 16),
                      PTButton(
                        label: _isSaving ? 'Menyimpan...' : 'Simpan Kata Sandi Baru',
                        onPressed: _isSaving ? () {} : _submitChangePassword,
                        styleBuilder: PrimaryButtonStyleBuilder(),
                      ),
                    ],
                  ),
                ),
                const SizedBox(height: 16),
              ],
            ),
          ),
        ),
      ),
    );
  }
}

void _showEditProfileSheet(BuildContext context) {
  final userBloc = Modular.get<UserBloc>();
  if (userBloc.state is! UserLoaded) return;
  final user = (userBloc.state as UserLoaded).user;

  showModalBottomSheet(
    context: context,
    useRootNavigator: true,
    backgroundColor: const Color(0xFFFAF9F6),
    isScrollControlled: true,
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
        setState(() {
          _selectedImage = image;
          _selectedBytes = bytes;
        });
      }
    } catch (e) {
      if (mounted) {
        ScaffoldMessenger.of(context).showSnackBar(
          SnackBar(content: Text('Gagal memilih gambar: $e')),
        );
      }
    }
  }

  Future<void> _saveProfile() async {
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
      final messenger = ScaffoldMessenger.of(context);
      FocusManager.instance.primaryFocus?.unfocus();
      Navigator.pop(context);
      messenger.showSnackBar(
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
    final bottomInset = MediaQuery.viewInsetsOf(context).bottom;
    final bottomSafe = MediaQuery.paddingOf(context).bottom;

    return SafeArea(
      top: false,
      child: ConstrainedBox(
        constraints: BoxConstraints(
          maxHeight: MediaQuery.sizeOf(context).height * 0.88,
        ),
        child: Padding(
          padding: EdgeInsets.only(
            top: Consts.padding16,
            left: Consts.padding16,
            right: Consts.padding16,
            bottom: bottomInset > 0 ? bottomInset + 16 : bottomSafe + 16,
          ),
          child: Column(
            mainAxisSize: MainAxisSize.min,
            children: [
              Container(
                height: 4,
                width: 42,
                margin: const EdgeInsets.only(bottom: 16),
                decoration: BoxDecoration(
                  color: const Color(0xCCCCCCCC),
                  borderRadius: BorderRadius.circular(100),
                ),
              ),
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
                    child: const Icon(Icons.close, color: Color(0xCCCCCCCC)),
                    onTap: () => Navigator.pop(context),
                  ),
                ],
              ),
              const SizedBox(height: 16),
              Flexible(
                child: SingleChildScrollView(
                  keyboardDismissBehavior:
                      ScrollViewKeyboardDismissBehavior.onDrag,
                  physics: const AlwaysScrollableScrollPhysics(),
                  child: Column(
                    mainAxisSize: MainAxisSize.min,
                    children: [
                      // Photo picker widget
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
                                      backgroundImage: _selectedBytes != null
                                          ? MemoryImage(_selectedBytes!)
                                          : (hasCurrentAvatar
                                              ? CachedNetworkImageProvider(
                                                  ApiClient.getAsset(
                                                    user.avatar!.trim(),
                                                  ),
                                                )
                                              : null) as ImageProvider?,
                                      child: (_selectedBytes == null &&
                                              !hasCurrentAvatar)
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
                      PTTextField(
                        hintText: tr('profile.name'),
                        icon: Icons.person,
                        controller: nameController,
                      ),
                      const SizedBox(height: 16),
                      PTTextField(
                        hintText: tr('profile.phone'),
                        icon: Icons.phone,
                        controller: phoneController,
                      ),
                      const SizedBox(height: 16),
                      PTTextField(
                        hintText: tr('profile.location'),
                        icon: Icons.location_city,
                        controller: locationController,
                      ),
                      const SizedBox(height: 28),
                      PTButton(
                        label: _isLoading ? 'Menyimpan...' : tr('profile.save'),
                        onPressed: _isLoading ? () {} : _saveProfile,
                        styleBuilder: PrimaryButtonStyleBuilder(),
                      ),
                      const SizedBox(height: 24),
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