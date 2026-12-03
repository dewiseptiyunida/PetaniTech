import 'dart:io';
import 'package:dio/dio.dart';
import 'package:flutter/foundation.dart';
import 'package:flutter/material.dart';
import 'package:petanitech_mobile/core/config.dart';
import 'package:petanitech_mobile/utils/client/api_client.dart';
import '../../logic/models/order_model.dart';
import '../product_screen.dart';

/// Widget gambar ulasan yang aman untuk Web (Chrome) maupun Android/iOS.
/// Gambar hasil upload backend dirender lewat `Image.network(ApiClient.getAsset(...))`.
class ReviewPhotoWidget extends StatelessWidget {
  final String path;
  final double? width;
  final double? height;
  final BoxFit fit;

  const ReviewPhotoWidget({
    super.key,
    required this.path,
    this.width,
    this.height,
    this.fit = BoxFit.cover,
  });

  bool get _isLocalDevicePath {
    if (kIsWeb) return false;
    return path.startsWith('/') || RegExp(r'^[A-Za-z]:[\\/]').hasMatch(path);
  }

  @override
  Widget build(BuildContext context) {
    final fallback = Container(
      width: width,
      height: height,
      color: Colors.grey.shade200,
      alignment: Alignment.center,
      child: const Icon(Icons.broken_image_rounded, size: 22, color: Colors.black38),
    );

    if (_isLocalDevicePath) {
      return Image.file(
        File(path),
        width: width,
        height: height,
        fit: fit,
        errorBuilder: (_, __, ___) => fallback,
      );
    }

    return Image.network(
      ApiClient.getAsset(path),
      width: width,
      height: height,
      fit: fit,
      errorBuilder: (_, __, ___) => fallback,
    );
  }
}

/// Widget avatar bundar untuk pembeli/penjual/pengulas agar foto profil dari
/// backend selalu tampil di Web (Chrome) maupun Android/iOS dengan fallback rapi.
class UserAvatarWidget extends StatelessWidget {
  final String? avatarUrl;
  final String name;
  final double radius;
  final Color backgroundColor;
  final Color foregroundColor;
  final IconData fallbackIcon;

  const UserAvatarWidget({
    super.key,
    this.avatarUrl,
    required this.name,
    this.radius = 20,
    this.backgroundColor = const Color(0xFFEAF5EE),
    this.foregroundColor = const Color(0xFF24613B),
    this.fallbackIcon = Icons.person_rounded,
  });

  String get _initials {
    final parts =
        name.trim().split(RegExp(r'\s+')).where((e) => e.isNotEmpty).toList();
    if (parts.isEmpty) return '';
    if (parts.length == 1) return parts.first[0].toUpperCase();
    return '${parts.first[0]}${parts.last[0]}'.toUpperCase();
  }

  Widget _buildFallback() {
    final init = _initials;
    if (init.isNotEmpty && fallbackIcon == Icons.person_rounded) {
      return Text(
        init,
        style: TextStyle(
          color: foregroundColor,
          fontWeight: FontWeight.w800,
          fontSize: radius * 0.72,
        ),
      );
    }
    return Icon(fallbackIcon, color: foregroundColor, size: radius * 1.1);
  }

  @override
  Widget build(BuildContext context) {
    final clean = avatarUrl?.trim() ?? '';
    final size = radius * 2;
    return Container(
      width: size,
      height: size,
      decoration: BoxDecoration(
        color: backgroundColor,
        shape: BoxShape.circle,
      ),
      clipBehavior: Clip.antiAlias,
      alignment: Alignment.center,
      child:
          clean.isNotEmpty
              ? Image.network(
                ApiClient.getAsset(clean),
                width: size,
                height: size,
                fit: BoxFit.cover,
                errorBuilder: (_, __, ___) => Center(child: _buildFallback()),
              )
              : _buildFallback(),
    );
  }
}

/// Membuka halaman [ProductScreen] dari item di Riwayat/Detail Pesanan.
/// Mengambil detail terbaru dari backend `/products` jika tersedia agar stok,
/// deskripsi, varian, dan rating selalu akurat, dengan fallback data item pesanan.
Future<void> openProductFromOrderItem(
  BuildContext context,
  OrderModel order,
  OrderItemModel item,
) async {
  Map<String, dynamic> productMap = {
    if (item.productId != null && item.productId!.isNotEmpty)
      'id': item.productId,
    'name': item.productName,
    'category': item.category.isNotEmpty ? item.category : 'Produk',
    'price': item.price,
    'icon': item.icon,
    'icons': [item.icon],
    'image': item.image,
    'shopName': order.shopName,
    'location': 'Indramayu, Jawa Barat',
    if (item.variant != null && item.variant!.isNotEmpty)
      'variants': [
        {'name': item.variant!, 'price': item.price},
      ],
  };

  try {
    final dio = Dio();
    final response = await dio.get(
      '$appUrl/products?search=${Uri.encodeComponent(item.productName)}',
      options: Options(
        receiveTimeout: const Duration(seconds: 4),
        sendTimeout: const Duration(seconds: 4),
      ),
    );
    if (response.statusCode == 200 && response.data != null) {
      final raw = response.data;
      final List list =
          raw is Map && raw['data'] is List
              ? raw['data'] as List
              : (raw is List ? raw : []);
      Map<String, dynamic>? matched;
      for (final rawItem in list) {
        if (rawItem is! Map) continue;
        final m = Map<String, dynamic>.from(rawItem);
        final idMatch =
            item.productId != null &&
            item.productId!.isNotEmpty &&
            m['id']?.toString() == item.productId;
        final nameMatch =
            (m['name']?.toString().toLowerCase().trim() ?? '') ==
            item.productName.toLowerCase().trim();
        if (idMatch || nameMatch) {
          matched = m;
          break;
        }
      }
      if (matched != null) {
        final cat = matched['category']?.toString() ?? item.category;
        final price =
            (matched['price'] is num)
                ? (matched['price'] as num).toInt()
                : item.price;
        final unit = matched['unit']?.toString();
        productMap = {
          'id': matched['id']?.toString() ?? item.productId,
          'name': matched['name']?.toString() ?? item.productName,
          'category': cat.isNotEmpty ? cat : 'Produk',
          'price': price,
          'icon': item.icon,
          'icons': [item.icon],
          'image': matched['image']?.toString() ?? item.image,
          'images':
              matched['images'] ??
              matched['product_images'] ??
              matched['image_urls'],
          'shopPhoto':
              matched['store_photo'] ??
              matched['shop_photo'] ??
              matched['seller_photo'],
          'description': matched['description']?.toString(),
          'stock': matched['stock'] ?? 10,
          'soldCount': matched['sold_count'] ?? 0,
          'rating':
              (matched['rating'] is num)
                  ? (matched['rating'] as num).toDouble()
                  : 0.0,
          'shopName':
              matched['store_name']?.toString() ??
              matched['seller_name']?.toString() ??
              order.shopName,
          'location': matched['location']?.toString() ?? 'Indramayu, Jawa Barat',
          'variants':
              (unit != null && unit.isNotEmpty)
                  ? [
                    {'name': unit, 'price': price},
                  ]
                  : productMap['variants'] ?? [],
        };
      }
    }
  } catch (e) {
    debugPrint('[openProductFromOrderItem] fallback to order item snapshot: $e');
  }

  if (!context.mounted) return;
  await Navigator.of(context, rootNavigator: true).push(
    MaterialPageRoute(
      builder: (_) => ProductScreen(product: productMap),
    ),
  );
}
