import 'package:flutter_bloc/flutter_bloc.dart';
import 'package:petanitech_mobile/data/models/notification_model.dart';
import 'package:petanitech_mobile/data/repositories/notification_repository.dart';
import 'notification_event.dart';
import 'notification_state.dart';

class NotificationBloc extends Bloc<NotificationEvent, NotificationState> {
  final NotificationRepository _repository;
  String? _activeUserId;

  NotificationBloc({NotificationRepository? repository})
    : _repository = repository ?? NotificationRepository(),
      super(const NotificationState()) {
    on<GetNotificationEvent>(_getNotification);
    on<ResetNotificationEvent>((event, emit) {
      _activeUserId = event.userId;
      emit(const NotificationState());
    });
    on<MarkNotificationReadEvent>(_markNotificationRead);
    on<MarkAllNotificationsReadEvent>(_markAllNotificationsRead);
  }

  Future<void> _getNotification(
    GetNotificationEvent event,
    Emitter<NotificationState> emit,
  ) async {
    if (_activeUserId != event.userId) {
      _activeUserId = event.userId;
      emit(const NotificationState(notificationType: NotificationType.loading));
    }
    if (state.data.isEmpty) {
      emit(state.copyWith(notificationType: NotificationType.loading));
    }
    try {
      final list = await _repository.getNotifications(userId: event.userId);
      final unread = list.where((n) => !n.isRead).length;
      emit(
        state.copyWith(
          notificationType: NotificationType.success,
          data: list,
          total: unread,
          errorMessage: null,
        ),
      );
    } catch (e) {
      emit(
        state.copyWith(
          notificationType: NotificationType.failure,
          errorMessage: e.toString(),
        ),
      );
    }
  }

  Future<void> _markNotificationRead(
    MarkNotificationReadEvent event,
    Emitter<NotificationState> emit,
  ) async {
    final updatedList =
        state.data
            .map(
              (n) =>
                  n.id == event.notificationId ? n.copyWith(isRead: true) : n,
            )
            .toList();
    final unread = updatedList.where((n) => !n.isRead).length;
    emit(
      state.copyWith(
        notificationType: NotificationType.success,
        data: updatedList,
        total: unread,
      ),
    );
    await _repository.markAsRead(event.notificationId, userId: event.userId);
  }

  Future<void> _markAllNotificationsRead(
    MarkAllNotificationsReadEvent event,
    Emitter<NotificationState> emit,
  ) async {
    final ids = state.data
        .where((n) => !n.isRead)
        .map((n) => n.id)
        .toList(growable: false);
    final updatedList =
        state.data
            .map<AppNotificationModel>((n) => n.copyWith(isRead: true))
            .toList();
    emit(
      state.copyWith(
        notificationType: NotificationType.success,
        data: updatedList,
        total: 0,
      ),
    );
    await _repository.markAllAsRead(ids, userId: event.userId);
  }
}
