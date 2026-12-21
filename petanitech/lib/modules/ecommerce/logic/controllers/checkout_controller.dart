import 'package:flutter/material.dart';
import '../models/checkout_model.dart';
import '../models/promotion_model.dart';
import '../services/promotion_service.dart';
import '../services/shipping_service.dart';
import 'address_controller.dart';

class CheckoutController extends ChangeNotifier {
  final List<CheckoutItemModel> _checkoutItems = [];
  final AddressController _addressController = AddressController.instance;

  String? _selectedAddressId;

  final ShippingService _shippingService = ShippingService();
  final PromotionService _promotionService = PromotionService();

  List<PromotionModel> _availablePromotions = [];
  PromotionModel? _appliedPromo;
  int _discountAmount = 0;
  bool _isLoadingPromotions = false;
  bool _isValidatingPromo = false;
  String? _promoError;

  static const List<Map<String, String>> availableCouriers = [
    {'code': 'jne', 'label': 'JNE'},
    {'code': 'pos', 'label': 'POS Indonesia'},
    {'code': 'tiki', 'label': 'TIKI'},
  ];

  List<ProvinceModel> _provinces = [];
  List<CityModel> _cities = [];
  ProvinceModel? _selectedProvince;
  CityModel? _selectedCity;
  String _selectedCourierCode = 'jne';
  List<CourierModel> _shippingServices = [];
  int _selectedCourierIndex = -1;
  bool _isLoadingProvinces = false;
  bool _isLoadingCities = false;
  bool _isLoadingShippingCost = false;
  String? _shippingError;

  String _selectedPaymentType = 'bank';
  String _selectedBank = 'BCA';

  final List<BankModel> _bankList = const [
    BankModel(name: 'Bank BCA', code: 'BCA', desc: 'Virtual Account'),
    BankModel(
      name: 'Bank Mandiri',
      code: 'Mandiri',
      desc: 'Mandiri Bill Payment',
    ),
    BankModel(name: 'Bank BRI', code: 'BRI', desc: 'BRIVA'),
    BankModel(name: 'Bank BNI', code: 'BNI', desc: 'Virtual Account'),
  ];

  String _note = '';
  DateTime orderCreatedAt = DateTime.now();

  void refreshOrderCreationTime() {
    orderCreatedAt = DateTime.now();
  }

  CheckoutController({
    Map<String, dynamic>? product,
    int? quantity,
    List<Map<String, dynamic>>? items,
    String? initialCourierName,
  }) {
    orderCreatedAt = DateTime.now();
    _addressController.addListener(_onAddressesChanged);
    _syncSelectedAddress();

    if (items != null && items.isNotEmpty) {
      _checkoutItems.addAll(items.map(CheckoutItemModel.fromMap));
    } else if (product != null) {
      final itemMap = Map<String, dynamic>.from(product);
      itemMap['quantity'] = quantity ?? 1;
      _checkoutItems.add(CheckoutItemModel.fromMap(itemMap));
    }

    if (initialCourierName != null && initialCourierName.isNotEmpty) {
      final query = initialCourierName.toLowerCase();
      if (query.contains('pos')) {
        _selectedCourierCode = 'pos';
      } else if (query.contains('tiki')) {
        _selectedCourierCode = 'tiki';
      } else if (query.contains('jne')) {
        _selectedCourierCode = 'jne';
      }
    }
  }

  @override
  void dispose() {
    _addressController.removeListener(_onAddressesChanged);
    super.dispose();
  }

  void _onAddressesChanged() {
    _syncSelectedAddress();
    notifyListeners();
  }

  void _syncSelectedAddress() {
    final list = _addressController.addresses;
    if (list.isEmpty) {
      _selectedAddressId = null;
      return;
    }
    if (_selectedAddressId != null &&
        list.any((a) => a.id == _selectedAddressId)) {
      return;
    }
    final def = _addressController.defaultAddress;
    _selectedAddressId = def?.id ?? list.first.id;
  }

  Future<void> loadAddresses() async {
    await _addressController.loadAddresses();
  }

  // Getters
  List<CheckoutItemModel> get checkoutItems =>
      List.unmodifiable(_checkoutItems);
  List<AddressModel> get addresses => _addressController.addresses;
  bool get isLoadingAddresses => _addressController.isLoading;

  int get selectedAddressIndex {
    final list = addresses;
    if (list.isEmpty) return -1;
    final idx = list.indexWhere((a) => a.id == _selectedAddressId);
    return idx >= 0 ? idx : 0;
  }

  AddressModel? get currentAddress {
    final list = addresses;
    if (list.isEmpty) return null;
    final idx = selectedAddressIndex;
    return (idx >= 0 && idx < list.length) ? list[idx] : list.first;
  }

  bool get hasValidAddress {
    final addr = currentAddress;
    return addr != null &&
        addr.receiver.trim().isNotEmpty &&
        addr.phone.trim().isNotEmpty &&
        addr.fullAddress.trim().isNotEmpty;
  }

  List<ProvinceModel> get provinces => List.unmodifiable(_provinces);
  List<CityModel> get cities => List.unmodifiable(_cities);
  ProvinceModel? get selectedProvince => _selectedProvince;
  CityModel? get selectedCity => _selectedCity;
  String get selectedCourierCode => _selectedCourierCode;
  List<CourierModel> get couriers => List.unmodifiable(_shippingServices);
  List<CourierModel> get shippingServices => List.unmodifiable(_shippingServices);
  int get selectedCourierIndex => _selectedCourierIndex;
  bool get isLoadingProvinces => _isLoadingProvinces;
  bool get isLoadingCities => _isLoadingCities;
  bool get isLoadingShippingCost => _isLoadingShippingCost;
  String? get shippingError => _shippingError;

  CourierModel? get currentCourier {
    if (_selectedCourierIndex < 0 ||
        _selectedCourierIndex >= _shippingServices.length) {
      return null;
    }
    return _shippingServices[_selectedCourierIndex];
  }

  int get totalWeightGrams {
    if (_checkoutItems.isEmpty) return 1000;
    final total = _checkoutItems.fold<int>(
      0,
      (sum, item) => sum + item.totalWeightGrams,
    );
    return total > 0 ? total : 1000;
  }

  bool get hasValidShipping =>
      _selectedProvince != null &&
      _selectedCity != null &&
      currentCourier != null;

  String get selectedPaymentType => _selectedPaymentType;
  String get selectedBank => _selectedBank;
  List<BankModel> get bankList => List.unmodifiable(_bankList);
  String get note => _note;

  // Perhitungan Keuangan
  int get subtotalProducts =>
      _checkoutItems.fold(0, (sum, item) => sum + item.subtotal);

  int get totalQuantity =>
      _checkoutItems.fold(0, (sum, item) => sum + item.quantity);

  List<PromotionModel> get availablePromotions =>
      List.unmodifiable(_availablePromotions);

  String get checkoutStoreName {
    final stores =
        _checkoutItems
            .map((e) => e.shopName.trim())
            .where((s) => s.isNotEmpty)
            .toSet();
    if (stores.length == 1) return stores.first;
    return stores.isNotEmpty ? stores.first : '';
  }

  List<String> get checkoutCategories =>
      _checkoutItems
          .map((e) => e.category)
          .where((c) => c.trim().isNotEmpty)
          .toSet()
          .toList();

  List<PromotionModel> get eligiblePromotions =>
      _availablePromotions
          .where(
            (p) =>
                p.ineligibleReason(
                  currentStoreName: checkoutStoreName,
                  subtotal: subtotalProducts,
                  categories: checkoutCategories,
                ) ==
                null,
          )
          .toList();

  List<PromotionModel> get ineligiblePromotions =>
      _availablePromotions
          .where(
            (p) =>
                p.ineligibleReason(
                  currentStoreName: checkoutStoreName,
                  subtotal: subtotalProducts,
                  categories: checkoutCategories,
                ) !=
                null,
          )
          .toList();

  PromotionModel? get appliedPromo => _appliedPromo;
  int get discountAmount => _discountAmount;
  bool get isLoadingPromotions => _isLoadingPromotions;
  bool get isValidatingPromo => _isValidatingPromo;
  String? get promoError => _promoError;

  int get shippingCost => currentCourier?.price ?? 0;
  int get serviceFee => 1000;
  int get grandTotal {
    final afterDisc = subtotalProducts - _discountAmount;
    return (afterDisc > 0 ? afterDisc : 0) + shippingCost + serviceFee;
  }

  String get shopName =>
      _checkoutItems.isNotEmpty
          ? _checkoutItems.first.shopName
          : 'Tani Makmur Official Store';

  String? get shopPhoto {
    for (final item in _checkoutItems) {
      if (item.shopPhoto != null && item.shopPhoto!.trim().isNotEmpty) {
        return item.shopPhoto!.trim();
      }
    }
    return null;
  }

  // Info Pembayaran Terpilih
  String get currentPaymentTitle => switch (_selectedPaymentType) {
    'cod' => 'COD (Bayar di Tempat)',
    'bank' => 'Transfer Bank ($_selectedBank)',
    'qris' => 'QRIS / E-Wallet',
    _ => 'Transfer Bank',
  };

  String get currentPaymentDesc => switch (_selectedPaymentType) {
    'cod' => 'Bayar tunai kepada kurir saat pesanan tiba',
    'bank' => 'Virtual Account Bank $_selectedBank',
    'qris' => 'Scan QRIS instan via GoPay, ShopeePay, DANA, BCA, dll.',
    _ => 'Metode Pembayaran',
  };

  IconData get currentPaymentIcon => switch (_selectedPaymentType) {
    'cod' => Icons.payments_rounded,
    'bank' => Icons.account_balance_rounded,
    'qris' => Icons.qr_code_scanner_rounded,
    _ => Icons.account_balance_wallet_outlined,
  };

  // Aksi
  void selectAddress(int index) {
    final list = addresses;
    if (index >= 0 && index < list.length) {
      _selectedAddressId = list[index].id;
      notifyListeners();
    }
  }

  void selectAddressById(String id) {
    if (addresses.any((a) => a.id == id)) {
      _selectedAddressId = id;
      notifyListeners();
    }
  }

  Future<void> loadProvinces({bool forceRefresh = false}) async {
    if ((!forceRefresh && _provinces.isNotEmpty) || _isLoadingProvinces) return;
    _isLoadingProvinces = true;
    _shippingError = null;
    notifyListeners();
    try {
      _provinces = await _shippingService.getProvinces();
      if (_provinces.isEmpty) {
        _shippingError = 'Daftar provinsi kosong. Ketuk Muat Ulang untuk mencoba lagi.';
      }
    } catch (e) {
      _shippingError = 'Gagal memuat daftar provinsi: $e';
    } finally {
      _isLoadingProvinces = false;
      notifyListeners();
    }
  }

  Future<void> selectProvince(ProvinceModel? province) async {
    _selectedProvince = province;
    _selectedCity = null;
    _cities = [];
    _shippingServices = [];
    _selectedCourierIndex = -1;
    _shippingError = null;
    notifyListeners();

    if (province == null) return;
    _isLoadingCities = true;
    notifyListeners();
    try {
      _cities = await _shippingService.getCities(province.id);
      if (_cities.isEmpty) {
        _shippingError = 'Daftar kota/kabupaten kosong untuk provinsi ${province.name}.';
      }
    } catch (e) {
      _shippingError = 'Gagal memuat daftar kota: $e';
    } finally {
      _isLoadingCities = false;
      notifyListeners();
    }
  }

  Future<void> selectCity(CityModel? city) async {
    _selectedCity = city;
    _shippingServices = [];
    _selectedCourierIndex = -1;
    _shippingError = null;
    notifyListeners();

    if (city != null) {
      await calculateShippingCost();
    }
  }

  Future<void> selectCourierCode(String courierCode) async {
    final normalized = courierCode.trim().toLowerCase();
    if (_selectedCourierCode == normalized && _shippingServices.isNotEmpty) {
      return;
    }
    _selectedCourierCode = normalized;
    _shippingServices = [];
    _selectedCourierIndex = -1;
    _shippingError = null;
    notifyListeners();

    if (_selectedCity != null) {
      await calculateShippingCost();
    }
  }

  Future<void> calculateShippingCost() async {
    final city = _selectedCity;
    if (city == null) return;

    _isLoadingShippingCost = true;
    _shippingServices = [];
    _selectedCourierIndex = -1;
    _shippingError = null;
    notifyListeners();

    try {
      final services = await _shippingService.calculateCost(
        destination: city.id,
        weight: totalWeightGrams,
        courier: _selectedCourierCode,
      );
      _shippingServices = services;
      if (services.isNotEmpty) {
        _selectedCourierIndex = 0;
      } else {
        _shippingError =
            'Layanan kurir ${_selectedCourierCode.toUpperCase()} tidak tersedia untuk tujuan ini. Silakan pilih kurir lain.';
      }
    } catch (e) {
      _shippingError = 'Gagal menghitung ongkos kirim: $e';
    } finally {
      _isLoadingShippingCost = false;
      notifyListeners();
    }
  }

  void selectCourier(int index) {
    if (index >= 0 && index < _shippingServices.length) {
      _selectedCourierIndex = index;
      notifyListeners();
    }
  }

  void setPaymentMethod({required String paymentType, String? bank}) {
    _selectedPaymentType = paymentType;
    if (bank != null) {
      _selectedBank = bank;
    }
    notifyListeners();
  }

  void setNote(String newNote) {
    _note = newNote;
    notifyListeners();
  }

  Future<void> loadPromotions() async {
    if (_isLoadingPromotions) return;
    _isLoadingPromotions = true;
    notifyListeners();
    try {
      final list = await _promotionService.fetchActivePromotions();
      list.sort((a, b) {
        final aOk =
            a.ineligibleReason(
              currentStoreName: checkoutStoreName,
              subtotal: subtotalProducts,
              categories: checkoutCategories,
            ) ==
            null;
        final bOk =
            b.ineligibleReason(
              currentStoreName: checkoutStoreName,
              subtotal: subtotalProducts,
              categories: checkoutCategories,
            ) ==
            null;
        if (aOk == bOk) return 0;
        return aOk ? -1 : 1;
      });
      _availablePromotions = list;
    } finally {
      _isLoadingPromotions = false;
      notifyListeners();
    }
  }

  Future<bool> applyPromoCode(String code) async {
    final clean = code.trim().toUpperCase();
    if (clean.isEmpty) {
      _promoError = 'Masukkan kode promo terlebih dahulu.';
      notifyListeners();
      return false;
    }
    return _validateAndApply(code: clean);
  }

  Future<bool> applyPromotion(PromotionModel promo) async {
    final reason = promo.ineligibleReason(
      currentStoreName: checkoutStoreName,
      subtotal: subtotalProducts,
      categories: checkoutCategories,
    );
    if (reason != null) {
      _promoError =
          promo.matchesStore(checkoutStoreName)
              ? 'Voucher ${promo.code} belum memenuhi syarat: $reason.'
              : 'Voucher ${promo.code} tidak berlaku di toko $checkoutStoreName ($reason).';
      notifyListeners();
      return false;
    }
    return _validateAndApply(promotionId: promo.id, code: promo.code);
  }

  Future<bool> _validateAndApply({String? promotionId, String? code}) async {
    _isValidatingPromo = true;
    _promoError = null;
    notifyListeners();
    try {
      final res = await _promotionService.validatePromotion(
        promotionId: promotionId,
        code: code,
        subtotal: subtotalProducts,
        storeName: checkoutStoreName.isNotEmpty ? checkoutStoreName : null,
        categories: checkoutCategories,
      );
      if (res.valid && res.promotion != null) {
        _appliedPromo = res.promotion;
        _discountAmount = res.discountAmount;
        _promoError = null;
        return true;
      }
      _promoError = res.message ?? 'Promo tidak berlaku untuk pesanan ini.';
      return false;
    } finally {
      _isValidatingPromo = false;
      notifyListeners();
    }
  }

  void removePromotion() {
    _appliedPromo = null;
    _discountAmount = 0;
    _promoError = null;
    notifyListeners();
  }

  String generateOrderNumber() {
    return 'PT-${DateTime.now().millisecondsSinceEpoch.toString().substring(5)}';
  }

  String formatPrice(int price) {
    return price.toString().replaceAllMapped(
      RegExp(r'(\d)(?=(\d{3})+(?!\d))'),
      (match) => '${match[1]}.',
    );
  }
}
