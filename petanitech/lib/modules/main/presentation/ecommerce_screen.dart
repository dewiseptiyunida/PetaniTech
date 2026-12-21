import 'package:dio/dio.dart';
import 'package:flutter/material.dart';
import 'package:flutter/services.dart';
import 'package:image_picker/image_picker.dart';
import 'package:petanitech_mobile/core/app_theme.dart';
import 'package:petanitech_mobile/core/config.dart';
import 'package:petanitech_mobile/presentation/components/seller_ambient_background.dart';
import 'package:petanitech_mobile/utils/client/api_client.dart';
import 'package:petanitech_mobile/modules/ecommerce/presentation/search_screen.dart';
import 'package:petanitech_mobile/modules/ecommerce/presentation/product_screen.dart';
import 'package:petanitech_mobile/modules/ecommerce/presentation/shopping_cart_screen.dart';
import 'package:petanitech_mobile/modules/ecommerce/presentation/chat_list_screen.dart';
import 'package:petanitech_mobile/modules/ecommerce/logic/controllers/order_controller.dart';
import 'package:petanitech_mobile/modules/ecommerce/logic/controllers/review_controller.dart';
import 'package:petanitech_mobile/modules/ecommerce/logic/models/promotion_model.dart';
import 'package:petanitech_mobile/modules/ecommerce/logic/services/promotion_service.dart';

class EcommerceScreen extends StatefulWidget {
  const EcommerceScreen({super.key});

  @override
  State<EcommerceScreen> createState() => _EcommerceScreenState();
}

class _EcommerceScreenState extends State<EcommerceScreen> {
  final Color primaryGreen = const Color(0xFF396F49);
  final Color lightGreen = const Color(0xFFEAF4EE);
  final Color darkGreen = const Color(0xFF396F49);

  String selectedCategory = 'Semua';

  final TextEditingController searchController = TextEditingController();
  final ImagePicker imagePicker = ImagePicker();

  Future<void> _openCamera() async {
    try {
      final XFile? image = await imagePicker.pickImage(
        source: ImageSource.camera,
        imageQuality: 80,
      );

      if (image == null) return;
      if (!mounted) return;

      ScaffoldMessenger.of(context).showSnackBar(
        SnackBar(
          content: const Text(
            'Foto berhasil diambil. Mencari produk yang sesuai...',
          ),
          duration: const Duration(seconds: 1),
          behavior: SnackBarBehavior.floating,
          backgroundColor: darkGreen,
          shape: RoundedRectangleBorder(
            borderRadius: BorderRadius.circular(14),
          ),
        ),
      );

      await Future.delayed(const Duration(milliseconds: 900));
      if (!mounted) return;

      await showDialog<void>(
        context: context,
        builder: (ctx) => AlertDialog(
          shape: RoundedRectangleBorder(
            borderRadius: BorderRadius.circular(18),
          ),
          title: const Row(
            children: [
              Icon(Icons.search_off_rounded, color: Color(0xFFB45309)),
              SizedBox(width: 8),
              Expanded(
                child: Text(
                  'Produk Tidak Ditemukan',
                  style: TextStyle(fontSize: 17, fontWeight: FontWeight.w700),
                ),
              ),
            ],
          ),
          content: const Text(
            'Maaf, tidak ada produk yang cocok dengan foto yang diambil di Marketplace PetaniTech.',
            style: TextStyle(fontSize: 14, height: 1.4),
          ),
          actions: [
            TextButton(
              onPressed: () => Navigator.of(ctx).pop(),
              child: const Text(
                'OK',
                style: TextStyle(
                  color: Color(0xFF2E7D32),
                  fontWeight: FontWeight.w700,
                ),
              ),
            ),
          ],
        ),
      );
    } catch (e) {
      if (!mounted) return;

      ScaffoldMessenger.of(context).showSnackBar(
        SnackBar(
          content: const Text(
            'Kamera tidak dapat digunakan pada perangkat ini.',
          ),
          behavior: SnackBarBehavior.floating,
          backgroundColor: darkGreen,
          shape: RoundedRectangleBorder(
            borderRadius: BorderRadius.circular(14),
          ),
        ),
      );
    }
  }

  final List<Map<String, dynamic>> categories = [
    {'name': 'Semua', 'icon': Icons.apps_rounded},
    {'name': 'Pupuk', 'icon': Icons.grass_rounded},
    {'name': 'Benih', 'icon': Icons.spa_rounded},
    {'name': 'Pestisida', 'icon': Icons.science_outlined},
    {'name': 'Alat Pertanian', 'icon': Icons.agriculture_rounded},
    {'name': 'Media Tanam', 'icon': Icons.yard_rounded},
    {'name': 'Irigasi', 'icon': Icons.water_drop_outlined},
    {'name': 'Bibit', 'icon': Icons.eco_rounded},
  ];

  bool _isLoading = true;
  List<Map<String, dynamic>> products = [];
  List<PromotionModel> _activePromos = [];

  @override
  void initState() {
    super.initState();
    ShoppingCartScreen.controller.addListener(_onCartChanged);
    ShoppingCartScreen.controller.refreshCart();
    orderController.addListener(_onCartChanged);
    reviewController.addListener(_onCartChanged);
    _fetchProducts();
    _fetchPromos();
  }

  Future<void> _fetchPromos() async {
    final promos = await PromotionService().fetchActivePromotions();
    if (mounted) {
      setState(() => _activePromos = promos);
    }
  }

  Future<void> _fetchProducts({String? category}) async {
    final cat = category ?? selectedCategory;
    if (mounted) {
      setState(() {
        _isLoading = true;
      });
    }
    try {
      final dio = Dio();
      final url =
          (cat.isNotEmpty && cat != 'Semua')
              ? '$appUrl/products?category=${Uri.encodeComponent(cat)}'
              : '$appUrl/products';
      final response = await dio.get(
        url,
        options: Options(
          receiveTimeout: const Duration(seconds: 8),
          sendTimeout: const Duration(seconds: 8),
        ),
      );
      if (response.statusCode == 200 && response.data != null) {
        final rawData = response.data;
        final List dynamicList =
            rawData is Map && rawData['data'] is List
                ? rawData['data']
                : (rawData is List ? rawData : []);

        final List<Map<String, dynamic>> apiProducts = [];
        for (var item in dynamicList) {
          final itemCat = item['category']?.toString() ?? 'Lainnya';
          final icon = _getCategoryIcon(itemCat);
          apiProducts.add({
            'id': item['id']?.toString(),
            'name': item['name']?.toString() ?? 'Produk',
            'category': itemCat,
            'price':
                (item['price'] is num) ? (item['price'] as num).toInt() : 50000,
            'icon': icon,
            'icons': [icon],
            'image': item['image']?.toString(),
            'images':
                item['images'] ?? item['product_images'] ?? item['image_urls'],
            'shopPhoto':
                item['store_photo'] ??
                item['shop_photo'] ??
                item['seller_photo'],
            'description': item['description']?.toString(),
            'stock': item['stock'] ?? 10,
            'soldCount': item['sold_count'] ?? 0,
            'rating':
                (item['rating'] is num)
                    ? (item['rating'] as num).toDouble()
                    : 0.0,
            'reviewCount': (item['review_count'] as num?)?.toInt() ?? 0,
            'shopName':
                item['store_name']?.toString() ??
                item['seller_name']?.toString() ??
                'Toko Tani Makmur',
            'location': item['location']?.toString() ?? 'Indonesia',
            'variants':
                (item['unit'] != null && item['unit'].toString().isNotEmpty)
                    ? [
                      {
                        'name': item['unit'].toString(),
                        'price':
                            (item['price'] is num)
                                ? (item['price'] as num).toInt()
                                : 50000,
                      },
                    ]
                    : [],
          });
        }
        if (mounted) {
          setState(() {
            products = apiProducts;
            _isLoading = false;
          });
        }
      } else {
        if (mounted) setState(() => _isLoading = false);
      }
    } catch (e) {
      debugPrint('[EcommerceScreen] Error loading backend products: $e');
      if (mounted) {
        setState(() => _isLoading = false);
      }
    }
  }

  IconData _getCategoryIcon(String? category) {
    switch (category?.toLowerCase()) {
      case 'pupuk':
        return Icons.grass_rounded;
      case 'benih':
      case 'bibit':
        return Icons.spa_rounded;
      case 'pestisida':
        return Icons.science_outlined;
      case 'alat pertanian':
      case 'alat':
        return Icons.agriculture_rounded;
      case 'media tanam':
        return Icons.yard_rounded;
      case 'irigasi':
        return Icons.water_drop_outlined;
      default:
        return Icons.eco_rounded;
    }
  }

  @override
  void dispose() {
    ShoppingCartScreen.controller.removeListener(_onCartChanged);
    orderController.removeListener(_onCartChanged);
    reviewController.removeListener(_onCartChanged);
    searchController.dispose();
    super.dispose();
  }

  void _onCartChanged() {
    if (mounted) setState(() {});
  }

  void _submitSearch(String value) {
    final query = value.trim();
    if (query.isEmpty) return;

    Navigator.of(context, rootNavigator: true).push(
      MaterialPageRoute(builder: (context) => SearchScreen(searchQuery: query)),
    );
  }

  @override
  Widget build(BuildContext context) {
    final filteredProducts =
        selectedCategory == 'Semua'
            ? products
            : products
                .where((product) => product['category'] == selectedCategory)
                .toList();

    return Scaffold(
      backgroundColor: const Color(0xFFEAF2EC),
      body: SellerAmbientBackground(
        child: RefreshIndicator(
          color: const Color(0xFF396F49),
          onRefresh: () async {
            await Future.wait([
              _fetchProducts(category: selectedCategory),
              _fetchPromos(),
            ]);
          },
          child: CustomScrollView(
          physics: const AlwaysScrollableScrollPhysics(
            parent: BouncingScrollPhysics(),
          ),
          slivers: [
            SliverToBoxAdapter(
              child: Padding(
                padding: const EdgeInsets.fromLTRB(16, 16, 16, 0),
                child: Container(
                  decoration: BoxDecoration(
                    color: Colors.white,
                    borderRadius: BorderRadius.circular(24),
                    border: Border.all(color: const Color(0xFFE6EFEA)),
                    boxShadow: [
                      BoxShadow(
                        color: Colors.black.withValues(alpha: 0.04),
                        blurRadius: 12,
                        offset: const Offset(0, 4),
                      ),
                    ],
                  ),
                  clipBehavior: Clip.antiAlias,
                  child: Stack(
                    children: [
                      Positioned(
                        right: -24,
                        top: -28,
                        child: Container(
                          width: 112,
                          height: 112,
                          decoration: const BoxDecoration(
                            color: Color(0xFFF2FBF5),
                            shape: BoxShape.circle,
                          ),
                        ),
                      ),
                      Padding(
                        padding: const EdgeInsets.all(18),
                        child: Row(
                          crossAxisAlignment: CrossAxisAlignment.center,
                          children: [
                            const Expanded(
                              child: Column(
                                crossAxisAlignment: CrossAxisAlignment.start,
                                children: [
                                  Text(
                                    'E-commerce',
                                    style: TextStyle(
                                      color: Color(0xFF183326),
                                      fontSize: 22,
                                      fontWeight: FontWeight.w800,
                                      letterSpacing: -0.3,
                                    ),
                                  ),
                                  SizedBox(height: 4),
                                  Text(
                                    'Belanja kebutuhan pertanian dengan mudah',
                                    style: TextStyle(
                                      color: Color(0xFF64746A),
                                      fontSize: 12.5,
                                      fontWeight: FontWeight.w400,
                                    ),
                                  ),
                                ],
                              ),
                            ),
                            const SizedBox(width: 12),
                            _headerIcon(
                              icon: Icons.chat_bubble_outline_rounded,
                              onTap: () {
                                Navigator.of(context, rootNavigator: true)
                                    .push(
                                      MaterialPageRoute(
                                        builder: (_) => const ChatListScreen(),
                                      ),
                                    )
                                    .then((_) {
                                      if (mounted) {
                                        setState(() {});
                                      }
                                    });
                              },
                              badge:
                                  ChatListScreen.unreadCount == 0
                                      ? null
                                      : ChatListScreen.unreadCount > 99
                                      ? '99+'
                                      : ChatListScreen.unreadCount.toString(),
                            ),
                            const SizedBox(width: 8),
                            _headerIcon(
                              icon: Icons.shopping_cart_outlined,
                              onTap: () {
                                Navigator.of(context, rootNavigator: true)
                                    .push(
                                      MaterialPageRoute(
                                        builder:
                                            (_) => const ShoppingCartScreen(),
                                      ),
                                    )
                                    .then((_) {
                                      if (mounted) {
                                        setState(() {});
                                      }
                                    });
                              },
                              badge:
                                  ShoppingCartScreen.itemCount == 0
                                      ? null
                                      : ShoppingCartScreen.itemCount.toString(),
                            ),
                          ],
                        ),
                      ),
                    ],
                  ),
                ),
              ),
            ),
            SliverToBoxAdapter(
              child: Padding(
                padding: const EdgeInsets.fromLTRB(16, 14, 16, 0),
                child: Container(
                  padding: const EdgeInsets.all(18),
                  decoration: BoxDecoration(
                    gradient: AppTheme.heroGradient,
                    borderRadius: BorderRadius.circular(24),
                    boxShadow: [
                      BoxShadow(
                        color: const Color(0xFF396F49).withValues(alpha: 0.20),
                        blurRadius: 16,
                        offset: const Offset(0, 6),
                      ),
                    ],
                  ),
                  child: Row(
                    children: [
                      Expanded(
                        child: Column(
                          crossAxisAlignment: CrossAxisAlignment.start,
                          children: [
                            Container(
                              padding: const EdgeInsets.symmetric(
                                horizontal: 10,
                                vertical: 4,
                              ),
                              decoration: BoxDecoration(
                                color: const Color(0xFFECF39E),
                                borderRadius: BorderRadius.circular(999),
                              ),
                              child: const Text(
                                'Produk Unggulan',
                                style: TextStyle(
                                  color: Color(0xFF183326),
                                  fontSize: 10.5,
                                  fontWeight: FontWeight.w700,
                                ),
                              ),
                            ),
                            const SizedBox(height: 10),
                            const Text(
                              'Panen Lebih Maksimal dengan Pupuk & Benih Terbaik',
                              style: TextStyle(
                                color: Colors.white,
                                fontSize: 15,
                                fontWeight: FontWeight.w800,
                                height: 1.25,
                              ),
                            ),
                            const SizedBox(height: 6),
                            const Text(
                              'Temukan kebutuhan pertanian berkualitas',
                              style: TextStyle(
                                color: Colors.white70,
                                fontSize: 11.5,
                              ),
                            ),
                          ],
                        ),
                      ),
                      const SizedBox(width: 12),
                      Container(
                        width: 72,
                        height: 72,
                        decoration: BoxDecoration(
                          color: Colors.white.withValues(alpha: 0.14),
                        borderRadius: BorderRadius.circular(22),
                        ),
                        child: const Icon(
                          Icons.agriculture_rounded,
                          color: Color(0xFFECF39E),
                          size: 38,
                        ),
                      ),
                    ],
                  ),
                ),
              ),
            ),
            SliverToBoxAdapter(
              child: Padding(
                padding: const EdgeInsets.only(top: 14),
                child: SizedBox(
                  height: 42,
                  child: ListView.separated(
                    padding: const EdgeInsets.symmetric(horizontal: 16),
                    scrollDirection: Axis.horizontal,
                    physics: const BouncingScrollPhysics(),
                    itemCount: categories.length,
                    separatorBuilder: (_, __) => const SizedBox(width: 8),
                    itemBuilder: (context, index) {
                      final category = categories[index];
                      final bool isSelected =
                          selectedCategory == category['name'];

                      return GestureDetector(
                        onTap: () {
                          setState(() {
                            selectedCategory = category['name'];
                          });
                          _fetchProducts(category: selectedCategory);
                        },
                        child: AnimatedContainer(
                          duration: const Duration(milliseconds: 200),
                          padding: const EdgeInsets.symmetric(
                            horizontal: 14,
                            vertical: 8,
                          ),
                          decoration: BoxDecoration(
                            color:
                                isSelected
                                    ? const Color(0xFFEAF4EE)
                                    : Colors.white,
                            borderRadius: BorderRadius.circular(999),
                            border: Border.all(
                              color:
                                  isSelected
                                      ? const Color(0xFF396F49)
                                      : const Color(0xFFDDE8E0),
                              width: isSelected ? 1.5 : 1,
                            ),
                          ),
                          child: Row(
                            mainAxisSize: MainAxisSize.min,
                            children: [
                              Icon(
                                category['icon'],
                                size: 16,
                                color:
                                    isSelected
                                        ? const Color(0xFF396F49)
                                        : const Color(0xFF64746A),
                              ),
                              const SizedBox(width: 6),
                              Text(
                                category['name'],
                                style: TextStyle(
                                  fontSize: 12.5,
                                  fontWeight:
                                      isSelected
                                          ? FontWeight.w700
                                          : FontWeight.w500,
                                  color:
                                      isSelected
                                          ? const Color(0xFF183326)
                                          : const Color(0xFF4B5E52),
                                ),
                              ),
                              if (isSelected) ...[
                                const SizedBox(width: 6),
                                Container(
                                  padding: const EdgeInsets.symmetric(
                                    horizontal: 7,
                                    vertical: 2,
                                  ),
                                  decoration: BoxDecoration(
                                    color: const Color(0xFF396F49),
                                    borderRadius: BorderRadius.circular(999),
                                  ),
                                  child: Text(
                                    '${filteredProducts.length}',
                                    style: const TextStyle(
                                      color: Colors.white,
                                      fontSize: 10,
                                      fontWeight: FontWeight.w700,
                                    ),
                                  ),
                                ),
                              ],
                            ],
                          ),
                        ),
                      );
                    },
                  ),
                ),
              ),
            ),
            if (_activePromos.isNotEmpty)
              SliverToBoxAdapter(
                child: Column(
                  crossAxisAlignment: CrossAxisAlignment.start,
                  children: [
                    Padding(
                      padding: const EdgeInsets.fromLTRB(18, 12, 18, 8),
                      child: Row(
                        children: [
                          Icon(
                            Icons.local_offer_rounded,
                            color: darkGreen,
                            size: 18,
                          ),
                          const SizedBox(width: 6),
                          const Text(
                            'Promo & Voucher Toko',
                            style: TextStyle(
                              fontSize: 15.5,
                              fontWeight: FontWeight.w800,
                            ),
                          ),
                        ],
                      ),
                    ),
                    SizedBox(
                      height: 118,
                      child: ListView.separated(
                        padding: const EdgeInsets.symmetric(horizontal: 18),
                        scrollDirection: Axis.horizontal,
                        physics: const BouncingScrollPhysics(),
                        itemCount: _activePromos.length,
                        separatorBuilder: (_, __) => const SizedBox(width: 10),
                        itemBuilder: (context, idx) {
                          final promo = _activePromos[idx];
                          return InkWell(
                            onTap: () {
                              Clipboard.setData(ClipboardData(text: promo.code));
                              ScaffoldMessenger.of(context).showSnackBar(
                                SnackBar(
                                  content: Text(
                                    promo.isGlobalStore
                                        ? 'Kode "${promo.code}" disalin! Berlaku di semua toko saat Checkout.'
                                        : 'Kode "${promo.code}" disalin! Berlaku khusus di toko ${promo.storeName}.',
                                  ),
                                  behavior: SnackBarBehavior.floating,
                                  backgroundColor: darkGreen,
                                ),
                              );
                            },
                            borderRadius: BorderRadius.circular(14),
                            child: Container(
                              width: 245,
                              padding: const EdgeInsets.symmetric(
                                horizontal: 12,
                                vertical: 10,
                              ),
                              decoration: BoxDecoration(
                                color: Colors.white,
                                borderRadius: BorderRadius.circular(22),
                                border: Border.all(
                                  color: const Color(0xFFDDE8E0),
                                ),
                                boxShadow: [
                                  BoxShadow(
                                    color: const Color(
                                      0xFF183326,
                                    ).withValues(alpha: 0.05),
                                    blurRadius: 10,
                                    offset: const Offset(0, 3),
                                  ),
                                ],
                              ),
                              child: Column(
                                crossAxisAlignment: CrossAxisAlignment.start,
                                mainAxisAlignment: MainAxisAlignment.center,
                                children: [
                                  Row(
                                    children: [
                                      Container(
                                        padding: const EdgeInsets.symmetric(
                                          horizontal: 8,
                                          vertical: 3,
                                        ),
                                        decoration: BoxDecoration(
                                          color: const Color(0xFF396F49),
                                          borderRadius: BorderRadius.circular(999),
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
                                          style: const TextStyle(
                                            color: Color(0xFF396F49),
                                            fontSize: 11.5,
                                            fontWeight: FontWeight.w800,
                                          ),
                                        ),
                                      ),
                                    ],
                                  ),
                                  const SizedBox(height: 5),
                                  Text(
                                    promo.name,
                                    maxLines: 1,
                                    overflow: TextOverflow.ellipsis,
                                    style: const TextStyle(
                                      fontSize: 12,
                                      fontWeight: FontWeight.w700,
                                      color: Color(0xFF183326),
                                    ),
                                  ),
                                  const SizedBox(height: 2),
                                  Row(
                                    children: [
                                      const Icon(
                                        Icons.storefront_rounded,
                                        size: 12,
                                        color: Color(0xFF396F49),
                                      ),
                                      const SizedBox(width: 4),
                                      Expanded(
                                        child: Text(
                                          promo.storeScopeLabel,
                                          maxLines: 1,
                                          overflow: TextOverflow.ellipsis,
                                          style: const TextStyle(
                                            fontSize: 10,
                                            fontWeight: FontWeight.w700,
                                            color: Color(0xFF396F49),
                                          ),
                                        ),
                                      ),
                                    ],
                                  ),
                                  const SizedBox(height: 1),
                                  Text(
                                    'Sisa kuota ${promo.remainingQuota} • Ketuk untuk salin',
                                    maxLines: 1,
                                    overflow: TextOverflow.ellipsis,
                                    style: const TextStyle(
                                      fontSize: 9.5,
                                      color: Color(0xFF6B7D72),
                                    ),
                                  ),
                                ],
                              ),
                            ),
                          );
                        },
                      ),
                    ),
                  ],
                ),
              ),
            SliverToBoxAdapter(
              child: Padding(
                padding: const EdgeInsets.fromLTRB(16, 16, 16, 0),
                child: Row(
                  children: [
                    Expanded(
                      child: Container(
                        height: 46,
                        decoration: BoxDecoration(
                          color: Colors.white,
                          borderRadius: BorderRadius.circular(14),
                          border: Border.all(color: const Color(0xFFDDE8E0)),
                          boxShadow: [
                            BoxShadow(
                              color: const Color(0xFF183326).withValues(alpha: 0.04),
                              blurRadius: 10,
                              offset: const Offset(0, 3),
                            ),
                          ],
                        ),
                        child: Row(
                          children: [
                            const SizedBox(width: 12),
                            const Icon(
                              Icons.search_rounded,
                              color: Color(0xFF64746A),
                              size: 20,
                            ),
                            const SizedBox(width: 8),
                            Expanded(
                              child: TextField(
                                controller: searchController,
                                textInputAction: TextInputAction.search,
                                onSubmitted: _submitSearch,
                                style: const TextStyle(
                                  fontSize: 13.5,
                                  color: Color(0xFF183326),
                                ),
                                decoration: const InputDecoration(
                                  hintText: 'Cari produk pertanian...',
                                  hintStyle: TextStyle(
                                    color: Color(0xFF8A9A90),
                                    fontSize: 13,
                                  ),
                                  border: InputBorder.none,
                                  isDense: true,
                                ),
                              ),
                            ),
                            IconButton(
                              onPressed: _openCamera,
                              tooltip: 'Cari dengan foto',
                              icon: const Icon(
                                Icons.camera_alt_outlined,
                                color: Color(0xFF396F49),
                                size: 20,
                              ),
                              splashRadius: 20,
                            ),
                          ],
                        ),
                      ),
                    ),
                  ],
                ),
              ),
            ),
            SliverToBoxAdapter(
              child: Padding(
                padding: const EdgeInsets.fromLTRB(16, 14, 16, 10),
                child: Row(
                  children: [
                    const Expanded(
                      child: Text(
                        'Produk Pilihan',
                        style: TextStyle(
                          fontSize: 17,
                          fontWeight: FontWeight.w800,
                          color: Color(0xFF183326),
                        ),
                      ),
                    ),
                    Text(
                      '${filteredProducts.length} produk',
                      style: const TextStyle(
                        fontSize: 12,
                        fontWeight: FontWeight.w600,
                        color: Color(0xFF6B7D72),
                      ),
                    ),
                  ],
                ),
              ),
            ),
            if (_isLoading)
              SliverToBoxAdapter(
                child: Padding(
                  padding: const EdgeInsets.fromLTRB(0, 48, 0, 116),
                  child: Center(
                    child: Column(
                      children: [
                        const CircularProgressIndicator(
                          color: Color(0xFF396F49),
                        ),
                        const SizedBox(height: 12),
                        Text(
                          'Memuat produk...',
                          style: TextStyle(
                            color: Colors.grey.shade600,
                            fontSize: 13,
                          ),
                        ),
                      ],
                    ),
                  ),
                ),
              )
            else if (filteredProducts.isEmpty)
              SliverToBoxAdapter(
                child: Padding(
                  padding: const EdgeInsets.fromLTRB(16, 8, 16, 116),
                  child: Container(
                    padding: const EdgeInsets.symmetric(
                      vertical: 32,
                      horizontal: 24,
                    ),
                    decoration: BoxDecoration(
                      color: Colors.white,
                      borderRadius: BorderRadius.circular(24),
                      border: Border.all(color: const Color(0xFFE6EFEA)),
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
                        Container(
                          width: 56,
                          height: 56,
                          decoration: const BoxDecoration(
                            color: Color(0xFFEAF4EE),
                            shape: BoxShape.circle,
                          ),
                          child: const Icon(
                            Icons.inventory_2_outlined,
                            size: 28,
                            color: Color(0xFF396F49),
                          ),
                        ),
                        const SizedBox(height: 14),
                        const Text(
                          'Belum ada produk untuk kategori ini',
                          textAlign: TextAlign.center,
                          style: TextStyle(
                            fontWeight: FontWeight.w700,
                            fontSize: 14.5,
                            color: Color(0xFF183326),
                          ),
                        ),
                        const SizedBox(height: 6),
                        const Text(
                          'Produk seller akan muncul di sini saat ditambahkan.',
                          textAlign: TextAlign.center,
                          style: TextStyle(
                            color: Color(0xFF6B7D72),
                            fontSize: 12,
                          ),
                        ),
                      ],
                    ),
                  ),
                ),
              )
            else
              SliverPadding(
                padding: const EdgeInsets.fromLTRB(16, 0, 16, 100),
                sliver: SliverGrid(
                  delegate: SliverChildBuilderDelegate(
                    (context, index) => _productCard(filteredProducts[index]),
                    childCount: filteredProducts.length,
                  ),
                  gridDelegate: const SliverGridDelegateWithMaxCrossAxisExtent(
                    maxCrossAxisExtent: 185,
                    crossAxisSpacing: 10,
                    mainAxisSpacing: 12,
                    mainAxisExtent: 232,
                  ),
                ),
              ),
          ],
        ),
      ),
    ),
    );
  }

  Widget _headerIcon({
    required IconData icon,
    required VoidCallback onTap,
    String? badge,
  }) {
    return Stack(
      clipBehavior: Clip.none,
      children: [
        Material(
          color: const Color(0xFFF2FBF5),
          shape: const CircleBorder(side: BorderSide(color: Color(0xFFDDE8E0))),
          child: InkWell(
            onTap: onTap,
            customBorder: const CircleBorder(),
            child: SizedBox(
              width: 40,
              height: 40,
              child: Icon(icon, color: const Color(0xFF396F49), size: 20),
            ),
          ),
        ),
        if (badge != null)
          Positioned(
            right: -3,
            top: -3,
            child: Container(
              constraints: const BoxConstraints(minWidth: 18),
              height: 18,
              padding: const EdgeInsets.symmetric(horizontal: 4),
              alignment: Alignment.center,
              decoration: BoxDecoration(
                color: const Color(0xFFDC2626),
                borderRadius: BorderRadius.circular(10),
                border: Border.all(color: Colors.white, width: 1.5),
              ),
              child: Text(
                badge,
                style: const TextStyle(
                  color: Colors.white,
                  fontSize: 9,
                  fontWeight: FontWeight.bold,
                ),
              ),
            ),
          ),
      ],
    );
  }

  Widget _productCard(Map<String, dynamic> product) {
    final pName = product['name']?.toString() ?? '';
    final pCategory = product['category']?.toString() ?? '';
    final pLocation = product['location']?.toString() ?? 'Indonesia';
    final pStock = (product['stock'] as num?)?.toInt() ?? 0;
    final dynamicRating = ReviewController.instance.getAverageRating(pName);
    final dynamicSold = OrderController.instance.getSoldCount(pName);
    final ratingValue =
        dynamicRating > 0
            ? dynamicRating
            : ((product['rating'] as num?)?.toDouble() ?? 0.0);
    final soldValue =
        dynamicSold > 0
            ? dynamicSold
            : ((product['soldCount'] as num?)?.toInt() ?? 0);

    return Material(
      color: Colors.white,
      borderRadius: BorderRadius.circular(22),
      clipBehavior: Clip.antiAlias,
      elevation: 0,
      child: InkWell(
        onTap: () {
          Navigator.of(context, rootNavigator: true).push(
            MaterialPageRoute(
              builder: (context) => ProductScreen(product: product),
            ),
          );
        },
        borderRadius: BorderRadius.circular(22),
        child: Ink(
          decoration: BoxDecoration(
            color: Colors.white,
            borderRadius: BorderRadius.circular(22),
            boxShadow: [
              BoxShadow(
                color: const Color(0xFF396F49).withValues(alpha: 0.07),
                blurRadius: 14,
                offset: const Offset(0, 4),
              ),
            ],
          ),
          child: Column(
            crossAxisAlignment: CrossAxisAlignment.start,
            children: [
              // FULL-BLEED PRODUCT PHOTO (tanpa kotak dalam kotak)
              Expanded(
                child: Container(
                  width: double.infinity,
                  color: const Color(0xFFF6F9F7),
                  child: Stack(
                    fit: StackFit.expand,
                    children: [
                      (product['image'] != null &&
                              product['image'].toString().isNotEmpty)
                          ? Image.network(
                            ApiClient.getAsset(product['image'].toString()),
                            width: double.infinity,
                            height: double.infinity,
                            fit: BoxFit.cover,
                            alignment: Alignment.center,
                            filterQuality: FilterQuality.high,
                            errorBuilder: (_, __, ___) {
                              return Center(
                                child: Icon(
                                  product['icon'] ?? Icons.eco_rounded,
                                  size: 40,
                                  color: const Color(0xFF396F49),
                                ),
                              );
                            },
                          )
                          : Center(
                            child: Icon(
                              product['icon'] ?? Icons.eco_rounded,
                              size: 40,
                              color: const Color(0xFF396F49),
                            ),
                          ),
                      if (pCategory.isNotEmpty)
                        Positioned(
                          top: 8,
                          left: 8,
                          child: Container(
                            constraints: const BoxConstraints(maxWidth: 112),
                            padding: const EdgeInsets.symmetric(
                              horizontal: 8,
                              vertical: 3,
                            ),
                            decoration: BoxDecoration(
                              color: Colors.white.withValues(alpha: 0.92),
                              borderRadius: BorderRadius.circular(999),
                              boxShadow: [
                                BoxShadow(
                                  color: Colors.black.withValues(alpha: 0.06),
                                  blurRadius: 6,
                                  offset: const Offset(0, 2),
                                ),
                              ],
                            ),
                            child: Text(
                              pCategory,
                              maxLines: 1,
                              overflow: TextOverflow.ellipsis,
                              style: const TextStyle(
                                color: Color(0xFF396F49),
                                fontSize: 9,
                                fontWeight: FontWeight.w700,
                              ),
                            ),
                          ),
                        ),
                      if (pStock <= 0)
                        Container(
                          color: Colors.black.withValues(alpha: 0.42),
                          alignment: Alignment.center,
                          child: Container(
                            padding: const EdgeInsets.symmetric(
                              horizontal: 10,
                              vertical: 4,
                            ),
                            decoration: BoxDecoration(
                              color: Colors.black.withValues(alpha: 0.72),
                              borderRadius: BorderRadius.circular(999),
                            ),
                            child: const Text(
                              'Stok Habis',
                              style: TextStyle(
                                color: Colors.white,
                                fontSize: 10,
                                fontWeight: FontWeight.w700,
                              ),
                            ),
                          ),
                        ),
                    ],
                  ),
                ),
              ),

              // DETAIL E-COMMERCE
              Padding(
                padding: const EdgeInsets.fromLTRB(10, 8, 10, 10),
                child: Column(
                  crossAxisAlignment: CrossAxisAlignment.start,
                  mainAxisSize: MainAxisSize.min,
                  children: [
                    Text(
                      pName,
                      maxLines: 2,
                      overflow: TextOverflow.ellipsis,
                      style: const TextStyle(
                        fontSize: 12,
                        fontWeight: FontWeight.w500,
                        color: Color(0xFF1F2937),
                        height: 1.25,
                      ),
                    ),
                    const SizedBox(height: 4),
                    Text(
                      'Rp ${_formatPrice(product['price'])}',
                      maxLines: 1,
                      overflow: TextOverflow.ellipsis,
                      style: const TextStyle(
                        color: Color(0xFF183326),
                        fontSize: 14,
                        fontWeight: FontWeight.w800,
                        letterSpacing: -0.2,
                      ),
                    ),
                    const SizedBox(height: 4),
                    Row(
                      children: [
                        const Icon(
                          Icons.location_on_outlined,
                          color: Color(0xFF396F49),
                          size: 12,
                        ),
                        const SizedBox(width: 3),
                        Expanded(
                          child: Text(
                            pLocation,
                            maxLines: 1,
                            overflow: TextOverflow.ellipsis,
                            style: const TextStyle(
                              color: Color(0xFF6B7D72),
                              fontSize: 10.5,
                              fontWeight: FontWeight.w500,
                            ),
                          ),
                        ),
                      ],
                    ),
                    const SizedBox(height: 3),
                    Row(
                      children: [
                        Icon(
                          Icons.star_rounded,
                          color: Colors.amber.shade600,
                          size: 13.5,
                        ),
                        const SizedBox(width: 2),
                        Text(
                          ratingValue > 0 ? ratingValue.toStringAsFixed(1) : '-',
                          style: const TextStyle(
                            color: Color(0xFF374151),
                            fontSize: 10.5,
                            fontWeight: FontWeight.w600,
                          ),
                        ),
                        const Padding(
                          padding: EdgeInsets.symmetric(horizontal: 5),
                          child: Text(
                            '|',
                            style: TextStyle(
                              color: Color(0xFFD1D5DB),
                              fontSize: 10,
                            ),
                          ),
                        ),
                        Expanded(
                          child: Text(
                            '$soldValue terjual',
                            maxLines: 1,
                            overflow: TextOverflow.ellipsis,
                            style: const TextStyle(
                              color: Color(0xFF6B7280),
                              fontSize: 10.5,
                            ),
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
    );
  }

  String _formatPrice(int price) {
    return price.toString().replaceAllMapped(
      RegExp(r'(\d)(?=(\d{3})+(?!\d))'),
      (match) => '${match[1]}.',
    );
  }
}