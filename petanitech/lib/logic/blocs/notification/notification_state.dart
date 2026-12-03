import 'package:equatable/equatable.dart';
import 'package:petanitech_mobile/data/models/notification_model.dart';

enum NotificationType { initial, loading, success, failure }

class NotificationState extends Equatable {
  final NotificationType notificationType;
  final int total;
  final List<AppNotificationModel> data;
  final String? errorMessage;

  const NotificationState({
    this.notificationType = NotificationType.initial,
    this.data = const [],
    this.total = 0,
    this.errorMessage,
  });

  int get unreadCount => total;

  NotificationState copyWith({
    NotificationType? notificationType,
    List<AppNotificationModel>? data,
    int? total,
    String? errorMessage,
  }) {
    return NotificationState(
      notificationType: notificationType ?? this.notificationType,
      data: data ?? this.data,
      total: total ?? this.total,
      errorMessage: errorMessage ?? this.errorMessage,
    );
  }

  @override
  List<Object?> get props => [notificationType, total, data, errorMessage];
}
