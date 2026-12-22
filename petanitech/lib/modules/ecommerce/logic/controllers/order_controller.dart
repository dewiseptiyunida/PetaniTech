import 'dart:async';

import 'package:flutter/foundation.dart';
import '../models/order_model.dart';
import '../services/order_storage_service.dart';

class OrderController extends ChangeNotifier {
  static final OrderController instance = OrderController();

  final OrderStorageService _storageService;
  final List<OrderModel> _orders;
  bool _isLoaded = false;
  Timer? _expiryTimer;
  String? _lastError;

  String? get lastError => _lastError;

  OrderController({
    List<OrderModel>? initialOrders,
    OrderStorageService? storageService,
  }) : _storageService = storageService ?? OrderStorageService(),
       _orders = List<OrderModel>.of(initialOrders ?? []) {
    loadFromStorage();
  }

  // Daftar seluruh pesanan (terurut terbaru di atas).
  List<OrderModel> get orders => List.unmodifiable(_orders);

  bool get isLoaded => _isLoaded;

  // Pesanan selesai yang belum diulas.
  List<OrderModel> get unreviewedCompletedOrders => _orders
      .where((o) => o.status == OrderStatus.completed && !o.reviewed)
      .toList(growable: false);

  // Menghitung jumlah pesanan berdasarkan status.
  int countByStatus(OrderStatus status) =>
      _orders.where((order) => order.status == status).length;

  Future<void>? _loadFuture;

  @override
  void dispose() {
    _expiryTimer?.cancel();
    super.dispose();
  }

  /// Reset state in-memory saat logout atau berganti akun.
  void resetForSessionChange() {
    _expiryTimer?.cancel();
    _expiryTimer = null;
    _orders.clear();
    _loadFuture = null;
    _isLoaded = false;
    _lastError = null;
    notifyListeners();
  }

  /// Memuat riwayat pesanan dari penyimpanan lokal (SharedPreferences).
  Future<void> loadFromStorage() {
    _loadFuture ??= _doLoad();
    return _loadFuture!;
  }

  Future<void> _doLoad() async {
    // 1. Ambil dari local cache dulu agar instan di UI
    final loaded = await _storageService.loadOrders();
    if (_orders.isEmpty && loaded.isNotEmpty) {
      _orders.addAll(loaded);
      _sortOrders();
      notifyListeners();
    }
    _isLoaded = true;

    // 2. Sinkronkan dengan backend Go secara real-time
    await refreshOrders();

    await _cancelExpiredOrders();
    _expiryTimer ??= Timer.periodic(
      const Duration(seconds: 1),
      (_) => _cancelExpiredOrders(),
    );
  }

  /// Sinkronisasi langsung data pesanan dari backend Go
  Future<void> refreshOrders() async {
    final backendOrders = await _storageService.fetchOrdersFromBackend();
    if (backendOrders != null) {
      final localById = <String, OrderModel>{
        for (final order in _orders) order.id: order,
      };
      final mergedOrders =
          backendOrders.map((remote) {
            final local = localById[remote.id];
            if (local == null) return remote;
            return OrderModel(
              id: remote.id,
              shopName: remote.shopName,
              createdAt: remote.createdAt,
              status: remote.status,
              items: remote.items,
              receiver: remote.receiver,
              phone: remote.phone,
              addressLabel: remote.addressLabel ?? local.addressLabel,
              shippingAddress: remote.shippingAddress,
              courier: remote.courier,
              courierService: remote.courierService,
              trackingNumber: remote.trackingNumber,
              paymentMethod: remote.paymentMethod,
              paymentStatus: remote.paymentStatus,
              paidAt: remote.paidAt ?? local.paidAt,
              shippedAt: remote.shippedAt ?? local.shippedAt,
              completedAt: remote.completedAt ?? local.completedAt,
              paymentExpiresAt:
                  remote.paymentExpiresAt ?? local.paymentExpiresAt,
              cancellationReason:
                  remote.cancellationReason ?? local.cancellationReason,
              discountAmount:
                  remote.discountAmount > 0
                      ? remote.discountAmount
                      : local.discountAmount,
              promoId: remote.promoId ?? local.promoId,
              promoCode: remote.promoCode ?? local.promoCode,
              shippingCost: remote.shippingCost,
              serviceFee: remote.serviceFee,
              reviewed: remote.reviewed || local.reviewed,
              paymentQrUrl: remote.paymentQrUrl ?? local.paymentQrUrl,
              paymentQrString: remote.paymentQrString ?? local.paymentQrString,
              paymentVaNumber: remote.paymentVaNumber ?? local.paymentVaNumber,
              paymentBillKey: remote.paymentBillKey ?? local.paymentBillKey,
              paymentBillerCode:
                  remote.paymentBillerCode ?? local.paymentBillerCode,
              checkoutOrigin: remote.checkoutOrigin ?? local.checkoutOrigin,
            );
          }).toList();
      _orders.clear();
      _orders.addAll(mergedOrders);
      _sortOrders();
      _isLoaded = true;
      notifyListeners();
      await _persist();
    }
  }

  Future<void> _persist() async {
    await _storageService.saveOrders(_orders);
  }

  /// Batas pembayaran: QRIS 10 menit, transfer bank 24 jam.
  /// Pesanan kedaluwarsa dibatalkan hanya jika masih menunggu pembayaran.
  DateTime _paymentDeadline(OrderModel order) {
    if (order.paymentExpiresAt != null) return order.paymentExpiresAt!;
    final isQris = order.paymentMethod.toLowerCase().contains('qris');
    return order.createdAt.add(
      isQris ? const Duration(minutes: 10) : const Duration(hours: 24),
    );
  }

  /// Memeriksa dan membatalkan pesanan yang telah melewati batas waktu pembayaran secara otomatis.
  Future<void> cancelExpiredOrders() => _cancelExpiredOrders();

  Future<void> _cancelExpiredOrders() async {
    if (!_isLoaded) return;
    final now = DateTime.now();
    var changed = false;

    for (var i = 0; i < _orders.length; i++) {
      final order = _orders[i];
      if (order.status != OrderStatus.awaitingPayment) continue;
      if (order.paymentStatus.toLowerCase().contains('lunas')) continue;
      if (now.isBefore(_paymentDeadline(order))) continue;

      _orders[i] = order.copyWith(
        status: OrderStatus.cancelled,
        paymentStatus: 'Dibatalkan',
        cancellationReason: 'Waktu pembayaran telah habis',
      );
      changed = true;
    }

    if (changed) {
      notifyListeners();
      await _persist();
    }
  }

  void _sortOrders() {
    _orders.sort((a, b) => b.createdAt.compareTo(a.createdAt));
  }

  /// Menambahkan pesanan baru setelah berhasil tersimpan di backend.
  Future<bool> addOrder(OrderModel order) async {
    await loadFromStorage();
    _lastError = null;
    // Hindari pesanan ganda dengan nomor order yang sama.
    if (_orders.any((existing) => existing.id == order.id)) return true;

    // Simpan pesanan ke database backend Go terlebih dahulu
    final result = await _storageService.createOrderToBackendWithResult(order);
    if (!result.success) {
      _lastError = result.errorMessage ?? 'Gagal membuat pesanan di server';
      return false;
    }

    _orders.insert(0, order);
    notifyListeners();
    await _persist();
    await _cancelExpiredOrders();

    // Sinkronkan kembali untuk memperbarui nomor ID / status / diskon dari server
    await refreshOrders();
    return true;
  }

  /// Mencari pesanan berdasarkan ID.
  OrderModel? findById(String id) {
    for (final order in _orders) {
      if (order.id == id) return order;
    }
    return null;
  }

  /// Memfilter pesanan berdasarkan status.
  List<OrderModel> filter(OrderStatus? status) {
    if (status == null) return List.unmodifiable(_orders);
    return _orders.where((order) => order.status == status).toList();
  }

  /// Memperbarui status pesanan dan status pembayaran.
  Future<void> updateStatus(
    String id,
    OrderStatus status, {
    String? paymentStatus,
    String? trackingNumber,
  }) async {
    final index = _orders.indexWhere((order) => order.id == id);
    if (index < 0) return;
    _orders[index] = _orders[index].copyWith(
      status: status,
      paymentStatus: paymentStatus,
      trackingNumber: trackingNumber,
    );
    notifyListeners();
    await _persist();
  }

  /// Membatalkan pesanan.
  Future<void> cancelOrder(String id, {String? reason}) async {
    final index = _orders.indexWhere((order) => order.id == id);
    if (index >= 0) {
      _orders[index] = _orders[index].copyWith(
        status: OrderStatus.cancelled,
        paymentStatus: 'Dibatalkan',
        cancellationReason: reason ?? 'Dibatalkan oleh pembeli',
      );
      notifyListeners();
      await _persist();
    }

    // Mengirim pembatalan ke backend Go (mengembalikan stok produk di seller)
    await _storageService.cancelOrderToBackend(id, reason: reason);
    await refreshOrders();
  }

  /// Menghitung total barang yang terjual dari pesanan aktif.
  int getSoldCount(String productName) {
    int sold = 0;
    for (final order in _orders) {
      if (order.status != OrderStatus.cancelled) {
        for (final item in order.items) {
          if (item.productName.toLowerCase().trim() ==
              productName.toLowerCase().trim()) {
            sold += item.quantity;
          }
        }
      }
    }
    return sold;
  }

  /// Menandai pesanan selesai telah diberi ulasan.
  Future<void> markReviewed(String id) async {
    final index = _orders.indexWhere((order) => order.id == id);
    if (index < 0) return;
    _orders[index] = _orders[index].copyWith(reviewed: true);
    notifyListeners();
    await _persist();
  }

  /// Mengosongkan data pesanan (untuk pengujian atau reset).
  Future<void> clear() async {
    await loadFromStorage();
    _orders.clear();
    _isLoaded = true;
    notifyListeners();
    await _storageService.clearOrders();
  }

  /// Melakukan request pembayaran Midtrans untuk pesanan
  Future<Map<String, dynamic>?> chargeMidtrans(
    String orderId, {
    String? paymentType,
    String? bank,
    double? grossAmount,
  }) async {
    _lastError = null;
    final res = await _storageService.chargeMidtrans(
      orderId: orderId,
      paymentType: paymentType,
      bank: bank,
      grossAmount: grossAmount,
    );
    if (res == null) {
      _lastError = _storageService.lastMidtransError;
    }
    if (res != null) {
      final index = _orders.indexWhere((o) => o.id == orderId);
      if (index >= 0) {
        _orders[index] = _orders[index].copyWith(
          paymentQrUrl: res['qrUrl']?.toString(),
          paymentQrString: res['qrString']?.toString(),
          paymentVaNumber: res['vaNumber']?.toString(),
          paymentBillKey: res['billKey']?.toString(),
          paymentBillerCode: res['billerCode']?.toString(),
        );
        notifyListeners();
        await _persist();
      }
    }
    return res;
  }

  /// Mengambil bytes gambar QRIS Midtrans dengan token autentikasi
  Future<Uint8List?> fetchMidtransQrisImageBytes(String orderId) async {
    _lastError = null;
    final bytes = await _storageService.fetchMidtransQrisImageBytes(orderId);
    if (bytes == null) {
      _lastError = _storageService.lastMidtransError;
    }
    return bytes;
  }

  /// Sinkronisasi manual status pembayaran Midtrans (Sync API)
  Future<OrderModel?> syncPaymentStatus(String orderId) async {
    _lastError = null;
    final updated = await _storageService.syncMidtransStatus(orderId);
    if (updated == null) {
      _lastError = _storageService.lastMidtransError;
    }
    if (updated != null) {
      final isPaid =
          updated.status == OrderStatus.processing ||
          updated.status == OrderStatus.shipped ||
          updated.status == OrderStatus.completed ||
          updated.paymentStatus.toLowerCase().contains('lunas');
      final index = _orders.indexWhere((o) => o.id == orderId);
      final OrderModel? local = index >= 0 ? _orders[index] : null;
      final merged = OrderModel(
        id: updated.id,
        shopName: updated.shopName,
        createdAt: updated.createdAt,
        status: updated.status,
        items: updated.items,
        receiver: updated.receiver,
        phone: updated.phone,
        addressLabel: updated.addressLabel ?? local?.addressLabel,
        shippingAddress: updated.shippingAddress,
        courier: updated.courier,
        courierService: updated.courierService,
        trackingNumber: updated.trackingNumber,
        paymentMethod: updated.paymentMethod,
        paymentStatus: updated.paymentStatus,
        paidAt:
            updated.paidAt ?? local?.paidAt ?? (isPaid ? DateTime.now() : null),
        shippedAt: updated.shippedAt ?? local?.shippedAt,
        completedAt: updated.completedAt ?? local?.completedAt,
        paymentExpiresAt: updated.paymentExpiresAt ?? local?.paymentExpiresAt,
        cancellationReason:
            updated.cancellationReason ?? local?.cancellationReason,
        shippingCost: updated.shippingCost,
        serviceFee: updated.serviceFee,
        reviewed: updated.reviewed || (local?.reviewed ?? false),
        paymentQrUrl: updated.paymentQrUrl ?? local?.paymentQrUrl,
        paymentQrString: updated.paymentQrString ?? local?.paymentQrString,
        paymentVaNumber: updated.paymentVaNumber ?? local?.paymentVaNumber,
        paymentBillKey: updated.paymentBillKey ?? local?.paymentBillKey,
        paymentBillerCode:
            updated.paymentBillerCode ?? local?.paymentBillerCode,
        checkoutOrigin: updated.checkoutOrigin ?? local?.checkoutOrigin,
      );
      if (index >= 0) {
        _orders[index] = merged;
      } else {
        _orders.insert(0, merged);
      }
      _sortOrders();
      notifyListeners();
      await _persist();
      return merged;
    }
    return null;
  }
}

final OrderController orderController = OrderController.instance;
