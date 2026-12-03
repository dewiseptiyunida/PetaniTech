import React, { useEffect, useState, useMemo, useCallback } from 'react';
import {
  View,
  Text,
  StyleSheet,
  ScrollView,
  Image,
  RefreshControl,
  TouchableOpacity,
  ActivityIndicator,
} from 'react-native';
import { SafeAreaView, useSafeAreaInsets } from 'react-native-safe-area-context';
import { LinearGradient } from 'expo-linear-gradient';
import { BlurView } from 'expo-blur';
import { useSellerNavigation, useBottomTabSpace } from '@/navigation/hooks';
import { useTheme } from '@/theme/ThemeContext';
import { useChatStore } from '@/store/useChatStore';
import { ChatRoom } from '@/types/chat';
import { resolveAvatarUrl } from '@/utils/avatar';
import { SearchInput } from '@/components/forms/SearchInput';
import { FadeInUp, PressableScale } from '@/components/common/Motion';
import { Badge } from '@/components/common/Badge';
import {
  MessageCircle,
  ArrowLeft,
  RotateCw,
  Clock,
  User,
  Check,
  CheckCheck,
} from 'lucide-react-native';

export function ChatListScreen() {
  const navigation = useSellerNavigation();
  const { colors: themeColors, isDark } = useTheme();
  const insets = useSafeAreaInsets();
  const bottomSpace = useBottomTabSpace(24);

  const {
    rooms,
    isLoading,
    unreadTotal,
    fetchRooms,
    selectRoom,
  } = useChatStore();

  const [searchQuery, setSearchQuery] = useState('');
  const [activeTab, setActiveTab] = useState<'all' | 'unread'>('all');
  const [isRefreshing, setIsRefreshing] = useState(false);
  const [brokenAvatars, setBrokenAvatars] = useState<Record<string, boolean>>({});

  useEffect(() => {
    fetchRooms();
  }, [fetchRooms]);

  const handleRefresh = useCallback(async () => {
    setIsRefreshing(true);
    try {
      await fetchRooms(searchQuery);
    } finally {
      setIsRefreshing(false);
    }
  }, [fetchRooms, searchQuery]);

  const filteredRooms = useMemo(() => {
    let list = rooms;

    if (activeTab === 'unread') {
      list = list.filter((r) => r.sellerUnread > 0);
    }

    if (searchQuery.trim()) {
      const q = searchQuery.toLowerCase().trim();
      list = list.filter(
        (r) =>
          r.buyerName.toLowerCase().includes(q) ||
          r.lastMessage.toLowerCase().includes(q)
      );
    }

    return list;
  }, [rooms, activeTab, searchQuery]);

  const handleOpenRoom = (room: ChatRoom) => {
    selectRoom(room);
    navigation.navigate('ChatRoom', {
      roomId: room.id,
      buyerName: room.buyerName,
    });
  };

  const formatChatTime = (isoString?: string) => {
    if (!isoString) return '';
    const date = new Date(isoString);
    if (isNaN(date.getTime())) return '';

    const now = new Date();
    const isToday =
      date.getDate() === now.getDate() &&
      date.getMonth() === now.getMonth() &&
      date.getFullYear() === now.getFullYear();

    if (isToday) {
      return `${date.getHours().toString().padStart(2, '0')}:${date.getMinutes().toString().padStart(2, '0')}`;
    }

    const yesterday = new Date(now);
    yesterday.setDate(now.getDate() - 1);
    const isYesterday =
      date.getDate() === yesterday.getDate() &&
      date.getMonth() === yesterday.getMonth() &&
      date.getFullYear() === yesterday.getFullYear();

    if (isYesterday) {
      return 'Kemarin';
    }

    return `${date.getDate().toString().padStart(2, '0')}/${(date.getMonth() + 1).toString().padStart(2, '0')}/${date.getFullYear().toString().slice(-2)}`;
  };

  return (
    <SafeAreaView
      style={[
        styles.safeArea,
        { backgroundColor: isDark ? '#0B2014' : '#EAF2EC' },
      ]}
      edges={['top']}
    >
      {/* Background Soft Organic Gradient */}
      <LinearGradient
        colors={themeColors.gradients.main}
        start={{ x: 0, y: 0 }}
        end={{ x: 1, y: 1 }}
        style={StyleSheet.absoluteFill}
      />

      {/* Screen Header */}
      <FadeInUp delay={0}>
        <View
          style={[
            styles.headerBubble,
            {
              backgroundColor: isDark ? 'rgba(20, 52, 35, 0.95)' : '#FFFFFF',
              borderBottomColor: isDark ? 'rgba(209, 245, 232, 0.16)' : '#DCEAE1',
            },
          ]}
        >
          <View style={styles.headerRow}>
            <View style={styles.headerLeft}>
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

              <View>
                <Text
                  style={[
                    styles.headerTitle,
                    { color: isDark ? '#FFFFFF' : '#143826' },
                  ]}
                >
                  Pesan Pembeli
                </Text>
                <Text
                  style={[
                    styles.headerSubtitle,
                    { color: isDark ? '#A7C4B5' : '#64746A' },
                  ]}
                >
                  {unreadTotal > 0
                    ? `${unreadTotal} pesan belum dibaca`
                    : 'Semua percakapan terhubung'}
                </Text>
              </View>
            </View>

            <PressableScale
              onPress={handleRefresh}
              disabled={isRefreshing || isLoading}
              hitSlop={{ top: 8, bottom: 8, left: 8, right: 8 }}
              style={[
                styles.refreshBtn,
                {
                  backgroundColor: isDark ? 'rgba(209, 245, 232, 0.10)' : '#F2F8F4',
                  borderColor: isDark ? 'rgba(209, 245, 232, 0.18)' : '#D6E5DC',
                },
              ]}
              accessibilityLabel="Segarkan obrolan"
            >
              {isRefreshing ? (
                <ActivityIndicator size="small" color={isDark ? themeColors.mint : themeColors.primary} />
              ) : (
                <RotateCw size={16} color={isDark ? themeColors.mint : themeColors.primary} />
              )}
            </PressableScale>
          </View>
        </View>
      </FadeInUp>

      {/* Search Input Bar */}
      <FadeInUp delay={30}>
        <View style={styles.searchWrap}>
          <SearchInput
            value={searchQuery}
            onChangeText={(text) => {
              setSearchQuery(text);
              fetchRooms(text);
            }}
            placeholder="Cari pembeli atau isi pesan..."
            variant="glass"
          />
        </View>
      </FadeInUp>

      {/* Filter Tabs (Semua / Belum Dibaca) */}
      <FadeInUp delay={60}>
        <View style={styles.tabBarWrap}>
          <TouchableOpacity
            activeOpacity={0.7}
            onPress={() => setActiveTab('all')}
            style={[
              styles.tabPill,
              activeTab === 'all' && (isDark ? styles.tabPillActiveDark : styles.tabPillActiveLight),
            ]}
          >
            <Text
              style={[
                styles.tabPillText,
                activeTab === 'all'
                  ? (isDark ? styles.tabPillTextActiveDark : styles.tabPillTextActiveLight)
                  : { color: isDark ? '#A7C4B5' : '#64746A' },
              ]}
            >
              Semua ({rooms.length})
            </Text>
          </TouchableOpacity>

          <TouchableOpacity
            activeOpacity={0.7}
            onPress={() => setActiveTab('unread')}
            style={[
              styles.tabPill,
              activeTab === 'unread' && (isDark ? styles.tabPillActiveDark : styles.tabPillActiveLight),
            ]}
          >
            <Text
              style={[
                styles.tabPillText,
                activeTab === 'unread'
                  ? (isDark ? styles.tabPillTextActiveDark : styles.tabPillTextActiveLight)
                  : { color: isDark ? '#A7C4B5' : '#64746A' },
              ]}
            >
              Belum Dibaca {unreadTotal > 0 ? `(${unreadTotal})` : ''}
            </Text>
          </TouchableOpacity>
        </View>
      </FadeInUp>

      {/* Chat Rooms List */}
      <ScrollView
        style={styles.listScrollView}
        contentContainerStyle={[styles.listContent, { paddingBottom: bottomSpace + 40 }]}
        showsVerticalScrollIndicator={false}
        refreshControl={
          <RefreshControl
            refreshing={isRefreshing}
            onRefresh={handleRefresh}
            tintColor={themeColors.primary}
            colors={[themeColors.primary]}
          />
        }
      >
        {filteredRooms.length === 0 ? (
          <FadeInUp delay={80}>
            <View
              style={[
                styles.emptyStateCard,
                {
                  backgroundColor: isDark ? 'rgba(20, 52, 35, 0.70)' : '#FFFFFF',
                  borderColor: isDark ? 'rgba(209, 245, 232, 0.12)' : '#DCE8E0',
                },
              ]}
            >
              <View
                style={[
                  styles.emptyIconCircle,
                  { backgroundColor: isDark ? 'rgba(209, 245, 232, 0.12)' : '#E8F5EE' },
                ]}
              >
                <MessageCircle size={32} color={themeColors.primary} />
              </View>
              <Text style={[styles.emptyTitle, { color: isDark ? '#FFFFFF' : '#143826' }]}>
                {searchQuery ? 'Percakapan Tidak Ditemukan' : 'Belum Ada Pesan Pembeli'}
              </Text>
              <Text style={[styles.emptyDesc, { color: isDark ? '#A7C4B5' : '#7E9180' }]}>
                {searchQuery
                  ? 'Coba gunakan kata kunci pencarian yang berbeda.'
                  : 'Pesan dari pembeli di aplikasi PetaniTech Mobile akan otomatis muncul di sini.'}
              </Text>
            </View>
          </FadeInUp>
        ) : (
          filteredRooms.map((room, index) => {
            const hasUnread = room.sellerUnread > 0;
            const buyerInitials = room.buyerName
              .split(' ')
              .map((n) => n[0])
              .join('')
              .toUpperCase()
              .slice(0, 2);

            const resolvedAvatar = resolveAvatarUrl(room.buyerAvatar);

            return (
              <FadeInUp key={room.id} delay={Math.min(index * 25, 200)}>
                <TouchableOpacity
                  activeOpacity={0.7}
                  onPress={() => handleOpenRoom(room)}
                  style={[
                    styles.roomCard,
                    {
                      backgroundColor: isDark ? 'rgba(20, 52, 35, 0.88)' : '#FFFFFF',
                      borderColor: hasUnread
                        ? (isDark ? 'rgba(98, 157, 112, 0.50)' : '#B8DEC2')
                        : (isDark ? 'rgba(209, 245, 232, 0.14)' : '#DCE8E0'),
                    },
                    hasUnread && styles.roomCardUnread,
                  ]}
                >
                  {/* Buyer Avatar */}
                  <View style={styles.avatarWrap}>
                    {resolvedAvatar && !brokenAvatars[room.id] ? (
                      <Image
                        source={{ uri: resolvedAvatar }}
                        onError={() =>
                          setBrokenAvatars((prev) => ({ ...prev, [room.id]: true }))
                        }
                        style={styles.avatarImage}
                      />
                    ) : (
                      <View
                        style={[
                          styles.avatarFallback,
                          { backgroundColor: isDark ? '#2D6A4F' : '#E8F5EE' },
                        ]}
                      >
                        <Text
                          style={[
                            styles.avatarInitials,
                            { color: isDark ? '#D1F5E8' : '#2D6A4F' },
                          ]}
                        >
                          {buyerInitials || 'P'}
                        </Text>
                      </View>
                    )}
                  </View>

                  {/* Room Body */}
                  <View style={styles.roomBody}>
                    <View style={styles.roomHeaderRow}>
                      <Text
                        style={[
                          styles.buyerName,
                          { color: isDark ? '#FFFFFF' : '#143826' },
                          hasUnread && styles.buyerNameUnread,
                        ]}
                        numberOfLines={1}
                      >
                        {room.buyerName}
                      </Text>

                      <Text
                        style={[
                          styles.timeText,
                          { color: hasUnread ? themeColors.primary : (isDark ? '#8BA899' : '#8A9A90') },
                        ]}
                      >
                        {formatChatTime(room.lastMessageAt || room.updatedAt || room.createdAt)}
                      </Text>
                    </View>

                    <View style={styles.roomMsgRow}>
                      <Text
                        style={[
                          styles.lastMessageText,
                          {
                            color: hasUnread
                              ? (isDark ? '#FFFFFF' : '#1A3828')
                              : (isDark ? '#A7C4B5' : '#64746A'),
                            fontWeight: hasUnread ? '700' : '400',
                          },
                        ]}
                        numberOfLines={1}
                      >
                        {room.lastMessage || 'Mulai percakapan baru...'}
                      </Text>

                      {hasUnread ? (
                        <View style={styles.unreadPill}>
                          <Text style={styles.unreadPillText}>
                            {room.sellerUnread}
                          </Text>
                        </View>
                      ) : null}
                    </View>
                  </View>
                </TouchableOpacity>
              </FadeInUp>
            );
          })
        )}
      </ScrollView>
    </SafeAreaView>
  );
}

const styles = StyleSheet.create({
  safeArea: {
    flex: 1,
  },
  headerBubble: {
    paddingHorizontal: 16,
    paddingTop: 12,
    paddingBottom: 14,
    borderBottomWidth: 1,
    overflow: 'hidden',
  },
  headerRow: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
  },
  headerLeft: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 12,
  },
  backBtn: {
    width: 36,
    height: 36,
    borderRadius: 18,
    borderWidth: 1,
    alignItems: 'center',
    justifyContent: 'center',
  },
  headerTitle: {
    fontSize: 18,
    fontWeight: '800',
    letterSpacing: -0.2,
  },
  headerSubtitle: {
    fontSize: 11.5,
    marginTop: 1,
  },
  refreshBtn: {
    width: 36,
    height: 36,
    borderRadius: 18,
    borderWidth: 1,
    alignItems: 'center',
    justifyContent: 'center',
  },
  searchWrap: {
    paddingHorizontal: 16,
    paddingTop: 12,
    paddingBottom: 8,
  },
  tabBarWrap: {
    flexDirection: 'row',
    gap: 8,
    paddingHorizontal: 16,
    paddingBottom: 10,
  },
  tabPill: {
    paddingHorizontal: 14,
    paddingVertical: 6,
    borderRadius: 18,
    backgroundColor: 'rgba(255, 255, 255, 0.45)',
    borderWidth: 1,
    borderColor: 'rgba(255, 255, 255, 0.70)',
  },
  tabPillActiveLight: {
    backgroundColor: '#3E8354',
    borderColor: '#3E8354',
  },
  tabPillActiveDark: {
    backgroundColor: '#4E9864',
    borderColor: '#4E9864',
  },
  tabPillText: {
    fontSize: 12,
    fontWeight: '600',
  },
  tabPillTextActiveLight: {
    color: '#FFFFFF',
    fontWeight: '700',
  },
  tabPillTextActiveDark: {
    color: '#FFFFFF',
    fontWeight: '700',
  },
  listScrollView: {
    flex: 1,
  },
  listContent: {
    paddingHorizontal: 16,
    paddingTop: 6,
  },
  roomCard: {
    flexDirection: 'row',
    alignItems: 'center',
    padding: 12,
    borderRadius: 18,
    borderWidth: 1,
    marginBottom: 9,
    shadowColor: '#102B1C',
    shadowOffset: { width: 0, height: 2 },
    shadowOpacity: 0.04,
    shadowRadius: 5,
    elevation: 2,
  },
  roomCardUnread: {
    shadowOpacity: 0.08,
  },
  avatarWrap: {
    marginRight: 12,
  },
  avatarImage: {
    width: 46,
    height: 46,
    borderRadius: 23,
    backgroundColor: '#E8F5EE',
  },
  avatarFallback: {
    width: 46,
    height: 46,
    borderRadius: 23,
    alignItems: 'center',
    justifyContent: 'center',
  },
  avatarInitials: {
    fontSize: 15,
    fontWeight: '800',
  },
  roomBody: {
    flex: 1,
  },
  roomHeaderRow: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    marginBottom: 4,
  },
  buyerName: {
    fontSize: 14.5,
    fontWeight: '600',
    flex: 1,
    marginRight: 8,
  },
  buyerNameUnread: {
    fontWeight: '800',
  },
  timeText: {
    fontSize: 11,
    fontWeight: '500',
  },
  roomMsgRow: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
  },
  lastMessageText: {
    fontSize: 12.5,
    flex: 1,
    marginRight: 8,
  },
  unreadPill: {
    backgroundColor: '#3E8354',
    minWidth: 20,
    height: 20,
    borderRadius: 10,
    alignItems: 'center',
    justifyContent: 'center',
    paddingHorizontal: 6,
  },
  unreadPillText: {
    color: '#FFFFFF',
    fontSize: 10.5,
    fontWeight: '800',
  },
  emptyStateCard: {
    alignItems: 'center',
    justifyContent: 'center',
    paddingVertical: 36,
    paddingHorizontal: 20,
    borderRadius: 20,
    borderWidth: 1,
    marginTop: 20,
  },
  emptyIconCircle: {
    width: 64,
    height: 64,
    borderRadius: 32,
    alignItems: 'center',
    justifyContent: 'center',
    marginBottom: 14,
  },
  emptyTitle: {
    fontSize: 16,
    fontWeight: '800',
    marginBottom: 6,
  },
  emptyDesc: {
    fontSize: 12.5,
    textAlign: 'center',
    lineHeight: 18,
    maxWidth: 280,
  },
});
