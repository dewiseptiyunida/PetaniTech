import 'package:flutter/foundation.dart';
import '../models/cart_item_model.dart';
import '../services/cart_storage_service.dart';

class ShoppingCartController extends ChangeNotifier {
  // Singleton instance agar state keranjang sinkron di semua halaman.
  static final ShoppingCartController instance = ShoppingCartController._();

  final CartStorageService _storageService = CartStorageService();
  final List<CartItemModel> _items = [];
  bool _isLoaded = false;
  Future<void>? _loadFuture;
  Future<void> _persistChain = Future<void>.value();
  int _mutationVersion = 0;

  ShoppingCartController._() {
    loadFromStorage();
  }

  factory ShoppingCartController() => instance;

  // Daftar produk dalam keranjang.
  List<CartItemModel> get items => List.unmodifiable(_items);

  // Status apakah data telah dimuat dari penyimpanan lokal.
  bool get isLoaded => _isLoaded;

  // Jumlah jenis produk.
  int get itemCount => _items.length;

  // Jumlah seluruh kuantitas barang.
  int get totalQuantity {
    return _items.fold(0, (total, item) => total + item.quantity);
  }

  // Jumlah jenis produk yang dipilih.
  int get selectedCount {
    return _items.where((item) => item.isSelected).length;
  }

  // Status apakah semua produk terpilih.
  bool get isAllSelected {
    return _items.isNotEmpty && _items.every((item) => item.isSelected);
  }

  // Total harga seluruh produk yang dipilih.
  int get selectedTotal {
    return _items.fold(
      0,
      (total, item) => total + (item.isSelected ? item.subtotal : 0),
    );
  }

  /// Memuat data keranjang dari local persistence (SharedPreferences) lalu sinkron ke backend.
  Future<void> loadFromStorage() {
    if (_isLoaded) return Future<void>.value();
    if (_loadFuture != null) return _loadFuture!;

    _loadFuture = _loadCartSafely();
    return _loadFuture!;
  }

  /// Menyegarkan keranjang dari backend PostgreSQL agar selalu sinkron lintas sesi/port.
  Future<void> refreshCart() async {
    await loadFromStorage();
    final versionAtStart = _mutationVersion;
    try {
      final result = await _storageService.fetchCartFromBackend();
      if (result.success && _mutationVersion == versionAtStart) {
        _items
          ..clear()
          ..addAll(result.items);
        await _storageService.saveCart(_items);
        notifyListeners();
      }
    } catch (error) {
      debugPrint('[ShoppingCartController] Gagal refresh keranjang: $error');
    }
  }

  Future<void> _loadCartSafely() async {
    final versionAtStart = _mutationVersion;
    try {
      // 1. Muat cache lokal dulu agar cepat tampil di UI
      final loadedLocal = await _storageService.loadCart();
      if (_mutationVersion == versionAtStart && loadedLocal.isNotEmpty) {
        _items
          ..clear()
          ..addAll(loadedLocal);
        notifyListeners();
      }

      // 2. Sinkronkan dengan database PostgreSQL via backend Go
      final backendResult = await _storageService.fetchCartFromBackend();
      if (_mutationVersion != versionAtStart) {
        // Pengguna sudah menambah/mengubah keranjang saat loading berlangsung
        return;
      }

      if (backendResult.success) {
        if (backendResult.items.isNotEmpty) {
          _items
            ..clear()
            ..addAll(backendResult.items);
          await _storageService.saveCart(_items);
        } else if (loadedLocal.isNotEmpty) {
          // Migrasi cache lokal yang sudah ada ke backend bila backend masih kosong
          await _storageService.syncCartToBackend(loadedLocal);
        }
      }
    } catch (error, stackTrace) {
      debugPrint('[ShoppingCartController] Gagal memuat keranjang: $error');
      debugPrintStack(stackTrace: stackTrace);
    } finally {
      _isLoaded = true;
      _loadFuture = null;
      notifyListeners();
    }
  }

  /// Menyimpan status saat ini secara berurutan ke SharedPreferences & backend PostgreSQL.
  Future<void> _persist() {
    final snapshot = _items.map((item) => item.copy()).toList();
    _persistChain = _persistChain.then((_) async {
      await _storageService.saveCart(snapshot);
      await _storageService.syncCartToBackend(snapshot);
    }).catchError((error) {
      debugPrint('[ShoppingCartController] Gagal menyimpan keranjang: $error');
    });
    return _persistChain;
  }

  // Menambahkan produk ke keranjang (mengembalikan false jika melebihi sisa stok).
  Future<bool> addToCart(Map<String, dynamic> product) async {
    await loadFromStorage();
    _mutationVersion++;

    final name = product['name']?.toString() ?? 'Nama Produk';
    final variant = product['variant']?.toString();
    final qty = (product['quantity'] as num?)?.toInt() ?? 1;
    final maxStock = (product['stock'] as num?)?.toInt();
    final index = _items.indexWhere(
      (item) => item.name == name && item.variant == variant,
    );

    if (index != -1) {
      final effectiveStock = (maxStock != null && maxStock > 0)
          ? maxStock
          : _items[index].stock;
      final nextQty = _items[index].quantity + qty;
      if (effectiveStock != null && effectiveStock > 0 && nextQty > effectiveStock) {
        _items[index].quantity = effectiveStock;
        notifyListeners();
        await _persist();
        return false;
      }
      _items[index].quantity = nextQty;
    } else {
      if (maxStock != null && maxStock > 0 && qty > maxStock) {
        final capped = Map<String, dynamic>.from(product)..['quantity'] = maxStock;
        _items.add(CartItemModel.fromProduct(capped));
        notifyListeners();
        await _persist();
        return false;
      }
      _items.add(CartItemModel.fromProduct(product));
    }

    notifyListeners();
    await _persist();
    return true;
  }

  // Memilih atau membatalkan pilihan satu produk.
  Future<void> toggleItemSelection(int index, bool? value) async {
    await loadFromStorage();
    if (!_isValidIndex(index)) return;
    _mutationVersion++;
    _items[index].isSelected = value ?? false;
    notifyListeners();
    await _persist();
  }

  // Memilih atau membatalkan pilihan semua produk.
  Future<void> toggleSelectAll(bool? value) async {
    await loadFromStorage();
    _mutationVersion++;
    final selected = value ?? false;
    for (final item in _items) {
      item.isSelected = selected;
    }
    notifyListeners();
    await _persist();
  }

  // Mengubah jumlah produk (mengembalikan false jika melebihi sisa stok).
  Future<bool> updateQuantity(int index, int newQuantity) async {
    await loadFromStorage();
    if (!_isValidIndex(index) || newQuantity < 1) return false;
    final itemStock = _items[index].stock;
    if (itemStock != null && itemStock > 0 && newQuantity > itemStock) {
      return false;
    }
    _mutationVersion++;
    _items[index].quantity = newQuantity;
    notifyListeners();
    await _persist();
    return true;
  }

  // Menghapus satu produk.
  Future<void> deleteItem(int index) async {
    await loadFromStorage();
    if (!_isValidIndex(index)) return;
    _mutationVersion++;
    _items.removeAt(index);
    notifyListeners();
    await _persist();
  }

  // Menghapus seluruh produk yang dipilih.
  Future<bool> deleteSelected() async {
    await loadFromStorage();
    if (selectedCount == 0) return false;
    _mutationVersion++;
    _items.removeWhere((item) => item.isSelected);
    notifyListeners();
    await _persist();
    return true;
  }

  // Mengambil salinan produk yang dipilih untuk checkout.
  List<CartItemModel> getSelectedItems() {
    return _items
        .where((item) => item.isSelected)
        .map((item) => item.copy())
        .toList();
  }

  // Mengambil salinan produk terpilih dalam format Map untuk checkout.
  List<Map<String, dynamic>> getSelectedProductsMap() {
    return _items
        .where((item) => item.isSelected)
        .map((item) => item.toMap())
        .toList();
  }

  // Menghapus produk yang telah berhasil di-checkout.
  Future<void> removeCheckedOutSelected() async {
    await loadFromStorage();
    _mutationVersion++;
    _items.removeWhere((item) => item.isSelected);
    notifyListeners();
    await _persist();
  }

  // Menghapus produk berdasarkan daftar nama produk.
  Future<void> removeCheckedOutItems(List<String> productNames) async {
    await loadFromStorage();
    _mutationVersion++;
    _items.removeWhere((item) => productNames.contains(item.name));
    notifyListeners();
    await _persist();
  }

  // Menghapus produk spesifik berdasarkan kombinasi nama dan varian produk.
  Future<void> removeCheckedOutItemsWithVariants(
    List<Map<String, String?>> itemsToRemove,
  ) async {
    await loadFromStorage();
    _mutationVersion++;
    for (final target in itemsToRemove) {
      _items.removeWhere(
        (item) =>
            item.name == target['name'] && item.variant == target['variant'],
      );
    }
    notifyListeners();
    await _persist();
  }

  // Reset/kosongkan keranjang.
  Future<void> clear() async {
    await loadFromStorage();
    _mutationVersion++;
    _items.clear();
    notifyListeners();
    _persistChain = _persistChain.then((_) async {
      await _storageService.clearCart();
      await _storageService.clearCartBackend();
    }).catchError((error) {
      debugPrint('[ShoppingCartController] Gagal mengosongkan keranjang: $error');
    });
    await _persistChain;
  }

  bool _isValidIndex(int index) {
    return index >= 0 && index < _items.length;
  }
}
