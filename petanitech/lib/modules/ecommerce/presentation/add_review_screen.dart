import 'package:flutter/foundation.dart';
import 'package:flutter/material.dart';
import 'package:image_picker/image_picker.dart';
import 'package:petanitech_mobile/data/repositories/user_repository.dart';
import 'package:petanitech_mobile/utils/client/api_client.dart';
import '../logic/controllers/order_controller.dart';
import '../logic/controllers/review_controller.dart';
import '../logic/models/order_model.dart';
import '../logic/models/review_model.dart';
import '../logic/services/review_storage_service.dart';
import 'widgets/order_product_helper.dart';

class AddReviewScreen extends StatefulWidget {
  final OrderModel order;

  const AddReviewScreen({super.key, required this.order});

  @override
  State<AddReviewScreen> createState() => _AddReviewScreenState();
}

class _AddReviewScreenState extends State<AddReviewScreen> {
  final Color primaryGreen = const Color(0xFF396F49);
  final Color lightGreen = const Color(0xFFEAF4EE);
  final Color darkGreen = const Color(0xFF396F49);

  int _productRating = 0;
  int _courierRating = 0;
  final TextEditingController _commentController = TextEditingController();
  final List<String> _photoPaths = [];
  final Map<String, Uint8List> _previewBytes = {};
  final ImagePicker _picker = ImagePicker();
  final ReviewStorageService _reviewStorage = ReviewStorageService();
  bool _isUploadingPhoto = false;
  bool _isSubmitting = false;
  String? _userId;
  String? _userName;
  String? _userAvatar;

  @override
  void initState() {
    super.initState();
    _loadCurrentUser();
  }

  Future<void> _loadCurrentUser() async {
    try {
      final res = await UserRepository().getMe();
      res.fold((_) {}, (user) {
        if (!mounted) return;
        final fullName =
            '${user.firstName ?? ''} ${user.lastName ?? ''}'.trim();
        setState(() {
          _userId = user.id;
          if (fullName.isNotEmpty) _userName = fullName;
          if (user.avatar != null && user.avatar!.trim().isNotEmpty) {
            _userAvatar = user.avatar!.trim();
          }
        });
      });
    } catch (_) {}
  }

  @override
  void dispose() {
    _commentController.dispose();
    super.dispose();
  }

  Future<void> _pickImage(ImageSource source) async {
    try {
      final XFile? file = await _picker.pickImage(
        source: source,
        imageQuality: 80,
      );
      if (file == null) return;

      if (mounted) setState(() => _isUploadingPhoto = true);

      final bytes = await file.readAsBytes();
      final uploadedPath = await _reviewStorage.uploadReviewImage(file);

      if (!mounted) return;

      if (uploadedPath != null && uploadedPath.isNotEmpty) {
        setState(() {
          _photoPaths.add(uploadedPath);
          _previewBytes[uploadedPath] = bytes;
          _isUploadingPhoto = false;
        });
      } else {
        setState(() => _isUploadingPhoto = false);
        ScaffoldMessenger.of(context).showSnackBar(
          const SnackBar(
            content: Text(
              'Gagal mengunggah foto ke server. Pastikan backend aktif dan coba lagi.',
            ),
            behavior: SnackBarBehavior.floating,
          ),
        );
      }
    } catch (e) {
      if (mounted) {
        setState(() => _isUploadingPhoto = false);
        ScaffoldMessenger.of(context).showSnackBar(
          SnackBar(
            content: Text('Gagal memilih foto: $e'),
            behavior: SnackBarBehavior.floating,
          ),
        );
      }
    }
  }

  void _showImageSourceModal() {
    if (kIsWeb) {
      _pickImage(ImageSource.gallery);
      return;
    }

    showModalBottomSheet(
      context: context,
      backgroundColor: Colors.white,
      shape: const RoundedRectangleBorder(
        borderRadius: BorderRadius.vertical(top: Radius.circular(20)),
      ),
      builder:
          (ctx) => SafeArea(
            child: Padding(
              padding: const EdgeInsets.symmetric(horizontal: 16, vertical: 18),
              child: Column(
                mainAxisSize: MainAxisSize.min,
                children: [
                  const Text(
                    'Pilih Sumber Foto',
                    style: TextStyle(fontSize: 16, fontWeight: FontWeight.w800),
                  ),
                  const SizedBox(height: 16),
                  ListTile(
                    leading: Container(
                      padding: const EdgeInsets.all(8),
                      decoration: BoxDecoration(
                        color: lightGreen,
                        shape: BoxShape.circle,
                      ),
                      child: Icon(Icons.camera_alt_rounded, color: darkGreen),
                    ),
                    title: const Text(
                      'Ambil dari Kamera',
                      style: TextStyle(fontWeight: FontWeight.w700),
                    ),
                    onTap: () {
                      Navigator.pop(ctx);
                      _pickImage(ImageSource.camera);
                    },
                  ),
                  ListTile(
                    leading: Container(
                      padding: const EdgeInsets.all(8),
                      decoration: BoxDecoration(
                        color: lightGreen,
                        shape: BoxShape.circle,
                      ),
                      child: Icon(Icons.photo_library_rounded, color: darkGreen),
                    ),
                    title: const Text(
                      'Pilih dari Galeri',
                      style: TextStyle(fontWeight: FontWeight.w700),
                    ),
                    onTap: () {
                      Navigator.pop(ctx);
                      _pickImage(ImageSource.gallery);
                    },
                  ),
                ],
              ),
            ),
          ),
    );
  }

  Future<void> _submitReview() async {
    if (_productRating < 1) {
      ScaffoldMessenger.of(context).showSnackBar(
        const SnackBar(
          content: Text('Silakan pilih rating bintang produk (1–5) terlebih dahulu.'),
          behavior: SnackBarBehavior.floating,
        ),
      );
      return;
    }

    final comment = _commentController.text.trim();
    if (comment.isEmpty) {
      ScaffoldMessenger.of(context).showSnackBar(
        const SnackBar(
          content: Text('Silakan tulis ulasan tentang produk ini.'),
          behavior: SnackBarBehavior.floating,
        ),
      );
      return;
    }

    setState(() => _isSubmitting = true);

    final firstItem =
        widget.order.items.isNotEmpty ? widget.order.items.first : null;

    final review = ReviewModel(
      id: 'REV-${DateTime.now().millisecondsSinceEpoch}',
      orderId: widget.order.id,
      productId: firstItem?.productId,
      productName: firstItem?.productName ?? 'Produk Pertanian',
      variant: firstItem?.variant,
      userId: _userId,
      userName:
          (_userName != null && _userName!.isNotEmpty)
              ? _userName!
              : (widget.order.receiver.isNotEmpty
                  ? widget.order.receiver
                  : 'Petani Modern'),
      userAvatar: _userAvatar,
      rating: _productRating,
      courierRating: _courierRating,
      comment: comment,
      photoPaths: List.from(_photoPaths),
      createdAt: DateTime.now(),
    );

    final savedToDb = await reviewController.addReview(review);
    await orderController.markReviewed(widget.order.id);

    if (!mounted) return;
    setState(() => _isSubmitting = false);

    ScaffoldMessenger.of(context).showSnackBar(
      SnackBar(
        content: Row(
          children: [
            Icon(
              savedToDb ? Icons.check_circle_rounded : Icons.info_outline_rounded,
              color: Colors.white,
              size: 20,
            ),
            const SizedBox(width: 10),
            Expanded(
              child: Text(
                savedToDb
                    ? 'Ulasan & rating berhasil disimpan ke server! Terima kasih.'
                    : 'Ulasan disimpan lokal (server sedang tidak terjangkau).',
              ),
            ),
          ],
        ),
        backgroundColor: savedToDb ? darkGreen : Colors.orange.shade800,
        behavior: SnackBarBehavior.floating,
      ),
    );

    Navigator.pop(context, true);
  }

  String _ratingLabel(int rating) => switch (rating) {
        0 => 'Ketuk bintang untuk memberi nilai (1–5)',
        1 => 'Sangat Buruk',
        2 => 'Buruk',
        3 => 'Cukup',
        4 => 'Puas',
        5 => 'Sangat Puas!',
        _ => '',
      };

  @override
  Widget build(BuildContext context) {
    final firstItem =
        widget.order.items.isNotEmpty ? widget.order.items.first : null;

    return Scaffold(
      backgroundColor: const Color(0xFFFAF9F6),
      appBar: AppBar(
        title: const Text(
          'Beri Penilaian',
          style: TextStyle(
            fontWeight: FontWeight.w800,
            fontSize: 18,
            color: Color(0xFF183326),
          ),
        ),
        backgroundColor: const Color(0xFFFAF9F6),
        surfaceTintColor: const Color(0xFFFAF9F6),
        elevation: 0,
        scrolledUnderElevation: 0,
        leading: IconButton(
          onPressed: () => Navigator.pop(context),
          icon: const Icon(
            Icons.arrow_back_ios_new_rounded,
            color: Color(0xFF183326),
            size: 19,
          ),
        ),
      ),
      body: ListView(
        physics: const BouncingScrollPhysics(),
        padding: const EdgeInsets.all(16),
        children: [
          // Info Produk yang diulas (bisa diklik ke halaman produk)
          if (firstItem != null)
            InkWell(
              onTap:
                  () => openProductFromOrderItem(
                    context,
                    widget.order,
                    firstItem,
                  ),
              borderRadius: BorderRadius.circular(22),
              child: Container(
                padding: const EdgeInsets.all(14),
                decoration: BoxDecoration(
                  color: Colors.white,
                  borderRadius: BorderRadius.circular(22),
                  border: Border.all(color: const Color(0xFFE8EFEA)),
                ),
                child: Row(
                  children: [
                    Container(
                      width: 52,
                      height: 52,
                      decoration: BoxDecoration(
                        color: lightGreen,
                        borderRadius: BorderRadius.circular(12),
                      ),
                      clipBehavior: Clip.antiAlias,
                      child:
                          (firstItem.image != null &&
                                  firstItem.image!.trim().isNotEmpty)
                              ? Image.network(
                                ApiClient.getAsset(firstItem.image!.trim()),
                                width: 52,
                                height: 52,
                                fit: BoxFit.cover,
                                errorBuilder:
                                    (_, __, ___) => Icon(
                                      firstItem.icon,
                                      color: darkGreen,
                                      size: 28,
                                    ),
                              )
                              : Icon(
                                firstItem.icon,
                                color: darkGreen,
                                size: 28,
                              ),
                    ),
                    const SizedBox(width: 12),
                    Expanded(
                      child: Column(
                        crossAxisAlignment: CrossAxisAlignment.start,
                        children: [
                          Text(
                            firstItem.productName,
                            maxLines: 2,
                            overflow: TextOverflow.ellipsis,
                            style: const TextStyle(
                              fontWeight: FontWeight.w800,
                              fontSize: 13.5,
                            ),
                          ),
                          if (firstItem.variant != null &&
                              firstItem.variant!.isNotEmpty) ...[
                            const SizedBox(height: 3),
                            Text(
                              'Varian: ${firstItem.variant}',
                              style: TextStyle(
                                color: Colors.grey.shade600,
                                fontSize: 11.5,
                              ),
                            ),
                          ],
                        ],
                      ),
                    ),
                    Icon(
                      Icons.chevron_right_rounded,
                      color: Colors.grey.shade500,
                      size: 20,
                    ),
                  ],
                ),
              ),
            ),

          const SizedBox(height: 14),

          // Rating Produk
          Container(
            padding: const EdgeInsets.all(18),
            decoration: BoxDecoration(
              color: Colors.white,
              borderRadius: BorderRadius.circular(22),
              border: Border.all(color: const Color(0xFFE9EDE5)),
            ),
            child: Column(
              children: [
                const Text(
                  'Kualitas Produk',
                  style: TextStyle(fontSize: 15, fontWeight: FontWeight.w800),
                ),
                const SizedBox(height: 4),
                Text(
                  _ratingLabel(_productRating),
                  style: TextStyle(
                    fontSize: 12.5,
                    fontWeight: FontWeight.w700,
                    color:
                        _productRating == 0 ? Colors.grey.shade600 : darkGreen,
                  ),
                ),
                const SizedBox(height: 12),
                Row(
                  mainAxisAlignment: MainAxisAlignment.center,
                  children: List.generate(5, (index) {
                    final star = index + 1;
                    return IconButton(
                      onPressed: () => setState(() => _productRating = star),
                      icon: Icon(
                        star <= _productRating
                            ? Icons.star_rounded
                            : Icons.star_outline_rounded,
                        color:
                            star <= _productRating
                                ? Colors.amber.shade700
                                : Colors.grey.shade400,
                        size: 38,
                      ),
                    );
                  }),
                ),
              ],
            ),
          ),

          const SizedBox(height: 14),

          // Ulasan Teks & Foto
          Container(
            padding: const EdgeInsets.all(18),
            decoration: BoxDecoration(
              color: Colors.white,
              borderRadius: BorderRadius.circular(22),
              border: Border.all(color: const Color(0xFFE9EDE5)),
            ),
            child: Column(
              crossAxisAlignment: CrossAxisAlignment.start,
              children: [
                const Text(
                  'Tulis Ulasan Anda',
                  style: TextStyle(fontSize: 14.5, fontWeight: FontWeight.w800),
                ),
                const SizedBox(height: 10),
                TextField(
                  controller: _commentController,
                  maxLines: 4,
                  maxLength: 500,
                  style: const TextStyle(fontSize: 13),
                  decoration: InputDecoration(
                    hintText:
                        'Bagikan kepuasan Anda mengenai kualitas barang, efektivitas penggunaan, atau kesesuaian deskripsi...',
                    hintStyle: TextStyle(
                      color: Colors.grey.shade400,
                      fontSize: 12.5,
                      height: 1.4,
                    ),
                    filled: true,
                    fillColor: const Color(0xFFF9FAF8),
                    border: OutlineInputBorder(
                      borderRadius: BorderRadius.circular(14),
                      borderSide: const BorderSide(color: Color(0xFFE4E8E1)),
                    ),
                    enabledBorder: OutlineInputBorder(
                      borderRadius: BorderRadius.circular(14),
                      borderSide: const BorderSide(color: Color(0xFFE4E8E1)),
                    ),
                    focusedBorder: OutlineInputBorder(
                      borderRadius: BorderRadius.circular(14),
                      borderSide: BorderSide(color: primaryGreen, width: 1.5),
                    ),
                  ),
                ),
                const SizedBox(height: 10),
                const Text(
                  'Foto Produk (Opsional)',
                  style: TextStyle(fontSize: 13, fontWeight: FontWeight.w700),
                ),
                const SizedBox(height: 8),
                Wrap(
                  spacing: 10,
                  runSpacing: 10,
                  children: [
                    ..._photoPaths.asMap().entries.map((entry) {
                      final idx = entry.key;
                      final path = entry.value;
                      final memBytes = _previewBytes[path];
                      return Stack(
                        clipBehavior: Clip.none,
                        children: [
                          ClipRRect(
                            borderRadius: BorderRadius.circular(12),
                            child:
                                memBytes != null
                                    ? Image.memory(
                                      memBytes,
                                      width: 72,
                                      height: 72,
                                      fit: BoxFit.cover,
                                    )
                                    : ReviewPhotoWidget(
                                      path: path,
                                      width: 72,
                                      height: 72,
                                    ),
                          ),
                          Positioned(
                            top: -6,
                            right: -6,
                            child: GestureDetector(
                              onTap: () {
                                setState(() {
                                  _photoPaths.removeAt(idx);
                                  _previewBytes.remove(path);
                                });
                              },
                              child: Container(
                                padding: const EdgeInsets.all(3),
                                decoration: const BoxDecoration(
                                  color: Colors.redAccent,
                                  shape: BoxShape.circle,
                                ),
                                child: const Icon(
                                  Icons.close_rounded,
                                  size: 14,
                                  color: Colors.white,
                                ),
                              ),
                            ),
                          ),
                        ],
                      );
                    }),
                    if (_photoPaths.length < 5)
                      InkWell(
                        onTap: _isUploadingPhoto ? null : _showImageSourceModal,
                        borderRadius: BorderRadius.circular(12),
                        child: Container(
                          width: 72,
                          height: 72,
                          decoration: BoxDecoration(
                            color: const Color(0xFFF4F6F2),
                            borderRadius: BorderRadius.circular(12),
                            border: Border.all(
                              color: const Color(0xFFD8DED3),
                              style: BorderStyle.solid,
                            ),
                          ),
                          child:
                              _isUploadingPhoto
                                  ? Center(
                                    child: SizedBox(
                                      width: 22,
                                      height: 22,
                                      child: CircularProgressIndicator(
                                        strokeWidth: 2,
                                        color: darkGreen,
                                      ),
                                    ),
                                  )
                                  : Column(
                                    mainAxisAlignment: MainAxisAlignment.center,
                                    children: [
                                      Icon(
                                        Icons.add_a_photo_outlined,
                                        color: darkGreen,
                                        size: 24,
                                      ),
                                      const SizedBox(height: 4),
                                      Text(
                                        'Tambah',
                                        style: TextStyle(
                                          color: darkGreen,
                                          fontSize: 10,
                                          fontWeight: FontWeight.w700,
                                        ),
                                      ),
                                    ],
                                  ),
                        ),
                      ),
                  ],
                ),
              ],
            ),
          ),

          const SizedBox(height: 14),

          // Rating Pelayanan Kurir & Pengiriman
          Container(
            padding: const EdgeInsets.all(18),
            decoration: BoxDecoration(
              color: Colors.white,
              borderRadius: BorderRadius.circular(22),
              border: Border.all(color: const Color(0xFFE9EDE5)),
            ),
            child: Column(
              crossAxisAlignment: CrossAxisAlignment.start,
              children: [
                Row(
                  children: [
                    Icon(
                      Icons.local_shipping_outlined,
                      color: darkGreen,
                      size: 20,
                    ),
                    const SizedBox(width: 8),
                    Expanded(
                      child: Text(
                        'Pelayanan Kurir (${widget.order.courier})',
                        style: const TextStyle(
                          fontSize: 14,
                          fontWeight: FontWeight.w800,
                        ),
                      ),
                    ),
                  ],
                ),
                const SizedBox(height: 4),
                Text(
                  _courierRating == 0
                      ? 'Opsional: ketuk bintang untuk menilai kurir'
                      : 'Nilai kurir: $_courierRating / 5',
                  style: TextStyle(
                    fontSize: 11.5,
                    color: Colors.grey.shade600,
                  ),
                ),
                const SizedBox(height: 8),
                Row(
                  children: List.generate(5, (index) {
                    final star = index + 1;
                    return IconButton(
                      onPressed: () => setState(() => _courierRating = star),
                      icon: Icon(
                        star <= _courierRating
                            ? Icons.star_rounded
                            : Icons.star_outline_rounded,
                        color:
                            star <= _courierRating
                                ? Colors.amber.shade700
                                : Colors.grey.shade400,
                        size: 28,
                      ),
                    );
                  }),
                ),
              ],
            ),
          ),

          const SizedBox(height: 24),

          // Tombol Simpan
          SizedBox(
            width: double.infinity,
            height: 50,
            child: ElevatedButton(
              onPressed:
                  (_isSubmitting || _isUploadingPhoto) ? null : _submitReview,
              style: ElevatedButton.styleFrom(
                backgroundColor: primaryGreen,
                foregroundColor: Colors.white,
                shape: const StadiumBorder(),
              ),
              child:
                  _isSubmitting
                      ? const SizedBox(
                        width: 22,
                        height: 22,
                        child: CircularProgressIndicator(
                          color: Colors.white,
                          strokeWidth: 2,
                        ),
                      )
                      : const Text(
                        'Kirim Penilaian',
                        style: TextStyle(
                          fontSize: 14,
                          fontWeight: FontWeight.w800,
                        ),
                      ),
            ),
          ),
          const SizedBox(height: 20),
        ],
      ),
    );
  }
}