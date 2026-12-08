class ReviewModel {
  final String id;
  final String orderId;
  final String? productId;
  final String productName;
  final String? variant;
  final String? userId;
  final String userName;
  final String? userAvatar;
  final int rating;
  final int courierRating;
  final String comment;
  final List<String> photoPaths;
  final DateTime createdAt;

  const ReviewModel({
    required this.id,
    required this.orderId,
    this.productId,
    required this.productName,
    this.variant,
    this.userId,
    required this.userName,
    this.userAvatar,
    required this.rating,
    this.courierRating = 0,
    required this.comment,
    this.photoPaths = const [],
    required this.createdAt,
  });

  Map<String, dynamic> toJson() {
    return {
      'id': id,
      'orderId': orderId,
      if (productId != null && productId!.isNotEmpty) 'productId': productId,
      'productName': productName,
      'variant': variant,
      if (userId != null && userId!.isNotEmpty) 'userId': userId,
      'userName': userName,
      if (userAvatar != null && userAvatar!.isNotEmpty)
        'userAvatar': userAvatar,
      'rating': rating,
      'courierRating': courierRating,
      'comment': comment,
      'photoPaths': photoPaths,
      'createdAt': createdAt.toIso8601String(),
    };
  }

  factory ReviewModel.fromJson(Map<String, dynamic> json) {
    return ReviewModel(
      id: json['id']?.toString() ?? '',
      orderId: json['orderId']?.toString() ?? '',
      productId: json['productId']?.toString(),
      productName: json['productName']?.toString() ?? '',
      variant: json['variant']?.toString(),
      userId: json['userId']?.toString() ?? json['user_id']?.toString(),
      userName: json['userName']?.toString() ?? 'Pengguna PetaniTech',
      userAvatar:
          json['userAvatar']?.toString() ?? json['user_avatar']?.toString(),
      rating: (json['rating'] as num?)?.toInt() ?? 0,
      courierRating: (json['courierRating'] as num?)?.toInt() ?? 0,
      comment: json['comment']?.toString() ?? '',
      photoPaths:
          (json['photoPaths'] as List<dynamic>?)
              ?.map((e) => e.toString())
              .toList() ??
          [],
      createdAt:
          DateTime.tryParse(json['createdAt']?.toString() ?? '') ??
          DateTime.now(),
    );
  }
}
