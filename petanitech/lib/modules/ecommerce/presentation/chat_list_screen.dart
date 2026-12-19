import 'dart:async';
import 'package:flutter/material.dart';
import 'package:petanitech_mobile/core/config.dart';
import 'package:petanitech_mobile/data/repositories/user_repository.dart';
import 'package:petanitech_mobile/utils/client/api_client.dart';
import 'package:shared_preferences/shared_preferences.dart';
import 'chat_screen.dart';
import 'widgets/order_product_helper.dart';
import 'widgets/store_avatar_helper.dart';

class ChatListScreen extends StatefulWidget {
  const ChatListScreen({super.key});

  static int get unreadCount =>
      _ChatListScreenState._chats
          .where((chat) => chat['unread'] == true)
          .length;

  @override
  State<ChatListScreen> createState() => _ChatListScreenState();
}

class _ChatListScreenState extends State<ChatListScreen> {
  static const Color primaryGreen = Color(0xFF396F49);
  static const Color lightGreen = Color(0xFFEAF4EE);

  final TextEditingController _searchController = TextEditingController();
  final ApiClient _apiClient = ApiClient();
  String _buyerName = '';
  String? _buyerId;
  String? _buyerAvatar;
  Timer? _refreshTimer;

  int _selectedTab = 0;

  static List<Map<String, dynamic>> _chats = [];

  @override
  void initState() {
    super.initState();
    _loadBuyerAndFetch();
    _refreshTimer = Timer.periodic(const Duration(seconds: 5), (_) {
      if (mounted) _fetchRooms();
    });
  }

  Future<void> _loadBuyerAndFetch() async {
    try {
      final userRes = await UserRepository().getMe();
      userRes.fold(
        (err) {},
        (user) {
          _buyerId = user.id;
          final fullName = '${user.firstName ?? ''} ${user.lastName ?? ''}'.trim();
          if (fullName.isNotEmpty) {
            _buyerName = fullName;
          }
          if (user.avatar != null && user.avatar!.trim().isNotEmpty) {
            _buyerAvatar = ApiClient.getAsset(user.avatar!.trim());
          }
        },
      );
    } catch (_) {}

    if (_buyerName.isEmpty) {
      try {
        final prefs = await SharedPreferences.getInstance();
        final cachedName = prefs.getString('user_name') ?? prefs.getString('name');
        if (cachedName != null && cachedName.isNotEmpty) {
          _buyerName = cachedName;
        }
      } catch (_) {}
    }

    if (_buyerName.isEmpty) {
      _buyerName = 'Pembeli';
    }

    await _fetchRooms();
  }

  Future<void> _fetchRooms() async {
    if (!mounted) return;
    try {
      var url = '$appUrl/chats?buyer_name=${Uri.encodeComponent(_buyerName)}';
      if (_buyerId != null && _buyerId!.isNotEmpty) {
        url += '&buyer_id=${Uri.encodeComponent(_buyerId!)}';
      }
      final response = await _apiClient.dio.get(url);
      if (response.statusCode == 200 && response.data != null) {
        final dynamic raw = response.data;
        List<dynamic> items = [];
        if (raw is List) {
          items = raw;
        } else if (raw is Map && raw['data'] is List) {
          items = raw['data'] as List;
        }

        if (items.isNotEmpty) {
          final avatarMap = await fetchSellerAvatarMap();
          final List<Map<String, dynamic>> mapped = [];
          for (final item in items) {
            final m = item as Map<String, dynamic>;
            final storeName = (m['storeName'] ?? m['store_name'] ?? 'Toko Tani Makmur Fahda').toString();
            final lastMsg = (m['lastMessage'] ?? m['last_message'] ?? '').toString();
            final unreadCount = m['buyerUnread'] ?? m['buyer_unread'] ?? 0;
            final isUnread = (unreadCount is int && unreadCount > 0);
            final rawDate = m['lastMessageAt'] ?? m['last_message_at'] ?? m['updatedAt'] ?? m['updated_at'];
            final dateStr = _formatChatDate(rawDate);
            final roomId = (m['id'] ?? '').toString();
            final liveAvatar = matchSellerAvatar(avatarMap, storeName);
            final fallbackPhoto =
                m['storeAvatar'] ??
                m['store_avatar'] ??
                m['storePhoto'] ??
                m['store_photo'];

            mapped.add({
              'roomId': roomId,
              'name': storeName,
              'message': lastMsg.isNotEmpty ? lastMsg : 'Mulai percakapan dengan toko...',
              'date': dateStr,
              'initial': _getInitials(storeName),
              'color': _getColorForName(storeName),
              'unread': isUnread,
              'active': true,
              'storePhoto':
                  liveAvatar != null
                      ? (liveAvatar.isNotEmpty ? liveAvatar : null)
                      : fallbackPhoto,
              'storeLocation': m['storeLocation'] ?? m['store_location'],
            });
          }

          if (mounted) {
            setState(() {
              _chats = mapped;
            });
          }
        } else if (mounted) {
          setState(() {
            _chats = [];
          });
        }
      }
    } catch (e) {
      debugPrint('[ChatListScreen] Error loading chats from API: $e');
    }
  }

  String _getInitials(String name) {
    final parts = name.trim().split(RegExp(r'\s+'));
    if (parts.isEmpty || parts[0].isEmpty) return 'PT';
    if (parts.length == 1) return parts[0].substring(0, parts[0].length >= 2 ? 2 : 1).toUpperCase();
    return '${parts[0][0]}${parts[1][0]}'.toUpperCase();
  }

  int _getColorForName(String name) {
    const palette = [
      0xFF388E3C,
      0xFF558B2F,
      0xFF8D6E63,
      0xFF1976D2,
      0xFFEF8C32,
      0xFF00897B,
      0xFF7B1FA2,
    ];
    int hash = 0;
    for (int i = 0; i < name.length; i++) {
      hash = (hash + name.codeUnitAt(i)) % palette.length;
    }
    return palette[hash];
  }

  String _formatChatDate(dynamic rawDate) {
    if (rawDate == null) return 'Hari ini';
    try {
      final date = DateTime.parse(rawDate.toString()).toLocal();
      final now = DateTime.now();
      if (date.year == now.year && date.month == now.month && date.day == now.day) {
        return '${date.hour.toString().padLeft(2, '0')}:${date.minute.toString().padLeft(2, '0')}';
      }
      final yesterday = now.subtract(const Duration(days: 1));
      if (date.year == yesterday.year && date.month == yesterday.month && date.day == yesterday.day) {
        return 'Kemarin';
      }
      return '${date.day.toString().padLeft(2, '0')}/${date.month.toString().padLeft(2, '0')}/${date.year.toString().substring(2)}';
    } catch (_) {
      return 'Hari ini';
    }
  }

  List<Map<String, dynamic>> get _filteredChats {
    final query = _searchController.text.toLowerCase().trim();

    return _chats.where((chat) {
      final matchesTab = _selectedTab == 0 || chat['active'] == true;

      final matchesSearch =
          chat['name'].toString().toLowerCase().contains(query) ||
          chat['message'].toString().toLowerCase().contains(query);

      return matchesTab && matchesSearch;
    }).toList();
  }

  @override
  void dispose() {
    _refreshTimer?.cancel();
    _searchController.dispose();
    super.dispose();
  }

  @override
  Widget build(BuildContext context) {
    final chats = _filteredChats;

    return Scaffold(
      backgroundColor: const Color(0xFFFAF9F6),
      appBar: AppBar(
        backgroundColor: const Color(0xFFFAF9F6),
        foregroundColor: const Color(0xFF183326),
        surfaceTintColor: const Color(0xFFFAF9F6),
        elevation: 0,
        scrolledUnderElevation: 0,
        leading: Padding(
          padding: const EdgeInsets.all(7),
          child: Material(
            color: Colors.white,
            shape: const CircleBorder(
              side: BorderSide(color: Color(0xFFDDE8E0)),
            ),
            child: InkWell(
              customBorder: const CircleBorder(),
              onTap: () => Navigator.maybePop(context),
              child: const Icon(
                Icons.arrow_back_ios_new_rounded,
                color: Color(0xFF183326),
                size: 18,
              ),
            ),
          ),
        ),
        title: const Text(
          'Chat',
          style: TextStyle(
            fontSize: 20,
            fontWeight: FontWeight.w800,
            color: Color(0xFF183326),
          ),
        ),
      ),
      body: Column(
        children: [
          _buildSearchField(),
          _buildTabs(),
          const Divider(height: 1, color: Color(0xFFEEEEEE)),
          Expanded(
            child:
                chats.isEmpty
                    ? _buildEmptyState()
                    : RefreshIndicator(
                        onRefresh: _fetchRooms,
                        color: primaryGreen,
                        child: ListView.separated(
                          padding: EdgeInsets.zero,
                          physics: const AlwaysScrollableScrollPhysics(),
                          itemCount: chats.length,
                          separatorBuilder:
                              (_, __) => const Divider(
                                height: 1,
                                indent: 88,
                                color: Color(0xFFEEEEEE),
                              ),
                          itemBuilder: (context, index) {
                            return _buildChatItem(chats[index]);
                          },
                        ),
                      ),
          ),
        ],
      ),
    );
  }

  Widget _buildSearchField() {
    return Padding(
      padding: const EdgeInsets.fromLTRB(20, 8, 20, 12),
      child: TextField(
        controller: _searchController,
        onChanged: (_) => setState(() {}),
        decoration: InputDecoration(
          hintText: 'Cari toko atau percakapan...',
          hintStyle: TextStyle(color: Colors.grey.shade500, fontSize: 14),
          prefixIcon: const Icon(Icons.search, color: primaryGreen),
          suffixIcon:
              _searchController.text.isNotEmpty
                  ? IconButton(
                    onPressed: () {
                      _searchController.clear();
                      setState(() {});
                    },
                    icon: const Icon(Icons.close),
                  )
                  : null,
          filled: true,
          fillColor: const Color(0xFFF5F7F5),
          contentPadding: const EdgeInsets.symmetric(vertical: 12),
          border: OutlineInputBorder(
            borderRadius: BorderRadius.circular(14),
            borderSide: BorderSide.none,
          ),
        ),
      ),
    );
  }

  Widget _buildTabs() {
    return Padding(
      padding: const EdgeInsets.fromLTRB(20, 4, 20, 14),
      child: Row(
        children: [
          _buildTab('Semua', 0),
          const SizedBox(width: 12),
          _buildTab('Aktif', 1),
        ],
      ),
    );
  }

  Widget _buildTab(String title, int index) {
    final selected = _selectedTab == index;

    return InkWell(
      borderRadius: BorderRadius.circular(24),
      onTap: () => setState(() => _selectedTab = index),
      child: AnimatedContainer(
        duration: const Duration(milliseconds: 180),
        padding: const EdgeInsets.symmetric(horizontal: 22, vertical: 12),
        decoration: BoxDecoration(
          color: selected ? lightGreen : const Color(0xFFF3F4F3),
          borderRadius: BorderRadius.circular(24),
          border: Border.all(
            color: selected ? const Color(0xFFC8E6C9) : Colors.transparent,
          ),
        ),
        child: Row(
          mainAxisSize: MainAxisSize.min,
          children: [
            Text(
              title,
              style: TextStyle(
                color: selected ? primaryGreen : Colors.black54,
                fontWeight: selected ? FontWeight.w700 : FontWeight.w500,
                fontSize: 15,
              ),
            ),
            if (index == 0) ...[
              const SizedBox(width: 8),
              Container(
                width: 7,
                height: 7,
                decoration: const BoxDecoration(
                  color: primaryGreen,
                  shape: BoxShape.circle,
                ),
              ),
            ],
          ],
        ),
      ),
    );
  }

  Widget _buildChatItem(Map<String, dynamic> chat) {
    final bool unread = chat['unread'] as bool;
    final Color avatarColor = Color(chat['color'] as int);

    return InkWell(
      onTap: () {
        Navigator.push(
          context,
          MaterialPageRoute(
            builder:
                (_) => ChatScreen(
                  storeName: chat['name'] as String,
                  roomId: chat['roomId']?.toString(),
                  buyerName: _buyerName,
                  buyerId: _buyerId,
                  buyerAvatar: _buyerAvatar,
                  isStoreActive: chat['active'] == true,
                  storePhoto: chat['storePhoto']?.toString(),
                  storeLocation: chat['storeLocation']?.toString(),
                ),
          ),
        ).then((_) {
          _fetchRooms();
        });
      },
      child: Padding(
        padding: const EdgeInsets.symmetric(horizontal: 20, vertical: 17),
        child: Row(
          children: [
            Stack(
              clipBehavior: Clip.none,
              children: [
                UserAvatarWidget(
                  avatarUrl: chat['storePhoto']?.toString(),
                  name: chat['name'] as String,
                  radius: 30,
                  backgroundColor: avatarColor.withValues(alpha: 0.12),
                  foregroundColor: avatarColor,
                  fallbackIcon: Icons.storefront_rounded,
                ),
                if (chat['active'] == true)
                  Positioned(
                    right: 0,
                    bottom: 0,
                    child: Container(
                      width: 13,
                      height: 13,
                      decoration: BoxDecoration(
                        color: const Color(0xFF396F49),
                        shape: BoxShape.circle,
                        border: Border.all(color: Colors.white, width: 2),
                      ),
                    ),
                  ),
              ],
            ),
            const SizedBox(width: 14),
            Expanded(
              child: Column(
                crossAxisAlignment: CrossAxisAlignment.start,
                children: [
                  Row(
                    children: [
                      Expanded(
                        child: Text(
                          chat['name'] as String,
                          maxLines: 1,
                          overflow: TextOverflow.ellipsis,
                          style: TextStyle(
                            fontSize: 16,
                            fontWeight:
                                unread ? FontWeight.w700 : FontWeight.w600,
                            color: const Color(0xFF252925),
                          ),
                        ),
                      ),
                      const SizedBox(width: 8),
                      Text(
                        chat['date'] as String,
                        style: TextStyle(
                          fontSize: 11,
                          color: unread ? primaryGreen : Colors.grey.shade500,
                          fontWeight:
                              unread ? FontWeight.w600 : FontWeight.normal,
                        ),
                      ),
                    ],
                  ),
                  const SizedBox(height: 7),
                  Row(
                    children: [
                      Expanded(
                        child: Text(
                          chat['message'] as String,
                          maxLines: 1,
                          overflow: TextOverflow.ellipsis,
                          style: TextStyle(
                            fontSize: 13,
                            color:
                                unread ? Colors.black87 : Colors.grey.shade600,
                            fontWeight:
                                unread ? FontWeight.w600 : FontWeight.normal,
                          ),
                        ),
                      ),
                      if (unread) ...[
                        const SizedBox(width: 8),
                        Container(
                          width: 9,
                          height: 9,
                          decoration: const BoxDecoration(
                            color: primaryGreen,
                            shape: BoxShape.circle,
                          ),
                        ),
                      ],
                    ],
                  ),
                ],
              ),
            ),
          ],
        ),
      ),
    );
  }

  Widget _buildEmptyState() {
    return Center(
      child: Padding(
        padding: const EdgeInsets.all(32),
        child: Column(
          mainAxisSize: MainAxisSize.min,
          children: [
            Container(
              padding: const EdgeInsets.all(22),
              decoration: const BoxDecoration(
                color: lightGreen,
                shape: BoxShape.circle,
              ),
              child: const Icon(
                Icons.chat_bubble_outline_rounded,
                size: 42,
                color: primaryGreen,
              ),
            ),
            const SizedBox(height: 16),
            const Text(
              'Belum ada percakapan',
              style: TextStyle(fontSize: 17, fontWeight: FontWeight.bold),
            ),
            const SizedBox(height: 8),
            Text(
              _selectedTab == 1
                  ? 'Belum ada toko yang aktif.'
                  : 'Percakapan dengan penjual akan muncul di sini.',
              textAlign: TextAlign.center,
              style: TextStyle(color: Colors.grey.shade600, fontSize: 13),
            ),
          ],
        ),
      ),
    );
  }
}
