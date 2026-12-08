class PromotionModel {
  final String id;
  final String sellerId;
  final String storeName;
  final String code;
  final String name;
  final String type;
  final String discountType; // 'percentage' | 'fixed'
  final int discountValue;
  final int maxDiscount;
  final int minPurchase;
  final String targetCategory;
  final String startDate;
  final String endDate;
  final String status;
  final int usedCount;
  final int totalQuota;

  const PromotionModel({
    required this.id,
    this.sellerId = '',
    this.storeName = '',
    required this.code,
    required this.name,
    required this.type,
    required this.discountType,
    required this.discountValue,
    this.maxDiscount = 0,
    this.minPurchase = 0,
    this.targetCategory = 'Semua Kategori',
    this.startDate = '',
    this.endDate = '',
    this.status = 'Aktif',
    this.usedCount = 0,
    this.totalQuota = 100,
  });

  int get remainingQuota =>
      (totalQuota - usedCount) > 0 ? (totalQuota - usedCount) : 0;

  bool get isActive =>
      status.toLowerCase() == 'aktif' && usedCount < totalQuota;

  String get discountBadgeText {
    if (discountType == 'fixed') {
      return 'Potongan Rp ${_formatRupiah(discountValue)}';
    }
    return 'Diskon $discountValue%';
  }

  int calculateDiscount(int subtotal) {
    if (subtotal <= 0 || discountValue <= 0) return 0;
    if (subtotal < minPurchase) return 0;
    int disc;
    if (discountType == 'fixed') {
      disc = discountValue;
    } else {
      disc = ((subtotal * discountValue) / 100).round();
      if (maxDiscount > 0 && disc > maxDiscount) {
        disc = maxDiscount;
      }
    }
    if (disc > subtotal) disc = subtotal;
    return disc;
  }

  bool matchesCategories(List<String> categories) {
    final target = targetCategory.trim().toLowerCase();
    if (target.isEmpty || target == 'semua' || target == 'semua kategori') {
      return true;
    }
    if (categories.isEmpty) return true;
    for (final c in categories) {
      final lc = c.trim().toLowerCase();
      if (lc.isNotEmpty && (target.contains(lc) || lc.contains(target))) {
        return true;
      }
    }
    return false;
  }

  static String _formatRupiah(int amount) {
    return amount.toString().replaceAllMapped(
      RegExp(r'(\d)(?=(\d{3})+(?!\d))'),
      (m) => '${m[1]}.',
    );
  }

  factory PromotionModel.fromJson(Map<String, dynamic> json) {
    return PromotionModel(
      id: json['id']?.toString() ?? '',
      sellerId: json['sellerId']?.toString() ?? '',
      storeName: json['storeName']?.toString() ?? '',
      code:
          (json['code']?.toString().isNotEmpty == true)
              ? json['code'].toString()
              : (json['id']?.toString() ?? ''),
      name: json['name']?.toString() ?? 'Promo Toko',
      type: json['type']?.toString() ?? 'Voucher',
      discountType: json['discountType']?.toString() ?? 'percentage',
      discountValue: (json['discountValue'] as num?)?.toInt() ?? 0,
      maxDiscount: (json['maxDiscount'] as num?)?.toInt() ?? 0,
      minPurchase: (json['minPurchase'] as num?)?.toInt() ?? 0,
      targetCategory: json['targetCategory']?.toString() ?? 'Semua Kategori',
      startDate: json['startDate']?.toString() ?? '',
      endDate: json['endDate']?.toString() ?? '',
      status: json['status']?.toString() ?? 'Aktif',
      usedCount: (json['usedCount'] as num?)?.toInt() ?? 0,
      totalQuota: (json['totalQuota'] as num?)?.toInt() ?? 100,
    );
  }
}
