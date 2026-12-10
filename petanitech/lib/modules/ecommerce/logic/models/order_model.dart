import 'package:flutter/material.dart';

enum OrderStatus { awaitingPayment, processing, shipped, completed, cancelled }

extension OrderStatusInfo on OrderStatus {
  String get label => switch (this) {
    OrderStatus.awaitingPayment => 'Belum Bayar',
    OrderStatus.processing => 'Diproses',
    OrderStatus.shipped => 'Dikirim',
    OrderStatus.completed => 'Selesai',
    OrderStatus.cancelled => 'Dibatalkan',
  };

  Color get color => switch (this) {
    OrderStatus.awaitingPayment => const Color(0xFFE69B26),
    OrderStatus.processing => const Color(0xFF3978C5),
    OrderStatus.shipped => const Color(0xFF7B61B5),
    OrderStatus.completed => const Color(0xFF40916C),
    OrderStatus.cancelled => const Color(0xFFD9534F),
  };

  IconData get icon => switch (this) {
    OrderStatus.awaitingPayment => Icons.payment_rounded,
    OrderStatus.processing => Icons.inventory_2_outlined,
    OrderStatus.shipped => Icons.local_shipping_outlined,
    OrderStatus.completed => Icons.check_circle_outline_rounded,
    OrderStatus.cancelled => Icons.cancel_outlined,
  };
}

class OrderItemModel {
  final String? productId;
  final String productName;
  final String category;
  final int price;
  final int quantity;
  final IconData icon;
  final String? variant;
  final String? image;

  const OrderItemModel({
    this.productId,
    required this.productName,
    required this.category,
    required this.price,
    required this.quantity,
    this.icon = Icons.agriculture_rounded,
    this.variant,
    this.image,
  });

  int get subtotal => price * quantity;

  Map<String, dynamic> toJson() {
    return {
      if (productId != null && productId!.isNotEmpty) 'productId': productId,
      'productName': productName,
      'category': category,
      'price': price,
      'quantity': quantity,
      'iconCodePoint': icon.codePoint,
      'variant': variant,
      'image': image,
    };
  }

  factory OrderItemModel.fromJson(Map<String, dynamic> json) {
    return OrderItemModel(
      productId: json['productId']?.toString() ?? json['product_id']?.toString(),
      productName: json['productName']?.toString() ?? '',
      category: json['category']?.toString() ?? '',
      price: (json['price'] as num?)?.toInt() ?? 0,
      quantity: (json['quantity'] as num?)?.toInt() ?? 1,
      icon:
          json['iconCodePoint'] != null
              ? IconData(
                json['iconCodePoint'] as int,
                fontFamily: 'MaterialIcons',
              )
              : (json['icon'] is IconData
                  ? json['icon'] as IconData
                  : Icons.agriculture_rounded),
      variant: json['variant']?.toString(),
      image: json['image']?.toString() ?? json['productImage']?.toString(),
    );
  }
}

class OrderModel {
  final String id;
  final String shopName;
  final DateTime createdAt;
  final OrderStatus status;
  final List<OrderItemModel> items;
  final String receiver;
  final String phone;
  final String? addressLabel;
  final String shippingAddress;
  final String courier;
  final String courierService;
  final String? shippingService;
  final String? destinationCityId;
  final String trackingNumber;
  final String paymentMethod;
  final String paymentStatus;
  final DateTime? paidAt;
  final DateTime? shippedAt;
  final DateTime? completedAt;
  final DateTime? paymentExpiresAt;
  final String? cancellationReason;
  final int discountAmount;
  final String? promoId;
  final String? promoCode;
  final int shippingCost;
  final int serviceFee;
  final bool reviewed;
  final String? paymentQrUrl;
  final String? paymentQrString;
  final String? paymentVaNumber;
  final String? paymentBillKey;
  final String? paymentBillerCode;
  final String? checkoutOrigin; // 'cart' atau 'product'

  const OrderModel({
    required this.id,
    required this.shopName,
    required this.createdAt,
    required this.status,
    required this.items,
    required this.receiver,
    required this.phone,
    this.addressLabel,
    required this.shippingAddress,
    required this.courier,
    required this.courierService,
    this.shippingService,
    this.destinationCityId,
    required this.trackingNumber,
    required this.paymentMethod,
    this.paymentStatus = 'Belum Dibayar',
    this.paidAt,
    this.shippedAt,
    this.completedAt,
    this.paymentExpiresAt,
    this.cancellationReason,
    this.discountAmount = 0,
    this.promoId,
    this.promoCode,
    this.shippingCost = 0,
    this.serviceFee = 0,
    this.reviewed = false,
    this.paymentQrUrl,
    this.paymentQrString,
    this.paymentVaNumber,
    this.paymentBillKey,
    this.paymentBillerCode,
    this.checkoutOrigin,
  });

  int get itemCount => items.fold(0, (sum, item) => sum + item.quantity);
  int get productTotal => items.fold(0, (sum, item) => sum + item.subtotal);
  int get total {
    final afterDisc = productTotal - discountAmount;
    return (afterDisc > 0 ? afterDisc : 0) + shippingCost + serviceFee;
  }

  OrderModel copyWith({
    OrderStatus? status,
    String? paymentStatus,
    DateTime? paidAt,
    DateTime? shippedAt,
    DateTime? completedAt,
    String? cancellationReason,
    bool? reviewed,
    String? trackingNumber,
    String? paymentQrUrl,
    String? paymentQrString,
    String? paymentVaNumber,
    String? paymentBillKey,
    String? paymentBillerCode,
    String? checkoutOrigin,
    String? addressLabel,
  }) {
    return OrderModel(
      id: id,
      shopName: shopName,
      createdAt: createdAt,
      status: status ?? this.status,
      items: items,
      receiver: receiver,
      phone: phone,
      addressLabel: addressLabel ?? this.addressLabel,
      shippingAddress: shippingAddress,
      courier: courier,
      courierService: courierService,
      trackingNumber: trackingNumber ?? this.trackingNumber,
      paymentMethod: paymentMethod,
      paymentStatus: paymentStatus ?? this.paymentStatus,
      paidAt: paidAt ?? this.paidAt,
      shippedAt: shippedAt ?? this.shippedAt,
      completedAt: completedAt ?? this.completedAt,
      paymentExpiresAt: paymentExpiresAt,
      cancellationReason: cancellationReason ?? this.cancellationReason,
      discountAmount: discountAmount,
      promoId: promoId,
      promoCode: promoCode,
      shippingCost: shippingCost,
      serviceFee: serviceFee,
      reviewed: reviewed ?? this.reviewed,
      paymentQrUrl: paymentQrUrl ?? this.paymentQrUrl,
      paymentQrString: paymentQrString ?? this.paymentQrString,
      paymentVaNumber: paymentVaNumber ?? this.paymentVaNumber,
      paymentBillKey: paymentBillKey ?? this.paymentBillKey,
      paymentBillerCode: paymentBillerCode ?? this.paymentBillerCode,
      checkoutOrigin: checkoutOrigin ?? this.checkoutOrigin,
    );
  }

  Map<String, dynamic> toJson() {
    return {
      'id': id,
      'shopName': shopName,
      'createdAt': createdAt.toIso8601String(),
      'status': status.name,
      'items': items.map((item) => item.toJson()).toList(),
      'receiver': receiver,
      'phone': phone,
      'addressLabel': addressLabel,
      'shippingAddress': shippingAddress,
      'courier': courier,
      'courierService': courierService,
      'shippingService': shippingService,
      'destinationCityId': destinationCityId,
      'trackingNumber': trackingNumber,
      'paymentMethod': paymentMethod,
      'paymentStatus': paymentStatus,
      'paidAt': paidAt?.toIso8601String(),
      'shippedAt': shippedAt?.toIso8601String(),
      'completedAt': completedAt?.toIso8601String(),
      'paymentExpiresAt': paymentExpiresAt?.toIso8601String(),
      'cancellationReason': cancellationReason,
      'discountAmount': discountAmount,
      if (promoId != null) 'promoId': promoId,
      if (promoCode != null) 'promoCode': promoCode,
      'shippingCost': shippingCost,
      'serviceFee': serviceFee,
      'reviewed': reviewed,
      'paymentQrUrl': paymentQrUrl,
      'paymentQrString': paymentQrString,
      'paymentVaNumber': paymentVaNumber,
      'paymentBillKey': paymentBillKey,
      'paymentBillerCode': paymentBillerCode,
      'checkoutOrigin': checkoutOrigin,
    };
  }

  factory OrderModel.fromJson(Map<String, dynamic> json) {
    return OrderModel(
      id: json['id']?.toString() ?? '',
      shopName: json['shopName']?.toString() ?? 'Tani Makmur Official Store',
      createdAt:
          DateTime.tryParse(json['createdAt']?.toString() ?? '') ??
          DateTime.now(),
      status: OrderStatus.values.firstWhere(
        (s) => s.name == json['status'],
        orElse: () => OrderStatus.awaitingPayment,
      ),
      items:
          (json['items'] as List<dynamic>?)
              ?.map(
                (item) => OrderItemModel.fromJson(item as Map<String, dynamic>),
              )
              .toList() ??
          [],
      receiver: json['receiver']?.toString() ?? '',
      phone: json['phone']?.toString() ?? '',
      addressLabel: json['addressLabel']?.toString(),
      shippingAddress: json['shippingAddress']?.toString() ?? '',
      courier: json['courier']?.toString() ?? '',
      courierService: json['courierService']?.toString() ?? '',
      shippingService: json['shippingService']?.toString(),
      destinationCityId: json['destinationCityId']?.toString(),
      trackingNumber: json['trackingNumber']?.toString() ?? '',
      paymentMethod: json['paymentMethod']?.toString() ?? 'Transfer Bank',
      paymentStatus: json['paymentStatus']?.toString() ?? 'Belum Dibayar',
      paidAt: DateTime.tryParse(json['paidAt']?.toString() ?? ''),
      shippedAt: DateTime.tryParse(json['shippedAt']?.toString() ?? ''),
      completedAt: DateTime.tryParse(json['completedAt']?.toString() ?? ''),
      paymentExpiresAt: DateTime.tryParse(
        json['paymentExpiresAt']?.toString() ?? '',
      ),
      cancellationReason: json['cancellationReason']?.toString(),
      discountAmount: (json['discountAmount'] as num?)?.toInt() ?? 0,
      promoId: json['promoId']?.toString(),
      promoCode: json['promoCode']?.toString(),
      shippingCost: (json['shippingCost'] as num?)?.toInt() ?? 0,
      serviceFee: (json['serviceFee'] as num?)?.toInt() ?? 0,
      reviewed: json['reviewed'] == true,
      paymentQrUrl: json['paymentQrUrl']?.toString(),
      paymentQrString: json['paymentQrString']?.toString(),
      paymentVaNumber: json['paymentVaNumber']?.toString(),
      paymentBillKey: json['paymentBillKey']?.toString(),
      paymentBillerCode: json['paymentBillerCode']?.toString(),
      checkoutOrigin: json['checkoutOrigin']?.toString(),
    );
  }

  Map<String, dynamic> toBackendPayload() {
    String backendStatus;
    switch (status) {
      case OrderStatus.processing:
        backendStatus = 'Diproses';
        break;
      case OrderStatus.shipped:
        backendStatus = 'Dikirim';
        break;
      case OrderStatus.completed:
        backendStatus = 'Selesai';
        break;
      case OrderStatus.cancelled:
        backendStatus = 'Dibatalkan';
        break;
      case OrderStatus.awaitingPayment:
        backendStatus = 'Menunggu Pembayaran';
        break;
    }

    return {
      'id': id,
      'orderNumber': id,
      'storeName': shopName,
      'buyerName': receiver,
      'buyerPhone': phone,
      'addressLabel': addressLabel,
      'buyerAddress': shippingAddress,
      'status': backendStatus,
      'totalAmount': total,
      'discountAmount': discountAmount,
      if (promoId != null && promoId!.isNotEmpty) 'promoId': promoId,
      if (promoCode != null && promoCode!.isNotEmpty) 'promoCode': promoCode,
      'shippingFee': shippingCost,
      'shipping_cost': shippingCost,
      'serviceFee': serviceFee,
      'service_fee': serviceFee,
      'courier': courier,
      'shipping_service': shippingService ?? courierService,
      if (destinationCityId != null && destinationCityId!.isNotEmpty)
        'destination_city_id': destinationCityId,
      'trackingNumber': trackingNumber,
      'paymentMethod': paymentMethod,
      'paymentStatus': paymentStatus,
      'createdAt': createdAt.toIso8601String(),
      'paymentExpiresAt': paymentExpiresAt?.toIso8601String(),
      'checkoutOrigin': checkoutOrigin,
      'note': cancellationReason ?? '',
      'items':
          items
              .map(
                (item) => {
                  if (item.productId != null && item.productId!.isNotEmpty)
                    'productId': item.productId,
                  'productName': item.productName,
                  'category': item.category,
                  'quantity': item.quantity,
                  'unitPrice': item.price.toDouble(),
                  'subtotal': item.subtotal.toDouble(),
                  'variant': item.variant ?? '',
                  'unit':
                      (item.variant != null && item.variant!.trim().isNotEmpty)
                          ? item.variant!.trim()
                          : '',
                  'productImage': item.image ?? '',
                },
              )
              .toList(),
    };
  }

  factory OrderModel.fromBackendJson(Map<String, dynamic> json) {
    final statusStr = json['status']?.toString().toLowerCase() ?? '';
    OrderStatus status = OrderStatus.awaitingPayment;
    if (statusStr.contains('batal') || statusStr == 'cancelled') {
      status = OrderStatus.cancelled;
    } else if (statusStr.contains('selesai') || statusStr == 'completed') {
      status = OrderStatus.completed;
    } else if (statusStr.contains('kirim') || statusStr == 'shipped') {
      status = OrderStatus.shipped;
    } else if (statusStr.contains('proses') || statusStr == 'processing') {
      status = OrderStatus.processing;
    } else {
      status = OrderStatus.awaitingPayment;
    }

    final rawItems = json['items'] as List<dynamic>? ?? [];
    final items =
        rawItems.map((item) {
          if (item is Map) {
            final itm = Map<String, dynamic>.from(item);
            final cat = itm['category']?.toString() ?? 'Produk';
            final rawVariant = itm['variant']?.toString().trim() ?? '';
            final rawUnit = itm['unit']?.toString().trim() ?? '';
            final resolvedVariant =
                rawVariant.isNotEmpty
                    ? rawVariant
                    : (rawUnit.isNotEmpty && rawUnit.toLowerCase() != 'pcs'
                        ? rawUnit
                        : null);
            return OrderItemModel(
              productId:
                  itm['productId']?.toString() ?? itm['product_id']?.toString(),
              productName: itm['productName']?.toString() ?? '',
              category: cat,
              price: (itm['unitPrice'] as num?)?.toInt() ?? 0,
              quantity: (itm['quantity'] as num?)?.toInt() ?? 1,
              variant: resolvedVariant,
              image:
                  itm['productImage']?.toString() ?? itm['image']?.toString(),
            );
          }
          return const OrderItemModel(
            productName: '',
            category: '',
            price: 0,
            quantity: 1,
          );
        }).toList();

    DateTime createdAt =
        DateTime.tryParse(json['dateCreated']?.toString() ?? '') ??
        DateTime.tryParse(json['createdAt']?.toString() ?? '') ??
        DateTime.now();

    final backendPayStatus =
        json['paymentStatus']?.toString() ??
        ((status == OrderStatus.completed || status == OrderStatus.shipped)
            ? 'Lunas'
            : (status == OrderStatus.cancelled
                ? 'Dibatalkan'
                : 'Menunggu Pembayaran'));

    return OrderModel(
      id: json['id']?.toString() ?? json['orderNumber']?.toString() ?? '',
      shopName: json['storeName']?.toString() ?? 'Tani Makmur Official Store',
      createdAt: createdAt,
      status: status,
      items: items,
      receiver: json['buyerName']?.toString() ?? '',
      phone: json['buyerPhone']?.toString() ?? '',
      addressLabel:
          json['addressLabel']?.toString() ?? json['address_label']?.toString(),
      shippingAddress: json['buyerAddress']?.toString() ?? '',
      courier: json['courier']?.toString() ?? 'Kurir PetaniTech',
      courierService:
          json['shippingService']?.toString() ??
          json['shipping_service']?.toString() ??
          '',
      shippingService:
          json['shippingService']?.toString() ??
          json['shipping_service']?.toString(),
      destinationCityId:
          json['destinationCityId']?.toString() ??
          json['destination_city_id']?.toString(),
      trackingNumber: json['trackingNumber']?.toString() ?? '',
      paymentMethod: json['paymentMethod']?.toString() ?? 'Transfer Bank',
      paymentStatus: backendPayStatus,
      paidAt: DateTime.tryParse(
        json['paidAt']?.toString() ?? json['paid_at']?.toString() ?? '',
      ),
      shippedAt: DateTime.tryParse(
        json['shippedAt']?.toString() ?? json['shipped_at']?.toString() ?? '',
      ),
      completedAt: DateTime.tryParse(
        json['completedAt']?.toString() ??
            json['completed_at']?.toString() ??
            '',
      ),
      paymentExpiresAt: DateTime.tryParse(
        json['paymentExpiresAt']?.toString() ??
            json['payment_expires_at']?.toString() ??
            '',
      ),
      cancellationReason: json['note']?.toString(),
      discountAmount:
          (json['discountAmount'] as num?)?.toInt() ??
          (json['discount_amount'] as num?)?.toInt() ??
          0,
      promoId: json['promoId']?.toString() ?? json['promo_id']?.toString(),
      promoCode:
          json['promoCode']?.toString() ?? json['promo_code']?.toString(),
      shippingCost: (json['shippingFee'] as num?)?.toInt() ?? 0,
      serviceFee:
          (json['serviceFee'] as num?)?.toInt() ??
          (json['service_fee'] as num?)?.toInt() ??
          1000,
      reviewed: json['reviewed'] == true,
      paymentQrUrl:
          json['paymentQrUrl']?.toString() ??
          json['payment_qr_url']?.toString(),
      paymentQrString:
          json['paymentQrString']?.toString() ??
          json['payment_qr_string']?.toString(),
      paymentVaNumber:
          json['paymentVaNumber']?.toString() ??
          json['payment_va_number']?.toString(),
      paymentBillKey:
          json['paymentBillKey']?.toString() ??
          json['payment_bill_key']?.toString(),
      paymentBillerCode:
          json['paymentBillerCode']?.toString() ??
          json['payment_biller_code']?.toString(),
      checkoutOrigin:
          json['checkoutOrigin']?.toString() ??
          json['checkout_origin']?.toString(),
    );
  }
}
