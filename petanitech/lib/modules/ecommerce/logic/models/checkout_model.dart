import 'package:flutter/material.dart';

class AddressModel {
  final String id;
  final String label;
  final bool isDefault;
  final String receiver;
  final String phone;
  final String fullAddress;

  const AddressModel({
    required this.id,
    required this.label,
    this.isDefault = false,
    required this.receiver,
    required this.phone,
    required this.fullAddress,
  });

  AddressModel copyWith({
    String? id,
    String? label,
    bool? isDefault,
    String? receiver,
    String? phone,
    String? fullAddress,
  }) {
    return AddressModel(
      id: id ?? this.id,
      label: label ?? this.label,
      isDefault: isDefault ?? this.isDefault,
      receiver: receiver ?? this.receiver,
      phone: phone ?? this.phone,
      fullAddress: fullAddress ?? this.fullAddress,
    );
  }

  factory AddressModel.fromMap(Map<String, dynamic> map) {
    return AddressModel(
      id: map['id']?.toString() ?? '',
      label: map['label']?.toString() ?? 'Alamat',
      isDefault: map['isDefault'] == true,
      receiver: map['receiver']?.toString() ?? '',
      phone: map['phone']?.toString() ?? '',
      fullAddress: map['fullAddress']?.toString() ?? '',
    );
  }

  Map<String, dynamic> toMap() {
    return {
      'id': id,
      'label': label,
      'isDefault': isDefault,
      'receiver': receiver,
      'phone': phone,
      'fullAddress': fullAddress,
    };
  }
}

class ProvinceModel {
  final String id;
  final String name;

  const ProvinceModel({required this.id, required this.name});

  factory ProvinceModel.fromJson(Map<String, dynamic> json) {
    return ProvinceModel(
      id: (json['province_id'] ?? json['id'])?.toString() ?? '',
      name: (json['province'] ?? json['name'])?.toString() ?? '',
    );
  }

  @override
  bool operator ==(Object other) =>
      identical(this, other) ||
      other is ProvinceModel && runtimeType == other.runtimeType && id == other.id;

  @override
  int get hashCode => id.hashCode;
}

class CityModel {
  final String id;
  final String name;

  const CityModel({required this.id, required this.name});

  factory CityModel.fromJson(Map<String, dynamic> json) {
    return CityModel(
      id: (json['city_id'] ?? json['id'])?.toString() ?? '',
      name: (json['city_name'] ?? json['name'])?.toString() ?? '',
    );
  }

  @override
  bool operator ==(Object other) =>
      identical(this, other) ||
      other is CityModel && runtimeType == other.runtimeType && id == other.id;

  @override
  int get hashCode => id.hashCode;
}

class CourierModel {
  final String code;
  final String name;
  final String service;
  final String description;
  final int price;
  final String estimate;
  final IconData icon;

  const CourierModel({
    this.code = '',
    required this.name,
    required this.service,
    this.description = '',
    required this.price,
    required this.estimate,
    required this.icon,
  });

  factory CourierModel.fromMap(Map<String, dynamic> map) {
    return CourierModel(
      code: map['code']?.toString() ?? '',
      name: map['name']?.toString() ?? '',
      service: map['service']?.toString() ?? '',
      description: map['description']?.toString() ?? '',
      price: (map['price'] as num?)?.toInt() ?? (map['cost'] as num?)?.toInt() ?? 0,
      estimate: (map['estimate'] ?? map['etd'])?.toString() ?? '',
      icon:
          map['icon'] is IconData
              ? map['icon'] as IconData
              : Icons.local_shipping_rounded,
    );
  }

  factory CourierModel.fromRajaOngkir(Map<String, dynamic> json) {
    final code = json['code']?.toString().toLowerCase() ?? '';
    final icon = switch (code) {
      'pos' => Icons.markunread_mailbox_rounded,
      'tiki' => Icons.flight_takeoff_rounded,
      _ => Icons.local_shipping_rounded,
    };

    return CourierModel(
      code: code,
      name: json['name']?.toString() ?? code.toUpperCase(),
      service: json['service']?.toString() ?? '',
      description: json['description']?.toString() ?? '',
      price: (json['cost'] as num?)?.toInt() ?? 0,
      estimate: json['etd']?.toString() ?? '',
      icon: icon,
    );
  }
}

class BankModel {
  final String name;
  final String code;
  final String desc;

  const BankModel({required this.name, required this.code, required this.desc});
}

class CheckoutItemModel {
  final String name;
  final String category;
  final int price;
  final IconData icon;
  final int quantity;
  final int weightGrams;
  final String shopName;
  final String? shopPhoto;
  final String? variant;
  final String? image;

  const CheckoutItemModel({
    required this.name,
    required this.category,
    required this.price,
    required this.icon,
    this.quantity = 1,
    this.weightGrams = 1000,
    this.shopName = 'Tani Makmur Official Store',
    this.shopPhoto,
    this.variant,
    this.image,
  });

  int get subtotal => price * quantity;
  int get totalWeightGrams => weightGrams * quantity;

  static int _inferWeightGrams(Map<String, dynamic> map) {
    final rawWeight = map['weight'] ?? map['weightGrams'] ?? map['weight_grams'];
    if (rawWeight is num && rawWeight > 0) {
      return rawWeight.toInt();
    }
    final unitStr =
        '${map['variant'] ?? ''} ${map['unit'] ?? ''}'.toLowerCase();
    final kgMatch = RegExp(r'(\d+(?:[.,]\d+)?)\s*kg').firstMatch(unitStr);
    if (kgMatch != null) {
      final val = double.tryParse(kgMatch.group(1)!.replaceAll(',', '.')) ?? 1.0;
      return (val * 1000).round().clamp(100, 100000);
    }
    final grMatch = RegExp(r'(\d+)\s*(?:g|gr|gram)').firstMatch(unitStr);
    if (grMatch != null) {
      final val = int.tryParse(grMatch.group(1)!) ?? 1000;
      return val.clamp(100, 100000);
    }
    final lMatch = RegExp(r'(\d+(?:[.,]\d+)?)\s*(?:l|liter)').firstMatch(unitStr);
    if (lMatch != null) {
      final val = double.tryParse(lMatch.group(1)!.replaceAll(',', '.')) ?? 1.0;
      return (val * 1000).round().clamp(100, 100000);
    }
    final mlMatch = RegExp(r'(\d+)\s*ml').firstMatch(unitStr);
    if (mlMatch != null) {
      final val = int.tryParse(mlMatch.group(1)!) ?? 500;
      return val.clamp(100, 100000);
    }
    return 1000;
  }

  factory CheckoutItemModel.fromMap(Map<String, dynamic> map) {
    return CheckoutItemModel(
      name: map['name']?.toString() ?? 'Nama Produk',
      category: map['category']?.toString() ?? 'Produk',
      price:
          (map['price'] as num?)?.toInt() ??
          int.tryParse('${map['price']}') ??
          0,
      icon:
          map['icon'] is IconData
              ? map['icon'] as IconData
              : Icons.shopping_bag_outlined,
      quantity:
          (map['quantity'] as num?)?.toInt() ??
          int.tryParse('${map['quantity']}') ??
          1,
      weightGrams: _inferWeightGrams(map),
      shopName: map['shopName']?.toString() ?? 'Tani Makmur Official Store',
      shopPhoto:
          (map['shopPhoto'] ??
                  map['store_photo'] ??
                  map['seller_avatar'] ??
                  map['storeAvatar'] ??
                  map['shop_photo'])
              ?.toString(),
      variant: map['variant']?.toString(),
      image: map['image']?.toString(),
    );
  }

  Map<String, dynamic> toMap() {
    return {
      'name': name,
      'category': category,
      'price': price,
      'icon': icon,
      'quantity': quantity,
      'weight': weightGrams,
      'shopName': shopName,
      if (shopPhoto != null && shopPhoto!.isNotEmpty) 'shopPhoto': shopPhoto,
      'variant': variant,
      'image': image,
    };
  }
}
