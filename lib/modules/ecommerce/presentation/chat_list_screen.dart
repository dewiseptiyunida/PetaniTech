import 'package:flutter/material.dart';
import 'chat_screen.dart';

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
  static const Color primaryGreen = Color(0xFF24613B);
  static const Color lightGreen = Color(0xFFEAF5EE);

  final TextEditingController _searchController = TextEditingController();

  int _selectedTab = 0;

  static final List<Map<String, dynamic>> _chats = [
    {
      'name': 'Toko Tani Makmur',
      'message': 'Pupuk NPK-nya masih tersedia, Kak?',
      'date': '08:15',
      'initial': 'TM',
      'color': 0xFF388E3C,
      'unread': true,
      'active': true,
    },
    {
      'name': 'Agri Jaya Store',
      'message': 'Baik, pesanan segera kami proses.',
      'date': 'Kemarin',
      'initial': 'AJ',
      'color': 0xFF558B2F,
      'unread': false,
      'active': true,
    },
    {
      'name': 'Benih Padi Unggul',
      'message': 'Terima kasih sudah berbelanja!',
      'date': '08/10/26',
      'initial': 'BP',
      'color': 0xFF8D6E63,
      'unread': false,
      'active': false,
    },
    {
      'name': 'Pusat Pupuk Indonesia',
      'message': 'Untuk pengiriman estimasinya 2–3 hari.',
      'date': '07/10/26',
      'initial': 'PI',
      'color': 0xFF1976D2,
      'unread': true,
      'active': false,
    },
    {
      'name': 'Alat Pertanian Sejahtera',
      'message': 'Ada diskon untuk pembelian cangkul.',
      'date': '05/10/26',
      'initial': 'AS',
      'color': 0xFFEF8C32,
      'unread': false,
      'active': false,
    },
  ];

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
    _searchController.dispose();
    super.dispose();
  }

  @override
  Widget build(BuildContext context) {
    final chats = _filteredChats;

    return Scaffold(
      backgroundColor: const Color(0xFFF2F8F5),
      appBar: AppBar(
        backgroundColor: const Color(0xFFF2F8F5),
        foregroundColor: const Color(0xFF163A24),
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
              onTap: () => Navigator.maybePop(context),
              child: const Icon(
                Icons.arrow_back_ios_new_rounded,
                color: Color(0xFF163A24),
                size: 18,
              ),
            ),
          ),
        ),
        title: const Text(
          'Chat',
          style: TextStyle(
            fontSize: 22,
            fontWeight: FontWeight.w800,
            color: Color(0xFF163A24),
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
                    : ListView.separated(
                      padding: const EdgeInsets.fromLTRB(16, 0, 16, 16),
                      itemCount: chats.length,
                      separatorBuilder: (_, __) => const SizedBox(height: 10),
                      itemBuilder: (context, index) {
                        return _buildChatItem(chats[index]);
                      },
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
          fillColor: Colors.white,
          contentPadding: const EdgeInsets.symmetric(vertical: 14),
          border: OutlineInputBorder(
            borderRadius: BorderRadius.circular(16),
            borderSide: const BorderSide(color: Color(0xFFE2ECE6)),
          ),
          enabledBorder: OutlineInputBorder(
            borderRadius: BorderRadius.circular(16),
            borderSide: const BorderSide(color: Color(0xFFE2ECE6)),
          ),
          focusedBorder: OutlineInputBorder(
            borderRadius: BorderRadius.circular(16),
            borderSide: const BorderSide(color: primaryGreen, width: 1.4),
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
      borderRadius: BorderRadius.circular(999),
      onTap: () => setState(() => _selectedTab = index),
      child: AnimatedContainer(
        duration: const Duration(milliseconds: 180),
        padding: const EdgeInsets.symmetric(horizontal: 22, vertical: 12),
        decoration: BoxDecoration(
          color: selected ? lightGreen : const Color(0xFFF3F4F3),
          borderRadius: BorderRadius.circular(999),
          border: Border.all(
            color: selected ? const Color(0xFFE2ECE6) : Colors.transparent,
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

    return Container(
      decoration: BoxDecoration(
        color: Colors.white,
        borderRadius: BorderRadius.circular(22),
        border: Border.all(color: const Color(0xFFE2ECE6)),
        boxShadow: [
          BoxShadow(
            color: Colors.black.withValues(alpha: 0.04),
            blurRadius: 12,
            offset: const Offset(0, 4),
          ),
        ],
      ),
      child: InkWell(
        borderRadius: BorderRadius.circular(22),
        onTap: () {
          Navigator.push(
            context,
            MaterialPageRoute(
              builder:
                  (_) => ChatScreen(
                    storeName: chat['name'] as String,
                    isStoreActive: chat['active'] == true,
                    storePhoto: chat['storePhoto']?.toString(),
                    storeLocation: chat['storeLocation']?.toString(),
                  ),
            ),
          );
        },
        child: Padding(
          padding: const EdgeInsets.symmetric(horizontal: 16, vertical: 15),
          child: Row(
            children: [
              Stack(
                clipBehavior: Clip.none,
                children: [
                  CircleAvatar(
                    radius: 30,
                    backgroundColor: avatarColor.withOpacity(0.12),
                    child: Text(
                      chat['initial'] as String,
                      style: TextStyle(
                        color: avatarColor,
                        fontWeight: FontWeight.bold,
                        fontSize: 17,
                      ),
                    ),
                  ),
                  if (chat['active'] == true)
                    Positioned(
                      right: 0,
                      bottom: 0,
                      child: Container(
                        width: 13,
                        height: 13,
                        decoration: BoxDecoration(
                          color: const Color(0xFF24613B),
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
                              color: const Color(0xFF163A24),
                            ),
                          ),
                        ),
                        const SizedBox(width: 8),
                        Text(
                          chat['date'] as String,
                          style: TextStyle(
                            fontSize: 11,
                            color:
                                unread ? primaryGreen : const Color(0xFF7B8B81),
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
                                  unread
                                      ? const Color(0xFF163A24)
                                      : const Color(0xFF6B7D72),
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
