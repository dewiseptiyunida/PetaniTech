import 'package:dio/dio.dart';
import 'package:flutter/material.dart';
import 'package:petanitech_mobile/core/config.dart';
import 'package:petanitech_mobile/data/repositories/user_repository.dart';
import 'package:petanitech_mobile/utils/client/api_client.dart';
import '../logic/controllers/address_controller.dart';
import '../logic/controllers/checkout_controller.dart';
import '../logic/controllers/order_controller.dart';
import '../logic/controllers/shopping_cart_controller.dart';
import '../logic/models/checkout_model.dart';
import '../logic/models/order_model.dart';
import 'order_confirmation_screen.dart';
import 'payment/bank_transfer_payment_screen.dart';
import 'payment/qris_payment_screen.dart';
import 'widgets/address_form_sheet.dart';
import 'widgets/order_product_helper.dart';

class CheckoutScreen extends StatefulWidget {
  final Map<String, dynamic>? product;
  final int? quantity;
  final List<Map<String, dynamic>>? items;
  final String? initialShipping;

  const CheckoutScreen({
    super.key,
    this.product,
    this.quantity,
    this.items,
    this.initialShipping,
  });

  @override
  State<CheckoutScreen> createState() => _CheckoutScreenState();
}

class _CheckoutScreenState extends State<CheckoutScreen> {
  final Color primaryGreen = const Color(0xFF396F49);
  final Color lightGreen = const Color(0xFFEAF4EE);
  final Color darkGreen = const Color(0xFF396F49);
  final Color bgGrey = const Color(0xFFFAF9F6);
  final Color borderGrey = const Color(0xFFDDE8E0);

  late final CheckoutController _controller;
  late final TextEditingController noteController;
  late final TextEditingController promoCodeController;
  bool _isPlacingOrder = false;
  String? _defaultReceiver;
  String? _defaultPhone;
  String? _resolvedShopPhoto;

  @override
  void initState() {
    super.initState();
    _controller = CheckoutController(
      product: widget.product,
      quantity: widget.quantity,
      items: widget.items,
      initialCourierName: widget.initialShipping,
    );
    _resolvedShopPhoto = _controller.shopPhoto;
    _controller.addListener(_onControllerUpdate);
    noteController = TextEditingController();
    promoCodeController = TextEditingController();
    _controller.loadAddresses();
    _controller.loadProvinces();
    _controller.loadPromotions();
    _loadUserDefaults();
    _fetchSellerPhoto();
  }

  Future<void> _fetchSellerPhoto() async {
    try {
      final target = _controller.shopName.trim().toLowerCase();
      final dio = Dio();
      final response = await dio.get(
        '$appUrl/seller/stores',
        options: Options(
          receiveTimeout: const Duration(seconds: 6),
          sendTimeout: const Duration(seconds: 6),
        ),
      );
      if (response.statusCode == 200 && response.data != null) {
        final raw = response.data;
        final List list =
            raw is Map && raw['data'] is List
                ? raw['data'] as List
                : (raw is List ? raw : []);
        for (final item in list) {
          if (item is! Map) continue;
          final sName =
              (item['storeName'] ?? item['store_name'] ?? '')
                  .toString()
                  .trim()
                  .toLowerCase();
          final pName = (item['name'] ?? '').toString().trim().toLowerCase();
          if (sName == target ||
              pName == target ||
              (sName.isNotEmpty && target.contains(sName)) ||
              (target.isNotEmpty && sName.contains(target))) {
            final av = (item['avatar'] ?? '').toString().trim();
            if (av.isNotEmpty && mounted) {
              setState(() => _resolvedShopPhoto = av);
            }
            break;
          }
        }
      }
    } catch (_) {}
  }

  Future<void> _loadUserDefaults() async {
    try {
      final res = await UserRepository().getMe();
      res.fold((_) {}, (user) {
        final fullName =
            '${user.firstName ?? ''} ${user.lastName ?? ''}'.trim();
        if (mounted) {
          setState(() {
            _defaultReceiver = fullName.isNotEmpty ? fullName : null;
            _defaultPhone =
                (user.phone != null && user.phone!.trim().isNotEmpty)
                    ? user.phone!.trim()
                    : null;
          });
        }
      });
    } catch (_) {}
  }

  @override
  void dispose() {
    _controller.removeListener(_onControllerUpdate);
    _controller.dispose();
    noteController.dispose();
    promoCodeController.dispose();
    super.dispose();
  }

  void _onControllerUpdate() {
    if (mounted) setState(() {});
  }

  @override
  Widget build(BuildContext context) => Scaffold(
    backgroundColor: bgGrey,
    appBar: _buildAppBar(),
    body: ListView(
      padding: const EdgeInsets.fromLTRB(12, 12, 12, 28),
      children: [
        _buildAddressSection(),
        const SizedBox(height: 12),
        _buildStoreAndProductSection(),
        const SizedBox(height: 12),
        _buildShippingSection(),
        const SizedBox(height: 12),
        _buildNoteSection(),
        const SizedBox(height: 12),
        _buildPaymentSection(),
        const SizedBox(height: 12),
        _buildPromotionSection(),
        const SizedBox(height: 12),
        _buildPaymentSummarySection(),
      ],
    ),
    bottomNavigationBar: _buildBottomCheckoutBar(),
  );

  PreferredSizeWidget _buildAppBar() => AppBar(
    backgroundColor: const Color(0xFFFAF9F6),
    surfaceTintColor: const Color(0xFFFAF9F6),
    elevation: 0,
    scrolledUnderElevation: 0,
    leading: Padding(
      padding: const EdgeInsets.all(7),
      child: Material(
        color: Colors.white,
        shape: const CircleBorder(
          side: BorderSide(color: Color(0xFFDDE8E0)),
        ),
        child: InkWell(
          customBorder: const CircleBorder(),
          onTap: () => Navigator.pop(context),
          child: const Icon(
            Icons.arrow_back_ios_new_rounded,
            color: Color(0xFF183326),
            size: 18,
          ),
        ),
      ),
    ),
    title: const Text(
      'Checkout Pembelian',
      style: TextStyle(
        color: Color(0xFF183326),
        fontSize: 18,
        fontWeight: FontWeight.w800,
      ),
    ),
    centerTitle: true,
  );

  Widget _card({
    required Widget child,
    EdgeInsets padding = const EdgeInsets.all(14),
  }) => Container(
    padding: padding,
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
    child: child,
  );

  Widget _sectionTitle(
    IconData icon,
    String title, {
    String? action,
    VoidCallback? onAction,
  }) => Row(
    children: [
      Icon(icon, color: darkGreen, size: 19),
      const SizedBox(width: 8),
      Expanded(
        child: Text(
          title,
          style: const TextStyle(
            fontSize: 13,
            fontWeight: FontWeight.w800,
            color: Colors.black87,
          ),
        ),
      ),
      if (action != null)
        TextButton(
          onPressed: onAction,
          style: TextButton.styleFrom(
            foregroundColor: darkGreen,
            padding: const EdgeInsets.symmetric(horizontal: 4),
            minimumSize: Size.zero,
            tapTargetSize: MaterialTapTargetSize.shrinkWrap,
          ),
          child: Text(
            action,
            style: const TextStyle(fontSize: 11.5, fontWeight: FontWeight.w700),
          ),
        ),
    ],
  );

  // ============================================================
  // BAGIAN ALAMAT
  // ============================================================

  Widget _buildAddressSection() {
    final addr = _controller.currentAddress;
    return Container(
      decoration: BoxDecoration(
        color: Colors.white,
        borderRadius: BorderRadius.circular(22),
        border: Border.all(
          color:
              (addr == null && !_controller.isLoadingAddresses)
                  ? Colors.orange.shade300
                  : borderGrey,
        ),
      ),
      child: Column(
        children: [
          Container(
            height: 4,
            decoration: BoxDecoration(
              color:
                  (addr == null && !_controller.isLoadingAddresses)
                      ? Colors.orange.shade400
                      : primaryGreen,
              borderRadius: const BorderRadius.vertical(
                top: Radius.circular(16),
              ),
            ),
          ),
          Padding(
            padding: const EdgeInsets.all(14),
            child:
                (_controller.isLoadingAddresses && _controller.addresses.isEmpty)
                    ? const Row(
                      children: [
                        SizedBox(
                          width: 18,
                          height: 18,
                          child: CircularProgressIndicator(strokeWidth: 2),
                        ),
                        SizedBox(width: 12),
                        Text(
                          'Memuat alamat pengiriman dari profil...',
                          style: TextStyle(fontSize: 12.5),
                        ),
                      ],
                    )
                    : (addr == null)
                    ? Column(
                      crossAxisAlignment: CrossAxisAlignment.start,
                      children: [
                        Row(
                          children: [
                            Icon(
                              Icons.location_off_rounded,
                              color: Colors.orange.shade700,
                              size: 20,
                            ),
                            const SizedBox(width: 8),
                            const Expanded(
                              child: Text(
                                'Belum Ada Alamat Pengiriman',
                                style: TextStyle(
                                  fontSize: 13.5,
                                  fontWeight: FontWeight.w800,
                                ),
                              ),
                            ),
                          ],
                        ),
                        const SizedBox(height: 6),
                        Text(
                          'Anda belum mengisi alamat di profil. Silakan isi alamat pengiriman terlebih dahulu untuk membuat pesanan.',
                          style: TextStyle(
                            fontSize: 11.5,
                            color: Colors.grey.shade700,
                            height: 1.4,
                          ),
                        ),
                        const SizedBox(height: 12),
                        SizedBox(
                          width: double.infinity,
                          height: 40,
                          child: OutlinedButton.icon(
                            onPressed: () => _openAddressForm(),
                            style: OutlinedButton.styleFrom(
                              side: BorderSide(color: primaryGreen),
                              shape: const StadiumBorder(),
                            ),
                            icon: Icon(
                              Icons.add_location_alt_rounded,
                              color: darkGreen,
                              size: 18,
                            ),
                            label: Text(
                              'Isi Alamat Pengiriman',
                              style: TextStyle(
                                color: darkGreen,
                                fontSize: 12.5,
                                fontWeight: FontWeight.w800,
                              ),
                            ),
                          ),
                        ),
                      ],
                    )
                    : Column(
                      crossAxisAlignment: CrossAxisAlignment.start,
                      children: [
                        Row(
                          children: [
                            Icon(
                              Icons.location_on_rounded,
                              color: darkGreen,
                              size: 19,
                            ),
                            const SizedBox(width: 8),
                            const Expanded(
                              child: Text(
                                'Alamat Pengiriman',
                                style: TextStyle(
                                  fontSize: 13,
                                  fontWeight: FontWeight.w800,
                                ),
                              ),
                            ),
                            Container(
                              padding: const EdgeInsets.symmetric(
                                horizontal: 8,
                                vertical: 3,
                              ),
                              decoration: BoxDecoration(
                                color: lightGreen,
                                borderRadius: BorderRadius.circular(4),
                              ),
                              child: Text(
                                addr.isDefault
                                    ? '${addr.label} • Utama'
                                    : addr.label,
                                style: TextStyle(
                                  color: darkGreen,
                                  fontSize: 10,
                                  fontWeight: FontWeight.w700,
                                ),
                              ),
                            ),
                            const SizedBox(width: 10),
                            InkWell(
                              onTap: _showAddressListBottomSheet,
                              borderRadius: BorderRadius.circular(4),
                              child: Padding(
                                padding: const EdgeInsets.symmetric(
                                  horizontal: 4,
                                  vertical: 5,
                                ),
                                child: Text(
                                  'Ubah',
                                  style: TextStyle(
                                    color: darkGreen,
                                    fontSize: 11.5,
                                    fontWeight: FontWeight.w700,
                                  ),
                                ),
                              ),
                            ),
                          ],
                        ),
                        const SizedBox(height: 10),
                        Text(
                          '${addr.receiver} | ${addr.phone}',
                          style: const TextStyle(
                            fontSize: 13,
                            fontWeight: FontWeight.w700,
                          ),
                        ),
                        const SizedBox(height: 4),
                        Text(
                          addr.fullAddress,
                          style: TextStyle(
                            fontSize: 11.5,
                            color: Colors.grey.shade600,
                            height: 1.4,
                          ),
                        ),
                      ],
                    ),
          ),
        ],
      ),
    );
  }

  // ============================================================
  // BAGIAN TOKO & PRODUK
  // ============================================================

  Widget _buildStoreAndProductSection() => _card(
    child: Column(
      crossAxisAlignment: CrossAxisAlignment.start,
      children: [
        Row(
          children: [
            UserAvatarWidget(
              avatarUrl: _resolvedShopPhoto,
              name: _controller.shopName,
              radius: 16,
              backgroundColor: lightGreen,
              foregroundColor: darkGreen,
              fallbackIcon: Icons.storefront_rounded,
            ),
            const SizedBox(width: 10),
            Expanded(
              child: Column(
                crossAxisAlignment: CrossAxisAlignment.start,
                children: [
                  Text(
                    _controller.shopName,
                    style: const TextStyle(
                      fontSize: 13.5,
                      fontWeight: FontWeight.w800,
                      color: Color(0xFF183326),
                    ),
                    overflow: TextOverflow.ellipsis,
                  ),
                  const Text(
                    'Penjual Terverifikasi',
                    style: TextStyle(
                      fontSize: 10.5,
                      fontWeight: FontWeight.w600,
                      color: Color(0xFF64746A),
                    ),
                  ),
                ],
              ),
            ),
          ],
        ),
        const Divider(height: 20),
        if (_controller.checkoutItems.isEmpty)
          const Text('Belum ada produk untuk checkout.')
        else
          ...List.generate(_controller.checkoutItems.length, (index) {
            final item = _controller.checkoutItems[index];
            return Padding(
              padding: EdgeInsets.only(
                bottom: index < _controller.checkoutItems.length - 1 ? 12 : 0,
              ),
              child: Row(
                crossAxisAlignment: CrossAxisAlignment.start,
                children: [
                  Container(
                    width: 68,
                    height: 68,
                    decoration: BoxDecoration(
                      color: lightGreen,
                      borderRadius: BorderRadius.circular(12),
                    ),
                    clipBehavior: Clip.antiAlias,
                    child:
                        (item.image != null && item.image!.isNotEmpty)
                            ? Image.network(
                              ApiClient.getAsset(item.image!),
                              fit: BoxFit.cover,
                              width: 68,
                              height: 68,
                              errorBuilder:
                                  (_, __, ___) => Icon(
                                    item.icon,
                                    color: darkGreen,
                                    size: 34,
                                  ),
                            )
                            : Icon(item.icon, color: darkGreen, size: 34),
                  ),
                  const SizedBox(width: 12),
                  Expanded(
                    child: Column(
                      crossAxisAlignment: CrossAxisAlignment.start,
                      children: [
                        Text(
                          item.name,
                          maxLines: 2,
                          overflow: TextOverflow.ellipsis,
                          style: const TextStyle(
                            fontSize: 12.5,
                            fontWeight: FontWeight.w700,
                            height: 1.25,
                          ),
                        ),
                        const SizedBox(height: 3),
                        Text(
                          'Kategori: ${item.category}',
                          style: TextStyle(
                            fontSize: 10.5,
                            color: Colors.grey.shade600,
                          ),
                        ),
                        if (item.variant != null &&
                            item.variant!.isNotEmpty) ...[
                          const SizedBox(height: 3),
                          Text(
                            'Varian: ${item.variant}',
                            style: TextStyle(
                              fontSize: 11,
                              fontWeight: FontWeight.w700,
                              color: darkGreen,
                            ),
                          ),
                        ],
                        const SizedBox(height: 6),
                        Row(
                          mainAxisAlignment: MainAxisAlignment.spaceBetween,
                          children: [
                            Text(
                              'Rp ${_controller.formatPrice(item.price)}',
                              style: TextStyle(
                                fontSize: 13,
                                fontWeight: FontWeight.w800,
                                color: darkGreen,
                              ),
                            ),
                            Text(
                              '${item.quantity} pcs',
                              style: const TextStyle(
                                fontSize: 11,
                                fontWeight: FontWeight.w700,
                              ),
                            ),
                          ],
                        ),
                      ],
                    ),
                  ),
                ],
              ),
            );
          }),
        const SizedBox(height: 12),
        const Divider(height: 1),
        const SizedBox(height: 10),
        _summaryRow(
          'Subtotal (${_controller.totalQuantity} Produk)',
          'Rp ${_controller.formatPrice(_controller.subtotalProducts)}',
        ),
      ],
    ),
  );

  // ============================================================
  // BAGIAN PENGIRIMAN
  // ============================================================

  Widget _buildShippingSection() {
    final services = _controller.shippingServices;
    final selectedProvince = _controller.selectedProvince;
    final selectedCity = _controller.selectedCity;
    final totalWeightKg = (_controller.totalWeightGrams / 1000).toStringAsFixed(1);

    return _card(
      child: Column(
        crossAxisAlignment: CrossAxisAlignment.start,
        children: [
          Row(
            children: [
              Expanded(
                child: _sectionTitle(
                  Icons.local_shipping_outlined,
                  'Opsi Pengiriman (RajaOngkir)',
                ),
              ),
              Container(
                padding: const EdgeInsets.symmetric(horizontal: 8, vertical: 3),
                decoration: BoxDecoration(
                  color: lightGreen,
                  borderRadius: BorderRadius.circular(8),
                ),
                child: Text(
                  'Berat: ${_controller.totalWeightGrams} gr ($totalWeightKg kg)',
                  style: TextStyle(
                    fontSize: 10.5,
                    fontWeight: FontWeight.w700,
                    color: darkGreen,
                  ),
                ),
              ),
            ],
          ),
          const SizedBox(height: 12),
          DropdownButtonFormField<ProvinceModel>(
            key: ValueKey('prov-${selectedProvince?.id ?? 'none'}'),
            initialValue: selectedProvince,
            isExpanded: true,
            decoration: InputDecoration(
              labelText: 'Provinsi Tujuan',
              hintText: _controller.isLoadingProvinces
                  ? 'Memuat provinsi...'
                  : 'Pilih provinsi tujuan',
              border: OutlineInputBorder(
                borderRadius: BorderRadius.circular(10),
              ),
              contentPadding: const EdgeInsets.symmetric(
                horizontal: 12,
                vertical: 10,
              ),
              isDense: true,
            ),
            items: _controller.provinces
                .map(
                  (prov) => DropdownMenuItem<ProvinceModel>(
                    value: prov,
                    child: Text(
                      prov.name,
                      overflow: TextOverflow.ellipsis,
                      style: const TextStyle(fontSize: 12.5),
                    ),
                  ),
                )
                .toList(),
            onChanged: _controller.isLoadingProvinces
                ? null
                : (prov) => _controller.selectProvince(prov),
          ),
          if (_controller.provinces.isEmpty && !_controller.isLoadingProvinces)
            Padding(
              padding: const EdgeInsets.only(top: 6),
              child: Align(
                alignment: Alignment.centerRight,
                child: TextButton.icon(
                  onPressed: () => _controller.loadProvinces(forceRefresh: true),
                  icon: Icon(Icons.refresh_rounded, size: 16, color: darkGreen),
                  label: Text(
                    'Muat Ulang Provinsi',
                    style: TextStyle(
                      fontSize: 12,
                      fontWeight: FontWeight.w700,
                      color: darkGreen,
                    ),
                  ),
                ),
              ),
            ),
          const SizedBox(height: 10),
          DropdownButtonFormField<CityModel>(
            key: ValueKey(
              'city-${selectedProvince?.id ?? 'none'}-${selectedCity?.id ?? 'none'}',
            ),
            initialValue: selectedCity,
            isExpanded: true,
            decoration: InputDecoration(
              labelText: 'Kota / Kabupaten Tujuan',
              hintText: selectedProvince == null
                  ? 'Pilih provinsi terlebih dahulu'
                  : (_controller.isLoadingCities
                      ? 'Memuat kota/kabupaten...'
                      : 'Pilih kota/kabupaten tujuan'),
              border: OutlineInputBorder(
                borderRadius: BorderRadius.circular(10),
              ),
              contentPadding: const EdgeInsets.symmetric(
                horizontal: 12,
                vertical: 10,
              ),
              isDense: true,
            ),
            items: _controller.cities
                .map(
                  (city) => DropdownMenuItem<CityModel>(
                    value: city,
                    child: Text(
                      city.name,
                      overflow: TextOverflow.ellipsis,
                      style: const TextStyle(fontSize: 12.5),
                    ),
                  ),
                )
                .toList(),
            onChanged: (selectedProvince == null || _controller.isLoadingCities)
                ? null
                : (city) => _controller.selectCity(city),
          ),
          const SizedBox(height: 12),
          const Text(
            'Pilih Kurir',
            style: TextStyle(fontSize: 12, fontWeight: FontWeight.w700),
          ),
          const SizedBox(height: 8),
          Wrap(
            spacing: 8,
            runSpacing: 8,
            children: CheckoutController.availableCouriers.map((item) {
              final code = item['code']!;
              final label = item['label']!;
              final isSelected = _controller.selectedCourierCode == code;
              return ChoiceChip(
                label: Text(
                  label,
                  style: TextStyle(
                    fontSize: 12,
                    fontWeight: FontWeight.w700,
                    color: isSelected ? Colors.white : darkGreen,
                  ),
                ),
                selected: isSelected,
                selectedColor: primaryGreen,
                backgroundColor: lightGreen.withValues(alpha: 0.45),
                side: BorderSide(
                  color: isSelected
                      ? primaryGreen
                      : primaryGreen.withValues(alpha: 0.35),
                ),
                onSelected: (_) => _controller.selectCourierCode(code),
              );
            }).toList(),
          ),
          const SizedBox(height: 12),
          if (_controller.shippingError != null && services.isEmpty)
            Container(
              width: double.infinity,
              padding: const EdgeInsets.all(12),
              decoration: BoxDecoration(
                color: Colors.orange.shade50,
                borderRadius: BorderRadius.circular(12),
                border: Border.all(color: Colors.orange.shade200),
              ),
              child: Row(
                children: [
                  Icon(
                    Icons.info_outline_rounded,
                    color: Colors.orange.shade800,
                    size: 20,
                  ),
                  const SizedBox(width: 8),
                  Expanded(
                    child: Text(
                      _controller.shippingError!,
                      style: TextStyle(
                        fontSize: 11.5,
                        color: Colors.orange.shade900,
                      ),
                    ),
                  ),
                ],
              ),
            )
          else if (_controller.isLoadingShippingCost)
            Container(
              width: double.infinity,
              padding: const EdgeInsets.all(14),
              decoration: BoxDecoration(
                color: lightGreen.withValues(alpha: 0.35),
                borderRadius: BorderRadius.circular(12),
              ),
              child: Row(
                children: [
                  SizedBox(
                    width: 18,
                    height: 18,
                    child: CircularProgressIndicator(
                      strokeWidth: 2,
                      color: darkGreen,
                    ),
                  ),
                  const SizedBox(width: 10),
                  const Expanded(
                    child: Text(
                      'Menghitung ongkos kirim...',
                      style: TextStyle(fontSize: 12),
                    ),
                  ),
                ],
              ),
            )
          else if (selectedCity == null)
            Container(
              width: double.infinity,
              padding: const EdgeInsets.all(12),
              decoration: BoxDecoration(
                color: Colors.grey.shade50,
                borderRadius: BorderRadius.circular(12),
                border: Border.all(color: borderGrey),
              ),
              child: Text(
                'Pilih provinsi dan kota tujuan untuk menghitung ongkos kirim otomatis.',
                style: TextStyle(fontSize: 11.5, color: Colors.grey.shade700),
              ),
            )
          else if (services.isEmpty)
            Container(
              width: double.infinity,
              padding: const EdgeInsets.all(12),
              decoration: BoxDecoration(
                color: Colors.orange.shade50,
                borderRadius: BorderRadius.circular(12),
                border: Border.all(color: Colors.orange.shade200),
              ),
              child: Row(
                children: [
                  Icon(
                    Icons.info_outline_rounded,
                    color: Colors.orange.shade800,
                    size: 20,
                  ),
                  const SizedBox(width: 8),
                  Expanded(
                    child: Text(
                      'Layanan kurir belum tersedia untuk tujuan ini.',
                      style: TextStyle(
                        fontSize: 11.5,
                        color: Colors.orange.shade900,
                      ),
                    ),
                  ),
                  TextButton(
                    onPressed: _controller.calculateShippingCost,
                    child: const Text('Coba lagi'),
                  ),
                ],
              ),
            )
          else
            Column(
              crossAxisAlignment: CrossAxisAlignment.start,
              children: [
                const Text(
                  'Pilih Layanan Pengiriman',
                  style: TextStyle(fontSize: 12, fontWeight: FontWeight.w700),
                ),
                const SizedBox(height: 8),
                ...List.generate(services.length, (index) {
                  final courier = services[index];
                  final isSelected = _controller.selectedCourierIndex == index;
                  return Padding(
                    padding: const EdgeInsets.only(bottom: 8),
                    child: InkWell(
                      onTap: () => _controller.selectCourier(index),
                      borderRadius: BorderRadius.circular(12),
                      child: Container(
                        padding: const EdgeInsets.all(12),
                        decoration: BoxDecoration(
                          color: isSelected
                              ? lightGreen.withValues(alpha: 0.45)
                              : Colors.white,
                          borderRadius: BorderRadius.circular(12),
                          border: Border.all(
                            color: isSelected ? primaryGreen : borderGrey,
                            width: isSelected ? 1.5 : 1,
                          ),
                        ),
                        child: Row(
                          children: [
                            Icon(
                              isSelected
                                  ? Icons.radio_button_checked_rounded
                                  : Icons.radio_button_off_rounded,
                              color: isSelected
                                  ? primaryGreen
                                  : Colors.grey.shade500,
                              size: 20,
                            ),
                            const SizedBox(width: 10),
                            Expanded(
                              child: Column(
                                crossAxisAlignment: CrossAxisAlignment.start,
                                children: [
                                  Text(
                                    '${courier.name} • ${courier.service}',
                                    style: const TextStyle(
                                      fontSize: 12,
                                      fontWeight: FontWeight.w800,
                                    ),
                                  ),
                                  if (courier.description.isNotEmpty)
                                    Text(
                                      courier.description,
                                      style: TextStyle(
                                        fontSize: 11,
                                        color: Colors.grey.shade700,
                                      ),
                                    ),
                                  Text(
                                    'Estimasi tiba: ${courier.estimate}',
                                    style: TextStyle(
                                      fontSize: 11,
                                      color: Colors.grey.shade600,
                                    ),
                                  ),
                                ],
                              ),
                            ),
                            Text(
                              'Rp ${_controller.formatPrice(courier.price)}',
                              style: TextStyle(
                                fontSize: 12.5,
                                fontWeight: FontWeight.w800,
                                color: darkGreen,
                              ),
                            ),
                          ],
                        ),
                      ),
                    ),
                  );
                }),
              ],
            ),
        ],
      ),
    );
  }

  // ============================================================
  // BAGIAN PESAN / CATATAN
  // ============================================================

  Widget _buildNoteSection() => _card(
    padding: const EdgeInsets.symmetric(horizontal: 14, vertical: 12),
    child: Row(
      children: [
        Icon(Icons.chat_outlined, color: darkGreen, size: 18),
        const SizedBox(width: 10),
        const Text(
          'Pesan:',
          style: TextStyle(fontSize: 12.5, fontWeight: FontWeight.w700),
        ),
        const SizedBox(width: 10),
        Expanded(
          child: TextField(
            controller: noteController,
            onChanged: (val) => _controller.setNote(val),
            style: const TextStyle(fontSize: 12),
            decoration: InputDecoration(
              hintText: 'Tinggalkan catatan untuk penjual...',
              hintStyle: TextStyle(fontSize: 12, color: Colors.grey.shade400),
              border: InputBorder.none,
              isDense: true,
              contentPadding: EdgeInsets.zero,
            ),
          ),
        ),
      ],
    ),
  );

  // ============================================================
  // BAGIAN METODE PEMBAYARAN
  // ============================================================

  Widget _buildPaymentSection() => _card(
    child: Column(
      children: [
        _sectionTitle(
          Icons.account_balance_wallet_outlined,
          'Metode Pembayaran',
          action: 'Ubah Metode',
          onAction: _showPaymentPickerBottomSheet,
        ),
        const SizedBox(height: 10),
        InkWell(
          onTap: _showPaymentPickerBottomSheet,
          borderRadius: BorderRadius.circular(12),
          child: Container(
            padding: const EdgeInsets.all(12),
            decoration: BoxDecoration(
              color: const Color(0xFFF9FAF8),
              borderRadius: BorderRadius.circular(12),
              border: Border.all(color: const Color(0xFFE5E8E2)),
            ),
            child: Row(
              children: [
                Container(
                  width: 38,
                  height: 38,
                  decoration: BoxDecoration(
                    color: lightGreen,
                    borderRadius: BorderRadius.circular(10),
                  ),
                  child: Icon(
                    _controller.currentPaymentIcon,
                    color: darkGreen,
                    size: 20,
                  ),
                ),
                const SizedBox(width: 12),
                Expanded(
                  child: Column(
                    crossAxisAlignment: CrossAxisAlignment.start,
                    children: [
                      Text(
                        _controller.currentPaymentTitle,
                        maxLines: 1,
                        overflow: TextOverflow.ellipsis,
                        style: const TextStyle(
                          fontSize: 12.5,
                          fontWeight: FontWeight.w700,
                        ),
                      ),
                      const SizedBox(height: 2),
                      Text(
                        _controller.currentPaymentDesc,
                        maxLines: 1,
                        overflow: TextOverflow.ellipsis,
                        style: TextStyle(
                          fontSize: 10.5,
                          color: Colors.grey.shade600,
                        ),
                      ),
                    ],
                  ),
                ),
                Icon(
                  Icons.chevron_right_rounded,
                  color: Colors.grey.shade400,
                  size: 20,
                ),
              ],
            ),
          ),
        ),
      ],
    ),
  );

  // ============================================================
  // BAGIAN VOUCHER & PROMOSI TOKO
  // ============================================================

  Widget _buildPromotionSection() {
    final promos = _controller.availablePromotions;
    final applied = _controller.appliedPromo;

    return _card(
      child: Column(
        crossAxisAlignment: CrossAxisAlignment.start,
        children: [
          _sectionTitle(Icons.local_offer_outlined, 'Voucher & Promo Toko'),
          const SizedBox(height: 10),
          if (applied != null) ...[
            Container(
              padding: const EdgeInsets.all(12),
              decoration: BoxDecoration(
                color: lightGreen.withValues(alpha: 0.6),
                borderRadius: BorderRadius.circular(12),
                border: Border.all(color: primaryGreen),
              ),
              child: Row(
                children: [
                  Icon(Icons.confirmation_number_rounded, color: darkGreen, size: 20),
                  const SizedBox(width: 10),
                  Expanded(
                    child: Column(
                      crossAxisAlignment: CrossAxisAlignment.start,
                      children: [
                        Text(
                          '${applied.code} • ${applied.name}',
                          style: TextStyle(
                            fontSize: 12.5,
                            fontWeight: FontWeight.w800,
                            color: darkGreen,
                          ),
                        ),
                        const SizedBox(height: 2),
                        Text(
                          'Hemat Rp ${_controller.formatPrice(_controller.discountAmount)}',
                          style: const TextStyle(
                            fontSize: 11.5,
                            fontWeight: FontWeight.w700,
                            color: Colors.black87,
                          ),
                        ),
                      ],
                    ),
                  ),
                  TextButton(
                    onPressed: () {
                      _controller.removePromotion();
                      promoCodeController.clear();
                    },
                    child: const Text(
                      'Hapus',
                      style: TextStyle(
                        color: Colors.redAccent,
                        fontSize: 11.5,
                        fontWeight: FontWeight.w700,
                      ),
                    ),
                  ),
                ],
              ),
            ),
          ] else ...[
            Row(
              children: [
                Expanded(
                  child: TextField(
                    controller: promoCodeController,
                    textCapitalization: TextCapitalization.characters,
                    style: const TextStyle(fontSize: 12.5, fontWeight: FontWeight.w700),
                    decoration: InputDecoration(
                      hintText: 'Masukkan kode voucher (contoh: PANEN20)',
                      hintStyle: TextStyle(fontSize: 11.5, color: Colors.grey.shade500),
                      isDense: true,
                      contentPadding: const EdgeInsets.symmetric(horizontal: 12, vertical: 10),
                      border: OutlineInputBorder(
                        borderRadius: BorderRadius.circular(10),
                      ),
                    ),
                  ),
                ),
                const SizedBox(width: 8),
                SizedBox(
                  height: 40,
                  child: ElevatedButton(
                    onPressed:
                        _controller.isValidatingPromo
                            ? null
                            : () async {
                              await _controller.applyPromoCode(promoCodeController.text);
                            },
                    style: ElevatedButton.styleFrom(
                      backgroundColor: primaryGreen,
                      foregroundColor: Colors.white,
                      elevation: 0,
                      shape: const StadiumBorder(),
                    ),
                    child:
                        _controller.isValidatingPromo
                            ? const SizedBox(
                              width: 16,
                              height: 16,
                              child: CircularProgressIndicator(
                                strokeWidth: 2,
                                color: Colors.white,
                              ),
                            )
                            : const Text(
                              'Pakai',
                              style: TextStyle(fontSize: 12, fontWeight: FontWeight.w800),
                            ),
                  ),
                ),
              ],
            ),
            if (_controller.promoError != null) ...[
              const SizedBox(height: 6),
              Text(
                _controller.promoError!,
                style: const TextStyle(fontSize: 11, color: Colors.redAccent),
              ),
            ],
            if (promos.isNotEmpty) ...[
              const SizedBox(height: 10),
              Builder(
                builder: (_) {
                  final eligibleCount = _controller.eligiblePromotions.length;
                  final storeLabel = _controller.checkoutStoreName;
                  return Text(
                    eligibleCount > 0
                        ? 'Voucher Tersedia ($eligibleCount) • ${storeLabel.isNotEmpty ? storeLabel : 'Checkout ini'}:'
                        : 'Voucher Toko Lain / Belum Memenuhi Syarat (${promos.length}):',
                    style: TextStyle(
                      fontSize: 11,
                      fontWeight: FontWeight.w700,
                      color:
                          eligibleCount > 0
                              ? Colors.grey.shade700
                              : Colors.orange.shade800,
                    ),
                  );
                },
              ),
              const SizedBox(height: 6),
              SizedBox(
                height: 110,
                child: ListView.separated(
                  scrollDirection: Axis.horizontal,
                  itemCount: promos.length,
                  separatorBuilder: (_, __) => const SizedBox(width: 8),
                  itemBuilder: (_, idx) {
                    final promo = promos[idx];
                    final reason = promo.ineligibleReason(
                      currentStoreName: _controller.checkoutStoreName,
                      subtotal: _controller.subtotalProducts,
                      categories: _controller.checkoutCategories,
                    );
                    final isEligible = reason == null;
                    return InkWell(
                      onTap: () async {
                        if (isEligible) {
                          promoCodeController.text = promo.code;
                        }
                        await _controller.applyPromotion(promo);
                      },
                      borderRadius: BorderRadius.circular(12),
                      child: Container(
                        width: 225,
                        padding: const EdgeInsets.symmetric(
                          horizontal: 10,
                          vertical: 8,
                        ),
                        decoration: BoxDecoration(
                          color:
                              isEligible
                                  ? lightGreen.withValues(alpha: 0.35)
                                  : Colors.grey.shade100,
                          borderRadius: BorderRadius.circular(12),
                          border: Border.all(
                            color:
                                isEligible
                                    ? primaryGreen.withValues(alpha: 0.45)
                                    : Colors.grey.shade300,
                          ),
                        ),
                        child: Column(
                          crossAxisAlignment: CrossAxisAlignment.start,
                          mainAxisAlignment: MainAxisAlignment.center,
                          children: [
                            Row(
                              children: [
                                Container(
                                  padding: const EdgeInsets.symmetric(horizontal: 6, vertical: 2),
                                  decoration: BoxDecoration(
                                    color: isEligible ? darkGreen : Colors.grey.shade600,
                                    borderRadius: BorderRadius.circular(6),
                                  ),
                                  child: Text(
                                    promo.code,
                                    style: const TextStyle(
                                      color: Colors.white,
                                      fontSize: 10,
                                      fontWeight: FontWeight.w800,
                                    ),
                                  ),
                                ),
                                const SizedBox(width: 6),
                                Expanded(
                                  child: Text(
                                    promo.discountBadgeText,
                                    overflow: TextOverflow.ellipsis,
                                    style: TextStyle(
                                      color: isEligible ? darkGreen : Colors.grey.shade700,
                                      fontSize: 11,
                                      fontWeight: FontWeight.w800,
                                    ),
                                  ),
                                ),
                                if (!isEligible)
                                  Icon(
                                    Icons.lock_outline_rounded,
                                    size: 14,
                                    color: Colors.grey.shade600,
                                  ),
                              ],
                            ),
                            const SizedBox(height: 4),
                            Text(
                              promo.name,
                              maxLines: 1,
                              overflow: TextOverflow.ellipsis,
                              style: TextStyle(
                                fontSize: 11,
                                fontWeight: FontWeight.w600,
                                color: isEligible ? Colors.black87 : Colors.grey.shade700,
                              ),
                            ),
                            const SizedBox(height: 2),
                            Text(
                              isEligible
                                  ? '${promo.storeScopeLabel} • Sisa ${promo.remainingQuota}'
                                  : reason,
                              maxLines: 1,
                              overflow: TextOverflow.ellipsis,
                              style: TextStyle(
                                fontSize: 9.5,
                                fontWeight: isEligible ? FontWeight.w500 : FontWeight.w700,
                                color: isEligible ? Colors.grey.shade700 : Colors.orange.shade800,
                              ),
                            ),
                            Text(
                              'Min. Rp ${_controller.formatPrice(promo.minPurchase)} • Sisa ${promo.remainingQuota}',
                              maxLines: 1,
                              overflow: TextOverflow.ellipsis,
                              style: TextStyle(fontSize: 9, color: Colors.grey.shade600),
                            ),
                          ],
                        ),
                      ),
                    );
                  },
                ),
              ),
            ],
          ],
        ],
      ),
    );
  }

  // ============================================================
  // BAGIAN RINCIAN BIAYA
  // ============================================================

  Widget _buildPaymentSummarySection() => _card(
    child: Column(
      crossAxisAlignment: CrossAxisAlignment.start,
      children: [
        _sectionTitle(Icons.receipt_long_rounded, 'Rincian Pembayaran'),
        const SizedBox(height: 12),
        _summaryRow(
          'Subtotal Produk',
          'Rp ${_controller.formatPrice(_controller.subtotalProducts)}',
        ),
        if (_controller.discountAmount > 0) ...[
          const SizedBox(height: 6),
          _summaryRow(
            'Potongan Promo (${_controller.appliedPromo?.code ?? ''})',
            '-Rp ${_controller.formatPrice(_controller.discountAmount)}',
          ),
        ],
        const SizedBox(height: 6),
        _summaryRow(
          _controller.currentCourier != null
              ? 'Ongkos Kirim (${_controller.currentCourier!.name} - ${_controller.currentCourier!.service})'
              : 'Ongkos Kirim',
          'Rp ${_controller.formatPrice(_controller.shippingCost)}',
        ),
        const SizedBox(height: 6),
        _summaryRow(
          'Biaya Layanan',
          'Rp ${_controller.formatPrice(_controller.serviceFee)}',
        ),
        const Divider(height: 20),
        Row(
          mainAxisAlignment: MainAxisAlignment.spaceBetween,
          children: [
            const Text(
              'Total Pembayaran',
              style: TextStyle(fontSize: 13.5, fontWeight: FontWeight.w800),
            ),
            Text(
              'Rp ${_controller.formatPrice(_controller.grandTotal)}',
              style: TextStyle(
                fontSize: 16.5,
                fontWeight: FontWeight.w900,
                color: darkGreen,
              ),
            ),
          ],
        ),
      ],
    ),
  );

  Widget _summaryRow(String label, String value) => Row(
    mainAxisAlignment: MainAxisAlignment.spaceBetween,
    children: [
      Expanded(
        child: Text(
          label,
          style: TextStyle(fontSize: 11.5, color: Colors.grey.shade700),
        ),
      ),
      const SizedBox(width: 8),
      Text(
        value,
        style: const TextStyle(fontSize: 12, fontWeight: FontWeight.w600),
      ),
    ],
  );

  // ============================================================
  // BOTTOM BAR CHECKOUT
  // ============================================================

  Widget _buildBottomCheckoutBar() => SafeArea(
    top: false,
    child: Container(
      padding: const EdgeInsets.symmetric(horizontal: 14, vertical: 9),
      decoration: BoxDecoration(
        color: Colors.white,
        border: const Border(top: BorderSide(color: Color(0xFFE9ECE7))),
        boxShadow: [
          BoxShadow(
            color: Colors.black.withValues(alpha: 0.06),
            blurRadius: 14,
            offset: const Offset(0, -4),
          ),
        ],
      ),
      child: Row(
        children: [
          Expanded(
            child: Column(
              mainAxisSize: MainAxisSize.min,
              crossAxisAlignment: CrossAxisAlignment.start,
              children: [
                const Text(
                  'Total Pembayaran',
                  style: TextStyle(fontSize: 11, color: Colors.black54),
                ),
                const SizedBox(height: 2),
                Text(
                  'Rp ${_controller.formatPrice(_controller.grandTotal)}',
                  style: TextStyle(
                    fontSize: 16.5,
                    fontWeight: FontWeight.w900,
                    color: darkGreen,
                  ),
                ),
              ],
            ),
          ),
          SizedBox(
            height: 48,
            child: ElevatedButton(
              onPressed:
                  (_controller.checkoutItems.isEmpty || _isPlacingOrder)
                      ? null
                      : _handlePlaceOrder,
              style: ElevatedButton.styleFrom(
                backgroundColor: primaryGreen,
                foregroundColor: Colors.white,
                elevation: 0,
                padding: const EdgeInsets.symmetric(horizontal: 22),
                shape: const StadiumBorder(),
              ),
              child:
                  _isPlacingOrder
                      ? const SizedBox(
                        width: 20,
                        height: 20,
                        child: CircularProgressIndicator(
                          strokeWidth: 2,
                          color: Colors.white,
                        ),
                      )
                      : const Row(
                        mainAxisSize: MainAxisSize.min,
                        children: [
                          Icon(Icons.shopping_bag_rounded, size: 18),
                          SizedBox(width: 8),
                          Text(
                            'Buat Pesanan',
                            style: TextStyle(
                              fontSize: 13.5,
                              fontWeight: FontWeight.w800,
                            ),
                          ),
                        ],
                      ),
            ),
          ),
        ],
      ),
    ),
  );

  // ============================================================
  // BOTTOM SHEETS
  // ============================================================

  void _showAddressListBottomSheet() {
    showModalBottomSheet(
      context: context,
      isScrollControlled: true,
      backgroundColor: Colors.white,
      shape: const RoundedRectangleBorder(
        borderRadius: BorderRadius.vertical(top: Radius.circular(22)),
      ),
      builder: (sheetContext) => AnimatedBuilder(
        animation: _controller,
        builder: (_, __) => SafeArea(
          child: SizedBox(
            height: MediaQuery.of(context).size.height * 0.72,
            child: Padding(
              padding: const EdgeInsets.fromLTRB(16, 16, 16, 12),
              child: Column(
                children: [
                  _sheetHeader(
                    'Pilih Alamat Pengiriman',
                    () => Navigator.pop(sheetContext),
                  ),
                  const Divider(),
                  Expanded(
                    child:
                        _controller.addresses.isEmpty
                            ? Center(
                              child: Text(
                                'Belum ada alamat tersimpan.\nSilakan tambah alamat baru di bawah.',
                                textAlign: TextAlign.center,
                                style: TextStyle(
                                  fontSize: 13,
                                  color: Colors.grey.shade600,
                                ),
                              ),
                            )
                            : ListView.builder(
                              itemCount: _controller.addresses.length,
                              itemBuilder: (context, index) {
                                final address = _controller.addresses[index];
                                final selected =
                                    _controller.selectedAddressIndex == index;
                                return Card(
                                  elevation: 0,
                                  color:
                                      selected
                                          ? lightGreen.withValues(alpha: 0.4)
                                          : Colors.white,
                                  shape: RoundedRectangleBorder(
                                    borderRadius: BorderRadius.circular(12),
                                    side: BorderSide(
                                      color:
                                          selected ? primaryGreen : borderGrey,
                                    ),
                                  ),
                                  child: ListTile(
                                    onTap: () {
                                      _controller.selectAddress(index);
                                      Navigator.pop(sheetContext);
                                    },
                                    leading: Icon(
                                      selected
                                          ? Icons.check_circle
                                          : Icons.location_on_outlined,
                                      color: selected ? darkGreen : Colors.grey,
                                    ),
                                    title: Text(
                                      '${address.label}${address.isDefault ? ' • Utama' : ''}',
                                      style: const TextStyle(
                                        fontSize: 12.5,
                                        fontWeight: FontWeight.w800,
                                      ),
                                    ),
                                    subtitle: Text(
                                      '${address.receiver} (${address.phone})\n${address.fullAddress}',
                                      style: const TextStyle(fontSize: 11),
                                    ),
                                    isThreeLine: true,
                                    trailing: Row(
                                      mainAxisSize: MainAxisSize.min,
                                      children: [
                                        IconButton(
                                          onPressed: () {
                                            Navigator.pop(sheetContext);
                                            WidgetsBinding.instance
                                                .addPostFrameCallback((_) {
                                                  if (mounted) {
                                                    _openAddressForm(
                                                      existing: address,
                                                    );
                                                  }
                                                });
                                          },
                                          icon: Icon(
                                            Icons.edit_outlined,
                                            color: darkGreen,
                                            size: 19,
                                          ),
                                        ),
                                        IconButton(
                                          onPressed: () async {
                                            await AddressController.instance
                                                .deleteAddress(address.id);
                                          },
                                          icon: const Icon(
                                            Icons.delete_outline_rounded,
                                            color: Colors.redAccent,
                                            size: 19,
                                          ),
                                        ),
                                      ],
                                    ),
                                  ),
                                );
                              },
                            ),
                  ),
                  SizedBox(
                    width: double.infinity,
                    height: 46,
                    child: OutlinedButton.icon(
                      onPressed: () {
                        Navigator.pop(sheetContext);
                        WidgetsBinding.instance.addPostFrameCallback((_) {
                          if (mounted) {
                            _openAddressForm();
                          }
                        });
                      },
                      icon: Icon(
                        Icons.add_location_alt_rounded,
                        color: darkGreen,
                      ),
                      label: Text(
                        'Tambah Alamat Baru',
                        style: TextStyle(
                          color: darkGreen,
                          fontWeight: FontWeight.w800,
                        ),
                      ),
                    ),
                  ),
                ],
              ),
            ),
          ),
        ),
      ),
    );
  }

  Widget _sheetHeader(String title, VoidCallback onClose) => Row(
    mainAxisAlignment: MainAxisAlignment.spaceBetween,
    children: [
      Expanded(
        child: Text(
          title,
          style: const TextStyle(fontSize: 16, fontWeight: FontWeight.w800),
        ),
      ),
      IconButton(onPressed: onClose, icon: const Icon(Icons.close_rounded)),
    ],
  );

  Future<void> _openAddressForm({AddressModel? existing}) async {
    final saved = await showAddressFormSheet(
      context,
      existing: existing,
      defaultReceiver: _defaultReceiver,
      defaultPhone: _defaultPhone,
    );
    if (saved != null && mounted) {
      _controller.selectAddressById(saved.id);
      ScaffoldMessenger.of(context).showSnackBar(
        SnackBar(
          content: Text(
            existing != null
                ? 'Alamat berhasil diperbarui.'
                : 'Alamat baru berhasil disimpan & terhubung ke profil.',
          ),
          backgroundColor: darkGreen,
          behavior: SnackBarBehavior.floating,
        ),
      );
    }
  }

  void _showPaymentPickerBottomSheet() {
    var tempType = _controller.selectedPaymentType;
    var tempBank = _controller.selectedBank;

    showModalBottomSheet(
      context: context,
      isScrollControlled: true,
      backgroundColor: Colors.white,
      shape: const RoundedRectangleBorder(
        borderRadius: BorderRadius.vertical(top: Radius.circular(22)),
      ),
      builder:
          (sheetContext) => StatefulBuilder(
            builder:
                (ctx, setModalState) => SafeArea(
                  child: SizedBox(
                    height: MediaQuery.of(context).size.height * 0.82,
                    child: Column(
                      children: [
                        Padding(
                          padding: const EdgeInsets.fromLTRB(16, 16, 8, 0),
                          child: _sheetHeader(
                            'Pilih Metode Pembayaran',
                            () => Navigator.pop(sheetContext),
                          ),
                        ),
                        const Divider(),
                        Expanded(
                          child: ListView(
                            padding: const EdgeInsets.fromLTRB(16, 4, 16, 16),
                            children: [
                              _buildPaymentOption(
                                type: 'cod',
                                icon: Icons.payments_rounded,
                                title: 'COD (Bayar di Tempat)',
                                desc:
                                    'Bayar tunai kepada kurir saat pesanan tiba',
                                tempType: tempType,
                                onTap:
                                    () => setModalState(() => tempType = 'cod'),
                              ),
                              const SizedBox(height: 10),
                              GestureDetector(
                                onTap:
                                    () =>
                                        setModalState(() => tempType = 'bank'),
                                child: Container(
                                  padding: const EdgeInsets.all(13),
                                  decoration: BoxDecoration(
                                    color:
                                        tempType == 'bank'
                                            ? lightGreen.withValues(alpha: 0.45)
                                            : Colors.white,
                                    borderRadius: BorderRadius.circular(13),
                                    border: Border.all(
                                      color:
                                          tempType == 'bank'
                                              ? primaryGreen
                                              : borderGrey,
                                    ),
                                  ),
                                  child: Column(
                                    children: [
                                      Row(
                                        children: [
                                          Icon(
                                            Icons.account_balance_rounded,
                                            color: darkGreen,
                                          ),
                                          const SizedBox(width: 10),
                                          const Expanded(
                                            child: Text(
                                              'Transfer Bank',
                                              style: TextStyle(
                                                fontSize: 13,
                                                fontWeight: FontWeight.w800,
                                              ),
                                            ),
                                          ),
                                          if (tempType == 'bank')
                                            Icon(
                                              Icons.check_circle_rounded,
                                              color: darkGreen,
                                            ),
                                        ],
                                      ),
                                      if (tempType == 'bank') ...[
                                        const Divider(height: 20),
                                        const Align(
                                          alignment: Alignment.centerLeft,
                                          child: Text(
                                            'Pilih Bank:',
                                            style: TextStyle(
                                              fontSize: 11.5,
                                              fontWeight: FontWeight.w700,
                                            ),
                                          ),
                                        ),
                                        const SizedBox(height: 8),
                                        ..._controller.bankList.map((bank) {
                                          final selected =
                                              tempBank == bank.code;
                                          return ListTile(
                                            dense: true,
                                            onTap:
                                                () => setModalState(
                                                  () => tempBank = bank.code,
                                                ),
                                            leading: Icon(
                                              Icons.account_balance_outlined,
                                              color:
                                                  selected
                                                      ? darkGreen
                                                      : Colors.grey,
                                            ),
                                            title: Text(
                                              bank.name,
                                              style: TextStyle(
                                                fontSize: 12.5,
                                                fontWeight:
                                                    selected
                                                        ? FontWeight.w800
                                                        : FontWeight.w600,
                                              ),
                                            ),
                                            subtitle: Text(
                                              bank.desc,
                                              style: const TextStyle(
                                                fontSize: 10,
                                              ),
                                            ),
                                            trailing: Icon(
                                              selected
                                                  ? Icons.radio_button_checked
                                                  : Icons
                                                      .radio_button_unchecked,
                                              color:
                                                  selected
                                                      ? darkGreen
                                                      : Colors.grey,
                                            ),
                                          );
                                        }),
                                      ],
                                    ],
                                  ),
                                ),
                              ),
                              const SizedBox(height: 10),
                              _buildPaymentOption(
                                type: 'qris',
                                icon: Icons.qr_code_scanner_rounded,
                                title: 'QRIS / E-Wallet',
                                desc:
                                    'Scan QRIS via GoPay, ShopeePay, DANA, OVO, dll.',
                                tempType: tempType,
                                onTap:
                                    () =>
                                        setModalState(() => tempType = 'qris'),
                              ),
                            ],
                          ),
                        ),
                        Padding(
                          padding: const EdgeInsets.fromLTRB(16, 0, 16, 16),
                          child: SizedBox(
                            width: double.infinity,
                            height: 48,
                            child: ElevatedButton(
                              onPressed: () {
                                _controller.setPaymentMethod(
                                  paymentType: tempType,
                                  bank: tempType == 'bank' ? tempBank : null,
                                );
                                Navigator.pop(sheetContext);
                              },
                              style: ElevatedButton.styleFrom(
                                backgroundColor: primaryGreen,
                                foregroundColor: Colors.white,
                                shape: const StadiumBorder(),
                              ),
                              child: const Text(
                                'Konfirmasi Metode Pembayaran',
                                style: TextStyle(
                                  fontSize: 13,
                                  fontWeight: FontWeight.w800,
                                ),
                              ),
                            ),
                          ),
                        ),
                      ],
                    ),
                  ),
                ),
          ),
    );
  }

  Widget _buildPaymentOption({
    required String type,
    required IconData icon,
    required String title,
    required String desc,
    required String tempType,
    required VoidCallback onTap,
  }) {
    final selected = tempType == type;
    return InkWell(
      onTap: onTap,
      borderRadius: BorderRadius.circular(13),
      child: Container(
        padding: const EdgeInsets.all(13),
        decoration: BoxDecoration(
          color: selected ? lightGreen.withValues(alpha: 0.45) : Colors.white,
          borderRadius: BorderRadius.circular(13),
          border: Border.all(color: selected ? primaryGreen : borderGrey),
        ),
        child: Row(
          children: [
            Icon(
              icon,
              color: selected ? darkGreen : Colors.grey.shade600,
              size: 22,
            ),
            const SizedBox(width: 12),
            Expanded(
              child: Column(
                crossAxisAlignment: CrossAxisAlignment.start,
                children: [
                  Text(
                    title,
                    style: TextStyle(
                      fontSize: 13,
                      fontWeight: selected ? FontWeight.w800 : FontWeight.w600,
                    ),
                  ),
                  Text(
                    desc,
                    style: TextStyle(
                      fontSize: 10.5,
                      color: Colors.grey.shade600,
                    ),
                  ),
                ],
              ),
            ),
            if (selected)
              Icon(Icons.check_circle_rounded, color: darkGreen, size: 20),
          ],
        ),
      ),
    );
  }

  // ============================================================
  // PLACE ORDER
  // ============================================================

  Future<void> _handlePlaceOrder() async {
    if (_isPlacingOrder) return;
    if (_controller.checkoutItems.isEmpty) {
      ScaffoldMessenger.of(context).showSnackBar(
        const SnackBar(content: Text('Tidak ada produk untuk diproses.')),
      );
      return;
    }

    if (!_controller.hasValidAddress) {
      ScaffoldMessenger.of(context).showSnackBar(
        SnackBar(
          content: const Text(
            'Silakan isi alamat pengiriman terlebih dahulu sebelum membuat pesanan.',
          ),
          backgroundColor: Colors.orange.shade800,
          behavior: SnackBarBehavior.floating,
        ),
      );
      await _openAddressForm();
      return;
    }

    if (!_controller.hasValidShipping) {
      ScaffoldMessenger.of(context).showSnackBar(
        SnackBar(
          content: const Text(
            'Silakan pilih provinsi, kota tujuan, dan layanan kurir pengiriman terlebih dahulu.',
          ),
          backgroundColor: Colors.orange.shade800,
          behavior: SnackBarBehavior.floating,
        ),
      );
      return;
    }

    final selectedAddr = _controller.currentAddress!;
    final selectedCourier = _controller.currentCourier!;

    setState(() => _isPlacingOrder = true);

    // Waktu pembuatan pesanan tepat saat tombol ditekan (bukan saat membuka halaman checkout)
    final orderCreationTime = DateTime.now();
    _controller.orderCreatedAt = orderCreationTime;

    final orderNumber = _controller.generateOrderNumber();
    final isCod = _controller.selectedPaymentType == 'cod';

    final orderItems =
        _controller.checkoutItems.map((item) {
          return OrderItemModel(
            productName: item.name,
            category: item.category,
            price: item.price,
            quantity: item.quantity,
            icon: item.icon,
            variant: item.variant,
            image: item.image,
          );
        }).toList();

    final origin =
        (widget.items != null && widget.items!.isNotEmpty) ? 'cart' : 'product';

    final newOrder = OrderModel(
      id: orderNumber,
      shopName: _controller.shopName,
      createdAt: orderCreationTime,
      status: isCod ? OrderStatus.processing : OrderStatus.awaitingPayment,
      paymentStatus:
          isCod ? 'Belum Dibayar (Bayar di Tempat)' : 'Menunggu Pembayaran',
      items: orderItems,
      receiver: selectedAddr.receiver,
      phone: selectedAddr.phone,
      addressLabel: selectedAddr.label,
      shippingAddress: selectedAddr.fullAddress,
      courier: selectedCourier.name,
      courierService: selectedCourier.service,
      shippingService: selectedCourier.service,
      destinationCityId: _controller.selectedCity?.id ?? '',
      trackingNumber:
          isCod
              ? 'PT-TRK-${DateTime.now().millisecondsSinceEpoch.toString().substring(7)}'
              : '',
      paymentMethod: _controller.currentPaymentTitle,
      paymentExpiresAt:
          _controller.selectedPaymentType == 'qris'
              ? orderCreationTime.add(const Duration(minutes: 10))
              : orderCreationTime.add(const Duration(hours: 24)),
      checkoutOrigin: origin,
      discountAmount: _controller.discountAmount,
      promoId: _controller.appliedPromo?.id,
      promoCode: _controller.appliedPromo?.code,
      shippingCost: _controller.shippingCost,
      serviceFee: _controller.serviceFee,
    );

    // Simpan pesanan ke server dan OrderController; batalkan alur jika server menolak
    final created = await orderController.addOrder(newOrder);
    if (!mounted) return;
    if (!created) {
      setState(() => _isPlacingOrder = false);
      ScaffoldMessenger.of(context).showSnackBar(
        SnackBar(
          content: Text(
            orderController.lastError ??
                'Gagal membuat pesanan di server. Silakan periksa stok/promo Anda.',
          ),
          backgroundColor: Colors.redAccent,
          behavior: SnackBarBehavior.floating,
        ),
      );
      return;
    }

    // Jika checkout berasal dari keranjang, hapus item yang berhasil dipesan (cocokkan nama & varian)
    if (widget.items != null && widget.items!.isNotEmpty) {
      final itemsWithVariants =
          _controller.checkoutItems
              .map((e) => {'name': e.name, 'variant': e.variant})
              .toList();
      ShoppingCartController.instance.removeCheckedOutItemsWithVariants(
        itemsWithVariants,
      );
    }

    setState(() => _isPlacingOrder = false);

    if (isCod) {
      Navigator.pushReplacement(
        context,
        MaterialPageRoute(
          builder: (_) => OrderConfirmationScreen(order: newOrder),
        ),
      );
      return;
    }

    final Widget paymentScreen =
        _controller.selectedPaymentType == 'bank'
            ? BankTransferPaymentScreen(
              orderNumber: orderNumber,
              totalAmount: _controller.grandTotal,
              bankName: _controller.selectedBank,
              receiverName: selectedAddr.receiver,
              orderCreatedAt: orderCreationTime,
              checkoutOrigin: origin,
            )
            : QrisPaymentScreen(
              orderNumber: orderNumber,
              totalAmount: _controller.grandTotal,
              checkoutOrigin: origin,
            );

    Navigator.pushReplacement(
      context,
      MaterialPageRoute(builder: (_) => paymentScreen),
    );
  }
}