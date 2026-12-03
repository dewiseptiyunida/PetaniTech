import 'dart:async';
import 'package:flutter/material.dart';
import 'package:petanitech_mobile/core/config.dart';
import 'package:petanitech_mobile/data/repositories/user_repository.dart';
import 'package:petanitech_mobile/utils/client/api_client.dart';
import 'package:shared_preferences/shared_preferences.dart';
import 'store_screen.dart';
import 'widgets/order_product_helper.dart';

class ChatScreen extends StatefulWidget {
  final String storeName;
  final String? productName;
  final bool isStoreActive;
  final String? storePhoto;
  final String? storeLocation;
  final String? roomId;
  final String? buyerName;
  final String? buyerId;
  final String? buyerAvatar;

  const ChatScreen({
    super.key,
    this.storeName = 'Toko PetaniTech',
    this.productName,
    this.isStoreActive = false,
    this.storePhoto,
    this.storeLocation,
    this.roomId,
    this.buyerName,
    this.buyerId,
    this.buyerAvatar,
  });

  @override
  State<ChatScreen> createState() => _ChatScreenState();
}

class _ChatScreenState extends State<ChatScreen> {
  static const Color primaryGreen = Color(0xFF24613B);
  static const Color lightGreen = Color(0xFFEAF5EE);
  static const Color darkGreen = Color(0xFF24613B);
  static const Color backgroundColor = Color(0xFFF2F8F5);

  final TextEditingController _messageController = TextEditingController();
  final ScrollController _scrollController = ScrollController();
  final ApiClient _apiClient = ApiClient();

  final List<Map<String, dynamic>> _messages = [];
  Timer? _pollingTimer;
  String? _roomId;
  String _buyerName = '';
  String? _buyerId;
  String? _buyerAvatar;
  String? _storePhoto;

  @override
  void initState() {
    super.initState();
    _roomId = widget.roomId;
    _storePhoto = widget.storePhoto;
    if (widget.buyerName != null && widget.buyerName!.isNotEmpty) {
      _buyerName = widget.buyerName!;
    }
    if (widget.buyerId != null && widget.buyerId!.isNotEmpty) {
      _buyerId = widget.buyerId;
    }
    if (widget.buyerAvatar != null && widget.buyerAvatar!.isNotEmpty) {
      _buyerAvatar = widget.buyerAvatar;
    }
    _initBuyerAndFetch();
  }

  Future<void> _initBuyerAndFetch() async {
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
      _buyerName = 'nida';
    }

    // Proactively query room by roomId or store & buyer to sync storeAvatar
    try {
      if (_roomId != null && _roomId!.isNotEmpty) {
        final res = await _apiClient.dio.get('$appUrl/chats/$_roomId');
        if (res.statusCode == 200 && res.data is Map) {
          final m = Map<String, dynamic>.from(res.data as Map);
          final remoteStoreAvatar =
              m['storeAvatar'] ?? m['store_avatar'] ?? m['storePhoto'];
          if (remoteStoreAvatar != null &&
              remoteStoreAvatar.toString().trim().isNotEmpty &&
              mounted) {
            setState(() => _storePhoto = remoteStoreAvatar.toString().trim());
          }
        }
      } else {
        final encodedStore = Uri.encodeComponent(widget.storeName);
        final encodedBuyer = Uri.encodeComponent(_buyerName);
        final res = await _apiClient.dio.get(
          '$appUrl/chats?store_name=$encodedStore&buyer_name=$encodedBuyer',
        );
        if (res.statusCode == 200 && res.data != null) {
          final list = res.data is List ? res.data : res.data['data'];
          if (list is List && list.isNotEmpty) {
            final first = Map<String, dynamic>.from(list.first as Map);
            final rId = first['id']?.toString();
            if (rId != null && rId.isNotEmpty) {
              _roomId = rId;
            }
            final remoteStoreAvatar =
                first['storeAvatar'] ??
                first['store_avatar'] ??
                first['storePhoto'];
            if (remoteStoreAvatar != null &&
                remoteStoreAvatar.toString().trim().isNotEmpty &&
                mounted) {
              setState(() => _storePhoto = remoteStoreAvatar.toString().trim());
            }
          }
        }
      }
    } catch (_) {}

    await _fetchMessages(scroll: true);
    _startPolling();
  }

  void _startPolling() {
    _pollingTimer?.cancel();
    _pollingTimer = Timer.periodic(const Duration(seconds: 3), (timer) {
      if (!mounted) {
        timer.cancel();
        return;
      }
      _fetchMessages(scroll: false);
    });
  }

  Future<void> _fetchMessages({bool scroll = false}) async {
    try {
      String url;
      if (_roomId != null && _roomId!.isNotEmpty) {
        url = '$appUrl/chats/$_roomId/messages';
      } else {
        final encodedStore = Uri.encodeComponent(widget.storeName);
        final encodedBuyer = Uri.encodeComponent(_buyerName);
        url = '$appUrl/chats/find/messages?store_name=$encodedStore&buyer_name=$encodedBuyer';
      }

      final response = await _apiClient.dio.get(url);
      if (response.statusCode == 200 && response.data != null) {
        final rIdHeader = response.headers.value('x-room-id');
        if (rIdHeader != null && rIdHeader.isNotEmpty && (_roomId == null || _roomId!.isEmpty)) {
          _roomId = rIdHeader;
        }
        final dynamic raw = response.data;
        List<dynamic> items = [];
        if (raw is List) {
          items = raw;
        } else if (raw is Map && raw['data'] is List) {
          items = raw['data'] as List;
        }

        if (items.isNotEmpty) {
          final List<Map<String, dynamic>> loaded = [];
          for (final item in items) {
            final m = item as Map<String, dynamic>;
            final senderType = (m['senderType'] ?? m['sender_type'] ?? '').toString();
            final isMe = senderType.toLowerCase() == 'buyer';
            final text = (m['message'] ?? '').toString();
            final timeStr = _formatMessageTime(m['createdAt'] ?? m['created_at']);
            final rId = (m['roomId'] ?? m['room_id'] ?? '').toString();
            if ((_roomId == null || _roomId!.isEmpty) && rId.isNotEmpty) {
              _roomId = rId;
            }

            loaded.add({
              'id': m['id']?.toString() ?? '',
              'message': text,
              'isMe': isMe,
              'time': timeStr,
              'senderName': m['senderName'] ?? m['sender_name'] ?? '',
              'productName': m['productName'] ?? m['product_name'],
            });
          }

          if (mounted) {
            final prevCount = _messages.length;
            setState(() {
              _messages
                ..clear()
                ..addAll(loaded);
            });
            if (scroll || loaded.length > prevCount) {
              _scrollToBottom();
            }
          }

          if (_roomId != null && _roomId!.isNotEmpty) {
            _markAsRead();
          }
        }
      }
    } catch (e) {
      debugPrint('[ChatScreen] Error fetching messages: $e');
    }
  }

  Future<void> _markAsRead() async {
    if (_roomId == null || _roomId!.isEmpty) return;
    try {
      await _apiClient.dio.patch('$appUrl/chats/$_roomId/read?reader=buyer');
    } catch (_) {}
  }

  String _formatMessageTime(dynamic rawDate) {
    if (rawDate == null) return _currentTime();
    try {
      final dt = DateTime.parse(rawDate.toString()).toLocal();
      return '${dt.hour.toString().padLeft(2, '0')}:${dt.minute.toString().padLeft(2, '0')}';
    } catch (_) {
      return _currentTime();
    }
  }

  void _scrollToBottom() {
    WidgetsBinding.instance.addPostFrameCallback((_) {
      if (_scrollController.hasClients) {
        _scrollController.animateTo(
          _scrollController.position.maxScrollExtent,
          duration: const Duration(milliseconds: 300),
          curve: Curves.easeOut,
        );
      }
    });
  }

  @override
  void dispose() {
    _pollingTimer?.cancel();
    _messageController.dispose();
    _scrollController.dispose();
    super.dispose();
  }

  Future<void> _sendMessage() async {
    final message = _messageController.text.trim();

    if (message.isEmpty) return;

    setState(() {
      _messages.add({'message': message, 'isMe': true, 'time': _currentTime()});
    });

    _messageController.clear();
    _scrollToBottom();

    try {
      final payload = {
        'roomId': _roomId ?? '',
        'storeName': widget.storeName,
        'buyerName': _buyerName,
        'buyerId': _buyerId ?? '',
        'buyerAvatar': _buyerAvatar ?? '',
        'senderType': 'buyer',
        'senderName': _buyerName,
        'message': message,
        if (widget.productName != null) 'productName': widget.productName,
      };

      final response = await _apiClient.dio.post(
        '$appUrl/chats/messages',
        data: payload,
      );

      if (response.statusCode == 200 || response.statusCode == 201) {
        final data = response.data;
        if (data is Map<String, dynamic>) {
          final rId = data['roomId'] ?? data['room_id'] ?? data['data']?['roomId'] ?? data['room']?['id'];
          if (rId != null && (_roomId == null || _roomId!.isEmpty)) {
            _roomId = rId.toString();
          }
        }
        await _fetchMessages(scroll: true);
      }
    } catch (e) {
      debugPrint('[ChatScreen] Error sending message: $e');
    }
  }

  String _currentTime() {
    final now = DateTime.now();
    return '${now.hour.toString().padLeft(2, '0')}:'
        '${now.minute.toString().padLeft(2, '0')}';
  }

  void _openStore() {
    Navigator.push(
      context,
      MaterialPageRoute(
        builder:
            (_) => StoreScreen(
              storeName: widget.storeName,
              storePhoto: _storePhoto ?? widget.storePhoto,
              storeLocation: widget.storeLocation,
            ),
      ),
    );
  }

  @override
  Widget build(BuildContext context) {
    return Scaffold(
      backgroundColor: backgroundColor,
      appBar: _buildAppBar(),
      body: Column(
        children: [
          if (widget.productName != null) _buildProductInfo(),
          Expanded(
            child: _messages.isEmpty ? _buildEmptyChat() : _buildMessageList(),
          ),
          _buildMessageInput(),
        ],
      ),
    );
  }

  PreferredSizeWidget _buildAppBar() {
    return PreferredSize(
      preferredSize: const Size.fromHeight(75),
      child: Container(
        padding: const EdgeInsets.fromLTRB(18, 12, 18, 18),
        decoration: BoxDecoration(
          gradient: const LinearGradient(
            colors: [primaryGreen, darkGreen],
            begin: Alignment.topLeft,
            end: Alignment.bottomRight,
          ),
          boxShadow: [
            BoxShadow(
              color: darkGreen.withOpacity(0.18),
              blurRadius: 18,
              offset: const Offset(0, 8),
            ),
          ],
        ),
        child: SafeArea(
          bottom: false,
          child: Row(
            children: [
              IconButton(
                onPressed: () => Navigator.maybePop(context),
                icon: const Icon(
                  Icons.arrow_back_rounded,
                  color: Colors.white,
                  size: 27,
                ),
              ),
              const SizedBox(width: 6),

              InkWell(
                onTap: _openStore,
                borderRadius: BorderRadius.circular(16),
                child: Container(
                  width: 46,
                  height: 46,
                  decoration: BoxDecoration(
                    color: Colors.white,
                    borderRadius: BorderRadius.circular(16),
                  ),
                  clipBehavior: Clip.antiAlias,
                  child:
                      (_storePhoto != null && _storePhoto!.isNotEmpty)
                          ? Image.network(
                            ApiClient.getAsset(_storePhoto!),
                            fit: BoxFit.cover,
                            errorBuilder:
                                (_, __, ___) => const Icon(
                                  Icons.storefront_rounded,
                                  color: primaryGreen,
                                  size: 27,
                                ),
                          )
                          : const Icon(
                            Icons.storefront_rounded,
                            color: primaryGreen,
                            size: 27,
                          ),
                ),
              ),

              const SizedBox(width: 12),

              Expanded(
                child: InkWell(
                  onTap: _openStore,
                  borderRadius: BorderRadius.circular(8),
                  child: Column(
                    mainAxisAlignment: MainAxisAlignment.center,
                    crossAxisAlignment: CrossAxisAlignment.start,
                    children: [
                      Text(
                        widget.storeName,
                        maxLines: 1,
                        overflow: TextOverflow.ellipsis,
                        style: const TextStyle(
                          fontSize: 16,
                          fontWeight: FontWeight.w700,
                          color: Colors.white,
                        ),
                      ),
                      if (widget.isStoreActive) ...[
                        const SizedBox(height: 4),
                        const Row(
                          mainAxisSize: MainAxisSize.min,
                          children: [
                            Icon(
                              Icons.circle,
                              size: 8,
                              color: Color(0xFFB9F6CA),
                            ),
                            SizedBox(width: 6),
                            Text(
                              'Sedang aktif',
                              style: TextStyle(
                                fontSize: 12,
                                color: Colors.white70,
                              ),
                            ),
                          ],
                        ),
                      ],
                    ],
                  ),
                ),
              ),
            ],
          ),
        ),
      ),
    );
  }

  Widget _buildProductInfo() {
    return Container(
      margin: const EdgeInsets.fromLTRB(14, 14, 14, 4),
      padding: const EdgeInsets.all(13),
      decoration: BoxDecoration(
        color: Colors.white,
        borderRadius: BorderRadius.circular(16),
        border: Border.all(color: const Color(0xFFE3ECE3)),
      ),
      child: Row(
        children: [
          Container(
            width: 46,
            height: 46,
            decoration: BoxDecoration(
              color: lightGreen,
              borderRadius: BorderRadius.circular(12),
            ),
            child: const Icon(
              Icons.inventory_2_outlined,
              color: primaryGreen,
              size: 25,
            ),
          ),
          const SizedBox(width: 12),
          Expanded(
            child: Column(
              crossAxisAlignment: CrossAxisAlignment.start,
              children: [
                Text(
                  'Produk yang ditanyakan',
                  style: TextStyle(fontSize: 11, color: Colors.grey.shade600),
                ),
                const SizedBox(height: 4),
                Text(
                  widget.productName!,
                  maxLines: 2,
                  overflow: TextOverflow.ellipsis,
                  style: const TextStyle(
                    fontSize: 14,
                    fontWeight: FontWeight.w700,
                    color: Color(0xFF263328),
                  ),
                ),
              ],
            ),
          ),
          const Icon(Icons.chat_outlined, color: primaryGreen, size: 22),
        ],
      ),
    );
  }

  Widget _buildEmptyChat() {
    return Center(
      child: SingleChildScrollView(
        padding: const EdgeInsets.all(28),
        child: Column(
          mainAxisSize: MainAxisSize.min,
          children: [
            Container(
              width: 112,
              height: 112,
              decoration: BoxDecoration(
                color: lightGreen,
                borderRadius: BorderRadius.circular(36),
              ),
              child: const Icon(
                Icons.chat_bubble_outline_rounded,
                size: 52,
                color: primaryGreen,
              ),
            ),
            const SizedBox(height: 24),
            const Text(
              'Mulai Percakapan',
              style: TextStyle(
                fontSize: 21,
                fontWeight: FontWeight.w800,
                color: Color(0xFF243526),
              ),
            ),
            const SizedBox(height: 10),
            Text(
              'Halo! 👋\n'
              'Tanyakan informasi produk, stok, harga, '
              'atau pengiriman kepada ${widget.storeName}.',
              textAlign: TextAlign.center,
              style: TextStyle(
                fontSize: 14,
                height: 1.6,
                color: Colors.grey.shade600,
              ),
            ),
            const SizedBox(height: 22),
            Container(
              padding: const EdgeInsets.symmetric(horizontal: 15, vertical: 10),
              decoration: BoxDecoration(
                color: Colors.white,
                borderRadius: BorderRadius.circular(24),
                border: Border.all(color: const Color(0xFFDCE9DC)),
              ),
              child: const Row(
                mainAxisSize: MainAxisSize.min,
                children: [
                  Icon(Icons.eco_outlined, size: 18, color: primaryGreen),
                  SizedBox(width: 7),
                  Text(
                    'Belanja mudah bersama PetaniTech',
                    style: TextStyle(
                      fontSize: 12,
                      color: darkGreen,
                      fontWeight: FontWeight.w600,
                    ),
                  ),
                ],
              ),
            ),
          ],
        ),
      ),
    );
  }

  Widget _buildMessageList() {
    return ListView.builder(
      controller: _scrollController,
      padding: const EdgeInsets.fromLTRB(16, 20, 16, 16),
      itemCount: _messages.length,
      itemBuilder: (context, index) {
        final item = _messages[index];
        final isMe = item['isMe'] as bool;

        return Padding(
          padding: const EdgeInsets.only(bottom: 14),
          child: Row(
            mainAxisAlignment:
                isMe ? MainAxisAlignment.end : MainAxisAlignment.start,
            crossAxisAlignment: CrossAxisAlignment.end,
            children: [
              if (!isMe) ...[
                UserAvatarWidget(
                  avatarUrl: _storePhoto,
                  name: widget.storeName,
                  radius: 15,
                  backgroundColor: lightGreen,
                  foregroundColor: darkGreen,
                  fallbackIcon: Icons.storefront_rounded,
                ),
                const SizedBox(width: 8),
              ],
              Flexible(
                child: Container(
                  constraints: BoxConstraints(
                    maxWidth: MediaQuery.of(context).size.width * 0.72,
                  ),
                  padding: const EdgeInsets.fromLTRB(14, 11, 12, 8),
                  decoration: BoxDecoration(
                    color: isMe ? primaryGreen : Colors.white,
                    borderRadius: BorderRadius.only(
                      topLeft: const Radius.circular(18),
                      topRight: const Radius.circular(18),
                      bottomLeft: Radius.circular(isMe ? 18 : 5),
                      bottomRight: Radius.circular(isMe ? 5 : 18),
                    ),
                    border:
                        isMe
                            ? null
                            : Border.all(color: const Color(0xFFE8EDE8)),
                    boxShadow: [
                      BoxShadow(
                        color: Colors.black.withValues(alpha: 0.035),
                        blurRadius: 7,
                        offset: const Offset(0, 2),
                      ),
                    ],
                  ),
                  child: Column(
                    crossAxisAlignment: CrossAxisAlignment.end,
                    children: [
                      Align(
                        alignment: Alignment.centerLeft,
                        child: Text(
                          item['message'] as String,
                          style: TextStyle(
                            color:
                                isMe ? Colors.white : const Color(0xFF29332A),
                            fontSize: 14,
                            height: 1.45,
                          ),
                        ),
                      ),
                      const SizedBox(height: 5),
                      Row(
                        mainAxisSize: MainAxisSize.min,
                        children: [
                          Text(
                            item['time'] as String,
                            style: TextStyle(
                              fontSize: 10,
                              color:
                                  isMe
                                      ? Colors.white70
                                      : Colors.grey.shade500,
                            ),
                          ),
                          if (isMe) ...[
                            const SizedBox(width: 4),
                            const Icon(
                              Icons.done_all_rounded,
                              size: 14,
                              color: Color(0xFFB9F6CA),
                            ),
                          ],
                        ],
                      ),
                    ],
                  ),
                ),
              ),
              if (isMe) ...[
                const SizedBox(width: 8),
                UserAvatarWidget(
                  avatarUrl: _buyerAvatar,
                  name: _buyerName.isNotEmpty ? _buyerName : 'Saya',
                  radius: 15,
                  backgroundColor: lightGreen,
                  foregroundColor: darkGreen,
                ),
              ],
            ],
          ),
        );
      },
    );
  }

  Widget _buildMessageInput() {
    return SafeArea(
      top: false,
      child: Container(
        padding: const EdgeInsets.fromLTRB(14, 12, 14, 12),
        decoration: BoxDecoration(
          color: Colors.white,
          border: const Border(top: BorderSide(color: Color(0xFFE8EDE8))),
          boxShadow: [
            BoxShadow(
              color: Colors.black.withValues(alpha: 0.025),
              blurRadius: 10,
              offset: const Offset(0, -3),
            ),
          ],
        ),
        child: Row(
          crossAxisAlignment: CrossAxisAlignment.end,
          children: [
            Expanded(
              child: Container(
                decoration: BoxDecoration(
                  color: backgroundColor,
                  borderRadius: BorderRadius.circular(24),
                  border: Border.all(color: const Color(0xFFE2E9E2)),
                ),
                child: TextField(
                  controller: _messageController,
                  minLines: 1,
                  maxLines: 5,
                  textCapitalization: TextCapitalization.sentences,
                  onSubmitted: (_) => _sendMessage(),
                  decoration: const InputDecoration(
                    hintText: 'Tulis pesan...',
                    hintStyle: TextStyle(
                      color: Color(0xFF929992),
                      fontSize: 14,
                    ),
                    prefixIcon: Icon(
                      Icons.chat_outlined,
                      color: primaryGreen,
                      size: 21,
                    ),
                    contentPadding: EdgeInsets.symmetric(
                      horizontal: 8,
                      vertical: 13,
                    ),
                    border: InputBorder.none,
                  ),
                ),
              ),
            ),
            const SizedBox(width: 9),
            Container(
              width: 48,
              height: 48,
              decoration: BoxDecoration(
                gradient: const LinearGradient(
                  colors: [primaryGreen, darkGreen],
                  begin: Alignment.topLeft,
                  end: Alignment.bottomRight,
                ),
                borderRadius: BorderRadius.circular(17),
                boxShadow: [
                  BoxShadow(
                    color: primaryGreen.withValues(alpha: 0.22),
                    blurRadius: 8,
                    offset: const Offset(0, 3),
                  ),
                ],
              ),
              child: IconButton(
                onPressed: _sendMessage,
                tooltip: 'Kirim pesan',
                icon: const Icon(
                  Icons.send_rounded,
                  color: Colors.white,
                  size: 22,
                ),
              ),
            ),
          ],
        ),
      ),
    );
  }
}
