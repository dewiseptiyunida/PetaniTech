import 'dart:async';
import 'package:dio/dio.dart';
import 'package:flutter/material.dart';
import 'package:image_picker/image_picker.dart';
import 'package:intl/intl.dart';
import 'package:petanitech_mobile/core/config.dart';
import 'package:petanitech_mobile/data/repositories/user_repository.dart';
import 'package:petanitech_mobile/utils/client/api_client.dart';
import 'package:shared_preferences/shared_preferences.dart';
import 'store_screen.dart';
import 'widgets/order_product_helper.dart';
import 'widgets/store_avatar_helper.dart';

class ChatScreen extends StatefulWidget {
  final String storeName;
  final String? productId;
  final String? productName;
  final int? productPrice;
  final String? productImage;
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
    this.productId,
    this.productName,
    this.productPrice,
    this.productImage,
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
  static const Color primaryGreen = Color(0xFF396F49);
  static const Color lightGreen = Color(0xFFEAF4EE);
  static const Color darkGreen = Color(0xFF396F49);
  static const Color backgroundColor = Color(0xFFFAF9F6);

  static const List<String> _quickQuestions = [
    'Halo kak, apakah produk ini masih tersedia?',
    'Bisa dikirim hari ini ya kak?',
    'Apakah ada promo atau voucher untuk toko ini?',
    'Terima kasih banyak kak!',
  ];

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
  bool _isUploadingImage = false;
  bool _showQuickQuestions = true;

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
            final resolved = ApiClient.getAsset(user.avatar!.trim());
            if (mounted) {
              setState(() => _buyerAvatar = resolved);
            } else {
              _buyerAvatar = resolved;
            }
          }
        },
      );
    } catch (_) {}

    if ((_buyerAvatar == null || _buyerAvatar!.isEmpty)) {
      try {
        final prefs = await SharedPreferences.getInstance();
        final cachedAvatar =
            prefs.getString('user_avatar') ?? prefs.getString('avatar');
        if (cachedAvatar != null && cachedAvatar.trim().isNotEmpty && mounted) {
          setState(() => _buyerAvatar = ApiClient.getAsset(cachedAvatar.trim()));
        }
      } catch (_) {}
    }

    if (_buyerName.isEmpty) {
      try {
        final prefs = await SharedPreferences.getInstance();
        final cachedName = prefs.getString('user_name') ?? prefs.getString('name');
        if (cachedName != null && cachedName.isNotEmpty) {
          _buyerName = cachedName;
        }
      } catch (_) {}
    }

    if ((_buyerAvatar == null || _buyerAvatar!.isEmpty)) {
      try {
        final prefs = await SharedPreferences.getInstance();
        final cachedAvatar =
            prefs.getString('user_avatar') ?? prefs.getString('avatar');
        if (cachedAvatar != null && cachedAvatar.trim().isNotEmpty && mounted) {
          setState(() => _buyerAvatar = ApiClient.getAsset(cachedAvatar.trim()));
        }
      } catch (_) {}
    }

    if (_buyerName.isEmpty) {
      _buyerName = 'Pembeli';
    }

    // Sync live store avatar from /seller/stores so it matches the seller account profile
    try {
      final avatarMap = await fetchSellerAvatarMap();
      final liveAvatar = matchSellerAvatar(avatarMap, widget.storeName);
      if (liveAvatar != null && mounted) {
        setState(() => _storePhoto = liveAvatar.isNotEmpty ? liveAvatar : null);
      }
    } catch (_) {}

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
        var url = '$appUrl/chats?store_name=$encodedStore&buyer_name=$encodedBuyer';
        if (_buyerId != null && _buyerId!.isNotEmpty) {
          url += '&buyer_id=${Uri.encodeComponent(_buyerId!)}';
        }
        final res = await _apiClient.dio.get(url);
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
    _pollingTimer = Timer.periodic(const Duration(seconds: 2), (timer) {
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
        if (_buyerId != null && _buyerId!.isNotEmpty) {
          url += '&buyer_id=${Uri.encodeComponent(_buyerId!)}';
        }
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
          var hasUnreadFromSeller = false;
          for (final item in items) {
            final m = item as Map<String, dynamic>;
            final senderType = (m['senderType'] ?? m['sender_type'] ?? '').toString();
            final isMe = senderType.toLowerCase() == 'buyer';
            final isRead = m['isRead'] == true || m['is_read'] == true;
            if (!isMe && !isRead) {
              hasUnreadFromSeller = true;
            }
            final text = (m['message'] ?? '').toString();
            final rawCreatedAt = m['createdAt'] ?? m['created_at'];
            final timeStr = _formatMessageTime(rawCreatedAt);
            final dateLabel = _formatDateLabel(rawCreatedAt);
            final rId = (m['roomId'] ?? m['room_id'] ?? '').toString();
            if ((_roomId == null || _roomId!.isEmpty) && rId.isNotEmpty) {
              _roomId = rId;
            }

            loaded.add({
              'id': m['id']?.toString() ?? '',
              'messageType': (m['messageType'] ?? m['message_type'] ?? 'text').toString(),
              'message': text,
              'imageUrl': m['imageUrl'] ?? m['image_url'],
              'productId': m['productId'] ?? m['product_id'],
              'productName': m['productName'] ?? m['product_name'],
              'productPrice': m['productPrice'] ?? m['product_price'],
              'productImage': m['productImage'] ?? m['product_image'],
              'orderNumber': m['orderNumber'] ?? m['order_number'],
              'orderStatus': m['orderStatus'] ?? m['order_status'],
              'orderTotal': m['orderTotal'] ?? m['order_total'],
              'isMe': isMe,
              'isRead': isRead,
              'time': timeStr,
              'dateLabel': dateLabel,
              'senderName': m['senderName'] ?? m['sender_name'] ?? '',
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

          if (_roomId != null && _roomId!.isNotEmpty && hasUnreadFromSeller) {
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

  String _formatDateLabel(dynamic rawDate) {
    if (rawDate == null) return 'Hari Ini';
    try {
      final dt = DateTime.parse(rawDate.toString()).toLocal();
      final now = DateTime.now();
      if (dt.year == now.year && dt.month == now.month && dt.day == now.day) {
        return 'Hari Ini';
      }
      final yest = now.subtract(const Duration(days: 1));
      if (dt.year == yest.year && dt.month == yest.month && dt.day == yest.day) {
        return 'Kemarin';
      }
      return DateFormat('dd MMM yyyy').format(dt);
    } catch (_) {
      return 'Hari Ini';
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

  Future<void> _sendMessage({
    String? overrideText,
    String messageType = 'text',
    String? imageUrl,
    bool attachProduct = false,
  }) async {
    final message = (overrideText ?? _messageController.text).trim();
    if (message.isEmpty && imageUrl == null && !attachProduct) return;

    final displayMsg = message.isNotEmpty
        ? message
        : (attachProduct ? 'Produk: ${widget.productName}' : 'Mengirim foto');

    setState(() {
      _messages.add({
        'messageType': messageType,
        'message': displayMsg,
        'imageUrl': imageUrl,
        if (attachProduct || (overrideText == null && widget.productName != null && _messages.isEmpty)) ...{
          'productId': widget.productId,
          'productName': widget.productName,
          'productPrice': widget.productPrice,
          'productImage': widget.productImage,
        },
        'isMe': true,
        'isRead': false,
        'time': _currentTime(),
        'dateLabel': 'Hari Ini',
      });
    });

    if (overrideText == null) {
      _messageController.clear();
    }
    _scrollToBottom();

    try {
      final shouldIncludeProduct =
          attachProduct || (widget.productName != null && _messages.length <= 1);
      final payload = {
        'roomId': _roomId ?? '',
        'storeName': widget.storeName,
        'buyerName': _buyerName,
        'buyerId': _buyerId ?? '',
        'buyerAvatar': _buyerAvatar ?? '',
        'senderType': 'buyer',
        'senderName': _buyerName,
        'messageType': messageType,
        'message': displayMsg,
        if (imageUrl != null) 'imageUrl': imageUrl,
        if (shouldIncludeProduct) ...{
          if (widget.productId != null) 'productId': widget.productId,
          if (widget.productName != null) 'productName': widget.productName,
          if (widget.productPrice != null) 'productPrice': widget.productPrice,
          if (widget.productImage != null) 'productImage': widget.productImage,
        },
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

  Future<void> _pickAndSendImage() async {
    try {
      final picker = ImagePicker();
      final picked = await picker.pickImage(
        source: ImageSource.gallery,
        maxWidth: 1280,
        imageQuality: 80,
      );
      if (picked == null) return;

      setState(() => _isUploadingImage = true);
      final bytes = await picked.readAsBytes();
      final formData = FormData.fromMap({
        'file': MultipartFile.fromBytes(
          bytes,
          filename: picked.name.isNotEmpty ? picked.name : 'chat_${DateTime.now().millisecondsSinceEpoch}.jpg',
        ),
      });
      final uploadRes = await _apiClient.dio.post('$appUrl/upload', data: formData);
      final data = uploadRes.data is Map ? (uploadRes.data['data'] ?? uploadRes.data) : null;
      final uploadedUrl = (data?['url'] ?? data?['filename'])?.toString().trim();
      if (uploadedUrl != null && uploadedUrl.isNotEmpty) {
        await _sendMessage(
          overrideText: 'Mengirim foto',
          messageType: 'image',
          imageUrl: uploadedUrl,
        );
      }
    } catch (e) {
      if (mounted) {
        ScaffoldMessenger.of(context).showSnackBar(
          SnackBar(content: Text('Gagal mengirim foto: $e')),
        );
      }
    } finally {
      if (mounted) setState(() => _isUploadingImage = false);
    }
  }

  String _currentTime() {
    final now = DateTime.now();
    return '${now.hour.toString().padLeft(2, '0')}:'
        '${now.minute.toString().padLeft(2, '0')}';
  }

  String _formatPrice(num price) {
    final rounded = price.round();
    return 'Rp ${rounded.toString().replaceAllMapped(RegExp(r'(\d)(?=(\d{3})+(?!\d))'), (m) => '${m[1]}.')}';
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
          if (_showQuickQuestions) _buildQuickQuestionsBar(),
          _buildMessageInput(),
        ],
      ),
    );
  }

  PreferredSizeWidget _buildAppBar() {
    return PreferredSize(
      preferredSize: const Size.fromHeight(75),
      child: Container(
        padding: const EdgeInsets.fromLTRB(12, 10, 14, 14),
        decoration: BoxDecoration(
          gradient: const LinearGradient(
            colors: [primaryGreen, darkGreen],
            begin: Alignment.topLeft,
            end: Alignment.bottomRight,
          ),
          boxShadow: [
            BoxShadow(
              color: darkGreen.withValues(alpha: 0.18),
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
                  size: 25,
                ),
              ),
              const SizedBox(width: 4),
              InkWell(
                onTap: _openStore,
                borderRadius: BorderRadius.circular(16),
                child: Container(
                  width: 44,
                  height: 44,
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
                                  size: 25,
                                ),
                          )
                          : const Icon(
                            Icons.storefront_rounded,
                            color: primaryGreen,
                            size: 25,
                          ),
                ),
              ),
              const SizedBox(width: 11),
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
                          fontSize: 15.5,
                          fontWeight: FontWeight.w700,
                          color: Colors.white,
                        ),
                      ),
                      const SizedBox(height: 3),
                      const Row(
                        mainAxisSize: MainAxisSize.min,
                        children: [
                          Icon(
                            Icons.circle,
                            size: 8,
                            color: Color(0xFFB9F6CA),
                          ),
                          SizedBox(width: 5),
                          Flexible(
                            child: Text(
                              'Aktif | Chat Penjual',
                              maxLines: 1,
                              overflow: TextOverflow.ellipsis,
                              style: TextStyle(
                                fontSize: 11.5,
                                color: Colors.white70,
                              ),
                            ),
                          ),
                        ],
                      ),
                    ],
                  ),
                ),
              ),
              const SizedBox(width: 6),
              TextButton(
                onPressed: _openStore,
                style: TextButton.styleFrom(
                  foregroundColor: Colors.white,
                  backgroundColor: Colors.white.withValues(alpha: 0.16),
                  padding: const EdgeInsets.symmetric(horizontal: 10, vertical: 6),
                  minimumSize: Size.zero,
                  tapTargetSize: MaterialTapTargetSize.shrinkWrap,
                  shape: RoundedRectangleBorder(
                    borderRadius: BorderRadius.circular(999),
                  ),
                ),
                child: const Text(
                  'Kunjungi Toko',
                  style: TextStyle(fontSize: 11, fontWeight: FontWeight.w700),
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
      margin: const EdgeInsets.fromLTRB(14, 12, 14, 4),
      padding: const EdgeInsets.all(12),
      decoration: BoxDecoration(
        color: Colors.white,
        borderRadius: BorderRadius.circular(22),
        border: Border.all(color: const Color(0xFFE3ECE3)),
      ),
      child: Row(
        children: [
          Container(
            width: 48,
            height: 48,
            decoration: BoxDecoration(
              color: lightGreen,
              borderRadius: BorderRadius.circular(12),
            ),
            clipBehavior: Clip.antiAlias,
            child:
                (widget.productImage != null && widget.productImage!.isNotEmpty)
                    ? Image.network(
                      ApiClient.getAsset(widget.productImage!),
                      fit: BoxFit.cover,
                      errorBuilder: (_, __, ___) => const Icon(
                        Icons.inventory_2_outlined,
                        color: primaryGreen,
                        size: 24,
                      ),
                    )
                    : const Icon(
                      Icons.inventory_2_outlined,
                      color: primaryGreen,
                      size: 24,
                    ),
          ),
          const SizedBox(width: 11),
          Expanded(
            child: Column(
              crossAxisAlignment: CrossAxisAlignment.start,
              children: [
                Text(
                  'Produk yang ditanyakan',
                  style: TextStyle(fontSize: 10.5, color: Colors.grey.shade600),
                ),
                const SizedBox(height: 2),
                Text(
                  widget.productName!,
                  maxLines: 1,
                  overflow: TextOverflow.ellipsis,
                  style: const TextStyle(
                    fontSize: 13.5,
                    fontWeight: FontWeight.w700,
                    color: Color(0xFF263328),
                  ),
                ),
                if (widget.productPrice != null && widget.productPrice! > 0) ...[
                  const SizedBox(height: 2),
                  Text(
                    _formatPrice(widget.productPrice!),
                    style: const TextStyle(
                      fontSize: 12,
                      fontWeight: FontWeight.w800,
                      color: primaryGreen,
                    ),
                  ),
                ],
              ],
            ),
          ),
          const SizedBox(width: 8),
          ElevatedButton(
            onPressed: () => _sendMessage(
              overrideText: 'Halo kak, saya ingin bertanya tentang ${widget.productName}',
              messageType: 'product',
              attachProduct: true,
            ),
            style: ElevatedButton.styleFrom(
              backgroundColor: primaryGreen,
              foregroundColor: Colors.white,
              elevation: 0,
              padding: const EdgeInsets.symmetric(horizontal: 10, vertical: 8),
              shape: const StadiumBorder(),
            ),
            child: const Text(
              'Kirim',
              style: TextStyle(fontSize: 11.5, fontWeight: FontWeight.w700),
            ),
          ),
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
              width: 104,
              height: 104,
              decoration: BoxDecoration(
                color: lightGreen,
                borderRadius: BorderRadius.circular(32),
              ),
              child: const Icon(
                Icons.chat_bubble_outline_rounded,
                size: 48,
                color: primaryGreen,
              ),
            ),
            const SizedBox(height: 20),
            const Text(
              'Mulai Percakapan',
              style: TextStyle(
                fontSize: 20,
                fontWeight: FontWeight.w800,
                color: Color(0xFF243526),
              ),
            ),
            const SizedBox(height: 8),
            Text(
              'Halo!\nTanyakan info produk, stok, harga, atau pengiriman langsung kepada ${widget.storeName}.',
              textAlign: TextAlign.center,
              style: TextStyle(
                fontSize: 13.5,
                height: 1.55,
                color: Colors.grey.shade600,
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
      padding: const EdgeInsets.fromLTRB(16, 16, 16, 14),
      itemCount: _messages.length,
      itemBuilder: (context, index) {
        final item = _messages[index];
        final isMe = item['isMe'] as bool;
        final dateLabel = (item['dateLabel'] ?? '').toString();
        final prevLabel = index > 0 ? (_messages[index - 1]['dateLabel'] ?? '').toString() : '';
        final showDateDivider = dateLabel.isNotEmpty && dateLabel != prevLabel;
        final msgType = (item['messageType'] ?? 'text').toString();
        final imageUrl = item['imageUrl']?.toString();
        final prodName = item['productName']?.toString();
        final prodImg = item['productImage']?.toString();
        final prodPrice = item['productPrice'];
        final orderNo = item['orderNumber']?.toString();
        final orderStatus = item['orderStatus']?.toString();
        final orderTotal = item['orderTotal'];

        final hideDefaultLabel =
            (msgType == 'image' && item['message'] == 'Mengirim foto') ||
            (msgType == 'product' && item['message'] == 'Produk: $prodName');

        return Column(
          children: [
            if (showDateDivider)
              Padding(
                padding: const EdgeInsets.symmetric(vertical: 8),
                child: Container(
                  padding: const EdgeInsets.symmetric(horizontal: 12, vertical: 4),
                  decoration: BoxDecoration(
                    color: Colors.white,
                    borderRadius: BorderRadius.circular(999),
                    border: Border.all(color: const Color(0xFFDDE8E0)),
                  ),
                  child: Text(
                    dateLabel,
                    style: const TextStyle(
                      fontSize: 10.5,
                      fontWeight: FontWeight.w600,
                      color: Color(0xFF5E7265),
                    ),
                  ),
                ),
              ),
            Padding(
              padding: const EdgeInsets.only(bottom: 12),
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
                        maxWidth: MediaQuery.of(context).size.width * 0.74,
                      ),
                      padding: const EdgeInsets.fromLTRB(13, 10, 12, 8),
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
                          if (prodName != null && prodName.isNotEmpty)
                            Container(
                              margin: const EdgeInsets.only(bottom: 7),
                              padding: const EdgeInsets.all(8),
                              decoration: BoxDecoration(
                                color: isMe
                                    ? Colors.white.withValues(alpha: 0.14)
                                    : const Color(0xFFF2FBF5),
                                borderRadius: BorderRadius.circular(11),
                                border: Border.all(
                                  color: isMe
                                      ? Colors.white.withValues(alpha: 0.22)
                                      : const Color(0xFFD8E7DD),
                                ),
                              ),
                              child: Row(
                                children: [
                                  ClipRRect(
                                    borderRadius: BorderRadius.circular(8),
                                    child: (prodImg != null && prodImg.isNotEmpty)
                                        ? Image.network(
                                            ApiClient.getAsset(prodImg),
                                            width: 42,
                                            height: 42,
                                            fit: BoxFit.cover,
                                            errorBuilder: (_, __, ___) => Container(
                                              width: 42,
                                              height: 42,
                                              color: lightGreen,
                                              child: const Icon(Icons.shopping_bag_outlined, color: primaryGreen, size: 18),
                                            ),
                                          )
                                        : Container(
                                            width: 42,
                                            height: 42,
                                            color: lightGreen,
                                            child: const Icon(Icons.shopping_bag_outlined, color: primaryGreen, size: 18),
                                          ),
                                  ),
                                  const SizedBox(width: 9),
                                  Expanded(
                                    child: Column(
                                      crossAxisAlignment: CrossAxisAlignment.start,
                                      children: [
                                        Text(
                                          prodName,
                                          maxLines: 2,
                                          overflow: TextOverflow.ellipsis,
                                          style: TextStyle(
                                            fontSize: 12,
                                            fontWeight: FontWeight.w700,
                                            color: isMe ? Colors.white : const Color(0xFF183326),
                                          ),
                                        ),
                                        if (prodPrice is num && prodPrice > 0) ...[
                                          const SizedBox(height: 2),
                                          Text(
                                            _formatPrice(prodPrice),
                                            style: TextStyle(
                                              fontSize: 11.5,
                                              fontWeight: FontWeight.w800,
                                              color: isMe ? const Color(0xFFECF39E) : primaryGreen,
                                            ),
                                          ),
                                        ],
                                      ],
                                    ),
                                  ),
                                ],
                              ),
                            ),

                          if (orderNo != null && orderNo.isNotEmpty)
                            Container(
                              width: double.infinity,
                              margin: const EdgeInsets.only(bottom: 7),
                              padding: const EdgeInsets.all(9),
                              decoration: BoxDecoration(
                                color: isMe
                                    ? Colors.white.withValues(alpha: 0.14)
                                    : const Color(0xFFF2FBF5),
                                borderRadius: BorderRadius.circular(11),
                                border: Border.all(
                                  color: isMe
                                      ? Colors.white.withValues(alpha: 0.22)
                                      : const Color(0xFFD8E7DD),
                                ),
                              ),
                              child: Column(
                                crossAxisAlignment: CrossAxisAlignment.start,
                                children: [
                                  Text(
                                    'Pesanan #$orderNo${orderStatus != null ? ' • $orderStatus' : ''}',
                                    style: TextStyle(
                                      fontSize: 12,
                                      fontWeight: FontWeight.w800,
                                      color: isMe ? Colors.white : const Color(0xFF183326),
                                    ),
                                  ),
                                  if (orderTotal is num && orderTotal > 0)
                                    Text(
                                      'Total: ${_formatPrice(orderTotal)}',
                                      style: TextStyle(
                                        fontSize: 11.5,
                                        fontWeight: FontWeight.w700,
                                        color: isMe ? const Color(0xFFECF39E) : primaryGreen,
                                      ),
                                    ),
                                ],
                              ),
                            ),

                          if (imageUrl != null && imageUrl.isNotEmpty)
                            GestureDetector(
                              onTap: () {
                                showDialog(
                                  context: context,
                                  builder: (_) => Dialog(
                                    backgroundColor: Colors.black,
                                    insetPadding: const EdgeInsets.all(12),
                                    child: Stack(
                                      children: [
                                        InteractiveViewer(
                                          child: Image.network(
                                            ApiClient.getAsset(imageUrl),
                                            fit: BoxFit.contain,
                                          ),
                                        ),
                                        Positioned(
                                          top: 8,
                                          right: 8,
                                          child: IconButton(
                                            onPressed: () => Navigator.pop(context),
                                            icon: const Icon(Icons.close, color: Colors.white),
                                          ),
                                        ),
                                      ],
                                    ),
                                  ),
                                );
                              },
                              child: Padding(
                                padding: const EdgeInsets.only(bottom: 6),
                                child: ClipRRect(
                                  borderRadius: BorderRadius.circular(12),
                                  child: Image.network(
                                    ApiClient.getAsset(imageUrl),
                                    width: 200,
                                    height: 155,
                                    fit: BoxFit.cover,
                                    errorBuilder: (_, __, ___) => const SizedBox(
                                      width: 180,
                                      height: 80,
                                      child: Center(
                                        child: Icon(Icons.broken_image_outlined, color: Colors.grey),
                                      ),
                                    ),
                                  ),
                                ),
                              ),
                            ),

                          if (!hideDefaultLabel)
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
                                Icon(
                                  item['isRead'] == true
                                      ? Icons.done_all_rounded
                                      : Icons.done_rounded,
                                  size: 14,
                                  color:
                                      item['isRead'] == true
                                          ? const Color(0xFF4FC3F7)
                                          : Colors.white70,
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
                      name: (_buyerAvatar != null && _buyerAvatar!.isNotEmpty)
                          ? _buyerName
                          : '',
                      radius: 15,
                      backgroundColor: lightGreen,
                      foregroundColor: darkGreen,
                    ),
                  ],
                ],
              ),
            ),
          ],
        );
      },
    );
  }

  Widget _buildQuickQuestionsBar() {
    return Container(
      width: double.infinity,
      padding: const EdgeInsets.symmetric(vertical: 8),
      decoration: const BoxDecoration(
        color: Color(0xFFF8FBF9),
        border: Border(top: BorderSide(color: Color(0xFFE8EDE8))),
      ),
      child: SingleChildScrollView(
        scrollDirection: Axis.horizontal,
        padding: const EdgeInsets.symmetric(horizontal: 14),
        child: Row(
          children: _quickQuestions.map((q) {
            return Padding(
              padding: const EdgeInsets.only(right: 8),
              child: InkWell(
                borderRadius: BorderRadius.circular(999),
                onTap: () => _sendMessage(overrideText: q),
                child: Container(
                  padding: const EdgeInsets.symmetric(horizontal: 12, vertical: 6),
                  decoration: BoxDecoration(
                    color: Colors.white,
                    borderRadius: BorderRadius.circular(999),
                    border: Border.all(color: const Color(0xFFCFE4D6)),
                  ),
                  child: Text(
                    q,
                    style: const TextStyle(
                      fontSize: 11.5,
                      fontWeight: FontWeight.w600,
                      color: primaryGreen,
                    ),
                  ),
                ),
              ),
            );
          }).toList(),
        ),
      ),
    );
  }

  Widget _buildMessageInput() {
    return SafeArea(
      top: false,
      child: Container(
        padding: const EdgeInsets.fromLTRB(10, 10, 12, 10),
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
            IconButton(
              onPressed: _isUploadingImage ? null : _pickAndSendImage,
              tooltip: 'Kirim Foto',
              icon: _isUploadingImage
                  ? const SizedBox(
                      width: 19,
                      height: 19,
                      child: CircularProgressIndicator(strokeWidth: 2, color: primaryGreen),
                    )
                  : const Icon(Icons.photo_outlined, color: primaryGreen, size: 22),
            ),
            IconButton(
              onPressed: () => setState(() => _showQuickQuestions = !_showQuickQuestions),
              tooltip: 'Pertanyaan Cepat',
              icon: Icon(
                Icons.bolt_rounded,
                color: _showQuickQuestions ? primaryGreen : Colors.grey.shade500,
                size: 22,
              ),
            ),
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
                    hintText: 'Tulis pesan ke penjual...',
                    hintStyle: TextStyle(
                      color: Color(0xFF929992),
                      fontSize: 13.5,
                    ),
                    contentPadding: EdgeInsets.symmetric(
                      horizontal: 14,
                      vertical: 11,
                    ),
                    border: InputBorder.none,
                  ),
                ),
              ),
            ),
            const SizedBox(width: 8),
            Container(
              width: 45,
              height: 45,
              decoration: BoxDecoration(
                gradient: const LinearGradient(
                  colors: [primaryGreen, darkGreen],
                  begin: Alignment.topLeft,
                  end: Alignment.bottomRight,
                ),
                borderRadius: BorderRadius.circular(22),
                boxShadow: [
                  BoxShadow(
                    color: primaryGreen.withValues(alpha: 0.22),
                    blurRadius: 8,
                    offset: const Offset(0, 3),
                  ),
                ],
              ),
              child: IconButton(
                onPressed: () => _sendMessage(),
                tooltip: 'Kirim pesan',
                icon: const Icon(
                  Icons.send_rounded,
                  color: Colors.white,
                  size: 21,
                ),
              ),
            ),
          ],
        ),
      ),
    );
  }
}