import 'package:flutter/material.dart';

class CartItemModel {
  final String? productId;
  final String name;
  final String category;
  final int price;
  final IconData icon;
  final String shopName;
  final String? shopPhoto;
  final String? variant;
  final String? image;

  int quantity;
  final int? stock;
  bool isSelected;

  CartItemModel({
    this.productId,
    required this.name,
    required this.category,
    required this.price,
    required this.icon,
    this.shopName = 'Tani Makmur Official Store',
    this.shopPhoto,
    this.variant,
    this.image,
    this.quantity = 1,
    this.stock,
    this.isSelected = false,
  });

  int get subtotal => price * quantity;

  static IconData _iconFromCodePointOrCategory(int codePoint, String? category) {
    if (codePoint == Icons.grass_rounded.codePoint) return Icons.grass_rounded;
    if (codePoint == Icons.spa_rounded.codePoint) return Icons.spa_rounded;
    if (codePoint == Icons.science_outlined.codePoint) {
      return Icons.science_outlined;
    }
    if (codePoint == Icons.agriculture_rounded.codePoint) {
      return Icons.agriculture_rounded;
    }
    if (codePoint == Icons.yard_rounded.codePoint) return Icons.yard_rounded;
    if (codePoint == Icons.water_drop_outlined.codePoint) {
      return Icons.water_drop_outlined;
    }
    if (codePoint == Icons.eco_rounded.codePoint) return Icons.eco_rounded;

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
        return Icons.shopping_bag_outlined;
    }
  }

  factory CartItemModel.fromProduct(Map<String, dynamic> product) {
    final category = product['category']?.toString() ?? 'Produk';
    final codePoint = (product['iconCodePoint'] as num?)?.toInt() ?? 0;
    return CartItemModel(
      productId: (product['productId'] ?? product['id'])?.toString(),
      name: product['name']?.toString() ?? 'Nama Produk',
      category: category,
      price: (product['price'] as num?)?.toInt() ?? 0,
      icon: product['icon'] is IconData
          ? product['icon'] as IconData
          : _iconFromCodePointOrCategory(codePoint, category),
      shopName: product['shopName']?.toString() ?? 'Tani Makmur Official Store',
      shopPhoto:
          (product['shopPhoto'] ??
                  product['store_photo'] ??
                  product['seller_avatar'] ??
                  product['storeAvatar'] ??
                  product['shop_photo'])
              ?.toString(),
      variant: product['variant']?.toString(),
      image: product['image']?.toString(),
      quantity: (product['quantity'] as num?)?.toInt() ?? 1,
      stock: (product['stock'] as num?)?.toInt(),
      isSelected: product['isSelected'] == true,
    );
  }

  Map<String, dynamic> toMap() {
    return {
      if (productId != null) 'productId': productId,
      'name': name,
      'category': category,
      'price': price,
      'icon': icon,
      'iconCodePoint': icon.codePoint,
      'shopName': shopName,
      if (shopPhoto != null && shopPhoto!.isNotEmpty) 'shopPhoto': shopPhoto,
      'variant': variant,
      'image': image,
      'quantity': quantity,
      if (stock != null) 'stock': stock,
      'isSelected': isSelected,
    };
  }

  Map<String, dynamic> toJson() {
    return {
      if (productId != null) 'productId': productId,
      'name': name,
      'category': category,
      'price': price,
      'iconCodePoint': icon.codePoint,
      'shopName': shopName,
      if (shopPhoto != null && shopPhoto!.isNotEmpty) 'shopPhoto': shopPhoto,
      'variant': variant,
      'image': image,
      'quantity': quantity,
      if (stock != null) 'stock': stock,
      'isSelected': isSelected,
    };
  }

  factory CartItemModel.fromJson(Map<String, dynamic> json) {
    final category = json['category']?.toString() ?? 'Produk';
    final codePoint = (json['iconCodePoint'] as num?)?.toInt() ?? 0;
    final rawVariant = json['variant']?.toString();
    final rawImage = json['image']?.toString();
    final rawShopPhoto =
        (json['shopPhoto'] ?? json['store_photo'] ?? json['seller_avatar'])
            ?.toString();
    return CartItemModel(
      productId: (json['productId'] ?? json['product_id'])?.toString(),
      name: json['name']?.toString() ?? 'Nama Produk',
      category: category,
      price: (json['price'] as num?)?.toInt() ?? 0,
      icon: json['icon'] is IconData
          ? json['icon'] as IconData
          : _iconFromCodePointOrCategory(codePoint, category),
      shopName: json['shopName']?.toString() ?? 'Tani Makmur Official Store',
      shopPhoto: (rawShopPhoto != null && rawShopPhoto.isNotEmpty) ? rawShopPhoto : null,
      variant: (rawVariant != null && rawVariant.isNotEmpty) ? rawVariant : null,
      image: (rawImage != null && rawImage.isNotEmpty) ? rawImage : null,
      quantity: ((json['quantity'] as num?)?.toInt() ?? 1).clamp(1, 99999),
      stock: (json['stock'] as num?)?.toInt(),
      isSelected: json['isSelected'] == true,
    );
  }

  CartItemModel copy() {
    return CartItemModel(
      productId: productId,
      name: name,
      category: category,
      price: price,
      icon: icon,
      shopName: shopName,
      shopPhoto: shopPhoto,
      variant: variant,
      image: image,
      quantity: quantity,
      stock: stock,
      isSelected: isSelected,
    );
  }
}
