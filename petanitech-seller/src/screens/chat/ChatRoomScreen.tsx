import React, { useEffect, useState, useRef, useCallback, useMemo } from 'react';
import {
  View,
  Text,
  StyleSheet,
  ScrollView,
  TextInput,
  Image,
  KeyboardAvoidingView,
  Platform,
  ActivityIndicator,
  TouchableOpacity,
  Modal,
} from 'react-native';
import { SafeAreaView, useSafeAreaInsets } from 'react-native-safe-area-context';
import { LinearGradient } from 'expo-linear-gradient';
import { useRoute, RouteProp } from '@react-navigation/native';
import * as ImagePicker from 'expo-image-picker';
import { useSellerNavigation } from '@/navigation/hooks';
import { useTheme } from '@/theme/ThemeContext';
import { useChatStore } from '@/store/useChatStore';
import { useAuthStore } from '@/store/useAuthStore';
import { useProductStore } from '@/store/useProductStore';
import { useOrderStore } from '@/store/useOrderStore';
import { chatService } from '@/services/chatService';
import { ChatMessage, ChatRoom } from '@/types/chat';
import { Order, Product } from '@/types';
import { MainTabParamList } from '@/navigation/types';
import { resolveAvatarUrl } from '@/utils/avatar';
import { resolveProductImage } from '@/utils/productImage';
import { showSellerAlert } from '@/utils/validation';
import { formatRupiah } from '@/constants';
import { PressableScale } from '@/components/common/Motion';
import {
  ArrowLeft,
  Send,
  ShoppingBag,
  Check,
  CheckCheck,
  Image as ImageIcon,
  Receipt,
  X,
  Zap,
} from 'lucide-react-native';

type ChatRoomRouteProp = RouteProp<MainTabParamList, 'ChatRoom'>;

const QUICK_REPLIES = [
  'Halo kak! Produk masih ready dan siap kirim ya 🌱',
  'Pesanan kakak sedang kami proses ya, mohon ditunggu 🙏',
  'Bisa langsung checkout kak, stok masih tersedia 👍',
  'Terima kasih sudah berbelanja di toko kami!',
];

export function ChatRoomScreen() {
  const route = useRoute<ChatRoomRouteProp>();
  const navigation = useSellerNavigation();
  const { colors: themeColors, isDark } = useTheme();
  const insets = useSafeAreaInsets();

  const {
    activeRoom,
    messages,
    isSending,
    fetchMessages,
    sendMessage,
    markAsRead,
  } = useChatStore();
  const { user } = useAuthStore();
  const { products, fetchProducts } = useProductStore();
  const { orders, fetchOrders } = useOrderStore();

  const roomId = route.params?.roomId || activeRoom?.id || '';
  const [roomDetail, setRoomDetail] = useState<ChatRoom | null>(activeRoom);
  const buyerName =
    route.params?.buyerName || roomDetail?.buyerName || activeRoom?.buyerName || 'Pembeli PetaniTech';
  const productName = route.params?.productName;

  const [inputMessage, setInputMessage] = useState('');
  const [buyerAvatarFailed, setBuyerAvatarFailed] = useState(false);
  const [sellerAvatarFailed, setSellerAvatarFailed] = useState(false);
  const [showQuickReplies, setShowQuickReplies] = useState(true);
  const [isProductModalOpen, setIsProductModalOpen] = useState(false);
  const [isOrderModalOpen, setIsOrderModalOpen] = useState(false);
  const [previewImageUri, setPreviewImageUri] = useState<string | null>(null);
  const [isUploadingImage, setIsUploadingImage] = useState(false);
  const [productSearch, setProductSearch] = useState('');

  const scrollViewRef = useRef<ScrollView>(null);
  const pollTimerRef = useRef<ReturnType<typeof setInterval> | null>(null);

  const roomMessages = roomId && messages[roomId] ? messages[roomId] : [];
  const buyerAvatarUri = resolveAvatarUrl(roomDetail?.buyerAvatar || activeRoom?.buyerAvatar);
  const sellerAvatarUri = resolveAvatarUrl(
    user?.avatar || roomDetail?.storeAvatar || activeRoom?.storeAvatar
  );

  const buyerOrders = useMemo(() => {
    const bLower = buyerName.toLowerCase().trim();
    return orders.filter((o) => (o.buyerName || '').toLowerCase().trim().includes(bLower) || bLower.includes((o.buyerName || '').toLowerCase().trim()));
  }, [orders, buyerName]);

  const filteredProducts = useMemo(() => {
    const q = productSearch.toLowerCase().trim();
    if (!q) return products;
    return products.filter(
      (p) =>
        p.name.toLowerCase().includes(q) ||
        p.category.toLowerCase().includes(q)
    );
  }, [products, productSearch]);

  const scrollToBottom = useCallback((animated = true) => {
    setTimeout(() => {
      scrollViewRef.current?.scrollToEnd({ animated });
    }, 120);
  }, []);

  useEffect(() => {
    setRoomDetail(activeRoom && activeRoom.id === roomId ? activeRoom : null);
    setBuyerAvatarFailed(false);

    if (products.length === 0) void fetchProducts();
    if (orders.length === 0) void fetchOrders();

    if (roomId) {
      fetchMessages(roomId);
      markAsRead(roomId);
      chatService
        .getRoomById(roomId)
        .then((r) => {
          if (r) {
            setRoomDetail(r);
            setBuyerAvatarFailed(false);
          }
        })
        .catch(() => {});

      pollTimerRef.current = setInterval(() => {
        fetchMessages(roomId);
      }, 2000);
    }

    return () => {
      if (pollTimerRef.current) {
        clearInterval(pollTimerRef.current);
        pollTimerRef.current = null;
      }
    };
  }, [roomId, activeRoom, fetchMessages, markAsRead, fetchProducts, fetchOrders, products.length, orders.length]);

  useEffect(() => {
    scrollToBottom(true);
  }, [roomMessages.length, scrollToBottom]);

  const hasUnreadBuyerMessages = roomMessages.some(
    (m) => m.senderType !== 'seller' && !m.isRead
  );
  useEffect(() => {
    if (roomId && hasUnreadBuyerMessages) {
      markAsRead(roomId);
    }
  }, [roomId, hasUnreadBuyerMessages, markAsRead]);

  const handleSend = async (overrideText?: string) => {
    const text = (overrideText ?? inputMessage).trim();
    if (!text || isSending) return;

    if (!overrideText) setInputMessage('');
    await sendMessage({
      roomId: roomId || undefined,
      buyerName,
      messageType: 'text',
      message: text,
      productName,
    });
    scrollToBottom(true);
  };

  const handlePickAndSendImage = async () => {
    try {
      if (Platform.OS !== 'web') {
        const perm = await ImagePicker.requestMediaLibraryPermissionsAsync();
        if (!perm.granted) {
          showSellerAlert('Izin Galeri', 'Izinkan akses galeri untuk mengirim foto di chat.', 'warning');
          return;
        }
      }
      const res = await ImagePicker.launchImageLibraryAsync({
        mediaTypes: ['images'],
        quality: 0.75,
      });
      if (res.canceled || !res.assets?.length) return;

      const asset = res.assets[0];
      setIsUploadingImage(true);
      const uploadedUrl = await chatService.uploadChatImage(asset.uri, asset.fileName ?? undefined);
      await sendMessage({
        roomId: roomId || undefined,
        buyerName,
        messageType: 'image',
        message: 'Mengirim foto',
        imageUrl: uploadedUrl,
      });
      scrollToBottom(true);
    } catch (err) {
      showSellerAlert('Gagal Mengirim Foto', err instanceof Error ? err.message : 'Terjadi kesalahan saat mengunggah foto.', 'error');
    } finally {
      setIsUploadingImage(false);
    }
  };

  const handleSendProductCard = async (prod: Product) => {
    setIsProductModalOpen(false);
    await sendMessage({
      roomId: roomId || undefined,
      buyerName,
      messageType: 'product',
      message: `Produk: ${prod.name}`,
      productId: prod.id,
      productName: prod.name,
      productPrice: prod.price,
      productImage: prod.image,
    });
    scrollToBottom(true);
  };

  const handleSendOrderCard = async (ord: Order) => {
    setIsOrderModalOpen(false);
    await sendMessage({
      roomId: roomId || undefined,
      buyerName,
      messageType: 'order',
      message: `Info Pesanan #${ord.orderNumber} (${ord.status})`,
      orderId: ord.id,
      orderNumber: ord.orderNumber,
      orderStatus: ord.status,
      orderTotal: ord.totalAmount,
    });
    scrollToBottom(true);
  };

  const formatTime = (isoString?: string) => {
    if (!isoString) return '';
    const date = new Date(isoString);
    if (isNaN(date.getTime())) return '';
    return `${date.getHours().toString().padStart(2, '0')}:${date.getMinutes().toString().padStart(2, '0')}`;
  };

  const formatDateLabel = (isoString?: string) => {
    if (!isoString) return '';
    const d = new Date(isoString);
    if (isNaN(d.getTime())) return '';
    const now = new Date();
    const isSameDay = (a: Date, b: Date) =>
      a.getDate() === b.getDate() && a.getMonth() === b.getMonth() && a.getFullYear() === b.getFullYear();
    if (isSameDay(d, now)) return 'Hari Ini';
    const yest = new Date(now);
    yest.setDate(now.getDate() - 1);
    if (isSameDay(d, yest)) return 'Kemarin';
    return d.toLocaleDateString('id-ID', { day: '2-digit', month: 'short', year: 'numeric' });
  };

  const buyerInitials = buyerName
    .split(' ')
    .map((n) => n[0])
    .join('')
    .toUpperCase()
    .slice(0, 2);

  return (
    <SafeAreaView
      style={[
        styles.safeArea,
        { backgroundColor: isDark ? '#0B2014' : '#EAF2EC' },
      ]}
      edges={['top']}
    >
      <LinearGradient
        colors={themeColors.gradients.main}
        start={{ x: 0, y: 0 }}
        end={{ x: 1, y: 1 }}
        style={StyleSheet.absoluteFill}
      />

      <KeyboardAvoidingView
        style={styles.keyboardContainer}
        behavior={Platform.OS === 'ios' ? 'padding' : undefined}
      >
        {/* Header */}
        <View
          style={[
            styles.header,
            {
              backgroundColor: isDark ? 'rgba(20, 52, 35, 0.96)' : '#FFFFFF',
              borderBottomColor: isDark ? 'rgba(209, 245, 232, 0.16)' : '#DCEAE1',
            },
          ]}
        >
          <PressableScale
            onPress={() => navigation.goBack()}
            hitSlop={{ top: 8, bottom: 8, left: 8, right: 8 }}
            style={[
              styles.backBtn,
              {
                backgroundColor: isDark ? 'rgba(209, 245, 232, 0.10)' : '#F2F8F4',
                borderColor: isDark ? 'rgba(209, 245, 232, 0.18)' : '#D6E5DC',
              },
            ]}
            accessibilityLabel="Kembali"
          >
            <ArrowLeft size={18} color={isDark ? themeColors.mint : themeColors.primary} />
          </PressableScale>

          <View style={styles.headerAvatarWrap}>
            {buyerAvatarUri && !buyerAvatarFailed ? (
              <Image
                source={{ uri: buyerAvatarUri }}
                onError={() => setBuyerAvatarFailed(true)}
                style={styles.headerAvatarImg}
              />
            ) : (
              <View
                style={[
                  styles.headerAvatarFallback,
                  { backgroundColor: isDark ? '#2D6A4F' : '#E8F5EE' },
                ]}
              >
                <Text
                  style={[
                    styles.headerAvatarText,
                    { color: isDark ? '#D1F5E8' : '#2D6A4F' },
                  ]}
                >
                  {buyerInitials || 'P'}
                </Text>
              </View>
            )}
            <View style={styles.onlineDot} />
          </View>

          <View style={styles.headerTitleWrap}>
            <Text
              style={[
                styles.headerBuyerName,
                { color: isDark ? '#FFFFFF' : '#143826' },
              ]}
              numberOfLines={1}
            >
              {buyerName}
            </Text>
            <Text style={[styles.headerStatusText, { color: isDark ? '#A7C4B5' : '#4B7A59' }]}>
              Pembeli Terhubung • Aktif
            </Text>
          </View>

          <TouchableOpacity
            onPress={() => setIsOrderModalOpen(true)}
            style={[
              styles.headerActionPill,
              {
                backgroundColor: isDark ? 'rgba(209, 245, 232, 0.12)' : '#EAF5EE',
                borderColor: isDark ? 'rgba(209, 245, 232, 0.22)' : '#CFE4D6',
              },
            ]}
            activeOpacity={0.75}
          >
            <Receipt size={13} color={isDark ? '#D1F5E8' : '#2D6A4F'} />
            <Text style={[styles.headerActionText, { color: isDark ? '#D1F5E8' : '#2D6A4F' }]}>
              Pesanan{buyerOrders.length > 0 ? ` (${buyerOrders.length})` : ''}
            </Text>
          </TouchableOpacity>
        </View>

        {/* Product Reference Chip */}
        {productName ? (
          <View
            style={[
              styles.productContextChip,
              {
                backgroundColor: isDark ? 'rgba(22, 58, 38, 0.85)' : '#FFFFFF',
                borderColor: isDark ? 'rgba(209, 245, 232, 0.16)' : '#D6E5DC',
              },
            ]}
          >
            <ShoppingBag size={14} color={themeColors.primary} />
            <Text
              style={[
                styles.productContextText,
                { color: isDark ? '#D1F5E8' : '#2D6A4F' },
              ]}
              numberOfLines={1}
            >
              Pertanyaan seputar: <Text style={{ fontWeight: '700' }}>{productName}</Text>
            </Text>
          </View>
        ) : null}

        {/* Messages List */}
        <ScrollView
          ref={scrollViewRef}
          style={styles.messageScroll}
          contentContainerStyle={styles.messageContent}
          showsVerticalScrollIndicator={false}
        >
          {roomMessages.length === 0 ? (
            <View style={styles.emptyContainer}>
              <View
                style={[
                  styles.emptyBubble,
                  {
                    backgroundColor: isDark ? 'rgba(20, 52, 35, 0.65)' : 'rgba(255, 255, 255, 0.85)',
                    borderColor: isDark ? 'rgba(209, 245, 232, 0.12)' : '#DCE8E0',
                  },
                ]}
              >
                <Text
                  style={[
                    styles.emptyTitle,
                    { color: isDark ? '#FFFFFF' : '#143826' },
                  ]}
                >
                  Mulai Percakapan
                </Text>
                <Text
                  style={[
                    styles.emptyDesc,
                    { color: isDark ? '#A7C4B5' : '#7E9180' },
                  ]}
                >
                  Sapa pembeli, kirim foto, atau lampirkan kartu produk & pesanan layaknya Shopee Seller Chat.
                </Text>
              </View>
            </View>
          ) : (
            roomMessages.map((msg: ChatMessage, idx: number) => {
              const isSeller = msg.senderType === 'seller';
              const dateLabel = formatDateLabel(msg.createdAt);
              const prevDateLabel = idx > 0 ? formatDateLabel(roomMessages[idx - 1].createdAt) : '';
              const showDateDivider = dateLabel && dateLabel !== prevDateLabel;
              const msgType = msg.messageType || (msg.imageUrl ? 'image' : msg.orderNumber ? 'order' : 'text');
              const resolvedChatImg = msg.imageUrl ? resolveAvatarUrl(msg.imageUrl) : undefined;

              return (
                <React.Fragment key={msg.id}>
                  {showDateDivider ? (
                    <View style={styles.dateSeparatorWrap}>
                      <View
                        style={[
                          styles.dateSeparatorPill,
                          {
                            backgroundColor: isDark ? 'rgba(20, 52, 35, 0.78)' : 'rgba(255, 255, 255, 0.90)',
                            borderColor: isDark ? 'rgba(209, 245, 232, 0.15)' : '#DCE8E0',
                          },
                        ]}
                      >
                        <Text style={[styles.dateSeparatorText, { color: isDark ? '#A7C4B5' : '#5E7265' }]}>
                          {dateLabel}
                        </Text>
                      </View>
                    </View>
                  ) : null}

                  <View
                    style={[
                      styles.messageRow,
                      isSeller ? styles.messageRowSeller : styles.messageRowBuyer,
                      { flexDirection: 'row', alignItems: 'flex-end', gap: 6 },
                    ]}
                  >
                    {!isSeller ? (
                      buyerAvatarUri && !buyerAvatarFailed ? (
                        <Image
                          source={{ uri: buyerAvatarUri }}
                          onError={() => setBuyerAvatarFailed(true)}
                          style={{ width: 26, height: 26, borderRadius: 13, backgroundColor: '#E8F5EE' }}
                        />
                      ) : (
                        <View
                          style={{
                            width: 26,
                            height: 26,
                            borderRadius: 13,
                            backgroundColor: isDark ? '#2D6A4F' : '#E8F5EE',
                            alignItems: 'center',
                            justifyContent: 'center',
                          }}
                        >
                          <Text style={{ fontSize: 10, fontWeight: '700', color: isDark ? '#D1F5E8' : '#2D6A4F' }}>
                            {buyerInitials || 'P'}
                          </Text>
                        </View>
                      )
                    ) : null}

                    <View
                      style={[
                        styles.bubble,
                        isSeller
                          ? [
                              styles.bubbleSeller,
                              { backgroundColor: isDark ? '#2E653F' : '#3E8354' },
                            ]
                          : [
                              styles.bubbleBuyer,
                              {
                                backgroundColor: isDark ? 'rgba(20, 52, 35, 0.95)' : '#FFFFFF',
                                borderColor: isDark ? 'rgba(209, 245, 232, 0.16)' : '#DCE8E0',
                              },
                            ],
                      ]}
                    >
                      {/* Rich Product Card Attachment */}
                      {msg.productName ? (
                        <View
                          style={[
                            styles.richCardBox,
                            {
                              backgroundColor: isSeller
                                ? 'rgba(255, 255, 255, 0.16)'
                                : isDark
                                ? 'rgba(209, 245, 232, 0.10)'
                                : '#F4F9F6',
                              borderColor: isSeller
                                ? 'rgba(255, 255, 255, 0.25)'
                                : '#D8E7DD',
                            },
                          ]}
                        >
                          {msg.productImage ? (
                            <Image
                              source={resolveProductImage(msg.productImage, msg.productName)}
                              style={styles.richProductImg}
                              resizeMode="cover"
                            />
                          ) : (
                            <View style={[styles.richProductImg, { backgroundColor: '#E8F5EE', alignItems: 'center', justifyContent: 'center' }]}>
                              <ShoppingBag size={18} color="#2D6A4F" />
                            </View>
                          )}
                          <View style={{ flex: 1, minWidth: 0 }}>
                            <Text
                              style={[
                                styles.richCardTitle,
                                { color: isSeller ? '#FFFFFF' : isDark ? '#FFFFFF' : '#143826' },
                              ]}
                              numberOfLines={2}
                            >
                              {msg.productName}
                            </Text>
                            {msg.productPrice ? (
                              <Text
                                style={[
                                  styles.richCardSub,
                                  { color: isSeller ? '#ECF39E' : '#2D6A4F' },
                                ]}
                              >
                                {formatRupiah(msg.productPrice)}
                              </Text>
                            ) : null}
                          </View>
                        </View>
                      ) : null}

                      {/* Rich Order Card Attachment */}
                      {msgType === 'order' && msg.orderNumber ? (
                        <View
                          style={[
                            styles.richOrderBox,
                            {
                              backgroundColor: isSeller
                                ? 'rgba(255, 255, 255, 0.15)'
                                : isDark
                                ? 'rgba(209, 245, 232, 0.10)'
                                : '#F4F9F6',
                              borderColor: isSeller ? 'rgba(255,255,255,0.22)' : '#D8E7DD',
                            },
                          ]}
                        >
                          <View style={styles.richOrderRow}>
                            <Receipt size={13} color={isSeller ? '#ECF39E' : '#2D6A4F'} />
                            <Text style={[styles.richOrderNo, { color: isSeller ? '#FFFFFF' : isDark ? '#FFFFFF' : '#143826' }]}>
                              #{msg.orderNumber}
                            </Text>
                            {msg.orderStatus ? (
                              <View style={styles.richOrderStatusPill}>
                                <Text style={styles.richOrderStatusText}>{msg.orderStatus}</Text>
                              </View>
                            ) : null}
                          </View>
                          {msg.orderTotal ? (
                            <Text style={[styles.richOrderTotal, { color: isSeller ? '#ECF39E' : '#2D6A4F' }]}>
                              Total: {formatRupiah(msg.orderTotal)}
                            </Text>
                          ) : null}
                        </View>
                      ) : null}

                      {/* Image Message */}
                      {resolvedChatImg ? (
                        <TouchableOpacity
                          activeOpacity={0.9}
                          onPress={() => setPreviewImageUri(resolvedChatImg)}
                          style={styles.chatImageWrap}
                        >
                          <Image
                            source={{ uri: resolvedChatImg }}
                            style={styles.chatImage}
                            resizeMode="cover"
                          />
                        </TouchableOpacity>
                      ) : null}

                      {/* Message Body */}
                      {!(msgType === 'image' && msg.message === 'Mengirim foto') &&
                      !(msgType === 'product' && msg.message === `Produk: ${msg.productName}`) ? (
                        <Text
                          style={[
                            styles.messageText,
                            {
                              color: isSeller ? '#FFFFFF' : isDark ? '#FFFFFF' : '#143826',
                            },
                          ]}
                        >
                          {msg.message}
                        </Text>
                      ) : null}

                      {/* Meta: Timestamp & Checkmarks */}
                      <View style={styles.metaRow}>
                        <Text
                          style={[
                            styles.metaTime,
                            {
                              color: isSeller
                                ? 'rgba(255, 255, 255, 0.75)'
                                : isDark
                                ? '#8BA899'
                                : '#8A9A90',
                            },
                          ]}
                        >
                          {formatTime(msg.createdAt)}
                        </Text>

                        {isSeller ? (
                          msg.isRead ? (
                            <CheckCheck size={13} color="#4FC3F7" />
                          ) : (
                            <Check size={13} color="rgba(255, 255, 255, 0.75)" />
                          )
                        ) : null}
                      </View>
                    </View>

                    {isSeller ? (
                      sellerAvatarUri && !sellerAvatarFailed ? (
                        <Image
                          source={{ uri: sellerAvatarUri }}
                          onError={() => setSellerAvatarFailed(true)}
                          style={{ width: 26, height: 26, borderRadius: 13, backgroundColor: '#E8F5EE' }}
                        />
                      ) : (
                        <View
                          style={{
                            width: 26,
                            height: 26,
                            borderRadius: 13,
                            backgroundColor: isDark ? '#2D6A4F' : '#E8F5EE',
                            alignItems: 'center',
                            justifyContent: 'center',
                          }}
                        >
                          <Text style={{ fontSize: 10, fontWeight: '700', color: isDark ? '#D1F5E8' : '#2D6A4F' }}>
                            {(user?.name || 'S').slice(0, 1).toUpperCase()}
                          </Text>
                        </View>
                      )
                    ) : null}
                  </View>
                </React.Fragment>
              );
            })
          )}
        </ScrollView>

        {/* Quick Reply Templates Strip (Shopee Seller style) */}
        {showQuickReplies ? (
          <View
            style={[
              styles.quickReplyBar,
              {
                backgroundColor: isDark ? 'rgba(16, 44, 29, 0.92)' : '#F8FBF9',
                borderTopColor: isDark ? 'rgba(209, 245, 232, 0.12)' : '#E4EDE7',
              },
            ]}
          >
            <ScrollView horizontal showsHorizontalScrollIndicator={false} contentContainerStyle={styles.quickReplyScroll}>
              {QUICK_REPLIES.map((tpl, idx) => (
                <TouchableOpacity
                  key={idx}
                  activeOpacity={0.75}
                  onPress={() => void handleSend(tpl)}
                  style={[
                    styles.quickReplyChip,
                    {
                      backgroundColor: isDark ? 'rgba(209, 245, 232, 0.12)' : '#FFFFFF',
                      borderColor: isDark ? 'rgba(209, 245, 232, 0.20)' : '#CFE4D6',
                    },
                  ]}
                >
                  <Text style={[styles.quickReplyText, { color: isDark ? '#D1F5E8' : '#24613B' }]} numberOfLines={1}>
                    {tpl}
                  </Text>
                </TouchableOpacity>
              ))}
            </ScrollView>
          </View>
        ) : null}

        {/* Bottom Message Input Bar */}
        <View
          style={[
            styles.inputContainer,
            {
              backgroundColor: isDark ? 'rgba(16, 44, 29, 0.98)' : '#FFFFFF',
              borderTopColor: isDark ? 'rgba(209, 245, 232, 0.16)' : '#DCEAE1',
              paddingBottom: Math.max(insets.bottom, 12),
            },
          ]}
        >
          {/* Attachment Buttons: Image, Product, Quick Reply toggle */}
          <View style={styles.attachRow}>
            <TouchableOpacity
              onPress={handlePickAndSendImage}
              disabled={isUploadingImage}
              style={[
                styles.attachBtn,
                { backgroundColor: isDark ? 'rgba(209, 245, 232, 0.10)' : '#F2F8F4' },
              ]}
              accessibilityLabel="Kirim foto"
            >
              {isUploadingImage ? (
                <ActivityIndicator size="small" color={themeColors.primary} />
              ) : (
                <ImageIcon size={18} color={isDark ? '#D1F5E8' : '#2D6A4F'} />
              )}
            </TouchableOpacity>

            <TouchableOpacity
              onPress={() => setIsProductModalOpen(true)}
              style={[
                styles.attachBtn,
                { backgroundColor: isDark ? 'rgba(209, 245, 232, 0.10)' : '#F2F8F4' },
              ]}
              accessibilityLabel="Kirim produk"
            >
              <ShoppingBag size={18} color={isDark ? '#D1F5E8' : '#2D6A4F'} />
            </TouchableOpacity>

            <TouchableOpacity
              onPress={() => setShowQuickReplies((prev) => !prev)}
              style={[
                styles.attachBtn,
                {
                  backgroundColor: showQuickReplies
                    ? isDark
                      ? 'rgba(78, 152, 100, 0.30)'
                      : '#DFF2E6'
                    : isDark
                    ? 'rgba(209, 245, 232, 0.10)'
                    : '#F2F8F4',
                },
              ]}
              accessibilityLabel="Balasan cepat"
            >
              <Zap size={17} color={isDark ? '#ECF39E' : '#2D6A4F'} />
            </TouchableOpacity>
          </View>

          <View
            style={[
              styles.inputBoxWrap,
              {
                backgroundColor: isDark ? 'rgba(209, 245, 232, 0.08)' : '#F2F8F4',
                borderColor: isDark ? 'rgba(209, 245, 232, 0.16)' : '#D6E5DC',
              },
            ]}
          >
            <TextInput
              style={[
                styles.textInputField,
                { color: isDark ? '#FFFFFF' : '#143826' },
              ]}
              value={inputMessage}
              onChangeText={setInputMessage}
              placeholder="Tulis balasan untuk pembeli..."
              placeholderTextColor={isDark ? '#8BA899' : '#8A9A90'}
              multiline
              maxLength={1000}
              returnKeyType="send"
              onSubmitEditing={(e) => {
                if (Platform.OS === 'web' && !(e.nativeEvent as unknown as { shiftKey?: boolean })?.shiftKey) {
                  e.preventDefault?.();
                  void handleSend();
                }
              }}
            />
          </View>

          <PressableScale
            onPress={() => void handleSend()}
            disabled={!inputMessage.trim() || isSending}
            style={[
              styles.sendBtn,
              {
                backgroundColor: inputMessage.trim()
                  ? isDark
                    ? '#4E9864'
                    : '#3E8354'
                  : isDark
                  ? 'rgba(209, 245, 232, 0.12)'
                  : '#DDE8E0',
              },
            ]}
            accessibilityLabel="Kirim pesan"
          >
            {isSending ? (
              <ActivityIndicator size="small" color="#FFFFFF" />
            ) : (
              <Send
                size={18}
                color={inputMessage.trim() ? '#FFFFFF' : isDark ? '#8BA899' : '#A0ACA4'}
              />
            )}
          </PressableScale>
        </View>
      </KeyboardAvoidingView>

      {/* Modal: Send Product Card */}
      <Modal
        visible={isProductModalOpen}
        transparent
        animationType="slide"
        onRequestClose={() => setIsProductModalOpen(false)}
      >
        <View style={styles.modalBackdrop}>
          <View
            style={[
              styles.modalCard,
              {
                backgroundColor: isDark ? '#163A26' : '#FFFFFF',
                borderColor: isDark ? 'rgba(209, 245, 232, 0.2)' : '#DCE8E0',
              },
            ]}
          >
            <View style={styles.modalHeader}>
              <Text style={[styles.modalTitle, { color: isDark ? '#FFFFFF' : '#143826' }]}>
                Kirim Kartu Produk
              </Text>
              <TouchableOpacity onPress={() => setIsProductModalOpen(false)} style={styles.modalCloseBtn}>
                <X size={18} color={isDark ? '#D1F5E8' : '#64746A'} />
              </TouchableOpacity>
            </View>
            <TextInput
              value={productSearch}
              onChangeText={setProductSearch}
              placeholder="Cari produk di katalog toko..."
              placeholderTextColor={isDark ? '#8BA899' : '#94A39B'}
              style={[
                styles.modalSearchInput,
                {
                  backgroundColor: isDark ? 'rgba(255,255,255,0.08)' : '#F4F8F5',
                  borderColor: isDark ? 'rgba(209,245,232,0.2)' : '#DCE8E0',
                  color: isDark ? '#FFFFFF' : '#143826',
                },
              ]}
            />
            <ScrollView style={{ maxHeight: 340 }} showsVerticalScrollIndicator={false}>
              {filteredProducts.length === 0 ? (
                <Text style={[styles.modalEmptyText, { color: isDark ? '#A7C4B5' : '#64746A' }]}>
                  Tidak ada produk yang cocok.
                </Text>
              ) : (
                filteredProducts.map((p) => (
                  <TouchableOpacity
                    key={p.id}
                    onPress={() => void handleSendProductCard(p)}
                    style={[
                      styles.pickerItem,
                      { borderBottomColor: isDark ? 'rgba(255,255,255,0.08)' : '#EFF4F0' },
                    ]}
                  >
                    <Image
                      source={resolveProductImage(p.image, p.name)}
                      style={styles.pickerItemImg}
                      resizeMode="cover"
                    />
                    <View style={{ flex: 1 }}>
                      <Text style={[styles.pickerItemTitle, { color: isDark ? '#FFFFFF' : '#143826' }]} numberOfLines={1}>
                        {p.name}
                      </Text>
                      <Text style={[styles.pickerItemSub, { color: isDark ? '#ECF39E' : '#2D6A4F' }]}>
                        {formatRupiah(p.price)} • Stok {p.stock} {p.unit}
                      </Text>
                    </View>
                    <Text style={styles.pickerSendLabel}>Kirim</Text>
                  </TouchableOpacity>
                ))
              )}
            </ScrollView>
          </View>
        </View>
      </Modal>

      {/* Modal: Buyer Orders */}
      <Modal
        visible={isOrderModalOpen}
        transparent
        animationType="slide"
        onRequestClose={() => setIsOrderModalOpen(false)}
      >
        <View style={styles.modalBackdrop}>
          <View
            style={[
              styles.modalCard,
              {
                backgroundColor: isDark ? '#163A26' : '#FFFFFF',
                borderColor: isDark ? 'rgba(209, 245, 232, 0.2)' : '#DCE8E0',
              },
            ]}
          >
            <View style={styles.modalHeader}>
              <Text style={[styles.modalTitle, { color: isDark ? '#FFFFFF' : '#143826' }]}>
                Pesanan {buyerName}
              </Text>
              <TouchableOpacity onPress={() => setIsOrderModalOpen(false)} style={styles.modalCloseBtn}>
                <X size={18} color={isDark ? '#D1F5E8' : '#64746A'} />
              </TouchableOpacity>
            </View>
            <ScrollView style={{ maxHeight: 340 }} showsVerticalScrollIndicator={false}>
              {buyerOrders.length === 0 ? (
                <Text style={[styles.modalEmptyText, { color: isDark ? '#A7C4B5' : '#64746A' }]}>
                  Belum ada pesanan tercatat untuk pembeli ini.
                </Text>
              ) : (
                buyerOrders.map((ord) => (
                  <TouchableOpacity
                    key={ord.id}
                    onPress={() => void handleSendOrderCard(ord)}
                    style={[
                      styles.pickerItem,
                      { borderBottomColor: isDark ? 'rgba(255,255,255,0.08)' : '#EFF4F0' },
                    ]}
                  >
                    <View style={styles.orderIconBox}>
                      <Receipt size={18} color="#2D6A4F" />
                    </View>
                    <View style={{ flex: 1 }}>
                      <Text style={[styles.pickerItemTitle, { color: isDark ? '#FFFFFF' : '#143826' }]}>
                        #{ord.orderNumber} • {ord.status}
                      </Text>
                      <Text style={[styles.pickerItemSub, { color: isDark ? '#ECF39E' : '#2D6A4F' }]}>
                        {formatRupiah(ord.totalAmount)} ({ord.items.length} produk)
                      </Text>
                    </View>
                    <Text style={styles.pickerSendLabel}>Kirim</Text>
                  </TouchableOpacity>
                ))
              )}
            </ScrollView>
          </View>
        </View>
      </Modal>

      {/* Modal: Fullscreen Image Preview */}
      <Modal
        visible={!!previewImageUri}
        transparent
        animationType="fade"
        onRequestClose={() => setPreviewImageUri(null)}
      >
        <View style={styles.previewBackdrop}>
          <TouchableOpacity
            onPress={() => setPreviewImageUri(null)}
            style={styles.previewCloseBtn}
          >
            <X size={24} color="#FFFFFF" />
          </TouchableOpacity>
          {previewImageUri ? (
            <Image
              source={{ uri: previewImageUri }}
              style={styles.previewFullImage}
              resizeMode="contain"
            />
          ) : null}
        </View>
      </Modal>
    </SafeAreaView>
  );
}

const styles = StyleSheet.create({
  safeArea: {
    flex: 1,
  },
  keyboardContainer: {
    flex: 1,
  },
  header: {
    flexDirection: 'row',
    alignItems: 'center',
    paddingHorizontal: 14,
    paddingTop: 10,
    paddingBottom: 12,
    borderBottomWidth: 1,
    zIndex: 10,
  },
  backBtn: {
    width: 36,
    height: 36,
    borderRadius: 18,
    borderWidth: 1,
    alignItems: 'center',
    justifyContent: 'center',
    marginRight: 10,
  },
  headerAvatarWrap: {
    marginRight: 10,
    position: 'relative',
  },
  headerAvatarImg: {
    width: 38,
    height: 38,
    borderRadius: 19,
    backgroundColor: '#E8F5EE',
  },
  headerAvatarFallback: {
    width: 38,
    height: 38,
    borderRadius: 19,
    alignItems: 'center',
    justifyContent: 'center',
  },
  headerAvatarText: {
    fontSize: 14,
    fontWeight: '800',
  },
  onlineDot: {
    position: 'absolute',
    right: 0,
    bottom: 0,
    width: 10,
    height: 10,
    borderRadius: 5,
    backgroundColor: '#22C55E',
    borderWidth: 1.5,
    borderColor: '#FFFFFF',
  },
  headerTitleWrap: {
    flex: 1,
  },
  headerBuyerName: {
    fontSize: 15,
    fontWeight: '800',
  },
  headerStatusText: {
    fontSize: 11,
    fontWeight: '500',
    marginTop: 1,
  },
  headerActionPill: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 5,
    paddingHorizontal: 10,
    paddingVertical: 6,
    borderRadius: 999,
    borderWidth: 1,
  },
  headerActionText: {
    fontSize: 11,
    fontWeight: '700',
  },
  productContextChip: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 8,
    marginHorizontal: 16,
    marginTop: 10,
    paddingHorizontal: 12,
    paddingVertical: 8,
    borderRadius: 12,
    borderWidth: 1,
  },
  productContextText: {
    fontSize: 12,
    flex: 1,
  },
  messageScroll: {
    flex: 1,
  },
  messageContent: {
    paddingHorizontal: 16,
    paddingVertical: 14,
    gap: 10,
  },
  dateSeparatorWrap: {
    alignItems: 'center',
    marginVertical: 6,
  },
  dateSeparatorPill: {
    paddingHorizontal: 12,
    paddingVertical: 4,
    borderRadius: 999,
    borderWidth: 1,
  },
  dateSeparatorText: {
    fontSize: 10.5,
    fontWeight: '600',
  },
  emptyContainer: {
    alignItems: 'center',
    justifyContent: 'center',
    paddingVertical: 60,
  },
  emptyBubble: {
    paddingVertical: 18,
    paddingHorizontal: 20,
    borderRadius: 18,
    borderWidth: 1,
    alignItems: 'center',
    maxWidth: 290,
  },
  emptyTitle: {
    fontSize: 15,
    fontWeight: '800',
    marginBottom: 4,
  },
  emptyDesc: {
    fontSize: 12,
    textAlign: 'center',
    lineHeight: 17,
  },
  messageRow: {
    flexDirection: 'row',
    marginBottom: 2,
  },
  messageRowBuyer: {
    justifyContent: 'flex-start',
  },
  messageRowSeller: {
    justifyContent: 'flex-end',
  },
  bubble: {
    maxWidth: '78%',
    paddingHorizontal: 13,
    paddingTop: 10,
    paddingBottom: 8,
    borderRadius: 18,
  },
  bubbleBuyer: {
    borderBottomLeftRadius: 4,
    borderWidth: 1,
    shadowColor: '#102B1C',
    shadowOffset: { width: 0, height: 1 },
    shadowOpacity: 0.04,
    shadowRadius: 3,
    elevation: 1,
  },
  bubbleSeller: {
    borderBottomRightRadius: 4,
    shadowColor: '#102B1C',
    shadowOffset: { width: 0, height: 1 },
    shadowOpacity: 0.12,
    shadowRadius: 4,
    elevation: 2,
  },
  richCardBox: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 9,
    padding: 8,
    borderRadius: 12,
    borderWidth: 1,
    marginBottom: 7,
  },
  richProductImg: {
    width: 44,
    height: 44,
    borderRadius: 9,
  },
  richCardTitle: {
    fontSize: 12,
    fontWeight: '700',
  },
  richCardSub: {
    fontSize: 11.5,
    fontWeight: '800',
    marginTop: 2,
  },
  richOrderBox: {
    padding: 9,
    borderRadius: 12,
    borderWidth: 1,
    marginBottom: 6,
    gap: 4,
  },
  richOrderRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 6,
    flexWrap: 'wrap',
  },
  richOrderNo: {
    fontSize: 12,
    fontWeight: '800',
  },
  richOrderStatusPill: {
    backgroundColor: 'rgba(255,255,255,0.22)',
    paddingHorizontal: 7,
    paddingVertical: 2,
    borderRadius: 999,
  },
  richOrderStatusText: {
    fontSize: 10,
    fontWeight: '700',
    color: '#FFFFFF',
  },
  richOrderTotal: {
    fontSize: 11.5,
    fontWeight: '700',
  },
  chatImageWrap: {
    borderRadius: 12,
    overflow: 'hidden',
    marginBottom: 6,
  },
  chatImage: {
    width: 210,
    height: 160,
    borderRadius: 12,
  },
  messageText: {
    fontSize: 13.5,
    lineHeight: 19,
  },
  metaRow: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'flex-end',
    gap: 4,
    marginTop: 4,
  },
  metaTime: {
    fontSize: 10,
    fontWeight: '500',
  },
  quickReplyBar: {
    borderTopWidth: 1,
    paddingVertical: 8,
  },
  quickReplyScroll: {
    paddingHorizontal: 14,
    gap: 8,
  },
  quickReplyChip: {
    paddingHorizontal: 12,
    paddingVertical: 6,
    borderRadius: 999,
    borderWidth: 1,
    maxWidth: 260,
  },
  quickReplyText: {
    fontSize: 11.5,
    fontWeight: '600',
  },
  inputContainer: {
    flexDirection: 'row',
    alignItems: 'flex-end',
    paddingHorizontal: 12,
    paddingTop: 10,
    borderTopWidth: 1,
    gap: 8,
    zIndex: 50,
  },
  attachRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 5,
    marginBottom: 4,
  },
  attachBtn: {
    width: 36,
    height: 36,
    borderRadius: 18,
    alignItems: 'center',
    justifyContent: 'center',
  },
  inputBoxWrap: {
    flex: 1,
    borderRadius: 22,
    borderWidth: 1,
    paddingHorizontal: 14,
    paddingVertical: Platform.OS === 'ios' ? 10 : 7,
    maxHeight: 110,
    justifyContent: 'center',
  },
  textInputField: {
    fontSize: 13.5,
    lineHeight: 19,
    minHeight: 26,
    paddingTop: 0,
    paddingBottom: 0,
  },
  sendBtn: {
    width: 42,
    height: 42,
    borderRadius: 21,
    alignItems: 'center',
    justifyContent: 'center',
    marginBottom: 2,
  },
  modalBackdrop: {
    flex: 1,
    backgroundColor: 'rgba(15, 36, 24, 0.55)',
    justifyContent: 'flex-end',
  },
  modalCard: {
    borderTopLeftRadius: 24,
    borderTopRightRadius: 24,
    borderWidth: 1,
    padding: 18,
    gap: 12,
  },
  modalHeader: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
  },
  modalTitle: {
    fontSize: 16,
    fontWeight: '800',
  },
  modalCloseBtn: {
    padding: 6,
  },
  modalSearchInput: {
    borderWidth: 1,
    borderRadius: 14,
    paddingHorizontal: 14,
    paddingVertical: 9,
    fontSize: 13,
  },
  modalEmptyText: {
    textAlign: 'center',
    paddingVertical: 28,
    fontSize: 13,
  },
  pickerItem: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 12,
    paddingVertical: 11,
    borderBottomWidth: 1,
  },
  pickerItemImg: {
    width: 46,
    height: 46,
    borderRadius: 12,
    backgroundColor: '#E8F5EE',
  },
  orderIconBox: {
    width: 42,
    height: 42,
    borderRadius: 12,
    backgroundColor: '#E8F5EE',
    alignItems: 'center',
    justifyContent: 'center',
  },
  pickerItemTitle: {
    fontSize: 13.5,
    fontWeight: '700',
  },
  pickerItemSub: {
    fontSize: 12,
    fontWeight: '600',
    marginTop: 2,
  },
  pickerSendLabel: {
    fontSize: 12,
    fontWeight: '800',
    color: '#2D6A4F',
    backgroundColor: '#EAF5EE',
    paddingHorizontal: 12,
    paddingVertical: 6,
    borderRadius: 999,
  },
  previewBackdrop: {
    flex: 1,
    backgroundColor: 'rgba(0,0,0,0.92)',
    alignItems: 'center',
    justifyContent: 'center',
    padding: 16,
  },
  previewCloseBtn: {
    position: 'absolute',
    top: 44,
    right: 20,
    zIndex: 10,
    padding: 8,
    backgroundColor: 'rgba(255,255,255,0.16)',
    borderRadius: 999,
  },
  previewFullImage: {
    width: '100%',
    height: '80%',
  },
});
