import 'package:flutter/material.dart';
import 'package:flutter_bloc/flutter_bloc.dart';
import 'package:flutter_modular/flutter_modular.dart';
import 'package:petanitech_mobile/core/app_module.dart';
import 'package:petanitech_mobile/core/app_theme.dart';
import 'package:petanitech_mobile/data/models/notification_model.dart';
import 'package:petanitech_mobile/logic/blocs/notification/notification_bloc.dart';
import 'package:petanitech_mobile/logic/blocs/notification/notification_event.dart';
import 'package:petanitech_mobile/logic/blocs/notification/notification_state.dart';
import 'package:petanitech_mobile/logic/blocs/user/user_bloc.dart';
import 'package:petanitech_mobile/modules/device/device_module.dart';
import 'package:petanitech_mobile/modules/ecommerce/logic/controllers/order_controller.dart';
import 'package:petanitech_mobile/modules/ecommerce/presentation/chat_list_screen.dart';
import 'package:petanitech_mobile/modules/ecommerce/presentation/chat_screen.dart';
import 'package:petanitech_mobile/modules/ecommerce/presentation/order_detail_screen.dart';
import 'package:petanitech_mobile/modules/ecommerce/presentation/order_history_screen.dart';

class NotificationScreen extends StatefulWidget {
  const NotificationScreen({super.key});

  @override
  State<NotificationScreen> createState() => _NotificationScreenState();
}

class _NotificationScreenState extends State<NotificationScreen> {
  String _selectedFilter = 'all'; // 'all' | 'unread' | 'order' | 'chat' | 'farm'

  String? get _currentUserId {
    final userState = Modular.get<UserBloc>().state;
    if (userState is UserLoaded && userState.user.id.isNotEmpty) {
      return userState.user.id;
    }
    return null;
  }

  @override
  void initState() {
    super.initState();
    _refresh();
  }

  Future<void> _refresh() async {
    Modular.get<NotificationBloc>().add(
      GetNotificationEvent(userId: _currentUserId),
    );
  }

  String _formatRelativeTime(DateTime date) {
    final diff = DateTime.now().difference(date);
    if (diff.inMinutes < 1) return 'Baru saja';
    if (diff.inMinutes < 60) return '${diff.inMinutes} mnt lalu';
    if (diff.inHours < 24) return '${diff.inHours} jam lalu';
    if (diff.inDays < 7) return '${diff.inDays} hari lalu';
    return '${date.day.toString().padLeft(2, '0')}/${date.month.toString().padLeft(2, '0')}/${date.year} '
        '${date.hour.toString().padLeft(2, '0')}:${date.minute.toString().padLeft(2, '0')}';
  }

  IconData _iconForType(String type) {
    switch (type) {
      case 'order':
        return Icons.local_shipping_rounded;
      case 'chat':
        return Icons.chat_bubble_rounded;
      case 'insect':
        return Icons.bug_report_rounded;
      case 'disease':
        return Icons.biotech_rounded;
      default:
        return Icons.notifications_rounded;
    }
  }

  Color _colorForType(String type) {
    switch (type) {
      case 'order':
        return const Color(0xFF2D6A4F);
      case 'chat':
        return const Color(0xFF0284C7);
      case 'insect':
        return const Color(0xFFD97706);
      case 'disease':
        return const Color(0xFFDC2626);
      default:
        return AppTheme.accentColor;
    }
  }

  String _labelForType(String type) {
    switch (type) {
      case 'order':
        return 'Pesanan';
      case 'chat':
        return 'Pesan';
      case 'insect':
        return 'Smart Trap';
      case 'disease':
        return 'Penyakit';
      default:
        return 'Info';
    }
  }

  Future<void> _onTapNotification(AppNotificationModel notif) async {
    if (!notif.isRead) {
      Modular.get<NotificationBloc>().add(
        MarkNotificationReadEvent(notif.id, userId: _currentUserId),
      );
    }

    if (!mounted) return;
    switch (notif.type) {
      case 'order':
        final orderId = notif.refId ?? notif.extra['orderId']?.toString() ?? '';
        await orderController.refreshOrders();
        if (!mounted) return;
        if (orderId.isNotEmpty && orderController.findById(orderId) != null) {
          await Navigator.push(
            context,
            MaterialPageRoute(
              builder: (_) => OrderDetailScreen(orderId: orderId),
            ),
          );
        } else {
          await Navigator.push(
            context,
            MaterialPageRoute(builder: (_) => const OrderHistoryScreen()),
          );
        }
        break;
      case 'chat':
        final roomId = notif.extra['roomId']?.toString() ?? notif.refId;
        final storeName =
            notif.extra['storeName']?.toString() ?? 'Toko Tani Makmur Fahda';
        final storePhoto = notif.extra['storeAvatar']?.toString();
        if (roomId != null && roomId.isNotEmpty) {
          await Navigator.push(
            context,
            MaterialPageRoute(
              builder:
                  (_) => ChatScreen(
                    roomId: roomId,
                    storeName: storeName,
                    storePhoto: storePhoto,
                    isStoreActive: true,
                  ),
            ),
          );
        } else {
          await Navigator.push(
            context,
            MaterialPageRoute(builder: (_) => const ChatListScreen()),
          );
        }
        break;
      case 'insect':
        await Modular.to.pushNamed(
          '${AppModule.deviceRoute}${DeviceModule.insectTrapRoute}',
        );
        break;
      case 'disease':
        await Modular.to.pushNamed('/disease/');
        break;
      default:
        break;
    }

    if (mounted) _refresh();
  }

  List<AppNotificationModel> _applyFilter(List<AppNotificationModel> all) {
    switch (_selectedFilter) {
      case 'unread':
        return all.where((n) => !n.isRead).toList();
      case 'order':
        return all.where((n) => n.type == 'order').toList();
      case 'chat':
        return all.where((n) => n.type == 'chat').toList();
      case 'farm':
        return all
            .where((n) => n.type == 'insect' || n.type == 'disease')
            .toList();
      default:
        return all;
    }
  }

  @override
  Widget build(BuildContext context) {
    final bloc = Modular.get<NotificationBloc>();

    return BlocProvider.value(
      value: bloc,
      child: BlocBuilder<NotificationBloc, NotificationState>(
        bloc: bloc,
        builder: (context, state) {
          final filtered = _applyFilter(state.data);

          return Scaffold(
            backgroundColor: const Color(0xFFF2F8F5),
            appBar: AppBar(
              backgroundColor: const Color(0xFFF2F8F5),
              surfaceTintColor: const Color(0xFFF2F8F5),
              elevation: 0,
              scrolledUnderElevation: 0,
              leading: Padding(
                padding: const EdgeInsets.all(7),
                child: Material(
                  color: Colors.white,
                  shape: const CircleBorder(
                    side: BorderSide(color: Color(0xFFE2ECE6)),
                  ),
                  child: InkWell(
                    customBorder: const CircleBorder(),
                    onTap: () => Navigator.pop(context),
                    child: const Icon(
                      Icons.arrow_back_ios_new_rounded,
                      color: Color(0xFF163A24),
                      size: 18,
                    ),
                  ),
                ),
              ),
              title: Row(
                children: [
                  const Text(
                    'Notifikasi',
                    style: TextStyle(
                      color: Color(0xFF163A24),
                      fontWeight: FontWeight.w800,
                      fontSize: 18,
                    ),
                  ),
                  if (state.unreadCount > 0) ...[
                    const SizedBox(width: 8),
                    Container(
                      padding: const EdgeInsets.symmetric(
                        horizontal: 8,
                        vertical: 2,
                      ),
                      decoration: BoxDecoration(
                        color: const Color(0xFFDC2626),
                        borderRadius: BorderRadius.circular(12),
                      ),
                      child: Text(
                        '${state.unreadCount}',
                        style: const TextStyle(
                          color: Colors.white,
                          fontSize: 11,
                          fontWeight: FontWeight.w800,
                        ),
                      ),
                    ),
                  ],
                ],
              ),
              actions: [
                if (state.unreadCount > 0)
                  TextButton.icon(
                    onPressed: () {
                      bloc.add(
                        MarkAllNotificationsReadEvent(userId: _currentUserId),
                      );
                    },
                    icon: const Icon(
                      Icons.done_all_rounded,
                      size: 17,
                      color: Color(0xFF24613B),
                    ),
                    label: const Text(
                      'Baca Semua',
                      style: TextStyle(
                        fontSize: 12,
                        fontWeight: FontWeight.w700,
                        color: Color(0xFF24613B),
                      ),
                    ),
                  ),
              ],
            ),
            body: Column(
              children: [
                Container(
                  color: const Color(0xFFF2F8F5),
                  height: 52,
                  child: ListView(
                    scrollDirection: Axis.horizontal,
                    padding: const EdgeInsets.symmetric(
                      horizontal: 14,
                      vertical: 8,
                    ),
                    children: [
                      _filterChip('Semua', 'all'),
                      _filterChip('Belum Dibaca', 'unread'),
                      _filterChip('Pesanan', 'order'),
                      _filterChip('Chat', 'chat'),
                      _filterChip('Hama & Lahan', 'farm'),
                    ],
                  ),
                ),
                Expanded(
                  child: RefreshIndicator(
                    color: const Color(0xFF24613B),
                    onRefresh: _refresh,
                    child:
                        state.notificationType == NotificationType.loading &&
                                state.data.isEmpty
                            ? const Center(
                              child: CircularProgressIndicator(
                                color: Color(0xFF24613B),
                              ),
                            )
                            : filtered.isEmpty
                            ? ListView(
                              physics: const AlwaysScrollableScrollPhysics(),
                              children: [
                                SizedBox(
                                  height:
                                      MediaQuery.of(context).size.height * 0.55,
                                  child: Center(
                                    child: Padding(
                                      padding: const EdgeInsets.all(28),
                                      child: Column(
                                        mainAxisSize: MainAxisSize.min,
                                        children: [
                                          Container(
                                            padding: const EdgeInsets.all(18),
                                            decoration: const BoxDecoration(
                                              color: Color(0xFFEAF5EE),
                                              shape: BoxShape.circle,
                                            ),
                                            child: const Icon(
                                              Icons.notifications_none_rounded,
                                              size: 40,
                                              color: Color(0xFF24613B),
                                            ),
                                          ),
                                          const SizedBox(height: 14),
                                          const Text(
                                            'Belum Ada Notifikasi',
                                            style: TextStyle(
                                              fontSize: 16,
                                              fontWeight: FontWeight.w800,
                                              color: Color(0xFF163A24),
                                            ),
                                          ),
                                          const SizedBox(height: 6),
                                          Text(
                                            'Update pesanan, pesan chat penjual, dan peringatan hama akan muncul di sini.',
                                            textAlign: TextAlign.center,
                                            style: TextStyle(
                                              fontSize: 12.5,
                                              color: Colors.grey.shade600,
                                            ),
                                          ),
                                        ],
                                      ),
                                    ),
                                  ),
                                ),
                              ],
                            )
                            : ListView.separated(
                              physics: const AlwaysScrollableScrollPhysics(),
                              padding: const EdgeInsets.fromLTRB(
                                14,
                                12,
                                14,
                                24,
                              ),
                              itemCount: filtered.length,
                              separatorBuilder:
                                  (_, __) => const SizedBox(height: 10),
                              itemBuilder: (context, idx) {
                                final item = filtered[idx];
                                return _buildNotificationCard(item);
                              },
                            ),
                  ),
                ),
              ],
            ),
          );
        },
      ),
    );
  }

  Widget _filterChip(String label, String key) {
    final active = _selectedFilter == key;
    return Padding(
      padding: const EdgeInsets.only(right: 8),
      child: ChoiceChip(
        label: Text(label),
        selected: active,
        showCheckmark: false,
        onSelected: (_) => setState(() => _selectedFilter = key),
        selectedColor: const Color(0xFF24613B),
        backgroundColor: Colors.white,
        labelStyle: TextStyle(
          color: active ? Colors.white : const Color(0xFF4B5E52),
          fontSize: 12,
          fontWeight: FontWeight.w700,
        ),
        side: BorderSide(
          color: active ? const Color(0xFF24613B) : const Color(0xFFE2ECE6),
        ),
        shape: RoundedRectangleBorder(borderRadius: BorderRadius.circular(999)),
      ),
    );
  }

  Widget _buildNotificationCard(AppNotificationModel notif) {
    final tint = _colorForType(notif.type);
    return Material(
      color: notif.isRead ? Colors.white : const Color(0xFFEAF5EE),
      borderRadius: BorderRadius.circular(20),
      child: InkWell(
        onTap: () => _onTapNotification(notif),
        borderRadius: BorderRadius.circular(20),
        child: Container(
          padding: const EdgeInsets.all(14),
          decoration: BoxDecoration(
            borderRadius: BorderRadius.circular(20),
            border: Border.all(
              color:
                  notif.isRead
                      ? const Color(0xFFE2ECE6)
                      : const Color(0xFF24613B).withValues(alpha: 0.35),
            ),
          ),
          child: Row(
            crossAxisAlignment: CrossAxisAlignment.start,
            children: [
              Container(
                width: 42,
                height: 42,
                decoration: BoxDecoration(
                  color: tint.withValues(alpha: 0.12),
                  borderRadius: BorderRadius.circular(12),
                ),
                child: Icon(_iconForType(notif.type), color: tint, size: 22),
              ),
              const SizedBox(width: 12),
              Expanded(
                child: Column(
                  crossAxisAlignment: CrossAxisAlignment.start,
                  children: [
                    Row(
                      children: [
                        Container(
                          padding: const EdgeInsets.symmetric(
                            horizontal: 7,
                            vertical: 2,
                          ),
                          decoration: BoxDecoration(
                            color: tint.withValues(alpha: 0.12),
                            borderRadius: BorderRadius.circular(6),
                          ),
                          child: Text(
                            _labelForType(notif.type),
                            style: TextStyle(
                              fontSize: 10,
                              fontWeight: FontWeight.w800,
                              color: tint,
                            ),
                          ),
                        ),
                        const Spacer(),
                        Text(
                          _formatRelativeTime(notif.createdAt),
                          style: TextStyle(
                            fontSize: 10.5,
                            color: Colors.grey.shade600,
                          ),
                        ),
                        if (!notif.isRead) ...[
                          const SizedBox(width: 6),
                          Container(
                            width: 8,
                            height: 8,
                            decoration: const BoxDecoration(
                              color: Color(0xFF24613B),
                              shape: BoxShape.circle,
                            ),
                          ),
                        ],
                      ],
                    ),
                    const SizedBox(height: 6),
                    Text(
                      notif.title,
                      style: TextStyle(
                        fontSize: 13.5,
                        fontWeight:
                            notif.isRead ? FontWeight.w700 : FontWeight.w800,
                        color: Colors.black87,
                      ),
                    ),
                    const SizedBox(height: 4),
                    Text(
                      notif.message,
                      style: TextStyle(
                        fontSize: 12,
                        color: Colors.grey.shade700,
                        height: 1.4,
                      ),
                    ),
                  ],
                ),
              ),
            ],
          ),
        ),
      ),
    );
  }
}
