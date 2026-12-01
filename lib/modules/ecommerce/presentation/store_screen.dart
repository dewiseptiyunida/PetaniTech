import 'dart:async';
import 'dart:io';
import 'package:dio/dio.dart';
import 'package:flutter/material.dart';
import 'package:flutter_modular/flutter_modular.dart';
import 'package:image_picker/image_picker.dart';
import 'package:petanitech_mobile/core/config.dart';
import 'package:petanitech_mobile/data/models/user_model.dart';
import 'package:petanitech_mobile/data/repositories/user_repository.dart';
import 'package:petanitech_mobile/logic/blocs/user/user_bloc.dart';
import 'package:petanitech_mobile/utils/client/api_client.dart';
import '../logic/controllers/order_controller.dart';
import '../logic/controllers/review_controller.dart';
import 'chat_screen.dart';
import 'product_screen.dart';

class StoreScreen extends StatefulWidget {
  final String storeName;
  final String? storeLocation;
  final String? storePhoto;
  final Map<String, dynamic>? initialProduct;
  final List<Map<String, dynamic>>? initialProducts;

  const StoreScreen({
    super.key,
    this.storeName = 'Toko Tani Sejahtera',
    this.storeLocation,
    this.storePhoto,
    this.initialProduct,
    this.initialProducts,
  });

  @override
  State<StoreScreen> createState() => _StoreScreenState();
}

class _StoreScreenState extends State<StoreScreen> {
  final Color primaryGreen = const Color(0xFF24613B);
  final Color lightGreen = const Color(0xFFEAF5EE);
  final Color darkGreen = const Color(0xFF24613B);

  String? _currentPhotoUrl;
  File? _localPhotoFile;
  bool _isLoading = false;
  bool _isUpdatingStorePhoto = false;
  List<Map<String, dynamic>> _products = [];
  StreamSubscription<UserState>? _userSubscription;

  @override
  void initState() {
    super.initState();
    _currentPhotoUrl = widget.storePhoto;
    _userSubscription = Modular.get<UserBloc>().stream.listen((state) {
      if (mounted) setState(() {});
    });
    Modular.get<UserBloc>().add(LoadUser());
    if (widget.initialProducts != null && widget.initialProducts!.isNotEmpty) {
      _products = List<Map<String, dynamic>>.from(widget.initialProducts!);
    } else if (widget.initialProduct != null) {
      _products = [widget.initialProduct!];
    }
    _fetchStoreProducts();
  }

  @override
  void dispose() {
    _userSubscription?.cancel();
    super.dispose();
  }

  Future<void> _fetchStoreProducts() async {
    setState(() => _isLoading = true);
    try {
      final dio = Dio();
      final response = await dio.get(
        '$appUrl/products',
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

        final List<Map<String, dynamic>> storeProducts = [];
        for (var item in dynamicList) {
          final sName =
              item['store_name']?.toString() ??
              item['seller_name']?.toString() ??
              item['shopName']?.toString();

          // Match by store name or if we have initial product from this store
          final matchesStore =
              sName != null &&
              (sName.toLowerCase() == widget.storeName.toLowerCase() ||
                  widget.storeName.toLowerCase().contains(
                    sName.toLowerCase(),
                  ) ||
                  sName.toLowerCase().contains(widget.storeName.toLowerCase()));

          if (matchesStore) {
            final itemCat = item['category']?.toString() ?? 'Lainnya';
            storeProducts.add({
              'id': item['id']?.toString(),
              'name': item['name']?.toString() ?? 'Produk',
              'category': itemCat,
              'price':
                  (item['price'] is num)
                      ? (item['price'] as num).toInt()
                      : 50000,
              'icon': _getCategoryIcon(itemCat),
              'image': item['image']?.toString(),
              'images': item['images'],
              'description': item['description']?.toString(),
              'stock': item['stock'] ?? 10,
              'soldCount': item['sold_count'] ?? 0,
              'rating':
                  (item['rating'] is num)
                      ? (item['rating'] as num).toDouble()
                      : 5.0,
              'shopName': widget.storeName,
              'location':
                  widget.storeLocation ??
                  item['location']?.toString() ??
                  'Indonesia',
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
        }

        if (mounted && storeProducts.isNotEmpty) {
          setState(() {
            _products = storeProducts;
          });
        }
      }
    } catch (e) {
      debugPrint('[StoreScreen] Error fetching products: $e');
    } finally {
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

  bool _canEditStore(UserModel user) {
    final fullName =
        '${user.firstName ?? ''} ${user.lastName ?? ''}'.trim().toLowerCase();
    final storeName = widget.storeName.trim().toLowerCase();
    if (storeName.isEmpty || fullName.isEmpty) return false;
    return fullName == storeName ||
        fullName.contains(storeName) ||
        storeName.contains(fullName);
  }

  Future<void> _pickStorePhoto(UserModel user) async {
    showModalBottomSheet(
      context: context,
      shape: const RoundedRectangleBorder(
        borderRadius: BorderRadius.vertical(top: Radius.circular(20)),
      ),
      builder:
          (ctx) => SafeArea(
            child: Padding(
              padding: const EdgeInsets.symmetric(vertical: 16),
              child: Column(
                mainAxisSize: MainAxisSize.min,
                children: [
                  const Text(
                    'Ubah Foto Profil Toko',
                    style: TextStyle(fontWeight: FontWeight.w800, fontSize: 16),
                  ),
                  const SizedBox(height: 12),
                  ListTile(
                    leading: const Icon(
                      Icons.photo_library_rounded,
                      color: Color(0xFF24613B),
                    ),
                    title: const Text('Pilih dari Galeri'),
                    onTap: () async {
                      Navigator.pop(ctx);
                      final picker = ImagePicker();
                      final picked = await picker.pickImage(
                        source: ImageSource.gallery,
                      );
                      if (picked != null) {
                        await _uploadStorePhoto(picked, user);
                      }
                    },
                  ),
                  ListTile(
                    leading: const Icon(
                      Icons.camera_alt_rounded,
                      color: Color(0xFF24613B),
                    ),
                    title: const Text('Ambil dari Kamera'),
                    onTap: () async {
                      Navigator.pop(ctx);
                      final picker = ImagePicker();
                      final picked = await picker.pickImage(
                        source: ImageSource.camera,
                      );
                      if (picked != null) {
                        await _uploadStorePhoto(picked, user);
                      }
                    },
                  ),
                ],
              ),
            ),
          ),
    );
  }

  Future<void> _uploadStorePhoto(XFile picked, UserModel user) async {
    if (_isUpdatingStorePhoto) return;
    setState(() {
      _isUpdatingStorePhoto = true;
      _localPhotoFile = File(picked.path);
    });

    try {
      final repository = UserRepository();
      final uploadResult = await repository.uploadAvatar(picked);

      await uploadResult.fold(
        (error) async {
          if (mounted) {
            ScaffoldMessenger.of(context).showSnackBar(
              SnackBar(content: Text(error), backgroundColor: Colors.redAccent),
            );
          }
        },
        (resolvedAvatar) async {
          final updateResult = await repository.updateProfile(
            firstName: user.firstName ?? '',
            lastName: user.lastName ?? '',
            phone: user.phone,
            avatar: resolvedAvatar,
            location: user.location,
          );

          await updateResult.fold(
            (error) async {
              if (mounted) {
                ScaffoldMessenger.of(context).showSnackBar(
                  SnackBar(
                    content: Text(error),
                    backgroundColor: Colors.redAccent,
                  ),
                );
              }
            },
            (updatedUser) async {
              if (!mounted) return;
              setState(() {
                _localPhotoFile = null;
                _currentPhotoUrl = updatedUser.avatar ?? resolvedAvatar;
              });
              Modular.get<UserBloc>().add(LoadUser());
              ScaffoldMessenger.of(context).showSnackBar(
                const SnackBar(
                  content: Text('Foto profil toko berhasil diperbarui!'),
                  backgroundColor: Color(0xFF24613B),
                ),
              );
            },
          );
        },
      );
    } finally {
      if (mounted) setState(() => _isUpdatingStorePhoto = false);
    }
  }

  @override
  Widget build(BuildContext context) {
    final storeLoc = widget.storeLocation ?? 'Indonesia';
    final userState = Modular.get<UserBloc>().state;
    final currentUser = userState is UserLoaded ? userState.user : null;
    final canEditStore = currentUser != null && _canEditStore(currentUser);

    return Scaffold(
      backgroundColor: const Color(0xFFF2F8F5),
      body: SafeArea(
        bottom: false,
        child: CustomScrollView(
          physics: const BouncingScrollPhysics(),
          slivers: [
            SliverToBoxAdapter(
              child: Padding(
                padding: const EdgeInsets.fromLTRB(16, 12, 16, 6),
                child: Row(
                  children: [
                    Material(
                      color: Colors.white,
                      shape: const CircleBorder(
                        side: BorderSide(color: Color(0xFFE2ECE6)),
                      ),
                      child: InkWell(
                        onTap: () => Navigator.pop(context),
                        customBorder: const CircleBorder(),
                        child: const SizedBox(
                          width: 42,
                          height: 42,
                          child: Icon(
                            Icons.arrow_back_ios_new_rounded,
                            color: Color(0xFF163A24),
                            size: 18,
                          ),
                        ),
                      ),
                    ),
                    const SizedBox(width: 12),
                    const Expanded(
                      child: Text(
                        'Detail Toko',
                        style: TextStyle(
                          fontSize: 20,
                          fontWeight: FontWeight.w800,
                          color: Color(0xFF163A24),
                        ),
                      ),
                    ),
                  ],
                ),
              ),
            ),
            SliverToBoxAdapter(
              child: Container(
                margin: const EdgeInsets.fromLTRB(16, 8, 16, 4),
                padding: const EdgeInsets.all(18),
                decoration: BoxDecoration(
                  color: Colors.white,
                  borderRadius: BorderRadius.circular(24),
                  border: Border.all(color: const Color(0xFFE2ECE6)),
                  boxShadow: [
                    BoxShadow(
                      color: const Color(0xFF163A24).withValues(alpha: 0.05),
                      blurRadius: 16,
                      offset: const Offset(0, 5),
                    ),
                  ],
                ),
                child: Column(
                  crossAxisAlignment: CrossAxisAlignment.start,
                  children: [
                    Row(
                      crossAxisAlignment: CrossAxisAlignment.start,
                      children: [
                        Stack(
                          children: [
                            Container(
                              width: 72,
                              height: 72,
                              decoration: BoxDecoration(
                                color: lightGreen,
                                shape: BoxShape.circle,
                                border: Border.all(
                                  color: const Color(0xFFE2ECE6),
                                ),
                              ),
                              clipBehavior: Clip.antiAlias,
                              child:
                                  _localPhotoFile != null
                                      ? Image.file(
                                        _localPhotoFile!,
                                        fit: BoxFit.cover,
                                      )
                                      : (_currentPhotoUrl != null &&
                                          _currentPhotoUrl!.isNotEmpty)
                                      ? Image.network(
                                        ApiClient.getAsset(_currentPhotoUrl!),
                                        fit: BoxFit.cover,
                                        errorBuilder:
                                            (_, __, ___) => Icon(
                                              Icons.storefront_rounded,
                                              size: 42,
                                              color: darkGreen,
                                            ),
                                      )
                                      : Icon(
                                        Icons.storefront_rounded,
                                        size: 42,
                                        color: darkGreen,
                                      ),
                            ),
                            Positioned(
                              right: 0,
                              bottom: 0,
                              child:
                                  canEditStore
                                      ? Material(
                                        color: primaryGreen,
                                        shape: const CircleBorder(
                                          side: BorderSide(
                                            color: Colors.white,
                                            width: 2,
                                          ),
                                        ),
                                        child: InkWell(
                                          onTap:
                                              _isUpdatingStorePhoto
                                                  ? null
                                                  : () => _pickStorePhoto(
                                                    currentUser,
                                                  ),
                                          customBorder: const CircleBorder(),
                                          child: Container(
                                            width: 28,
                                            height: 28,
                                            alignment: Alignment.center,
                                            child:
                                                _isUpdatingStorePhoto
                                                    ? const SizedBox(
                                                      width: 13,
                                                      height: 13,
                                                      child:
                                                          CircularProgressIndicator(
                                                            strokeWidth: 2,
                                                            color: Colors.white,
                                                          ),
                                                    )
                                                    : const Icon(
                                                      Icons.camera_alt_rounded,
                                                      color: Colors.white,
                                                      size: 13,
                                                    ),
                                          ),
                                        ),
                                      )
                                      : const SizedBox.shrink(),
                            ),
                          ],
                        ),
                        const SizedBox(width: 14),
                        Expanded(
                          child: Column(
                            crossAxisAlignment: CrossAxisAlignment.start,
                            children: [
                              Text(
                                widget.storeName,
                                maxLines: 2,
                                overflow: TextOverflow.ellipsis,
                                style: const TextStyle(
                                  fontSize: 18,
                                  height: 1.2,
                                  fontWeight: FontWeight.w800,
                                  color: Color(0xFF163A24),
                                ),
                              ),
                              const SizedBox(height: 8),
                              Row(
                                children: [
                                  const Icon(
                                    Icons.location_on_outlined,
                                    size: 15,
                                    color: Color(0xFF5D6F63),
                                  ),
                                  const SizedBox(width: 4),
                                  Expanded(
                                    child: Text(
                                      storeLoc,
                                      maxLines: 1,
                                      overflow: TextOverflow.ellipsis,
                                      style: const TextStyle(
                                        color: Color(0xFF5D6F63),
                                        fontSize: 12,
                                      ),
                                    ),
                                  ),
                                ],
                              ),
                              const SizedBox(height: 8),
                              Container(
                                padding: const EdgeInsets.symmetric(
                                  horizontal: 9,
                                  vertical: 5,
                                ),
                                decoration: BoxDecoration(
                                  color: const Color(0xFFFFF8E8),
                                  borderRadius: BorderRadius.circular(999),
                                  border: Border.all(
                                    color: const Color(0xFFF4E4BD),
                                  ),
                                ),
                                child: const Row(
                                  mainAxisSize: MainAxisSize.min,
                                  children: [
                                    Icon(
                                      Icons.star_rounded,
                                      color: Color(0xFFE59B24),
                                      size: 15,
                                    ),
                                    SizedBox(width: 4),
                                    Text(
                                      '4.8  •  125 ulasan',
                                      style: TextStyle(
                                        fontSize: 11,
                                        color: Color(0xFF77551A),
                                        fontWeight: FontWeight.w700,
                                      ),
                                    ),
                                  ],
                                ),
                              ),
                            ],
                          ),
                        ),
                      ],
                    ),
                    const SizedBox(height: 18),
                    Container(
                      padding: const EdgeInsets.symmetric(
                        horizontal: 8,
                        vertical: 13,
                      ),
                      decoration: BoxDecoration(
                        color: const Color(0xFFF2F8F5),
                        borderRadius: BorderRadius.circular(18),
                        border: Border.all(color: const Color(0xFFE2ECE6)),
                      ),
                      child: Row(
                        children: [
                          const Expanded(
                            child: _StoreStat(value: '4.8', label: 'Rating'),
                          ),
                          Container(
                            width: 1,
                            height: 30,
                            color: const Color(0xFFDCE8E0),
                          ),
                          Expanded(
                            child: _StoreStat(
                              value: '${_products.length}',
                              label: 'Produk',
                            ),
                          ),
                          Container(
                            width: 1,
                            height: 30,
                            color: const Color(0xFFDCE8E0),
                          ),
                          const Expanded(
                            child: _StoreStat(
                              value: 'Aktif',
                              label: 'Status Toko',
                            ),
                          ),
                        ],
                      ),
                    ),
                    const SizedBox(height: 14),
                    SizedBox(
                      width: double.infinity,
                      height: 48,
                      child: ElevatedButton.icon(
                        onPressed: () {
                          Navigator.push(
                            context,
                            MaterialPageRoute(
                              builder:
                                  (_) => ChatScreen(
                                    storeName: widget.storeName,
                                    storePhoto: _currentPhotoUrl,
                                    storeLocation: widget.storeLocation,
                                  ),
                            ),
                          );
                        },
                        icon: const Icon(
                          Icons.chat_bubble_outline_rounded,
                          size: 18,
                        ),
                        label: const Text(
                          'Chat Toko',
                          style: TextStyle(fontWeight: FontWeight.w800),
                        ),
                        style: ElevatedButton.styleFrom(
                          backgroundColor: primaryGreen,
                          foregroundColor: Colors.white,
                          elevation: 0,
                          shape: RoundedRectangleBorder(
                            borderRadius: BorderRadius.circular(16),
                          ),
                        ),
                      ),
                    ),
                  ],
                ),
              ),
            ),

            SliverToBoxAdapter(
              child: Padding(
                padding: const EdgeInsets.fromLTRB(16, 22, 16, 12),
                child: Row(
                  children: [
                    Container(
                      width: 38,
                      height: 38,
                      decoration: BoxDecoration(
                        color: lightGreen,
                        borderRadius: BorderRadius.circular(13),
                        border: Border.all(color: const Color(0xFFE2ECE6)),
                      ),
                      child: Icon(
                        Icons.inventory_2_outlined,
                        color: darkGreen,
                        size: 19,
                      ),
                    ),
                    const SizedBox(width: 10),
                    const Expanded(
                      child: Text(
                        'Produk Toko',
                        style: TextStyle(
                          fontSize: 17,
                          fontWeight: FontWeight.w800,
                          color: Color(0xFF163A24),
                        ),
                      ),
                    ),
                    Container(
                      padding: const EdgeInsets.symmetric(
                        horizontal: 11,
                        vertical: 7,
                      ),
                      decoration: BoxDecoration(
                        color: Colors.white,
                        borderRadius: BorderRadius.circular(999),
                        border: Border.all(color: const Color(0xFFE2ECE6)),
                      ),
                      child: Text(
                        '${_products.length} produk',
                        style: TextStyle(
                          fontSize: 11.5,
                          color: darkGreen,
                          fontWeight: FontWeight.w700,
                        ),
                      ),
                    ),
                  ],
                ),
              ),
            ),

            if (_isLoading)
              const SliverToBoxAdapter(
                child: Center(
                  child: Padding(
                    padding: EdgeInsets.all(32),
                    child: CircularProgressIndicator(),
                  ),
                ),
              )
            else if (_products.isEmpty)
              const SliverToBoxAdapter(
                child: Center(
                  child: Padding(
                    padding: EdgeInsets.all(32),
                    child: Text(
                      'Belum ada produk di toko ini.',
                      style: TextStyle(color: Colors.grey),
                    ),
                  ),
                ),
              )
            else
              SliverPadding(
                padding: const EdgeInsets.fromLTRB(16, 0, 16, 24),
                sliver: SliverGrid(
                  delegate: SliverChildBuilderDelegate((context, index) {
                    final product = _products[index];
                    final price =
                        (product['price'] is num)
                            ? (product['price'] as num).toInt()
                            : 0;
                    final productName = product['name']?.toString() ?? '';
                    final dynamicRating = ReviewController.instance
                        .getAverageRating(productName);
                    final dynamicSold = OrderController.instance.getSoldCount(
                      productName,
                    );

                    return InkWell(
                      borderRadius: BorderRadius.circular(18),
                      onTap: () {
                        Navigator.push(
                          context,
                          MaterialPageRoute(
                            builder: (_) => ProductScreen(product: product),
                          ),
                        );
                      },
                      child: Container(
                        decoration: BoxDecoration(
                          color: Colors.white,
                          borderRadius: BorderRadius.circular(18),
                          border: Border.all(color: const Color(0xFFE8EFEA)),
                          boxShadow: [
                            BoxShadow(
                              color: Colors.black.withValues(alpha: 0.04),
                              blurRadius: 12,
                              offset: const Offset(0, 4),
                            ),
                          ],
                        ),
                        clipBehavior: Clip.antiAlias,
                        child: Column(
                          crossAxisAlignment: CrossAxisAlignment.start,
                          children: [
                            Flexible(
                              flex: 8,
                              child: Container(
                                width: double.infinity,
                                margin: const EdgeInsets.fromLTRB(9, 9, 9, 5),
                                decoration: BoxDecoration(
                                  color: const Color(0xFFF4F8F5),
                                  borderRadius: BorderRadius.circular(13),
                                  border: Border.all(
                                    color: const Color(0xFFE8EFEA),
                                  ),
                                ),
                                clipBehavior: Clip.antiAlias,
                                child: Stack(
                                  fit: StackFit.expand,
                                  children: [
                                    ClipRect(
                                      child:
                                          (product['image'] != null &&
                                                  product['image']
                                                      .toString()
                                                      .isNotEmpty)
                                              ? Transform.scale(
                                                scale: 1.25,
                                                child: Image.network(
                                                  ApiClient.getAsset(
                                                    product['image'].toString(),
                                                  ),
                                                  width: double.infinity,
                                                  height: double.infinity,
                                                  fit: BoxFit.cover,
                                                  alignment: Alignment.center,
                                                  filterQuality:
                                                      FilterQuality.high,
                                                  errorBuilder:
                                                      (_, __, ___) => Icon(
                                                        product['icon']
                                                                as IconData? ??
                                                            Icons.eco_rounded,
                                                        size: 48,
                                                        color: const Color(
                                                          0xFF24613B,
                                                        ),
                                                      ),
                                                ),
                                              )
                                              : Icon(
                                                product['icon'] as IconData? ??
                                                    Icons.eco_rounded,
                                                size: 48,
                                                color: const Color(0xFF24613B),
                                              ),
                                    ),
                                    if ((product['category']?.toString() ?? '')
                                        .isNotEmpty)
                                      Positioned(
                                        top: 9,
                                        left: 9,
                                        right: 9,
                                        child: Align(
                                          alignment: Alignment.topLeft,
                                          child: Container(
                                            constraints: const BoxConstraints(
                                              maxWidth: 145,
                                            ),
                                            padding: const EdgeInsets.symmetric(
                                              horizontal: 9,
                                              vertical: 5,
                                            ),
                                            decoration: BoxDecoration(
                                              color: const Color(
                                                0xFF163A24,
                                              ).withValues(alpha: 0.84),
                                              borderRadius:
                                                  BorderRadius.circular(20),
                                            ),
                                            child: Text(
                                              product['category'].toString(),
                                              maxLines: 1,
                                              overflow: TextOverflow.ellipsis,
                                              style: const TextStyle(
                                                color: Colors.white,
                                                fontSize: 10,
                                                fontWeight: FontWeight.w600,
                                              ),
                                            ),
                                          ),
                                        ),
                                      ),
                                  ],
                                ),
                              ),
                            ),
                            Expanded(
                              flex: 3,
                              child: Padding(
                                padding: const EdgeInsets.fromLTRB(
                                  11,
                                  4,
                                  11,
                                  12,
                                ),
                                child: Column(
                                  crossAxisAlignment: CrossAxisAlignment.start,
                                  mainAxisSize: MainAxisSize.min,
                                  children: [
                                    Text(
                                      productName,
                                      maxLines: 2,
                                      overflow: TextOverflow.ellipsis,
                                      style: const TextStyle(
                                        fontSize: 13.5,
                                        fontWeight: FontWeight.w700,
                                        color: Color(0xFF163A24),
                                        height: 1.25,
                                      ),
                                    ),
                                    const SizedBox(height: 6),
                                    Text(
                                      'Rp ${_formatPrice(price)}',
                                      maxLines: 1,
                                      overflow: TextOverflow.ellipsis,
                                      style: const TextStyle(
                                        color: Color(0xFF24613B),
                                        fontSize: 15,
                                        fontWeight: FontWeight.w800,
                                      ),
                                    ),
                                    const SizedBox(height: 5),
                                    Row(
                                      children: [
                                        Icon(
                                          Icons.star_rounded,
                                          color: Colors.amber.shade700,
                                          size: 16,
                                        ),
                                        const SizedBox(width: 3),
                                        Text(
                                          dynamicRating > 0
                                              ? dynamicRating.toStringAsFixed(1)
                                              : '-',
                                          style: const TextStyle(
                                            color: Color(0xFF163A24),
                                            fontSize: 11.5,
                                            fontWeight: FontWeight.w700,
                                          ),
                                        ),
                                        const SizedBox(width: 5),
                                        Expanded(
                                          child: Text(
                                            '• $dynamicSold terjual',
                                            maxLines: 1,
                                            overflow: TextOverflow.ellipsis,
                                            style: const TextStyle(
                                              color: Color(0xFF7B8B81),
                                              fontSize: 11,
                                            ),
                                          ),
                                        ),
                                      ],
                                    ),
                                  ],
                                ),
                              ),
                            ),
                          ],
                        ),
                      ),
                    );
                  }, childCount: _products.length),
                  gridDelegate: const SliverGridDelegateWithFixedCrossAxisCount(
                    crossAxisCount: 2,
                    mainAxisSpacing: 12,
                    crossAxisSpacing: 12,
                    childAspectRatio: 0.75,
                  ),
                ),
              ),
          ],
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

class _StoreStat extends StatelessWidget {
  final String value;
  final String label;

  const _StoreStat({required this.value, required this.label});

  @override
  Widget build(BuildContext context) {
    return Column(
      children: [
        Text(
          value,
          style: const TextStyle(
            color: Color(0xFF163A24),
            fontSize: 17,
            fontWeight: FontWeight.w800,
          ),
        ),
        const SizedBox(height: 4),
        Text(
          label,
          style: const TextStyle(
            color: Color(0xFF5D6F63),
            fontSize: 10,
            fontWeight: FontWeight.w600,
          ),
        ),
      ],
    );
  }
}
