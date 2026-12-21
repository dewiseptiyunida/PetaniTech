import React, { useEffect, useState, useCallback, useMemo } from 'react';
import {
  ActivityIndicator,
  Image,
  Modal,
  Platform,
  RefreshControl,
  ScrollView,
  StyleSheet,
  Text,
  TouchableOpacity,
  View,
} from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';
import { LinearGradient } from 'expo-linear-gradient';
import { BlurView } from 'expo-blur';
import { useSellerNavigation, useBottomTabSpace } from '@/navigation/hooks';
import { useAuthStore } from '@/store/useAuthStore';
import { useProductStore } from '@/store/useProductStore';
import { useOrderStore } from '@/store/useOrderStore';
import { useFinanceStore } from '@/store/useFinanceStore';
import { useInvoiceStore } from '@/store/useInvoiceStore';
import { useChatStore } from '@/store/useChatStore';
import { useNotificationStore } from '@/store/useNotificationStore';
import { SellerNotification } from '@/services/notificationService';
import { reviewService, ProductReviewItem } from '@/services/reviewService';
import { formatRupiah } from '@/constants';
import { resolveProductImage } from '@/utils/productImage';
import { resolveAvatarUrl } from '@/utils/avatar';
import { typography } from '@/theme/typography';
import { useTheme } from '@/theme/ThemeContext';
import { FadeInUp, PressableScale, SellerVerificationBanner } from '@/components/common';
import {
  TrendingUp,
  Package,
  Boxes,
  Wallet,
  Truck,
  MessageSquare,
  AlertTriangle,
  ChevronRight,
  X,
  Tags,
  BarChart3,
  Clock,
  ArrowUpRight,
  Bell,
  Store,
  MapPin,
  Receipt,
  MessageCircle,
  Sun,
  Moon,
  Star,
  CheckCheck,
  RefreshCw,
} from 'lucide-react-native';

function formatNotifTime(isoString?: string): string {
  if (!isoString) return '';
  const date = new Date(isoString);
  if (Number.isNaN(date.getTime())) return '';

  const now = new Date();
  const isToday =
    date.getDate() === now.getDate() &&
    date.getMonth() === now.getMonth() &&
    date.getFullYear() === now.getFullYear();

  if (isToday) {
    return `${date.getHours().toString().padStart(2, '0')}:${date
      .getMinutes()
      .toString()
      .padStart(2, '0')}`;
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

  return `${date.getDate().toString().padStart(2, '0')}/${(date.getMonth() + 1)
    .toString()
    .padStart(2, '0')}/${date.getFullYear().toString().slice(-2)}`;
}

export function DashboardScreen() {
  const navigation = useSellerNavigation();
  const bottomSpace = useBottomTabSpace(28);
  const { user } = useAuthStore();
  const { products, fetchProducts } = useProductStore();
  const { orders, fetchOrders } = useOrderStore();
  const { summary: financeSummary, fetchFinance } = useFinanceStore();
  const { invoices, fetchInvoices } = useInvoiceStore();
  const { unreadTotal: chatUnreadTotal, fetchRooms: fetchChatRooms } = useChatStore();
  const {
    notifications,
    unreadCount: notifUnreadCount,
    fetchNotifications,
    markAsRead,
    markAllAsRead,
  } = useNotificationStore();
  const { colors: themeColors, isDark, toggleTheme } = useTheme();

  const [avatarFailed, setAvatarFailed] = useState(false);
  const [reviews, setReviews] = useState<ProductReviewItem[]>([]);
  const [isNotificationModalOpen, setIsNotificationModalOpen] = useState(false);
  const [isReviewsModalOpen, setIsReviewsModalOpen] = useState(false);
  const [isRefreshing, setIsRefreshing] = useState(false);
  const resolvedSellerAvatar = resolveAvatarUrl(user?.avatar);

  const loadReviews = useCallback(async () => {
    try {
      const list = await reviewService.getSellerReviews({
        sellerId: user?.id,
        storeName: user?.storeName,
      });
      setReviews(list);
    } catch {
      // ignore review fetch errors
    }
  }, [user?.id, user?.storeName]);

  const handleRefresh = useCallback(async () => {
    if (!user?.id || isRefreshing) return;
    setIsRefreshing(true);
    try {
      await Promise.allSettled([
        fetchProducts(),
        fetchOrders(),
        fetchFinance(),
        fetchInvoices(),
        fetchChatRooms(),
        fetchNotifications(),
        loadReviews(),
      ]);
    } finally {
      setIsRefreshing(false);
    }
  }, [
    user?.id,
    isRefreshing,
    fetchProducts,
    fetchOrders,
    fetchFinance,
    fetchInvoices,
    fetchChatRooms,
    fetchNotifications,
    loadReviews,
  ]);

  useEffect(() => {
    if (!user?.id) return;
    fetchProducts();
    fetchOrders();
    fetchFinance();
    fetchInvoices();
    fetchChatRooms();
    fetchNotifications();
    void loadReviews();

    const timer = setInterval(() => {
      fetchNotifications();
      fetchChatRooms();
    }, 20000);
    return () => clearInterval(timer);
  }, [user?.id, fetchProducts, fetchOrders, fetchFinance, fetchInvoices, fetchChatRooms, fetchNotifications, loadReviews]);

  const activeProductsCount = products.filter((p) => p.status === 'Aktif').length;
  const lowStockCount = products.filter((p) => p.stock > 0 && p.stock <= p.minStockAlert).length;
  const processingOrdersCount = orders.filter((o) => o.status === 'Diproses').length;
  const pendingOrdersCount = orders.filter((o) => o.status === 'Menunggu Pembayaran').length;
  const paidOrdersCount = orders.filter(
    (o) => o.status !== 'Dibatalkan' && (o.paymentStatus === 'Lunas' || o.status === 'Selesai')
  ).length;
  const uniqueCategoryCount = useMemo(
    () => new Set(products.map((p) => p.category).filter(Boolean)).size,
    [products]
  );

  const totalReviewCount = reviews.length > 0 ? reviews.length : (user?.totalReview ?? 0);
  const displayRating = useMemo(() => {
    if (reviews.length > 0) {
      const sum = reviews.reduce((acc, r) => acc + (r.rating || 0), 0);
      return sum / reviews.length;
    }
    return user?.totalReview ? (user?.rating ?? 0) : 0;
  }, [reviews, user?.rating, user?.totalReview]);

  const maskedBankSummary = useMemo(() => {
    const raw = user?.bankAccount?.accountNumber?.trim();
    const bankName = user?.bankAccount?.bankName?.trim();
    if (!raw && !bankName) return 'Rekening: Belum diatur';
    const shortBank = bankName ? bankName.split('(')[0].trim() : 'Rekening';
    if (!raw) return `Rekening: ${shortBank}`;
    const tail = raw.length > 4 ? `**** ${raw.slice(-4)}` : raw;
    return `${shortBank} ${tail}`;
  }, [user?.bankAccount?.accountNumber, user?.bankAccount?.bankName]);

  // Hanya menu yang tidak ada di Bottom Navbar dan tidak ada di Header
  const quickMenus = [
    {
      name: 'Persediaan & Stok',
      screen: 'Inventory' as const,
      icon: Boxes,
      iconColor: isDark ? '#FCD34D' : '#D97706',
      tileBg: isDark ? 'rgba(245, 158, 11, 0.28)' : '#FFFBEB',
      tileBorder: isDark ? 'rgba(245, 158, 11, 0.38)' : '#FDE68A',
      count: lowStockCount ? String(lowStockCount) : undefined,
    },
    {
      name: 'Promosi Toko',
      screen: 'Promotions' as const,
      icon: Tags,
      iconColor: isDark ? '#FDA4AF' : '#E11D48',
      tileBg: isDark ? 'rgba(244, 63, 94, 0.28)' : '#FFF1F2',
      tileBorder: isDark ? 'rgba(244, 63, 94, 0.38)' : '#FECDD3',
    },
    {
      name: 'Analisis Penjualan',
      screen: 'Analytics' as const,
      icon: BarChart3,
      iconColor: isDark ? '#D8B4FE' : '#7C3AED',
      tileBg: isDark ? 'rgba(168, 85, 247, 0.28)' : '#F5F3FF',
      tileBorder: isDark ? 'rgba(168, 85, 247, 0.38)' : '#DDD6FE',
    },
    {
      name: 'Dokumen Transaksi',
      screen: 'Invoices' as const,
      icon: Receipt,
      iconColor: isDark ? '#A7F3D0' : '#047857',
      tileBg: isDark ? 'rgba(16, 185, 129, 0.28)' : '#ECFDF5',
      tileBorder: isDark ? 'rgba(52, 211, 153, 0.38)' : '#A7F3D0',
      count: invoices.length ? String(invoices.length) : undefined,
    },
  ];

  const handleNotificationPress = () => {
    void fetchNotifications();
    setIsNotificationModalOpen(true);
  };

  const handleOpenNotificationItem = async (notif: SellerNotification) => {
    if (!notif.isRead) {
      await markAsRead(notif.id);
    }
    setIsNotificationModalOpen(false);
    if (notif.type === 'chat') {
      const roomId = notif.extra?.roomId as string | undefined;
      const buyerName = notif.extra?.buyerName as string | undefined;
      if (roomId) {
        navigation.navigate('ChatRoom', { roomId, buyerName });
      } else {
        navigation.navigate('ChatList');
      }
    } else if (notif.type === 'order') {
      navigation.navigate('Orders');
    } else if (notif.type === 'stock') {
      navigation.navigate('Inventory');
    } else if (notif.type === 'review') {
      void loadReviews();
      setIsReviewsModalOpen(true);
    }
  };

  return (
    <View style={[styles.container, { backgroundColor: themeColors.background }]}>
      {/* 1. Subtle Botanical Canvas Gradient (Matches Login/Register Source of Truth) */}
      <LinearGradient
        colors={themeColors.gradients.main}
        locations={[0, 0.22, 0.55, 1]}
        start={{ x: 0.5, y: 0 }}
        end={{ x: 0.5, y: 1 }}
        style={StyleSheet.absoluteFill}
      />

      {/* 2. Soft Ambient Mint Orbs (Light & Airy depth) */}
      <View
        style={[
          styles.decorativeOrbTopRight,
          {
            borderColor: isDark ? 'rgba(209, 245, 232, 0.15)' : 'rgba(64, 145, 108, 0.06)',
          },
        ]}
        pointerEvents="none"
      >
        <LinearGradient
          colors={
            isDark
              ? ['rgba(209, 245, 232, 0.22)', 'rgba(64, 145, 108, 0.05)', 'transparent']
              : ['rgba(209, 245, 232, 0.45)', 'rgba(255, 255, 255, 0.2)', 'transparent']
          }
          start={{ x: 0.2, y: 0.2 }}
          end={{ x: 1, y: 1 }}
          style={styles.orbFill}
        />
      </View>

      <View style={styles.decorativeOrbMiddleLeft} pointerEvents="none">
        <LinearGradient
          colors={
            isDark
              ? ['rgba(236, 243, 158, 0.18)', 'rgba(144, 169, 85, 0.05)', 'transparent']
              : ['rgba(236, 243, 158, 0.25)', 'rgba(209, 245, 232, 0.1)', 'transparent']
          }
          start={{ x: 0.3, y: 0.3 }}
          end={{ x: 1, y: 1 }}
          style={styles.orbFill}
        />
      </View>

      <View style={styles.decorativeOrbBottomRight} pointerEvents="none">
        <LinearGradient
          colors={
            isDark
              ? ['rgba(64, 145, 108, 0.22)', 'rgba(11, 46, 32, 0.08)', 'transparent']
              : ['rgba(209, 245, 232, 0.3)', 'rgba(255, 255, 255, 0.15)', 'transparent']
          }
          start={{ x: 0.2, y: 0.2 }}
          end={{ x: 1, y: 1 }}
          style={styles.orbFill}
        />
      </View>

      <SafeAreaView style={styles.safeArea} edges={['top']}>
        <ScrollView
          contentContainerStyle={[styles.content, { paddingBottom: bottomSpace }]}
          showsVerticalScrollIndicator={false}
          refreshControl={
            <RefreshControl
              refreshing={isRefreshing}
              onRefresh={handleRefresh}
              tintColor={isDark ? '#D1F5E8' : '#2D6A4F'}
              colors={['#2D6A4F']}
            />
          }
        >
          {/* 1. Header Hero Section: Soft Mint / White Glass Profile Card with Hairline Sheen */}
          <FadeInUp delay={0}>
            <View
              style={[
                styles.profileHeroCard,
                {
                  borderColor: themeColors.cardBorder,
                  backgroundColor: isDark ? 'transparent' : themeColors.card,
                },
              ]}
            >
              <BlurView
                intensity={Platform.OS === 'ios' ? 45 : 60}
                tint={isDark ? 'dark' : 'light'}
                style={StyleSheet.absoluteFill}
              />
              <LinearGradient
                colors={themeColors.gradients.header}
                start={{ x: 0, y: 0 }}
                end={{ x: 1, y: 1 }}
                style={StyleSheet.absoluteFill}
              />
              {/* Top Glossy Sheen Line */}
              <View
                style={[
                  styles.cardTopSheen,
                  { backgroundColor: themeColors.cardSheen },
                ]}
              />

              {/* Dedicated Top Action Bar: Verification Badge & Predictable Settings Controls */}
              <View style={styles.headerTopBar}>
                <PressableScale
                  onPress={() => navigation.navigate('Profile')}
                  style={[
                    styles.verifiedPill,
                    {
                      backgroundColor:
                        user?.status === 'Seller Terverifikasi'
                          ? isDark
                            ? 'rgba(236, 243, 158, 0.20)'
                            : '#EAF5EE'
                          : user?.status === 'Verifikasi Ditolak' ||
                            user?.status === 'Akun Ditangguhkan'
                          ? isDark
                            ? 'rgba(239, 68, 68, 0.22)'
                            : '#FEF2F2'
                          : isDark
                          ? 'rgba(245, 158, 11, 0.22)'
                          : '#FFFBEB',
                      borderColor:
                        user?.status === 'Seller Terverifikasi'
                          ? isDark
                            ? 'rgba(236, 243, 158, 0.35)'
                            : '#C6E2D0'
                          : user?.status === 'Verifikasi Ditolak' ||
                            user?.status === 'Akun Ditangguhkan'
                          ? isDark
                            ? 'rgba(239, 68, 68, 0.4)'
                            : '#FECACA'
                          : isDark
                          ? 'rgba(245, 158, 11, 0.4)'
                          : '#FDE68A',
                    },
                  ]}
                  accessibilityLabel="Status verifikasi toko"
                >
                  <Text
                    style={[
                      styles.verifiedPillText,
                      {
                        color:
                          user?.status === 'Seller Terverifikasi'
                            ? isDark
                              ? '#ECF39E'
                              : '#2D6A4F'
                            : user?.status === 'Verifikasi Ditolak' ||
                              user?.status === 'Akun Ditangguhkan'
                            ? isDark
                              ? '#FCA5A5'
                              : '#B91C1C'
                            : isDark
                            ? '#FDE68A'
                            : '#B45309',
                      },
                    ]}
                  >
                    {(user?.status || 'Menunggu Verifikasi').toUpperCase()}
                  </Text>
                </PressableScale>

                {/* Chat, Theme, Refresh & Notification Controls */}
                <View style={styles.headerActionRow}>
                  <PressableScale
                    onPress={handleRefresh}
                    disabled={isRefreshing}
                    style={[
                      styles.actionCircleBtn,
                      {
                        backgroundColor: isDark
                          ? 'rgba(255, 255, 255, 0.12)'
                          : '#F0F7F3',
                        borderColor: isDark
                          ? 'rgba(255, 255, 255, 0.22)'
                          : '#E0ECE3',
                      },
                    ]}
                    accessibilityLabel="Segarkan Dashboard"
                  >
                    {isRefreshing ? (
                      <ActivityIndicator
                        size="small"
                        color={isDark ? '#D1F5E8' : '#2D6A4F'}
                      />
                    ) : (
                      <RefreshCw size={15} color={isDark ? '#D1F5E8' : '#2D6A4F'} />
                    )}
                  </PressableScale>

                  <PressableScale
                    onPress={() => navigation.navigate('ChatList')}
                    style={[
                      styles.actionCircleBtn,
                      {
                        backgroundColor: isDark
                          ? 'rgba(255, 255, 255, 0.12)'
                          : '#F0F7F3',
                        borderColor: isDark
                          ? 'rgba(255, 255, 255, 0.22)'
                          : '#E0ECE3',
                      },
                    ]}
                    accessibilityLabel="Pesan Pembeli"
                  >
                    <MessageCircle size={16} color={isDark ? '#D1F5E8' : '#2D6A4F'} />
                    {chatUnreadTotal > 0 && <View style={styles.chatBadgeDot} />}
                  </PressableScale>

                  <PressableScale
                    onPress={toggleTheme}
                    style={[
                      styles.actionCircleBtn,
                      {
                        backgroundColor: isDark
                          ? 'rgba(255, 255, 255, 0.12)'
                          : '#F0F7F3',
                        borderColor: isDark
                          ? 'rgba(255, 255, 255, 0.22)'
                          : '#E0ECE3',
                      },
                    ]}
                    accessibilityLabel="Ganti Mode Tampilan (Terang / Gelap)"
                  >
                    {isDark ? (
                      <Sun size={16} color="#D1F5E8" />
                    ) : (
                      <Moon size={16} color="#2D6A4F" />
                    )}
                  </PressableScale>

                  <PressableScale
                    onPress={handleNotificationPress}
                    style={[
                      styles.actionCircleBtn,
                      {
                        backgroundColor: isDark
                          ? 'rgba(255, 255, 255, 0.12)'
                          : '#F0F7F3',
                        borderColor: isDark
                          ? 'rgba(255, 255, 255, 0.22)'
                          : '#E0ECE3',
                      },
                    ]}
                    accessibilityLabel="Notifikasi toko"
                  >
                    <Bell size={16} color={isDark ? '#D1F5E8' : '#2D6A4F'} />
                    {notifUnreadCount > 0 ? <View style={styles.bellDot} /> : null}
                  </PressableScale>
                </View>
              </View>

              {/* Seller Identity Row: Avatar + Greeting + Store Name */}
              <View style={styles.profileHeroMain}>
                <View style={styles.avatarTouchable}>
                  {resolvedSellerAvatar && !avatarFailed ? (
                    <Image
                      source={{ uri: resolvedSellerAvatar }}
                      onError={() => setAvatarFailed(true)}
                      style={[
                        styles.avatar,
                        {
                          borderColor: isDark ? 'rgba(255, 255, 255, 0.75)' : '#FFFFFF',
                        },
                      ]}
                    />
                  ) : (
                    <View
                      style={[
                        styles.avatar,
                        {
                          borderColor: isDark ? 'rgba(255, 255, 255, 0.75)' : '#FFFFFF',
                          backgroundColor: isDark ? '#2D6A4F' : '#E8F5EE',
                          alignItems: 'center',
                          justifyContent: 'center',
                        },
                      ]}
                    >
                      <Store size={24} color={isDark ? '#D1F5E8' : '#2D6A4F'} />
                    </View>
                  )}
                  <View style={styles.onlineBadge} />
                </View>

                <View style={styles.profileTextCol}>
                  <Text
                    style={[
                      styles.ownerGreeting,
                      { color: themeColors.text },
                    ]}
                    numberOfLines={1}
                  >
                    Halo, {user?.name || 'Penjual'} 👋
                  </Text>

                  <Text
                    style={[
                      styles.storeNameText,
                      { color: isDark ? '#D1F5E8' : '#2D6A4F' },
                    ]}
                    numberOfLines={1}
                  >
                    {user?.storeName || '-'}
                  </Text>

                  <View style={styles.metaRow}>
                    <View style={styles.locationPill}>
                      <MapPin size={11} color={isDark ? '#D1F5E8' : '#40916C'} />
                      <Text
                        style={[
                          styles.locationText,
                          { color: themeColors.textSecondary },
                        ]}
                        numberOfLines={1}
                      >
                        {user?.storeAddress?.split(',').slice(-2).join(',').trim() || user?.storeAddress || 'Alamat gudang belum diatur'}
                      </Text>
                    </View>
                    <Text
                      style={[styles.dotDivider, { color: themeColors.textMuted }]}
                    >
                      •
                    </Text>
                    <Text style={styles.ratingText}>
                      {totalReviewCount > 0
                        ? `⭐ ${displayRating.toFixed(2)} (${totalReviewCount} ulasan)`
                        : 'Belum ada ulasan'}
                    </Text>
                  </View>
                </View>
              </View>
            </View>
          </FadeInUp>

          {/* 1B. Banner Status Verifikasi Admin */}
          <FadeInUp delay={30}>
            <SellerVerificationBanner />
          </FadeInUp>

          {/* 2. Status Pesanan Saya: Crisp White Card with Soft Pastel Icon Boxes */}
          <FadeInUp delay={60}>
            <View
              style={[
                styles.whiteCard,
                {
                  backgroundColor: themeColors.card,
                  borderColor: themeColors.cardBorder,
                },
              ]}
            >
              <BlurView
                intensity={Platform.OS === 'ios' ? 45 : 60}
                tint={isDark ? 'dark' : 'light'}
                style={StyleSheet.absoluteFill}
              />
              <View
                style={[
                  styles.cardTopSheen,
                  { backgroundColor: themeColors.cardSheen },
                ]}
              />
              <View style={styles.sectionHeaderRow}>
                <View style={styles.headerTitleLeft}>
                  <Text style={[styles.sectionTitle, { color: themeColors.text }]}>
                    STATUS PESANAN SAYA
                  </Text>
                </View>
                <PressableScale
                  onPress={() => navigation.navigate('Orders')}
                  style={styles.linkRow}
                >
                  <Text
                    style={[
                      styles.linkText,
                      { color: isDark ? '#D1F5E8' : '#2D6A4F' },
                    ]}
                  >
                    Lihat Semua
                  </Text>
                  <ChevronRight
                    size={14}
                    color={isDark ? '#D1F5E8' : '#2D6A4F'}
                  />
                </PressableScale>
              </View>

              <View style={styles.pipelineGrid}>
                {/* Item 1: Perlu Dikirim (Soft Mint Box) */}
                <View style={styles.pipelineCol}>
                  <PressableScale
                    onPress={() => navigation.navigate('Orders')}
                    style={[
                      styles.pipelineIconBox,
                      isDark ? styles.pipelineIconMintDark : styles.pipelineIconMintLight,
                    ]}
                  >
                    <Truck size={20} color={isDark ? '#D1F5E8' : '#2D6A4F'} />
                    {processingOrdersCount > 0 && (
                      <View style={styles.badgeIndicator}>
                        <Text style={styles.badgeIndicatorText}>{processingOrdersCount}</Text>
                      </View>
                    )}
                  </PressableScale>
                  <Text
                    style={[
                      styles.pipelineCount,
                      { color: themeColors.text },
                    ]}
                  >
                    {processingOrdersCount}
                  </Text>
                  <Text
                    style={[
                      styles.pipelineLabel,
                      { color: themeColors.textSecondary },
                    ]}
                  >
                    Perlu Dikirim
                  </Text>
                </View>

                {/* Item 2: Menunggu Bayar (Soft Amber Box) */}
                <View style={styles.pipelineCol}>
                  <PressableScale
                    onPress={() => navigation.navigate('Orders')}
                    style={[
                      styles.pipelineIconBox,
                      isDark ? styles.pipelineIconAmberDark : styles.pipelineIconAmberLight,
                    ]}
                  >
                    <Clock size={20} color={isDark ? '#FCD34D' : '#D97706'} />
                    {pendingOrdersCount > 0 && (
                      <View style={[styles.badgeIndicator, { backgroundColor: '#F59E0B' }]}>
                        <Text style={styles.badgeIndicatorText}>{pendingOrdersCount}</Text>
                      </View>
                    )}
                  </PressableScale>
                  <Text
                    style={[
                      styles.pipelineCount,
                      { color: themeColors.text },
                    ]}
                  >
                    {pendingOrdersCount}
                  </Text>
                  <Text
                    style={[
                      styles.pipelineLabel,
                      { color: themeColors.textSecondary },
                    ]}
                  >
                    Menunggu Bayar
                  </Text>
                </View>

                {/* Item 3: Ulasan Pembeli (Real from product_reviews) */}
                <View style={styles.pipelineCol}>
                  <PressableScale
                    onPress={() => {
                      void loadReviews();
                      setIsReviewsModalOpen(true);
                    }}
                    style={[
                      styles.pipelineIconBox,
                      isDark ? styles.pipelineIconBlueDark : styles.pipelineIconBlueLight,
                    ]}
                  >
                    <MessageSquare size={20} color={isDark ? '#93C5FD' : '#2563EB'} />
                  </PressableScale>
                  <Text style={[styles.pipelineCount, { color: isDark ? '#93C5FD' : '#2563EB' }]}>
                    {totalReviewCount}
                  </Text>
                  <Text
                    style={[
                      styles.pipelineLabel,
                      { color: themeColors.textSecondary },
                    ]}
                  >
                    Ulasan Pembeli
                  </Text>
                </View>
              </View>
            </View>
          </FadeInUp>

          {/* 3. Saldo Toko: Premium Green Gradient Centerpiece Hero Card */}
          <FadeInUp delay={120}>
            <View style={styles.balanceCardWrapper}>
              <LinearGradient
                colors={themeColors.gradients.balance}
                start={{ x: 0, y: 0 }}
                end={{ x: 1, y: 1 }}
                style={styles.balanceCardGradient}
              >
                <View style={styles.balanceTopGloss} />

                <View style={styles.balanceTop}>
                  <View style={styles.balanceIconWrapper}>
                    <Wallet size={16} color="#ECF39E" />
                  </View>
                  <Text style={styles.balanceLabel}>SALDO SIAP DITARIK</Text>
                  <ArrowUpRight size={16} color="#ECF39E" style={styles.arrowTopRight} />
                </View>

                <Text
                  style={styles.balanceValue}
                  numberOfLines={1}
                  adjustsFontSizeToFit
                >
                  {formatRupiah(financeSummary?.availableBalance ?? 0)}
                </Text>

                <View style={styles.balanceBottom}>
                  <Text style={styles.balanceSub}>{maskedBankSummary}</Text>
                </View>
              </LinearGradient>
            </View>
          </FadeInUp>

          {/* 4. Statistik: 2-Column Pure White KPI Cards */}
          <FadeInUp delay={160}>
            <View style={styles.kpiRow}>
              {/* Rekap Bulanan Aktual */}
              <View
                style={[
                  styles.kpiCardHalf,
                  {
                    backgroundColor: 'transparent',
                    borderColor: themeColors.cardBorder,
                  },
                ]}
              >
                <LinearGradient
                  colors={
                    isDark
                      ? ['rgba(22, 58, 38, 0.80)', 'rgba(14, 38, 25, 0.86)']
                      : ['rgba(255, 255, 255, 0.88)', 'rgba(236, 246, 239, 0.75)']
                  }
                  start={{ x: 0, y: 0 }}
                  end={{ x: 1, y: 1 }}
                  style={StyleSheet.absoluteFill}
                />
                <View
                  style={[
                    styles.cardTopSheen,
                    { backgroundColor: themeColors.cardSheen },
                  ]}
                />
                <View style={styles.kpiHeaderRow}>
                  <Text
                    style={[
                      styles.kpiMiniTitle,
                      { color: themeColors.textSecondary },
                    ]}
                    numberOfLines={1}
                    adjustsFontSizeToFit
                    minimumFontScale={0.8}
                  >
                    Penjualan Bulan Ini
                  </Text>
                  <View
                    style={[
                      styles.kpiMiniIcon,
                      {
                        backgroundColor: isDark
                          ? 'rgba(64, 145, 108, 0.35)'
                          : '#EAF5EE',
                        borderColor: isDark
                          ? 'rgba(209, 245, 232, 0.35)'
                          : '#C6E2D0',
                      },
                    ]}
                  >
                    <TrendingUp
                      size={15}
                      color={isDark ? '#D1F5E8' : '#2D6A4F'}
                    />
                  </View>
                </View>
                <Text
                  style={[
                    styles.kpiMainNumber,
                    { color: themeColors.text },
                  ]}
                  numberOfLines={1}
                  adjustsFontSizeToFit
                >
                  {formatRupiah(financeSummary?.monthlyRevenue ?? 0)}
                </Text>
                <View style={styles.trendRow}>
                  <Text
                    style={[
                      styles.trendSub,
                      { color: themeColors.textMuted },
                    ]}
                  >
                    {paidOrdersCount} transaksi lunas
                  </Text>
                </View>
              </View>

              {/* Produk Aktif */}
              <View
                style={[
                  styles.kpiCardHalf,
                  {
                    backgroundColor: 'transparent',
                    borderColor: themeColors.cardBorder,
                  },
                ]}
              >
                <LinearGradient
                  colors={
                    isDark
                      ? ['rgba(22, 58, 38, 0.80)', 'rgba(14, 38, 25, 0.86)']
                      : ['rgba(255, 255, 255, 0.88)', 'rgba(236, 246, 239, 0.75)']
                  }
                  start={{ x: 0, y: 0 }}
                  end={{ x: 1, y: 1 }}
                  style={StyleSheet.absoluteFill}
                />
                <View
                  style={[
                    styles.cardTopSheen,
                    { backgroundColor: themeColors.cardSheen },
                  ]}
                />
                <View style={styles.kpiHeaderRow}>
                  <Text
                    style={[
                      styles.kpiMiniTitle,
                      { color: themeColors.textSecondary },
                    ]}
                    numberOfLines={1}
                  >
                    Produk Aktif
                  </Text>
                  <View
                    style={[
                      styles.kpiMiniIcon,
                      {
                        backgroundColor: isDark
                          ? 'rgba(144, 169, 85, 0.35)'
                          : '#F4F9EB',
                        borderColor: isDark
                          ? 'rgba(236, 243, 158, 0.35)'
                          : '#DFECC6',
                      },
                    ]}
                  >
                    <Package
                      size={15}
                      color={isDark ? '#ECF39E' : '#40916C'}
                    />
                  </View>
                </View>
                <Text
                  style={[
                    styles.kpiMainNumber,
                    { color: themeColors.text },
                  ]}
                >
                  {activeProductsCount}
                </Text>
                <View style={styles.trendRow}>
                  <Text
                    style={[
                      styles.trendNeutral,
                      { color: themeColors.textSecondary },
                    ]}
                  >
                    {uniqueCategoryCount} Kategori Produk
                  </Text>
                </View>
              </View>
            </View>
          </FadeInUp>

          {/* 5. Menu Pengelolaan Toko (Hanya menu lanjutan di luar Bottom Navbar) */}
          <FadeInUp delay={200}>
            <View
              style={[
                styles.whiteCard,
                {
                  backgroundColor: themeColors.card,
                  borderColor: themeColors.cardBorder,
                },
              ]}
            >
              <BlurView
                intensity={Platform.OS === 'ios' ? 45 : 60}
                tint={isDark ? 'dark' : 'light'}
                style={StyleSheet.absoluteFill}
              />
              <View
                style={[
                  styles.cardTopSheen,
                  { backgroundColor: themeColors.cardSheen },
                ]}
              />
              <View style={styles.sectionHeaderCol}>
                <View style={styles.headerTitleLeft}>
                  <Text style={[styles.sectionTitle, { color: themeColors.text }]}>
                    MENU PENGELOLAAN TOKO
                  </Text>
                </View>
                <Text
                  style={[
                    styles.sectionSubtitle,
                    { color: themeColors.textSecondary },
                  ]}
                >
                  Akses cepat manajemen stok, promosi, analitik & nota
                </Text>
              </View>

              <View style={styles.quickMenuGrid}>
                {quickMenus.map((item) => {
                  const Icon = item.icon;
                  return (
                    <View key={item.name} style={styles.quickMenuItem}>
                      <PressableScale
                        onPress={() => navigation.navigate(item.screen)}
                        style={[
                          styles.quickMenuIcon,
                          {
                            backgroundColor: item.tileBg,
                            borderColor: item.tileBorder,
                          },
                        ]}
                      >
                        <Icon size={22} color={item.iconColor} />
                        {item.count ? (
                          <View style={styles.quickMenuBadge}>
                            <Text style={styles.quickMenuBadgeText}>{item.count}</Text>
                          </View>
                        ) : null}
                      </PressableScale>
                      <Text
                        style={[
                          styles.quickMenuLabel,
                          { color: themeColors.text },
                        ]}
                        numberOfLines={2}
                      >
                        {item.name}
                      </Text>
                    </View>
                  );
                })}
              </View>
            </View>
          </FadeInUp>

          {/* 7. Peringatan Stok Menipis: Predominantly White Card */}
          <FadeInUp delay={280}>
            <View
              style={[
                styles.whiteCard,
                {
                  backgroundColor: themeColors.card,
                  borderColor: themeColors.cardBorder,
                },
              ]}
            >
              <BlurView
                intensity={Platform.OS === 'ios' ? 45 : 60}
                tint={isDark ? 'dark' : 'light'}
                style={StyleSheet.absoluteFill}
              />
              <View
                style={[
                  styles.cardTopSheen,
                  { backgroundColor: themeColors.cardSheen },
                ]}
              />
              <View style={styles.sectionHeaderRow}>
                <View style={styles.headerWithIcon}>
                  <AlertTriangle size={18} color="#F59E0B" />
                  <Text style={[styles.sectionTitle, { color: themeColors.text }]}>
                    PERINGATAN STOK MENIPIS
                  </Text>
                </View>
                <View style={styles.stockAlertBadge}>
                  <Text style={styles.stockAlertBadgeText}>{lowStockCount} Produk</Text>
                </View>
              </View>

              {products
                .filter((p) => p.stock <= p.minStockAlert)
                .slice(0, 3)
                .map((item, index, arr) => (
                  <View
                    key={item.id}
                    style={[
                      styles.stockItemRow,
                      {
                        borderBottomColor: themeColors.borderSubtle,
                      },
                      index === arr.length - 1 && styles.itemRowNoBorder,
                    ]}
                  >
                    <Image
                      source={resolveProductImage(item.image, item.name)}
                      style={[
                        styles.stockItemImg,
                        {
                          borderColor: themeColors.borderSubtle,
                          backgroundColor: isDark ? 'rgba(255, 255, 255, 0.08)' : '#F8FAF8',
                        },
                      ]}
                      resizeMode="cover"
                    />
                    <View style={styles.stockItemText}>
                      <Text
                        style={[
                          styles.stockItemName,
                          { color: themeColors.text },
                        ]}
                        numberOfLines={1}
                      >
                        {item.name}
                      </Text>
                      <Text
                        style={[
                          styles.stockItemSub,
                          { color: themeColors.textSecondary },
                        ]}
                      >
                        {item.category} · Sisa:{' '}
                        <Text style={styles.stockAlertText}>
                          {item.stock} {item.unit}
                        </Text>
                      </Text>
                    </View>
                    <PressableScale
                      onPress={() => navigation.navigate('Inventory')}
                      style={[
                        styles.restockBtn,
                        {
                          backgroundColor: isDark
                            ? 'rgba(64, 145, 108, 0.35)'
                            : '#EAF5EE',
                          borderColor: isDark
                            ? 'rgba(209, 245, 232, 0.35)'
                            : '#C6E2D0',
                        },
                      ]}
                    >
                      <Text
                        style={[
                          styles.restockBtnText,
                          { color: isDark ? '#D1F5E8' : '#2D6A4F' },
                        ]}
                      >
                        Restock
                      </Text>
                    </PressableScale>
                  </View>
                ))}
            </View>
          </FadeInUp>

          {/* 8. Pesanan Terbaru Masuk: Predominantly White Card */}
          <FadeInUp delay={320}>
            <View
              style={[
                styles.whiteCard,
                {
                  backgroundColor: themeColors.card,
                  borderColor: themeColors.cardBorder,
                },
              ]}
            >
              <BlurView
                intensity={Platform.OS === 'ios' ? 45 : 60}
                tint={isDark ? 'dark' : 'light'}
                style={StyleSheet.absoluteFill}
              />
              <View
                style={[
                  styles.cardTopSheen,
                  { backgroundColor: themeColors.cardSheen },
                ]}
              />
              <View style={styles.sectionHeaderRow}>
                <View style={styles.headerTitleLeft}>
                  <Text style={[styles.sectionTitle, { color: themeColors.text }]}>
                    PESANAN TERBARU MASUK
                  </Text>
                </View>
                <PressableScale
                  onPress={() => navigation.navigate('Orders')}
                  style={styles.linkRow}
                >
                  <Text
                    style={[
                      styles.linkText,
                      { color: isDark ? '#D1F5E8' : '#2D6A4F' },
                    ]}
                  >
                    Lihat Semua
                  </Text>
                  <ChevronRight
                    size={14}
                    color={isDark ? '#D1F5E8' : '#2D6A4F'}
                  />
                </PressableScale>
              </View>

              {orders.slice(0, 3).map((order, index, arr) => (
                <PressableScale
                  key={order.id}
                  onPress={() => navigation.navigate('Orders')}
                  style={[
                    styles.recentOrderRow,
                    {
                      borderBottomColor: themeColors.borderSubtle,
                    },
                    index === arr.length - 1 && styles.itemRowNoBorder,
                  ]}
                >
                  <View style={styles.orderLeft}>
                    <Text
                      style={[
                        styles.orderNumber,
                        { color: themeColors.textMuted },
                      ]}
                    >
                      {order.orderNumber}
                    </Text>
                    <Text
                      style={[
                        styles.orderBuyer,
                        { color: themeColors.text },
                      ]}
                      numberOfLines={1}
                    >
                      {order.buyerName}
                    </Text>
                    <Text
                      style={[
                        styles.orderTotal,
                        { color: isDark ? '#ECF39E' : '#2D6A4F' },
                      ]}
                    >
                      {formatRupiah(order.totalAmount)}
                    </Text>
                  </View>
                  <View
                    style={[
                      styles.orderStatusBadge,
                      order.status === 'Selesai'
                        ? (isDark ? styles.statusSuccessDark : styles.statusSuccessLight)
                        : order.status === 'Diproses'
                          ? (isDark ? styles.statusBrandDark : styles.statusBrandLight)
                          : order.status === 'Dibatalkan'
                            ? (isDark ? styles.statusDangerDark : styles.statusDangerLight)
                            : (isDark ? styles.statusWarningDark : styles.statusWarningLight),
                    ]}
                  >
                    <Text
                      style={[
                        styles.orderStatusText,
                        order.status === 'Selesai'
                          ? (isDark ? styles.statusTextSuccessDark : styles.statusTextSuccessLight)
                          : order.status === 'Diproses'
                            ? (isDark ? styles.statusTextBrandDark : styles.statusTextBrandLight)
                            : order.status === 'Dibatalkan'
                              ? (isDark ? styles.statusTextDangerDark : styles.statusTextDangerLight)
                              : (isDark ? styles.statusTextWarningDark : styles.statusTextWarningLight),
                      ]}
                    >
                      {order.status}
                    </Text>
                  </View>
                </PressableScale>
              ))}
            </View>
          </FadeInUp>
        </ScrollView>
      </SafeAreaView>

      {/* Modal Notifikasi Toko Real-Time */}
      <Modal
        visible={isNotificationModalOpen}
        transparent
        animationType="slide"
        onRequestClose={() => setIsNotificationModalOpen(false)}
      >
        <View style={{ flex: 1, backgroundColor: 'rgba(11, 32, 20, 0.55)', justifyContent: 'flex-end' }}>
          <View
            style={{
              maxHeight: '82%',
              backgroundColor: isDark ? '#122E1E' : '#FFFFFF',
              borderTopLeftRadius: 24,
              borderTopRightRadius: 24,
              overflow: 'hidden',
            }}
          >
            <View
              style={{
                flexDirection: 'row',
                alignItems: 'center',
                justifyContent: 'space-between',
                paddingHorizontal: 18,
                paddingTop: 18,
                paddingBottom: 14,
                borderBottomWidth: 1,
                borderBottomColor: isDark ? 'rgba(209, 245, 232, 0.10)' : '#EDF2EE',
              }}
            >
              <View>
                <Text style={{ fontSize: 17, fontWeight: '800', color: isDark ? '#FFFFFF' : '#183326' }}>
                  Notifikasi Toko
                </Text>
                <Text style={{ fontSize: 12, color: isDark ? '#A7C4B5' : '#64746A' }}>
                  {notifUnreadCount > 0 ? `${notifUnreadCount} belum dibaca` : 'Semua notifikasi terbaca'}
                </Text>
              </View>
              <View style={{ flexDirection: 'row', alignItems: 'center', gap: 8 }}>
                {notifUnreadCount > 0 ? (
                  <TouchableOpacity
                    onPress={() => void markAllAsRead()}
                    style={{
                      flexDirection: 'row',
                      alignItems: 'center',
                      gap: 4,
                      paddingHorizontal: 10,
                      paddingVertical: 6,
                      borderRadius: 10,
                      backgroundColor: isDark ? 'rgba(209, 245, 232, 0.14)' : '#EAF5EE',
                    }}
                  >
                    <CheckCheck size={14} color={isDark ? '#D1F5E8' : '#2D6A4F'} />
                    <Text style={{ fontSize: 11, fontWeight: '700', color: isDark ? '#D1F5E8' : '#2D6A4F' }}>
                      Tandai Semua
                    </Text>
                  </TouchableOpacity>
                ) : null}
                <TouchableOpacity
                  onPress={() => setIsNotificationModalOpen(false)}
                  style={{
                    width: 32,
                    height: 32,
                    borderRadius: 16,
                    alignItems: 'center',
                    justifyContent: 'center',
                    backgroundColor: isDark ? 'rgba(255,255,255,0.1)' : '#F2F6F3',
                  }}
                >
                  <X size={18} color={isDark ? '#D1F5E8' : '#64746A'} />
                </TouchableOpacity>
              </View>
            </View>

            <ScrollView showsVerticalScrollIndicator={false} contentContainerStyle={{ paddingBottom: 24 }}>
              {notifications.length === 0 ? (
                <View style={{ paddingVertical: 40, paddingHorizontal: 18, alignItems: 'center' }}>
                  <Bell size={32} color={isDark ? '#64746A' : '#94A39B'} />
                  <Text style={{ marginTop: 8, fontSize: 13, color: isDark ? '#A7C4B5' : '#64746A' }}>
                    Belum ada notifikasi baru saat ini.
                  </Text>
                </View>
              ) : (
                notifications.map((n, index) => {
                  const iconBg =
                    n.type === 'chat'
                      ? isDark ? 'rgba(2, 132, 199, 0.20)' : '#E0F2FE'
                      : n.type === 'stock'
                      ? isDark ? 'rgba(217, 119, 6, 0.22)' : '#FEF3C7'
                      : n.type === 'review'
                      ? isDark ? 'rgba(219, 39, 119, 0.22)' : '#FCE7F3'
                      : isDark ? 'rgba(45, 106, 79, 0.28)' : '#EAF5EE';

                  return (
                    <View key={n.id}>
                      <TouchableOpacity
                        onPress={() => void handleOpenNotificationItem(n)}
                        activeOpacity={0.7}
                        style={{
                          paddingHorizontal: 18,
                          paddingVertical: 13,
                          backgroundColor: n.isRead
                            ? 'transparent'
                            : isDark
                            ? 'rgba(64, 145, 108, 0.14)'
                            : '#F3FAF5',
                          flexDirection: 'row',
                          gap: 12,
                          alignItems: 'center',
                        }}
                      >
                        <View
                          style={{
                            width: 44,
                            height: 44,
                            borderRadius: 22,
                            alignItems: 'center',
                            justifyContent: 'center',
                            backgroundColor: iconBg,
                          }}
                        >
                          {n.type === 'chat' ? (
                            <MessageCircle size={19} color={isDark ? '#7DD3FC' : '#0284C7'} />
                          ) : n.type === 'stock' ? (
                            <AlertTriangle size={19} color={isDark ? '#FCD34D' : '#D97706'} />
                          ) : n.type === 'review' ? (
                            <Star size={19} color={isDark ? '#F9A8D4' : '#DB2777'} />
                          ) : (
                            <Truck size={19} color={isDark ? '#A7F3D0' : '#2D6A4F'} />
                          )}
                        </View>
                        <View style={{ flex: 1 }}>
                          <View
                            style={{
                              flexDirection: 'row',
                              alignItems: 'center',
                              justifyContent: 'space-between',
                              gap: 8,
                            }}
                          >
                            <Text
                              numberOfLines={1}
                              style={{
                                flex: 1,
                                fontSize: 13.5,
                                fontWeight: n.isRead ? '600' : '800',
                                color: isDark ? '#FFFFFF' : '#183326',
                              }}
                            >
                              {n.title}
                            </Text>
                            <Text
                              style={{
                                fontSize: 11,
                                fontWeight: n.isRead ? '500' : '700',
                                color: n.isRead
                                  ? isDark ? '#8BA899' : '#8A9A90'
                                  : isDark ? '#6EE7B7' : '#2D6A4F',
                              }}
                            >
                              {formatNotifTime(n.createdAt)}
                            </Text>
                          </View>
                          <View
                            style={{
                              flexDirection: 'row',
                              alignItems: 'flex-end',
                              justifyContent: 'space-between',
                              gap: 10,
                              marginTop: 3,
                            }}
                          >
                            <Text
                              numberOfLines={2}
                              style={{
                                flex: 1,
                                fontSize: 12,
                                lineHeight: 17,
                                fontWeight: n.isRead ? '400' : '600',
                                color: n.isRead
                                  ? isDark ? '#A7C4B5' : '#64746A'
                                  : isDark ? '#E2F8ED' : '#2D4739',
                              }}
                            >
                              {n.message}
                            </Text>
                            {!n.isRead ? (
                              <View
                                style={{
                                  width: 9,
                                  height: 9,
                                  borderRadius: 4.5,
                                  backgroundColor: isDark ? '#34D399' : '#2D6A4F',
                                  marginBottom: 4,
                                }}
                              />
                            ) : null}
                          </View>
                        </View>
                      </TouchableOpacity>
                      {index < notifications.length - 1 ? (
                        <View
                          style={{
                            height: 1,
                            marginLeft: 74,
                            backgroundColor: isDark ? 'rgba(209, 245, 232, 0.08)' : '#EEF3EF',
                          }}
                        />
                      ) : null}
                    </View>
                  );
                })
              )}
            </ScrollView>
          </View>
        </View>
      </Modal>

      {/* Modal Ulasan Pembeli Real dari PostgreSQL */}
      <Modal
        visible={isReviewsModalOpen}
        transparent
        animationType="slide"
        onRequestClose={() => setIsReviewsModalOpen(false)}
      >
        <View style={{ flex: 1, backgroundColor: 'rgba(11, 32, 20, 0.55)', justifyContent: 'flex-end' }}>
          <View
            style={{
              maxHeight: '82%',
              backgroundColor: isDark ? '#122E1E' : '#FFFFFF',
              borderTopLeftRadius: 24,
              borderTopRightRadius: 24,
              padding: 18,
            }}
          >
            <View style={{ flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between', marginBottom: 12 }}>
              <View>
                <Text style={{ fontSize: 17, fontWeight: '800', color: isDark ? '#FFFFFF' : '#183326' }}>
                  Ulasan & Rating Pembeli
                </Text>
                <Text style={{ fontSize: 12, color: isDark ? '#A7C4B5' : '#64746A' }}>
                  {totalReviewCount > 0
                    ? `Rata-rata ${displayRating.toFixed(2)} ★ dari ${totalReviewCount} ulasan`
                    : 'Belum ada ulasan dari pembeli'}
                </Text>
              </View>
              <TouchableOpacity
                onPress={() => setIsReviewsModalOpen(false)}
                style={{
                  width: 32,
                  height: 32,
                  borderRadius: 16,
                  alignItems: 'center',
                  justifyContent: 'center',
                  backgroundColor: isDark ? 'rgba(255,255,255,0.1)' : '#F2F6F3',
                }}
              >
                <X size={18} color={isDark ? '#D1F5E8' : '#64746A'} />
              </TouchableOpacity>
            </View>

            <ScrollView showsVerticalScrollIndicator={false} contentContainerStyle={{ gap: 10, paddingBottom: 24 }}>
              {reviews.length === 0 ? (
                <View style={{ paddingVertical: 32, alignItems: 'center' }}>
                  <Star size={32} color={isDark ? '#64746A' : '#94A39B'} />
                  <Text style={{ marginTop: 8, fontSize: 13, color: isDark ? '#A7C4B5' : '#64746A' }}>
                    Belum ada ulasan produk yang masuk.
                  </Text>
                </View>
              ) : (
                reviews.map((rev) => {
                  const buyerAv = resolveAvatarUrl(rev.userAvatar);
                  return (
                    <View
                      key={rev.id}
                      style={{
                        padding: 12,
                        borderRadius: 14,
                        borderWidth: 1,
                        borderColor: isDark ? 'rgba(209, 245, 232, 0.14)' : '#E5EDE7',
                        backgroundColor: isDark ? 'rgba(255,255,255,0.04)' : '#FAFBF9',
                        gap: 6,
                      }}
                    >
                      <View style={{ flexDirection: 'row', alignItems: 'center', gap: 8 }}>
                        {buyerAv ? (
                          <Image source={{ uri: buyerAv }} style={{ width: 28, height: 28, borderRadius: 14 }} />
                        ) : (
                          <View
                            style={{
                              width: 28,
                              height: 28,
                              borderRadius: 14,
                              backgroundColor: '#EAF5EE',
                              alignItems: 'center',
                              justifyContent: 'center',
                            }}
                          >
                            <Text style={{ fontSize: 12, fontWeight: '800', color: '#2D6A4F' }}>
                              {(rev.userName || 'P').charAt(0).toUpperCase()}
                            </Text>
                          </View>
                        )}
                        <View style={{ flex: 1 }}>
                          <Text style={{ fontSize: 12.5, fontWeight: '700', color: isDark ? '#FFFFFF' : '#183326' }}>
                            {rev.userName}
                          </Text>
                          <Text style={{ fontSize: 11, color: isDark ? '#A7C4B5' : '#64746A' }}>
                            {rev.productName}{rev.variant ? ` • ${rev.variant}` : ''}
                          </Text>
                        </View>
                        <View style={{ flexDirection: 'row', alignItems: 'center', gap: 2 }}>
                          <Star size={12} color="#F59E0B" fill="#F59E0B" />
                          <Text style={{ fontSize: 12, fontWeight: '800', color: '#D97706' }}>
                            {rev.rating}
                          </Text>
                        </View>
                      </View>
                      <Text style={{ fontSize: 12, color: isDark ? '#E2F3EA' : '#334155', lineHeight: 17 }}>
                        {rev.comment}
                      </Text>
                      {rev.photoPaths && rev.photoPaths.length > 0 ? (
                        <ScrollView horizontal showsHorizontalScrollIndicator={false} contentContainerStyle={{ gap: 8, marginTop: 4 }}>
                          {rev.photoPaths.map((p, idx) => (
                            <Image
                              key={idx}
                              source={resolveProductImage(p)}
                              style={{ width: 56, height: 56, borderRadius: 8 }}
                            />
                          ))}
                        </ScrollView>
                      ) : null}
                    </View>
                  );
                })
              )}
            </ScrollView>
          </View>
        </View>
      </Modal>
    </View>
  );
}

const styles = StyleSheet.create({
  container: {
    flex: 1,
  },
  safeArea: {
    flex: 1,
  },
  content: {
    padding: 16,
    gap: 15,
  },
  // Ambient Soft Mint Orbs
  decorativeOrbTopRight: {
    position: 'absolute',
    top: -80,
    right: -100,
    width: 320,
    height: 320,
    borderRadius: 160,
    overflow: 'hidden',
    borderWidth: 1,
  },
  decorativeOrbMiddleLeft: {
    position: 'absolute',
    top: 320,
    left: -90,
    width: 260,
    height: 260,
    borderRadius: 130,
    overflow: 'hidden',
  },
  decorativeOrbBottomRight: {
    position: 'absolute',
    bottom: 120,
    right: -80,
    width: 300,
    height: 300,
    borderRadius: 150,
    overflow: 'hidden',
  },
  orbFill: {
    ...StyleSheet.absoluteFill,
  },
  // Universal Milky Frosted Glass Card
  whiteCard: {
    borderRadius: 24,
    borderWidth: 1.2,
    padding: 16,
    overflow: 'hidden',
    shadowColor: '#2D6A4F',
    shadowOffset: { width: 0, height: 4 },
    shadowOpacity: 0.07,
    shadowRadius: 14,
    position: 'relative',
  },
  cardTopSheen: {
    position: 'absolute',
    top: 0,
    left: 0,
    right: 0,
    height: 1.5,
  },
  // 1. Profile Hero Card (Soft Mint / Milky Glass Card)
  profileHeroCard: {
    borderRadius: 24,
    borderWidth: 1.2,
    padding: 16,
    overflow: 'hidden',
    shadowColor: '#2D6A4F',
    shadowOffset: { width: 0, height: 5 },
    shadowOpacity: 0.08,
    shadowRadius: 16,
    position: 'relative',
  },
  headerTopBar: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    marginBottom: 12,
  },
  headerActionRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 7,
    flexShrink: 0,
  },
  actionCircleBtn: {
    width: 34,
    height: 34,
    borderRadius: 17,
    borderWidth: 1,
    alignItems: 'center',
    justifyContent: 'center',
    position: 'relative',
  },
  bellDot: {
    position: 'absolute',
    top: 5,
    right: 6,
    width: 7,
    height: 7,
    borderRadius: 3.5,
    backgroundColor: '#EF4444',
    borderWidth: 1.2,
    borderColor: '#FFFFFF',
  },
  chatBadgeDot: {
    position: 'absolute',
    top: 5,
    right: 6,
    width: 8,
    height: 8,
    borderRadius: 4,
    backgroundColor: '#10B981',
    borderWidth: 1.2,
    borderColor: '#FFFFFF',
  },
  profileHeroTop: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 12,
  },
  profileHeroMain: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 12,
  },
  avatarTouchable: {
    position: 'relative',
  },
  avatar: {
    width: 52,
    height: 52,
    borderRadius: 26,
    borderWidth: 2,
  },
  onlineBadge: {
    position: 'absolute',
    bottom: 1,
    right: 1,
    width: 12,
    height: 12,
    borderRadius: 6,
    backgroundColor: '#32CD32',
    borderWidth: 2,
    borderColor: '#FFFFFF',
  },
  profileTextCol: {
    flex: 1,
    minWidth: 0,
  },
  ownerGreeting: {
    fontSize: 16,
    fontWeight: '700',
    fontFamily: typography.fontFamily.bold,
    letterSpacing: -0.2,
    marginBottom: 2,
  },
  verifiedPill: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 4,
    paddingHorizontal: 8,
    paddingVertical: 3,
    borderRadius: 12,
    borderWidth: 1,
    flexShrink: 0,
  },
  verifiedPillText: {
    fontSize: 9.5,
    fontWeight: '800',
    fontFamily: typography.fontFamily.bold,
    letterSpacing: 0.4,
  },
  storeNameText: {
    fontSize: 13,
    fontWeight: '600',
    fontFamily: typography.fontFamily.semibold,
    marginBottom: 3,
  },
  metaRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 5,
  },
  locationPill: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 3,
    flexShrink: 1,
    minWidth: 0,
  },
  locationText: {
    fontSize: 11.5,
    fontFamily: typography.fontFamily.regular,
    flexShrink: 1,
  },
  dotDivider: {
    fontSize: 11,
  },
  ratingText: {
    fontSize: 11.5,
    fontFamily: typography.fontFamily.medium,
    color: '#D97706',
    flexShrink: 0,
  },
  // Section Headers
  sectionHeaderRow: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
    marginBottom: 14,
  },
  sectionHeaderCol: {
    marginBottom: 14,
  },
  headerTitleLeft: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 8,
  },
  headerWithIcon: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 7,
  },
  headerGreenDot: {
    width: 6,
    height: 6,
    borderRadius: 3,
    backgroundColor: '#32CD32',
  },
  sectionTitle: {
    fontSize: 12.5,
    fontWeight: '700',
    fontFamily: typography.fontFamily.bold,
    letterSpacing: 0.5,
  },
  sectionSubtitle: {
    fontSize: 11.5,
    fontFamily: typography.fontFamily.regular,
    marginTop: 3,
    paddingLeft: 14,
  },
  linkRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 3,
  },
  linkText: {
    fontSize: 12,
    fontWeight: '600',
    fontFamily: typography.fontFamily.semibold,
  },
  // 2. Order Fulfillment Pipeline (Soft Pastel Icon Boxes)
  pipelineGrid: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
  },
  pipelineCol: {
    alignItems: 'center',
    flex: 1,
    minWidth: 0,
    paddingHorizontal: 2,
  },
  pipelineIconBox: {
    width: 48,
    height: 48,
    borderRadius: 16,
    alignItems: 'center',
    justifyContent: 'center',
    marginBottom: 6,
    position: 'relative',
    borderWidth: 1,
  },
  pipelineIconMintDark: {
    backgroundColor: 'rgba(64, 145, 108, 0.35)',
    borderColor: 'rgba(209, 245, 232, 0.35)',
  },
  pipelineIconMintLight: {
    backgroundColor: '#EAF5EE',
    borderColor: '#C6E2D0',
  },
  pipelineIconAmberDark: {
    backgroundColor: 'rgba(245, 158, 11, 0.25)',
    borderColor: 'rgba(245, 158, 11, 0.38)',
  },
  pipelineIconAmberLight: {
    backgroundColor: '#FEF9E7',
    borderColor: '#FDE68A',
  },
  pipelineIconRoseDark: {
    backgroundColor: 'rgba(239, 68, 68, 0.25)',
    borderColor: 'rgba(239, 68, 68, 0.38)',
  },
  pipelineIconRoseLight: {
    backgroundColor: '#FEF2F2',
    borderColor: '#FECDD3',
  },
  pipelineIconBlueDark: {
    backgroundColor: 'rgba(59, 130, 246, 0.25)',
    borderColor: 'rgba(59, 130, 246, 0.38)',
  },
  pipelineIconBlueLight: {
    backgroundColor: '#F0F7FF',
    borderColor: '#BAE6FD',
  },
  badgeIndicator: {
    position: 'absolute',
    top: -4,
    right: -4,
    backgroundColor: '#EF4444',
    borderRadius: 10,
    minWidth: 18,
    height: 18,
    alignItems: 'center',
    justifyContent: 'center',
    paddingHorizontal: 4,
    borderWidth: 1.5,
    borderColor: '#FFFFFF',
  },
  badgeIndicatorText: {
    fontSize: 9.5,
    fontWeight: '800',
    fontFamily: typography.fontFamily.bold,
    color: '#FFFFFF',
  },
  pipelineCount: {
    fontSize: 16,
    fontWeight: '700',
    fontFamily: typography.fontFamily.bold,
    marginBottom: 2,
  },
  pipelineLabel: {
    fontSize: 11,
    fontFamily: typography.fontFamily.medium,
    textAlign: 'center',
  },
  // 3. Saldo Centerpiece Card (Premium Green Gradient)
  balanceCardWrapper: {
    borderRadius: 22,
    borderWidth: 1.5,
    borderColor: 'rgba(209, 245, 232, 0.45)',
    overflow: 'hidden',
    shadowColor: '#183326',
    shadowOffset: { width: 0, height: 6 },
    shadowOpacity: 0.18,
    shadowRadius: 14,
    elevation: 6,
  },
  balanceCardGradient: {
    padding: 18,
    position: 'relative',
  },
  balanceTopGloss: {
    position: 'absolute',
    top: 0,
    left: 0,
    right: 0,
    height: '38%',
    backgroundColor: 'rgba(255, 255, 255, 0.12)',
  },
  balanceTop: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 7,
    marginBottom: 8,
  },
  balanceIconWrapper: {
    width: 26,
    height: 26,
    borderRadius: 13,
    backgroundColor: 'rgba(255, 255, 255, 0.2)',
    borderWidth: 1,
    borderColor: 'rgba(255, 255, 255, 0.35)',
    alignItems: 'center',
    justifyContent: 'center',
  },
  balanceLabel: {
    fontSize: 11.5,
    fontWeight: '700',
    fontFamily: typography.fontFamily.bold,
    color: '#D1F5E8',
    letterSpacing: 0.7,
  },
  arrowTopRight: {
    marginLeft: 'auto',
  },
  balanceValue: {
    fontSize: 27,
    fontWeight: '800',
    fontFamily: typography.fontFamily.bold,
    color: '#FFFFFF',
    letterSpacing: -0.5,
    marginBottom: 12,
  },
  balanceBottom: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
  },
  balanceSub: {
    fontSize: 12,
    fontFamily: typography.fontFamily.regular,
    color: '#D2E5D8',
  },
  withdrawButton: {
    backgroundColor: '#ECF39E',
    paddingHorizontal: 16,
    paddingVertical: 7,
    borderRadius: 20,
    shadowColor: '#000000',
    shadowOffset: { width: 0, height: 2 },
    shadowOpacity: 0.15,
    shadowRadius: 4,
    elevation: 2,
  },
  withdrawBtnText: {
    fontSize: 12.5,
    fontWeight: '700',
    fontFamily: typography.fontFamily.bold,
    color: '#0B2E20',
  },
  // 4. Statistik 2-Column KPI (Pure White Cards)
  kpiRow: {
    flexDirection: 'row',
    gap: 12,
  },
  kpiCardHalf: {
    flex: 1,
    borderRadius: 22,
    borderWidth: 1.2,
    padding: 12,
    position: 'relative',
    overflow: 'hidden',
    shadowColor: '#2D6A4F',
    shadowOffset: { width: 0, height: 3 },
    shadowOpacity: 0.06,
    shadowRadius: 12,
  },
  kpiHeaderRow: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
    marginBottom: 8,
    gap: 6,
  },
  kpiMiniTitle: {
    fontSize: 11,
    fontWeight: '600',
    fontFamily: typography.fontFamily.semibold,
    flex: 1,
    flexShrink: 1,
    minWidth: 0,
  },
  kpiMiniIcon: {
    width: 26,
    height: 26,
    borderRadius: 13,
    borderWidth: 1,
    alignItems: 'center',
    justifyContent: 'center',
    flexShrink: 0,
  },
  kpiMainNumber: {
    fontSize: 19,
    fontWeight: '800',
    fontFamily: typography.fontFamily.bold,
    letterSpacing: -0.3,
    marginBottom: 6,
  },
  trendRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 5,
  },
  trendCapsule: {
    borderWidth: 1,
    borderRadius: 10,
    paddingHorizontal: 6,
    paddingVertical: 1.5,
  },
  trendGreen: {
    fontSize: 10.5,
    fontWeight: '700',
    fontFamily: typography.fontFamily.bold,
  },
  trendSub: {
    fontSize: 10.5,
    fontFamily: typography.fontFamily.regular,
  },
  trendNeutral: {
    fontSize: 11,
    fontFamily: typography.fontFamily.regular,
  },
  // 5. Menu Pengelolaan Toko (White Panel with Soft Pastel Tiles)
  quickMenuGrid: {
    flexDirection: 'row',
    flexWrap: 'wrap',
    gap: 10,
    justifyContent: 'space-between',
  },
  quickMenuItem: {
    width: '47%',
    alignItems: 'center',
    marginBottom: 8,
  },
  quickMenuIcon: {
    width: 52,
    height: 52,
    borderRadius: 18,
    alignItems: 'center',
    justifyContent: 'center',
    marginBottom: 6,
    position: 'relative',
    borderWidth: 1.2,
    shadowColor: '#183326',
    shadowOffset: { width: 0, height: 2 },
    shadowOpacity: 0.06,
    shadowRadius: 5,
    elevation: 1,
  },
  quickMenuBadge: {
    position: 'absolute',
    top: -4,
    right: -4,
    backgroundColor: '#EF4444',
    borderRadius: 10,
    minWidth: 17,
    height: 17,
    alignItems: 'center',
    justifyContent: 'center',
    paddingHorizontal: 3,
    borderWidth: 1.5,
    borderColor: '#FFFFFF',
  },
  quickMenuBadgeText: {
    fontSize: 9,
    fontWeight: '800',
    fontFamily: typography.fontFamily.bold,
    color: '#FFFFFF',
  },
  quickMenuLabel: {
    fontSize: 11,
    fontWeight: '600',
    fontFamily: typography.fontFamily.medium,
    textAlign: 'center',
    lineHeight: 14,
  },
  // 6. Tips Musim Tanam (Predominantly White Card)
  recommendationBanner: {
    borderRadius: 22,
    borderWidth: 1.5,
    padding: 16,
    position: 'relative',
    overflow: 'hidden',
    shadowColor: '#183326',
    shadowOffset: { width: 0, height: 4 },
    shadowOpacity: 0.05,
    shadowRadius: 12,
    elevation: 3,
  },
  recommendationClose: {
    position: 'absolute',
    top: 14,
    right: 14,
    width: 26,
    height: 26,
    borderRadius: 13,
    alignItems: 'center',
    justifyContent: 'center',
    zIndex: 2,
  },
  recommendationHeader: {
    flexDirection: 'row',
    alignItems: 'center',
    marginBottom: 8,
  },
  recommendationBadge: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 4,
    paddingHorizontal: 8,
    paddingVertical: 3,
    borderRadius: 12,
    borderWidth: 1,
  },
  recommendationBadgeText: {
    fontSize: 9.5,
    fontWeight: '800',
    fontFamily: typography.fontFamily.bold,
    letterSpacing: 0.4,
  },
  recommendationTitle: {
    fontSize: 15,
    fontWeight: '700',
    fontFamily: typography.fontFamily.bold,
    marginBottom: 6,
    lineHeight: 21,
    paddingRight: 24,
  },
  recommendationDesc: {
    fontSize: 12,
    fontFamily: typography.fontFamily.regular,
    lineHeight: 18,
    marginBottom: 14,
  },
  recommendationButton: {
    backgroundColor: '#2D6A4F',
    borderRadius: 16,
    borderWidth: 1,
    borderColor: 'rgba(209, 245, 232, 0.4)',
    paddingVertical: 10,
    alignItems: 'center',
    justifyContent: 'center',
  },
  recommendationBtnText: {
    fontSize: 12.5,
    fontWeight: '700',
    fontFamily: typography.fontFamily.bold,
    color: '#FFFFFF',
  },
  // 7. Peringatan Stok Menipis (Predominantly White Card)
  stockAlertBadge: {
    backgroundColor: '#FEF3C7',
    borderWidth: 1,
    borderColor: '#FDE68A',
    borderRadius: 12,
    paddingHorizontal: 8,
    paddingVertical: 3,
  },
  stockAlertBadgeText: {
    fontSize: 10.5,
    fontWeight: '700',
    fontFamily: typography.fontFamily.bold,
    color: '#B45309',
  },
  stockItemRow: {
    flexDirection: 'row',
    alignItems: 'center',
    paddingVertical: 10,
    borderBottomWidth: 1,
    gap: 12,
  },
  itemRowNoBorder: {
    borderBottomWidth: 0,
    paddingBottom: 0,
  },
  stockItemImg: {
    width: 48,
    height: 48,
    borderRadius: 14,
    borderWidth: 1,
  },
  stockItemText: {
    flex: 1,
  },
  stockItemName: {
    fontSize: 13,
    fontWeight: '600',
    fontFamily: typography.fontFamily.semibold,
    marginBottom: 3,
  },
  stockItemSub: {
    fontSize: 11.5,
    fontFamily: typography.fontFamily.regular,
  },
  stockAlertText: {
    fontWeight: '700',
    fontFamily: typography.fontFamily.bold,
    color: '#D97706',
  },
  restockBtn: {
    borderWidth: 1,
    paddingHorizontal: 12,
    paddingVertical: 6,
    borderRadius: 14,
  },
  restockBtnText: {
    fontSize: 11.5,
    fontWeight: '700',
    fontFamily: typography.fontFamily.bold,
  },
  // 8. Pesanan Terbaru (Predominantly White Card)
  recentOrderRow: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
    paddingVertical: 10,
    borderBottomWidth: 1,
    gap: 10,
  },
  orderLeft: {
    flex: 1,
    minWidth: 0,
    gap: 2,
  },
  orderNumber: {
    fontSize: 11,
    fontFamily: typography.fontFamily.medium,
  },
  orderBuyer: {
    fontSize: 13,
    fontWeight: '600',
    fontFamily: typography.fontFamily.semibold,
  },
  orderTotal: {
    fontSize: 13.5,
    fontWeight: '700',
    fontFamily: typography.fontFamily.bold,
  },
  orderStatusBadge: {
    paddingHorizontal: 9,
    paddingVertical: 3.5,
    borderRadius: 12,
    borderWidth: 1,
    flexShrink: 0,
  },
  orderStatusText: {
    fontSize: 10.5,
    fontWeight: '700',
    fontFamily: typography.fontFamily.bold,
  },
  // Status badge styles: Light (Pastel) & Dark variants
  statusSuccessLight: {
    backgroundColor: '#EAF5EE',
    borderColor: '#C6E2D0',
  },
  statusTextSuccessLight: {
    color: '#1E432E',
  },
  statusSuccessDark: {
    backgroundColor: 'rgba(16, 185, 129, 0.22)',
    borderColor: 'rgba(16, 185, 129, 0.38)',
  },
  statusTextSuccessDark: {
    color: '#10B981',
  },
  statusBrandLight: {
    backgroundColor: '#E0F2FE',
    borderColor: '#BAE6FD',
  },
  statusTextBrandLight: {
    color: '#0369A1',
  },
  statusBrandDark: {
    backgroundColor: 'rgba(64, 145, 108, 0.25)',
    borderColor: 'rgba(64, 145, 108, 0.38)',
  },
  statusTextBrandDark: {
    color: '#40916C',
  },
  statusDangerLight: {
    backgroundColor: '#FEE2E2',
    borderColor: '#FECACA',
  },
  statusTextDangerLight: {
    color: '#B91C1C',
  },
  statusDangerDark: {
    backgroundColor: 'rgba(239, 68, 68, 0.22)',
    borderColor: 'rgba(239, 68, 68, 0.38)',
  },
  statusTextDangerDark: {
    color: '#EF4444',
  },
  statusWarningLight: {
    backgroundColor: '#FEF3C7',
    borderColor: '#FDE68A',
  },
  statusTextWarningLight: {
    color: '#B45309',
  },
  statusWarningDark: {
    backgroundColor: 'rgba(245, 158, 11, 0.22)',
    borderColor: 'rgba(245, 158, 11, 0.38)',
  },
  statusTextWarningDark: {
    color: '#D97706',
  },
});