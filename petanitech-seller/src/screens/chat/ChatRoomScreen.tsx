import React, { useEffect, useState, useRef, useCallback } from 'react';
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
} from 'react-native';
import { SafeAreaView, useSafeAreaInsets } from 'react-native-safe-area-context';
import { LinearGradient } from 'expo-linear-gradient';
import { useRoute, RouteProp } from '@react-navigation/native';
import { useSellerNavigation } from '@/navigation/hooks';
import { useTheme } from '@/theme/ThemeContext';
import { useChatStore } from '@/store/useChatStore';
import { useAuthStore } from '@/store/useAuthStore';
import { chatService } from '@/services/chatService';
import { ChatRoom } from '@/types/chat';
import { MainTabParamList } from '@/navigation/types';
import { resolveAvatarUrl } from '@/utils/avatar';
import { FadeInUp, PressableScale } from '@/components/common/Motion';
import {
  ArrowLeft,
  Send,
  User,
  ShoppingBag,
  Check,
  CheckCheck,
} from 'lucide-react-native';

type ChatRoomRouteProp = RouteProp<MainTabParamList, 'ChatRoom'>;

export function ChatRoomScreen() {
  const route = useRoute<ChatRoomRouteProp>();
  const navigation = useSellerNavigation();
  const { colors: themeColors, isDark } = useTheme();
  const insets = useSafeAreaInsets();

  const {
    activeRoom,
    messages,
    isLoading,
    isSending,
    fetchMessages,
    sendMessage,
    markAsRead,
  } = useChatStore();
  const { user } = useAuthStore();

  const roomId = route.params?.roomId || activeRoom?.id || '';
  const [roomDetail, setRoomDetail] = useState<ChatRoom | null>(activeRoom);
  const buyerName =
    route.params?.buyerName || roomDetail?.buyerName || activeRoom?.buyerName || 'Pembeli PetaniTech';
  const productName = route.params?.productName;

  const [inputMessage, setInputMessage] = useState('');
  const [buyerAvatarFailed, setBuyerAvatarFailed] = useState(false);
  const [sellerAvatarFailed, setSellerAvatarFailed] = useState(false);
  const scrollViewRef = useRef<ScrollView>(null);
  const pollTimerRef = useRef<ReturnType<typeof setInterval> | null>(null);

  const roomMessages = (roomId && messages[roomId]) ? messages[roomId] : [];
  const buyerAvatarUri = resolveAvatarUrl(roomDetail?.buyerAvatar || activeRoom?.buyerAvatar);
  const sellerAvatarUri = resolveAvatarUrl(user?.avatar || roomDetail?.storeAvatar || activeRoom?.storeAvatar);

  const scrollToBottom = useCallback((animated = true) => {
    setTimeout(() => {
      scrollViewRef.current?.scrollToEnd({ animated });
    }, 120);
  }, []);

  // Initial load & Polling (reset roomDetail saat roomId berubah)
  useEffect(() => {
    setRoomDetail(activeRoom && activeRoom.id === roomId ? activeRoom : null);
    setBuyerAvatarFailed(false);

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

      // Poll every 2.5 seconds for fresh messages from buyer
      pollTimerRef.current = setInterval(() => {
        fetchMessages(roomId);
      }, 2500);
    }

    return () => {
      if (pollTimerRef.current) {
        clearInterval(pollTimerRef.current);
        pollTimerRef.current = null;
      }
    };
  }, [roomId, activeRoom, fetchMessages, markAsRead]);

  // Auto-scroll when messages update
  useEffect(() => {
    scrollToBottom(true);
  }, [roomMessages.length, scrollToBottom]);

  const handleSend = async () => {
    const text = inputMessage.trim();
    if (!text || isSending) return;

    setInputMessage('');
    await sendMessage({
      roomId: roomId || undefined,
      buyerName,
      message: text,
      productName,
    });
    scrollToBottom(true);
  };

  const formatTime = (isoString?: string) => {
    if (!isoString) return '';
    const date = new Date(isoString);
    if (isNaN(date.getTime())) return '';
    return `${date.getHours().toString().padStart(2, '0')}:${date.getMinutes().toString().padStart(2, '0')}`;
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
        keyboardVerticalOffset={Platform.OS === 'ios' ? 0 : 0}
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
            <View style={styles.statusRow}>
              <Text
                style={[
                  styles.statusText,
                  { color: isDark ? '#A7C4B5' : '#64746A' },
                ]}
              >
                Pembeli Terverifikasi
              </Text>
            </View>
          </View>
        </View>

        {/* Product Reference Chip (if chatting from product context) */}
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
                  Sapa pembeli untuk menjawab pertanyaan seputar produk atau pesanan.
                </Text>
              </View>
            </View>
          ) : (
            roomMessages.map((msg) => {
              const isSeller = msg.senderType === 'seller';

              return (
                <View
                  key={msg.id}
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
                    {/* Optional Product Name Attachment */}
                    {msg.productName ? (
                      <View
                        style={[
                          styles.msgProductBadge,
                          {
                            backgroundColor: isSeller
                              ? 'rgba(255, 255, 255, 0.18)'
                              : (isDark ? 'rgba(209, 245, 232, 0.12)' : '#E8F5EE'),
                          },
                        ]}
                      >
                        <ShoppingBag
                          size={11}
                          color={isSeller ? '#FFFFFF' : (isDark ? themeColors.mint : themeColors.primary)}
                        />
                        <Text
                          style={[
                            styles.msgProductText,
                            {
                              color: isSeller ? '#FFFFFF' : (isDark ? '#D1F5E8' : '#2D6A4F'),
                            },
                          ]}
                          numberOfLines={1}
                        >
                          {msg.productName}
                        </Text>
                      </View>
                    ) : null}

                    {/* Message Body */}
                    <Text
                      style={[
                        styles.messageText,
                        {
                          color: isSeller ? '#FFFFFF' : (isDark ? '#FFFFFF' : '#143826'),
                        },
                      ]}
                    >
                      {msg.message}
                    </Text>

                    {/* Meta: Timestamp & Checkmarks */}
                    <View style={styles.metaRow}>
                      <Text
                        style={[
                          styles.metaTime,
                          {
                            color: isSeller
                              ? 'rgba(255, 255, 255, 0.75)'
                              : (isDark ? '#8BA899' : '#8A9A90'),
                          },
                        ]}
                      >
                        {formatTime(msg.createdAt)}
                      </Text>

                      {isSeller ? (
                        msg.isRead ? (
                          <CheckCheck size={13} color="#FFFFFF" />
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
              );
            })
          )}
        </ScrollView>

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
              placeholder="Tulis balasan pesan untuk pembeli..."
              placeholderTextColor={isDark ? '#8BA899' : '#8A9A90'}
              multiline
              maxLength={1000}
              returnKeyType="send"
              onSubmitEditing={(e) => {
                if (Platform.OS === 'web' && !(e.nativeEvent as unknown as { shiftKey?: boolean })?.shiftKey) {
                  e.preventDefault?.();
                  handleSend();
                }
              }}
            />
          </View>

          <PressableScale
            onPress={handleSend}
            disabled={!inputMessage.trim() || isSending}
            style={[
              styles.sendBtn,
              {
                backgroundColor: inputMessage.trim()
                  ? (isDark ? '#4E9864' : '#3E8354')
                  : (isDark ? 'rgba(209, 245, 232, 0.12)' : '#DDE8E0'),
              },
            ]}
            accessibilityLabel="Kirim pesan"
          >
            {isSending ? (
              <ActivityIndicator size="small" color="#FFFFFF" />
            ) : (
              <Send
                size={18}
                color={inputMessage.trim() ? '#FFFFFF' : (isDark ? '#8BA899' : '#A0ACA4')}
              />
            )}
          </PressableScale>
        </View>
      </KeyboardAvoidingView>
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
    paddingHorizontal: 16,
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
  headerTitleWrap: {
    flex: 1,
  },
  headerBuyerName: {
    fontSize: 15.5,
    fontWeight: '800',
  },
  statusRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 5,
    marginTop: 1,
  },
  onlineDot: {
    width: 7,
    height: 7,
    borderRadius: 3.5,
    backgroundColor: '#10B981',
  },
  statusText: {
    fontSize: 11,
    fontWeight: '500',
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
    paddingHorizontal: 14,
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
  msgProductBadge: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 6,
    paddingHorizontal: 8,
    paddingVertical: 4,
    borderRadius: 8,
    marginBottom: 6,
    alignSelf: 'flex-start',
  },
  msgProductText: {
    fontSize: 11,
    fontWeight: '600',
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
  inputContainer: {
    flexDirection: 'row',
    alignItems: 'flex-end',
    paddingHorizontal: 14,
    paddingTop: 10,
    borderTopWidth: 1,
    gap: 10,
    zIndex: 50,
  },
  inputBoxWrap: {
    flex: 1,
    borderRadius: 22,
    borderWidth: 1,
    paddingHorizontal: 16,
    paddingVertical: Platform.OS === 'ios' ? 10 : 8,
    maxHeight: 110,
    justifyContent: 'center',
  },
  textInputField: {
    fontSize: 14,
    lineHeight: 20,
    minHeight: 28,
    paddingTop: 0,
    paddingBottom: 0,
  },
  sendBtn: {
    width: 44,
    height: 44,
    borderRadius: 22,
    alignItems: 'center',
    justifyContent: 'center',
    marginBottom: Platform.OS === 'ios' ? 0 : 2,
  },
});
