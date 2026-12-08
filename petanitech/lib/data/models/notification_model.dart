class AppNotificationModel {
  final String id;
  final String type; // 'order' | 'chat' | 'insect' | 'disease' | 'info'
  final String title;
  final String message;
  final bool isRead;
  final DateTime createdAt;
  final String? refId;
  final Map<String, dynamic> extra;

  const AppNotificationModel({
    required this.id,
    required this.type,
    required this.title,
    required this.message,
    required this.isRead,
    required this.createdAt,
    this.refId,
    this.extra = const {},
  });

  AppNotificationModel copyWith({bool? isRead}) {
    return AppNotificationModel(
      id: id,
      type: type,
      title: title,
      message: message,
      isRead: isRead ?? this.isRead,
      createdAt: createdAt,
      refId: refId,
      extra: extra,
    );
  }

  factory AppNotificationModel.fromJson(Map<String, dynamic> json) {
    return AppNotificationModel(
      id: json['id']?.toString() ?? '',
      type: json['type']?.toString() ?? 'info',
      title: json['title']?.toString() ?? 'Notifikasi',
      message: json['message']?.toString() ?? '',
      isRead: json['isRead'] == true || json['is_read'] == true,
      createdAt:
          DateTime.tryParse(json['createdAt']?.toString() ?? '')?.toLocal() ??
          DateTime.now(),
      refId: json['refId']?.toString() ?? json['ref_id']?.toString(),
      extra:
          json['extra'] is Map
              ? Map<String, dynamic>.from(json['extra'] as Map)
              : const {},
    );
  }
}
