import 'package:flutter/material.dart';
import 'package:petanitech_mobile/utils/client/api_client.dart';
import '../logic/controllers/shopping_cart_controller.dart';
import '../logic/models/cart_item_model.dart';
import 'chat_list_screen.dart';
import 'checkout_screen.dart';
import 'product_screen.dart';

class ShoppingCartScreen extends StatefulWidget {
  const ShoppingCartScreen({super.key});

  static ShoppingCartController get controller =>
      ShoppingCartController.instance;

  static Future<bool> addToCart(Map<String, dynamic> product) {
    return controller.addToCart(product);
  }

  static int get itemCount => controller.itemCount;

  static int get totalQuantity => controller.totalQuantity;

  static List<Map<String, dynamic>> get cartItems =>
      controller.items.map((item) => item.toMap()).toList();

  @override
  State<ShoppingCartScreen> createState() => _ShoppingCartScreenState();
}

class _ShoppingCartScreenState extends State<ShoppingCartScreen> {
  // Warna tema
  final Color primaryGreen = const Color(0xFF396F49);
  final Color lightGreen = const Color(0xFFEAF4EE);
  final Color darkGreen = const Color(0xFF396F49);

  final ShoppingCartController _controller = ShoppingCartController.instance;

  @override
  void initState() {
    super.initState();
    _controller.addListener(_onCartStateChanged);
    _controller.refreshCart();
  }

  @override
  void dispose() {
    _controller.removeListener(_onCartStateChanged);
    super.dispose();
  }

  void _onCartStateChanged() {
    if (mounted) setState(() {});
  }

  // ============================================================
  // AKSI KERANJANG VIA CONTROLLER
  // ============================================================

  void _toggleSelectAll(bool? value) {
    _controller.toggleSelectAll(value);
  }

  Future<void> _updateQuantity(int index, int newQuantity) async {
    final ok = await _controller.updateQuantity(index, newQuantity);
    if (!ok && mounted) {
      final stok = _controller.items[index].stock;
      if (stok != null && stok > 0) {
        _showMessage('Jumlah melebihi sisa stok produk (tersisa $stok).');
      }
    }
  }

  void _deleteItem(int index) {
    _controller.deleteItem(index);
    _showMessage('Produk berhasil dihapus dari keranjang.');
  }

  void _deleteSelected() async {
    if (_controller.selectedCount == 0) {
      _showMessage('Pilih produk yang ingin dihapus.');
      return;
    }

    final success = await _controller.deleteSelected();
    if (success) {
      _showMessage('Produk yang dipilih berhasil dihapus.');
    }
  }

  void _checkout() {
    if (_controller.selectedCount == 0) {
      _showMessage('Pilih produk yang ingin dibeli terlebih dahulu.');
      return;
    }

    final selectedProducts = _controller.getSelectedProductsMap();

    Navigator.push(
      context,
      MaterialPageRoute(
        builder: (_) => CheckoutScreen(items: selectedProducts),
      ),
    ).then((orderCompleted) {
      if (orderCompleted == true) {
        _controller.removeCheckedOutSelected();
      }
    });
  }

  void _openChat() {
    Navigator.push(
      context,
      MaterialPageRoute(builder: (context) => const ChatListScreen()),
    );
  }

  // ============================================================
  // BUILD
  // ============================================================

  @override
  Widget build(BuildContext context) {
    final items = _controller.items;

    return Scaffold(
      backgroundColor: const Color(0xFFFAF9F6),
      body: SafeArea(
        bottom: false,
        child: Column(
          children: [
            _floatingHeader(),
            Expanded(
              child:
                  items.isEmpty
                      ? _emptyCart()
                      : Column(
                        children: [
                          _selectAllSection(),
                          Expanded(
                            child: ListView.builder(
                              padding: const EdgeInsets.fromLTRB(16, 4, 16, 15),
                              physics: const BouncingScrollPhysics(),
                              itemCount: items.length,
                              itemBuilder: (context, index) {
                                return _cartItem(index, items[index]);
                              },
                            ),
                          ),
                        ],
                      ),
            ),
          ],
        ),
      ),
      bottomNavigationBar: items.isEmpty ? null : _bottomCheckout(),
    );
  }

  // ============================================================
  // APP BAR
  // ============================================================

  Widget _floatingHeader() {
    return Padding(
      padding: const EdgeInsets.fromLTRB(16, 12, 16, 6),
      child: Row(
        children: [
          Material(
            color: Colors.white,
            shape: const CircleBorder(
              side: BorderSide(color: Color(0xFFDDE8E0)),
            ),
            child: InkWell(
              onTap: () => Navigator.pop(context),
              customBorder: const CircleBorder(),
              child: const SizedBox(
                width: 42,
                height: 42,
                child: Icon(
                  Icons.arrow_back_ios_new_rounded,
                  color: Color(0xFF183326),
                  size: 18,
                ),
              ),
            ),
          ),
          const SizedBox(width: 12),
          const Expanded(
            child: Text(
              'Keranjang',
              style: TextStyle(
                color: Color(0xFF183326),
                fontSize: 20,
                fontWeight: FontWeight.w800,
              ),
            ),
          ),
          Stack(
            clipBehavior: Clip.none,
            children: [
              Material(
                color: Colors.white,
                shape: const CircleBorder(
                  side: BorderSide(color: Color(0xFFDDE8E0)),
                ),
                child: InkWell(
                  onTap: _openChat,
                  customBorder: const CircleBorder(),
                  child: const SizedBox(
                    width: 42,
                    height: 42,
                    child: Icon(
                      Icons.chat_bubble_outline_rounded,
                      color: Color(0xFF396F49),
                      size: 20,
                    ),
                  ),
                ),
              ),
              if (ChatListScreen.unreadCount > 0)
                Positioned(
                  right: -3,
                  top: -3,
                  child: Container(
                    padding: const EdgeInsets.all(3),
                    constraints: const BoxConstraints(
                      minWidth: 18,
                      minHeight: 18,
                    ),
                    decoration: BoxDecoration(
                      color: const Color(0xFFDC2626),
                      shape: BoxShape.circle,
                      border: Border.all(color: Colors.white, width: 1.5),
                    ),
                    alignment: Alignment.center,
                    child: Text(
                      ChatListScreen.unreadCount > 99
                          ? '99+'
                          : '${ChatListScreen.unreadCount}',
                      style: const TextStyle(
                        color: Colors.white,
                        fontSize: 9,
                        fontWeight: FontWeight.bold,
                      ),
                    ),
                  ),
                ),
            ],
          ),
        ],
      ),
    );
  }

  // ============================================================
  // PILIH SEMUA
  // ============================================================

  Widget _selectAllSection() {
    return Container(
      margin: const EdgeInsets.fromLTRB(16, 10, 16, 8),
      padding: const EdgeInsets.symmetric(horizontal: 14, vertical: 8),
      decoration: BoxDecoration(
        color: Colors.white,
        borderRadius: BorderRadius.circular(22),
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
          Checkbox(
            value: _controller.isAllSelected,
            onChanged: _toggleSelectAll,
            activeColor: const Color(0xFF396F49),
            shape: RoundedRectangleBorder(
              borderRadius: BorderRadius.circular(6),
            ),
          ),
          const Text(
            'Pilih Semua',
            style: TextStyle(
              fontSize: 13.5,
              fontWeight: FontWeight.w700,
              color: Color(0xFF183326),
            ),
          ),
          const Spacer(),
          TextButton.icon(
            onPressed: _controller.selectedCount == 0 ? null : _deleteSelected,
            icon: const Icon(Icons.delete_outline_rounded, size: 18),
            label: const Text(
              'Hapus',
              style: TextStyle(fontSize: 12, fontWeight: FontWeight.w700),
            ),
            style: TextButton.styleFrom(
              foregroundColor: const Color(0xFFC93B3B),
              backgroundColor:
                  _controller.selectedCount == 0
                      ? Colors.transparent
                      : const Color(0xFFFDECEC),
              shape: RoundedRectangleBorder(
                borderRadius: BorderRadius.circular(999),
              ),
            ),
          ),
        ],
      ),
    );
  }

  // ============================================================
  // ITEM PRODUK
  // ============================================================

  Widget _cartItem(int index, CartItemModel item) {
    return Dismissible(
      key: ValueKey('${item.name}-${item.variant ?? ''}-$index'),
      direction: DismissDirection.endToStart,
      onDismissed: (_) => _deleteItem(index),
      background: Container(color: Colors.transparent),
      secondaryBackground: Container(
        margin: const EdgeInsets.only(bottom: 10),
        padding: const EdgeInsets.only(right: 22),
        alignment: Alignment.centerRight,
        decoration: BoxDecoration(
          color: Colors.redAccent.shade100,
        borderRadius: BorderRadius.circular(22),
        ),
        child: const Icon(
          Icons.delete_outline_rounded,
          color: Colors.white,
          size: 28,
        ),
      ),
      child: Container(
        margin: const EdgeInsets.only(bottom: 12),
        padding: const EdgeInsets.all(14),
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
          crossAxisAlignment: CrossAxisAlignment.center,
          children: [
            Checkbox(
              value: item.isSelected,
              onChanged:
                  (value) => _controller.toggleItemSelection(index, value),
              activeColor: const Color(0xFF396F49),
              shape: RoundedRectangleBorder(
                borderRadius: BorderRadius.circular(6),
              ),
            ),
            Expanded(
              child: InkWell(
                borderRadius: BorderRadius.circular(15),
                onTap: () {
                  Navigator.push(
                    context,
                    MaterialPageRoute(
                      builder:
                          (_) => ProductScreen(
                            product: {
                              'name': item.name,
                              'category': item.category,
                              'price': item.price,
                              'icon': item.icon,
                              'shopName': item.shopName,
                              'variant': item.variant,
                              'image': item.image,
                            },
                          ),
                    ),
                  );
                },
                child: Row(
                  crossAxisAlignment: CrossAxisAlignment.center,
                  children: [
                    Container(
                      width: 76,
                      height: 76,
                      decoration: BoxDecoration(
                        color: lightGreen,
                        borderRadius: BorderRadius.circular(15),
                      ),
                      clipBehavior: Clip.antiAlias,
                      child:
                          (item.image != null && item.image!.isNotEmpty)
                              ? Image.network(
                                ApiClient.getAsset(item.image!),
                                fit: BoxFit.cover,
                                width: 76,
                                height: 76,
                                errorBuilder:
                                    (_, __, ___) => Icon(
                                      item.icon,
                                      color: darkGreen,
                                      size: 40,
                                    ),
                              )
                              : Icon(item.icon, color: darkGreen, size: 40),
                    ),
                    const SizedBox(width: 11),
                    Expanded(
                      child: Column(
                        crossAxisAlignment: CrossAxisAlignment.start,
                        children: [
                          Text(
                            item.category.toUpperCase(),
                            style: TextStyle(
                              color: darkGreen,
                              fontSize: 9,
                              fontWeight: FontWeight.w800,
                              letterSpacing: .4,
                            ),
                          ),
                          const SizedBox(height: 4),
                          Text(
                            item.name,
                            maxLines: 2,
                            overflow: TextOverflow.ellipsis,
                            style: const TextStyle(
                              fontSize: 14,
                              fontWeight: FontWeight.w800,
                              height: 1.2,
                            ),
                          ),
                          if (item.variant != null &&
                              item.variant!.isNotEmpty) ...[
                            const SizedBox(height: 4),
                            Container(
                              padding: const EdgeInsets.symmetric(
                                horizontal: 7,
                                vertical: 2,
                              ),
                              decoration: BoxDecoration(
                                color: const Color(0xFFF1F4EE),
                                borderRadius: BorderRadius.circular(6),
                                border: Border.all(
                                  color: const Color(0xFFDFE4DA),
                                ),
                              ),
                              child: Text(
                                'Varian: ${item.variant}',
                                style: TextStyle(
                                  fontSize: 10,
                                  fontWeight: FontWeight.w700,
                                  color: darkGreen,
                                ),
                              ),
                            ),
                          ],
                          const SizedBox(height: 6),
                          Text(
                            'Rp ${_formatPrice(item.price)}',
                            style: TextStyle(
                              color: darkGreen,
                              fontSize: 15,
                              fontWeight: FontWeight.w900,
                            ),
                          ),
                          const SizedBox(height: 6),
                          Row(
                            children: [
                              Text(
                                'Jumlah',
                                style: TextStyle(
                                  color: Colors.grey.shade600,
                                  fontSize: 10,
                                  fontWeight: FontWeight.w600,
                                ),
                              ),
                              const SizedBox(width: 8),
                              Container(
                                decoration: BoxDecoration(
                                  color: const Color(0xFFFAF9F6),
                                  border: Border.all(
                                    color: const Color(0xFFDDE8E0),
                                  ),
                                  borderRadius: BorderRadius.circular(12),
                                ),
                                child: Row(
                                  mainAxisSize: MainAxisSize.min,
                                  children: [
                                    InkWell(
                                      onTap:
                                          item.quantity > 1
                                              ? () => _updateQuantity(
                                                index,
                                                item.quantity - 1,
                                              )
                                              : null,
                                      borderRadius:
                                          const BorderRadius.horizontal(
                                            left: Radius.circular(7),
                                          ),
                                      child: Container(
                                        width: 28,
                                        height: 26,
                                        alignment: Alignment.center,
                                        color:
                                            item.quantity > 1
                                                ? Colors.transparent
                                                : Colors.grey.shade100,
                                        child: Icon(
                                          Icons.remove_rounded,
                                          size: 14,
                                          color:
                                              item.quantity > 1
                                                  ? Colors.black87
                                                  : Colors.grey.shade400,
                                        ),
                                      ),
                                    ),
                                    Container(
                                      constraints: const BoxConstraints(
                                        minWidth: 30,
                                      ),
                                      height: 26,
                                      padding: const EdgeInsets.symmetric(
                                        horizontal: 6,
                                      ),
                                      alignment: Alignment.center,
                                      decoration: const BoxDecoration(
                                        border: Border.symmetric(
                                          vertical: BorderSide(
                                            color: Color(0xFFDEE2DB),
                                          ),
                                        ),
                                      ),
                                      child: Text(
                                        '${item.quantity}',
                                        style: const TextStyle(
                                          fontSize: 11.5,
                                          fontWeight: FontWeight.w800,
                                          color: Colors.black87,
                                        ),
                                      ),
                                    ),
                                    InkWell(
                                      onTap:
                                          () => _updateQuantity(
                                            index,
                                            item.quantity + 1,
                                          ),
                                      borderRadius:
                                          const BorderRadius.horizontal(
                                            right: Radius.circular(7),
                                          ),
                                      child: Container(
                                        width: 28,
                                        height: 26,
                                        alignment: Alignment.center,
                                        child: const Icon(
                                          Icons.add_rounded,
                                          size: 14,
                                          color: Colors.black87,
                                        ),
                                      ),
                                    ),
                                  ],
                                ),
                              ),
                            ],
                          ),
                        ],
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
  }

  // ============================================================
  // EMPTY CART
  // ============================================================

  Widget _emptyCart() {
    return Center(
      child: Padding(
        padding: const EdgeInsets.symmetric(horizontal: 24),
        child: Container(
          padding: const EdgeInsets.symmetric(horizontal: 24, vertical: 32),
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
            mainAxisSize: MainAxisSize.min,
            children: [
              Container(
                width: 84,
                height: 84,
                decoration: const BoxDecoration(
                  color: Color(0xFFEAF4EE),
                  shape: BoxShape.circle,
                ),
                child: const Icon(
                  Icons.shopping_cart_outlined,
                  size: 40,
                  color: Color(0xFF396F49),
                ),
              ),
              const SizedBox(height: 18),
              const Text(
                'Keranjang masih kosong',
                textAlign: TextAlign.center,
                style: TextStyle(
                  fontSize: 17,
                  fontWeight: FontWeight.w800,
                  color: Color(0xFF183326),
                ),
              ),
              const SizedBox(height: 8),
              const Text(
                'Produk yang kamu tambahkan ke keranjang akan muncul di sini.',
                textAlign: TextAlign.center,
                style: TextStyle(
                  color: Color(0xFF64746A),
                  fontSize: 12.5,
                  height: 1.5,
                ),
              ),
              const SizedBox(height: 22),
              ElevatedButton.icon(
                onPressed: () => Navigator.pop(context),
                icon: const Icon(Icons.shopping_bag_outlined, size: 18),
                label: const Text(
                  'Mulai Belanja',
                  style: TextStyle(fontWeight: FontWeight.w700),
                ),
                style: ElevatedButton.styleFrom(
                  backgroundColor: const Color(0xFF396F49),
                  foregroundColor: Colors.white,
                  elevation: 0,
                  padding: const EdgeInsets.symmetric(
                    horizontal: 24,
                    vertical: 13,
                  ),
                  shape: const StadiumBorder(),
                ),
              ),
            ],
          ),
        ),
      ),
    );
  }

  // ============================================================
  // BOTTOM CHECKOUT
  // ============================================================

  Widget _bottomCheckout() {
    return SafeArea(
      top: false,
      child: Container(
        margin: const EdgeInsets.fromLTRB(12, 0, 12, 10),
        padding: const EdgeInsets.fromLTRB(18, 14, 14, 14),
        decoration: BoxDecoration(
          color: Colors.white,
          borderRadius: BorderRadius.circular(22),
          border: Border.all(color: const Color(0xFFE8EFEA)),
          boxShadow: [
            BoxShadow(
              color: Colors.black.withValues(alpha: 0.06),
              blurRadius: 14,
              offset: const Offset(0, -2),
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
                  Text(
                    '${_controller.selectedCount} produk dipilih',
                    style: const TextStyle(
                      color: Color(0xFF64746A),
                      fontSize: 11.5,
                      fontWeight: FontWeight.w600,
                    ),
                  ),
                  const SizedBox(height: 3),
                  Text(
                    'Rp ${_formatPrice(_controller.selectedTotal)}',
                    style: const TextStyle(
                      color: Color(0xFF183326),
                      fontSize: 18,
                      fontWeight: FontWeight.w800,
                    ),
                  ),
                ],
              ),
            ),
            const SizedBox(width: 12),
            SizedBox(
              height: 50,
              child: ElevatedButton(
                onPressed: _controller.selectedCount == 0 ? null : _checkout,
                style: ElevatedButton.styleFrom(
                  backgroundColor: primaryGreen,
                  disabledBackgroundColor: Colors.grey.shade300,
                  foregroundColor: Colors.white,
                  disabledForegroundColor: Colors.grey.shade500,
                  elevation: 3,
                  padding: const EdgeInsets.symmetric(horizontal: 20),
                  shape: const StadiumBorder(),
                ),
                child: Row(
                  children: [
                    const Icon(Icons.shopping_bag_rounded, size: 18),
                    const SizedBox(width: 7),
                    Text(
                      _controller.selectedCount == 0
                          ? 'Checkout'
                          : 'Checkout (${_controller.selectedCount})',
                      style: const TextStyle(
                        fontSize: 12,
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
  }

  void _showMessage(String message) {
    ScaffoldMessenger.of(context)
      ..hideCurrentSnackBar()
      ..showSnackBar(
        SnackBar(
          content: Text(message),
          behavior: SnackBarBehavior.floating,
          margin: const EdgeInsets.fromLTRB(16, 0, 16, 85),
          shape: RoundedRectangleBorder(
            borderRadius: BorderRadius.circular(12),
          ),
        ),
      );
  }

  String _formatPrice(int price) {
    return price.toString().replaceAllMapped(
      RegExp(r'(\d)(?=(\d{3})+(?!\d))'),
      (match) => '${match[1]}.',
    );
  }
}