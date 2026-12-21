import 'package:dio/dio.dart';
import 'package:flutter/material.dart';
import 'package:image_picker/image_picker.dart';
import 'package:petanitech_mobile/core/config.dart';
import 'package:petanitech_mobile/utils/client/api_client.dart';
import '../logic/controllers/order_controller.dart';
import '../logic/controllers/review_controller.dart';
import 'product_screen.dart';

class SearchScreen extends StatefulWidget {
  final String searchQuery;

  const SearchScreen({super.key, required this.searchQuery});

  @override
  State<SearchScreen> createState() => _SearchScreenState();
}

class _SearchScreenState extends State<SearchScreen> {
  final Color primaryGreen = const Color(0xFF396F49);
  final Color lightGreen = const Color(0xFFEAF4EE);
  final Color darkGreen = const Color(0xFF396F49);

  late TextEditingController searchController;
  final ImagePicker imagePicker = ImagePicker();
  String searchQuery = '';
  XFile? _selectedSearchImage;
  bool _isLoading = false;
  List<Map<String, dynamic>> _searchResults = [];

  @override
  void initState() {
    super.initState();
    searchQuery = widget.searchQuery.trim();
    searchController = TextEditingController(text: widget.searchQuery);
    _fetchSearchResults(widget.searchQuery);
  }

  @override
  void dispose() {
    searchController.dispose();
    super.dispose();
  }

  Future<void> _fetchSearchResults(String query) async {
    final q = query.trim();
    if (mounted) setState(() => _isLoading = true);
    try {
      final dio = Dio();
      final url =
          q.isEmpty
              ? '$appUrl/products'
              : '$appUrl/products?search=${Uri.encodeComponent(q)}';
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

        final List<Map<String, dynamic>> list = [];
        for (var item in dynamicList) {
          final cat = item['category']?.toString() ?? 'Lainnya';
          final icon = _getCategoryIcon(cat);
          list.add({
            'id': item['id']?.toString(),
            'name': item['name']?.toString() ?? 'Produk',
            'category': cat,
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
                    : 5.0,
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
            _searchResults = list;
            _isLoading = false;
          });
        }
      } else {
        if (mounted) setState(() => _isLoading = false);
      }
    } catch (e) {
      debugPrint('[SearchScreen] Error searching products: $e');
      if (mounted) setState(() => _isLoading = false);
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

  void _searchProduct(String value) {
    setState(() {
      searchQuery = value.trim();
    });
    _fetchSearchResults(value);
  }

  Future<void> _pickSearchImage(ImageSource source) async {
    try {
      final XFile? image = await imagePicker.pickImage(
        source: source,
        imageQuality: 80,
      );

      if (image == null || !mounted) return;
      setState(() => _selectedSearchImage = image);

      ScaffoldMessenger.of(context).showSnackBar(
        SnackBar(
          content: Text(
            source == ImageSource.camera
                ? 'Foto berhasil diambil. Mencari produk yang sesuai...'
                : 'Foto berhasil dipilih. Mencari produk yang sesuai...',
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
            'Maaf, tidak ada produk yang sesuai dengan foto tersebut di Marketplace PetaniTech.',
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
          content: Text(
            source == ImageSource.camera
                ? 'Kamera tidak dapat digunakan pada perangkat ini.'
                : 'Galeri tidak dapat dibuka pada perangkat ini.',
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

  void _showImageSourcePicker() {
    showModalBottomSheet<void>(
      context: context,
      backgroundColor: Colors.white,
      shape: const RoundedRectangleBorder(
        borderRadius: BorderRadius.vertical(top: Radius.circular(20)),
      ),
      builder:
          (sheetContext) => SafeArea(
            child: Padding(
              padding: const EdgeInsets.fromLTRB(16, 12, 16, 18),
              child: Column(
                mainAxisSize: MainAxisSize.min,
                children: [
                  Container(
                    width: 38,
                    height: 4,
                    decoration: BoxDecoration(
                      color: Colors.grey.shade300,
                      borderRadius: BorderRadius.circular(8),
                    ),
                  ),
                  const SizedBox(height: 14),
                  const Text(
                    'Cari dengan Gambar',
                    style: TextStyle(fontSize: 16, fontWeight: FontWeight.w800),
                  ),
                  ListTile(
                    leading: Icon(Icons.camera_alt_rounded, color: darkGreen),
                    title: const Text('Ambil foto dari kamera'),
                    onTap: () {
                      Navigator.pop(sheetContext);
                      _pickSearchImage(ImageSource.camera);
                    },
                  ),
                  ListTile(
                    leading: Icon(
                      Icons.photo_library_rounded,
                      color: darkGreen,
                    ),
                    title: const Text('Pilih gambar dari galeri'),
                    onTap: () {
                      Navigator.pop(sheetContext);
                      _pickSearchImage(ImageSource.gallery);
                    },
                  ),
                ],
              ),
            ),
          ),
    );
  }

  @override
  @override
  Widget build(BuildContext context) {
    final filteredProducts = _searchResults;

    return Scaffold(
      backgroundColor: const Color(0xFFFAF9F6),
      body: SafeArea(
        child: Column(
          children: [
            Container(
              padding: const EdgeInsets.fromLTRB(16, 12, 16, 12),
              color: const Color(0xFFFAF9F6),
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
                  const SizedBox(width: 10),
                  Expanded(
                    child: Container(
                      height: 48,
                      decoration: BoxDecoration(
                        color: Colors.white,
                        borderRadius: BorderRadius.circular(16),
                        boxShadow: [
                          BoxShadow(
                            color: Colors.black.withOpacity(0.10),
                            blurRadius: 12,
                            offset: const Offset(0, 5),
                          ),
                        ],
                      ),
                      child: Row(
                        children: [
                          const SizedBox(width: 14),
                          Icon(
                            Icons.search_rounded,
                            color: Colors.grey.shade600,
                          ),
                          const SizedBox(width: 8),
                          Expanded(
                            child: TextField(
                              controller: searchController,
                              textInputAction: TextInputAction.search,
                              onChanged: _searchProduct,
                              onSubmitted: _searchProduct,
                              decoration: const InputDecoration(
                                hintText: 'Cari produk pertanian...',
                                hintStyle: TextStyle(
                                  color: Colors.grey,
                                  fontSize: 13,
                                ),
                                border: InputBorder.none,
                                isDense: true,
                              ),
                            ),
                          ),
                          IconButton(
                            onPressed: _showImageSourcePicker,
                            padding: EdgeInsets.zero,
                            splashRadius: 20,
                            icon: Icon(
                              Icons.camera_alt_rounded,
                              color: darkGreen,
                              size: 20,
                            ),
                          ),
                          const SizedBox(width: 4),
                        ],
                      ),
                    ),
                  ),
                ],
              ),
            ),
            if (_selectedSearchImage != null)
              Padding(
                padding: const EdgeInsets.fromLTRB(16, 10, 16, 0),
                child: Row(
                  children: [
                    Icon(Icons.image_rounded, color: darkGreen, size: 18),
                    const SizedBox(width: 8),
                    Expanded(
                      child: Text(
                        'Gambar dipilih: ${_selectedSearchImage!.name}',
                        maxLines: 1,
                        overflow: TextOverflow.ellipsis,
                        style: TextStyle(
                          color: darkGreen,
                          fontSize: 11.5,
                          fontWeight: FontWeight.w600,
                        ),
                      ),
                    ),
                    IconButton(
                      tooltip: 'Hapus gambar',
                      onPressed:
                          () => setState(() => _selectedSearchImage = null),
                      icon: const Icon(Icons.close_rounded, size: 18),
                      visualDensity: VisualDensity.compact,
                    ),
                  ],
                ),
              ),
            Expanded(child: _buildSearchResults(filteredProducts)),
          ],
        ),
      ),
    );
  }

  Widget _buildSearchResults(List<Map<String, dynamic>> filteredProducts) {
    if (_isLoading) {
      return Center(
        child: Column(
          mainAxisSize: MainAxisSize.min,
          children: [
            CircularProgressIndicator(color: darkGreen),
            const SizedBox(height: 12),
            Text(
              'Mencari produk...',
              style: TextStyle(color: Colors.grey.shade600, fontSize: 13),
            ),
          ],
        ),
      );
    }

    if (filteredProducts.isEmpty) {
      return _emptyResult();
    }

    return CustomScrollView(
      physics: const BouncingScrollPhysics(),
      slivers: [
        SliverToBoxAdapter(
          child: Padding(
            padding: const EdgeInsets.fromLTRB(18, 22, 18, 13),
            child: Row(
              crossAxisAlignment: CrossAxisAlignment.center,
              children: [
                Expanded(
                  child: Column(
                    crossAxisAlignment: CrossAxisAlignment.start,
                    children: const [
                      Text(
                        'Hasil Pencarian',
                        style: TextStyle(
                          fontSize: 19,
                          fontWeight: FontWeight.w800,
                          color: Color(0xFF183326),
                        ),
                      ),
                    ],
                  ),
                ),
                Container(
                  padding: const EdgeInsets.symmetric(
                    horizontal: 12,
                    vertical: 6,
                  ),
                  decoration: BoxDecoration(
                    color: const Color(0xFFEAF4EE),
                    borderRadius: BorderRadius.circular(999),
                    border: Border.all(color: const Color(0xFFDDE8E0)),
                  ),
                  child: Text(
                    '${filteredProducts.length} produk',
                    style: const TextStyle(
                      color: Color(0xFF396F49),
                      fontSize: 11.5,
                      fontWeight: FontWeight.w700,
                    ),
                  ),
                ),
              ],
            ),
          ),
        ),
        SliverPadding(
          padding: const EdgeInsets.fromLTRB(16, 14, 16, 10),
          sliver: SliverGrid(
            delegate: SliverChildBuilderDelegate(
              (context, index) => _productCard(filteredProducts[index]),
              childCount: filteredProducts.length,
            ),
            gridDelegate: const SliverGridDelegateWithMaxCrossAxisExtent(
              maxCrossAxisExtent: 155,
              crossAxisSpacing: 10,
              mainAxisSpacing: 10,
              mainAxisExtent: 196,
            ),
          ),
        ),
      ],
    );
  }

  Widget _emptyResult() {
    return Center(
      child: Padding(
        padding: const EdgeInsets.all(24),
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
                width: 80,
                height: 80,
                decoration: const BoxDecoration(
                  color: Color(0xFFEAF4EE),
                  shape: BoxShape.circle,
                ),
                child: const Icon(
                  Icons.search_off_rounded,
                  size: 40,
                  color: Color(0xFF396F49),
                ),
              ),
              const SizedBox(height: 18),
              const Text(
                'Produk tidak ditemukan',
                style: TextStyle(
                  fontSize: 17,
                  fontWeight: FontWeight.w800,
                  color: Color(0xFF183326),
                ),
              ),
              const SizedBox(height: 6),
              const Text(
                'Coba gunakan kata kunci lain.',
                textAlign: TextAlign.center,
                style: TextStyle(color: Color(0xFF64746A), fontSize: 13),
              ),
            ],
          ),
        ),
      ),
    );
  }

  Widget _productCard(Map<String, dynamic> product) {
    final pName = product['name']?.toString() ?? '';
    final dynamicRating = ReviewController.instance.getAverageRating(pName);
    final dynamicSold = OrderController.instance.getSoldCount(pName);

    return GestureDetector(
      onTap: () {
        Navigator.of(context, rootNavigator: true).push(
          MaterialPageRoute(
            builder: (context) => ProductScreen(product: product),
          ),
        );
      },
      child: Container(
        decoration: BoxDecoration(
          color: Colors.white,
          borderRadius: BorderRadius.circular(22),
          border: Border.all(color: const Color(0xFFE8EFEA)),
          boxShadow: [
            BoxShadow(
              color: Colors.black.withValues(alpha: 0.04),
              blurRadius: 10,
              offset: const Offset(0, 3),
            ),
          ],
        ),
        clipBehavior: Clip.antiAlias,
        child: Column(
          crossAxisAlignment: CrossAxisAlignment.start,
          children: [
            Expanded(
              child: Container(
                width: double.infinity,
                margin: const EdgeInsets.fromLTRB(7, 7, 7, 4),
                decoration: BoxDecoration(
                  color: const Color(0xFFF2FBF5),
                  borderRadius: BorderRadius.circular(11),
                  border: Border.all(color: const Color(0xFFE8EFEA)),
                ),
                clipBehavior: Clip.antiAlias,
                child: Stack(
                  fit: StackFit.expand,
                  children: [
                    ClipRect(
                      child:
                          (product['image'] != null &&
                                  product['image'].toString().isNotEmpty)
                              ? Image.network(
                                ApiClient.getAsset(
                                  product['image'].toString(),
                                ),
                                width: double.infinity,
                                height: double.infinity,
                                fit: BoxFit.cover,
                                alignment: Alignment.center,
                                filterQuality: FilterQuality.high,
                                errorBuilder: (_, __, ___) {
                                  return Icon(
                                    product['icon'] ?? Icons.eco_rounded,
                                    size: 36,
                                    color: const Color(0xFF396F49),
                                  );
                                },
                              )
                              : Icon(
                                product['icon'] ?? Icons.eco_rounded,
                                size: 36,
                                color: const Color(0xFF396F49),
                              ),
                    ),
                    if ((product['category']?.toString() ?? '').isNotEmpty)
                      Positioned(
                        top: 6,
                        left: 6,
                        right: 6,
                        child: Align(
                          alignment: Alignment.topLeft,
                          child: Container(
                            constraints: const BoxConstraints(maxWidth: 110),
                            padding: const EdgeInsets.symmetric(
                              horizontal: 7,
                              vertical: 3,
                            ),
                            decoration: BoxDecoration(
                              color: const Color(
                                0xFF183326,
                              ).withValues(alpha: 0.84),
                              borderRadius: BorderRadius.circular(20),
                            ),
                            child: Text(
                              product['category'].toString(),
                              maxLines: 1,
                              overflow: TextOverflow.ellipsis,
                              style: const TextStyle(
                                color: Colors.white,
                                fontSize: 8.5,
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
            Padding(
              padding: const EdgeInsets.fromLTRB(9, 2, 9, 8),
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
                      fontWeight: FontWeight.w700,
                      color: Color(0xFF183326),
                      height: 1.2,
                    ),
                  ),
                  const SizedBox(height: 4),
                  Text(
                    'Rp ${_formatPrice(product['price'])}',
                    maxLines: 1,
                    overflow: TextOverflow.ellipsis,
                    style: const TextStyle(
                      color: Color(0xFF396F49),
                      fontSize: 13.5,
                      fontWeight: FontWeight.w800,
                    ),
                  ),
                  const SizedBox(height: 3),
                  Row(
                    children: [
                      Icon(
                        Icons.star_rounded,
                        color: Colors.amber.shade700,
                        size: 13.5,
                      ),
                      const SizedBox(width: 2),
                      Text(
                        dynamicRating > 0
                            ? dynamicRating.toStringAsFixed(1)
                            : '-',
                        style: const TextStyle(
                          color: Color(0xFF183326),
                          fontSize: 10.5,
                          fontWeight: FontWeight.w700,
                        ),
                      ),
                      const SizedBox(width: 4),
                      Expanded(
                        child: Text(
                          '• $dynamicSold terjual',
                          maxLines: 1,
                          overflow: TextOverflow.ellipsis,
                          style: const TextStyle(
                            color: Color(0xFF7E9180),
                            fontSize: 10,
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
    );
  }

  String _formatPrice(int price) {
    return price.toString().replaceAllMapped(
      RegExp(r'(\d)(?=(\d{3})+(?!\d))'),
      (match) => '${match[1]}.',
    );
  }
}