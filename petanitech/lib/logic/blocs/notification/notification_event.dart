import 'package:equatable/equatable.dart';

class NotificationEvent extends Equatable {
  @override
  List<Object?> get props => [];
}

class GetNotificationEvent extends NotificationEvent {
  final String? userId;
  GetNotificationEvent({this.userId});

  @override
  List<Object?> get props => [userId];
}

class ResetNotificationEvent extends NotificationEvent {
  final String? userId;
  ResetNotificationEvent({this.userId});

  @override
  List<Object?> get props => [userId];
}

class MarkNotificationReadEvent extends NotificationEvent {
  final String notificationId;
  final String? userId;
  MarkNotificationReadEvent(this.notificationId, {this.userId});

  @override
  List<Object?> get props => [notificationId, userId];
}

class MarkAllNotificationsReadEvent extends NotificationEvent {
  final String? userId;
  MarkAllNotificationsReadEvent({this.userId});

  @override
  List<Object?> get props => [userId];
}
