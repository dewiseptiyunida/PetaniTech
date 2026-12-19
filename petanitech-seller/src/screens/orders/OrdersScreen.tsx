import React, { useEffect, useState, useMemo } from 'react';
import {
  StyleSheet,
  Text,
  TouchableOpacity,
  View,
  ScrollView,
  Image,
  Modal,
  KeyboardAvoidingView,
  Platform,
  RefreshControl,
  ActivityIndicator,
  Alert,
} from 'react-native';
import { SafeAreaView, useSafeAreaInsets } from 'react-native-safe-area-context';
import { LinearGradient } from 'expo-linear-gradient';
import { useOrderStore } from '@/store/useOrderStore';
import { OrderFilterTab, Order, OrderStatus } from '@/types';
import { OrderCard } from '@/components/cards/OrderCard';
import { Button } from '@/components/common/Button';
import { Badge } from '@/components/common/Badge';
import { FilterChip, FilterChipGroup } from '@/components/common/FilterChip';
import { EmptyState } from '@/components/common/EmptyState';
import { LoadingState } from '@/components/common/LoadingState';
import { ConfirmationModal } from '@/components/common/ConfirmationModal';
import { SearchInput } from '@/components/forms/SearchInput';
import { Input } from '@/components/forms/Input';
import { FadeInUp, PressableScale } from '@/components/common/Motion';
import { formatRupiah, formatDate } from '@/utils/formatters';
import { resolveProductImage } from '@/utils/productImage';
import { resolveAvatarUrl } from '@/utils/avatar';
import { typography } from '@/theme/typography';
import { useTheme } from '@/theme/ThemeContext';
import { useSellerNavigation, useBottomTabSpace } from '@/navigation/hooks';
import {
  formatInvoiceNumber,
  invoiceService,
} from '@/services/invoiceService';
import { useInvoiceStore } from '@/store/useInvoiceStore';
import { useChatStore } from '@/store/useChatStore';
import { useToastStore } from '@/store/useToastStore';
import { InvoiceDetailModal } from '@/components/invoices/InvoiceDetailModal';
import { PrintSizeSelectModal } from '@/components/invoices/PrintSizeSelectModal';
import { Invoice, InvoicePaperSize } from '@/types/invoice';
import {
  Truck,
  Phone,
  MapPin,
  Clock,
  CheckCircle2,
  X,
  Receipt,
  User,
  CreditCard,
  FileText,
  Copy,
  RotateCw,
  Package,
  MessageCircle,
  Printer,
  Eye,
} from 'lucide-react-native';

const TABS: { key: OrderFilterTab; label: string }[] = [
  { key: 'all', label: 'Semua' },
  { key: 'unpaid', label: 'Menunggu Bayar' },
  { key: 'processing', label: 'Diproses' },
  { key: 'shipped', label: 'Dikirim' },
  { key: 'completed', label: 'Selesai' },
  { key: 'cancelled', label: 'Dibatalkan' },
];

export function OrdersScreen() {
  const navigation = useSellerNavigation();
  const { colors: themeColors, isDark } = useTheme();
  const insets = useSafeAreaInsets();
  const bottomSpace = useBottomTabSpace(28);

  const {
    orders,
    isLoading,
    activeTab,
    searchQuery,
    fetchOrders,
    setActiveTab,
    setSearchQuery,
    shipOrder,
    completeOrder,
    cancelOrder,
    syncPaymentStatus,
  } = useOrderStore();

  const [selectedOrderForShip, setSelectedOrderForShip] = useState<Order | null>(null);
  const [trackingNumberInput, setTrackingNumberInput] = useState('');
  const [isShipping, setIsShipping] = useState(false);

  const [selectedOrderReceipt, setSelectedOrderReceipt] = useState<Order | null>(null);
  const [returnToReceiptOrder, setReturnToReceiptOrder] = useState<Order | null>(null);
  const [activeOrderInvoice, setActiveOrderInvoice] = useState<Invoice | null>(null);
  const [printTargetInvoice, setPrintTargetInvoice] = useState<Invoice | null>(null);
  const [isPreparingInvoice, setIsPreparingInvoice] = useState(false);

  // Cancel order confirmation modal state
  const [cancelTargetOrder, setCancelTargetOrder] = useState<Order | null>(null);
  const [isCancelling, setIsCancelling] = useState(false);
  const [isRefreshing, setIsRefreshing] = useState(false);
  const [isSyncingPaymentId, setIsSyncingPaymentId] = useState<string | null>(null);

  useEffect(() => {
    fetchOrders();
  }, [fetchOrders]);

  const handleRefresh = async () => {
    setIsRefreshing(true);
    try {
      await fetchOrders();
    } finally {
      setIsRefreshing(false);
    }
  };

  // Dynamic counts for each filter tab
  const unpaidCount = useMemo(
    () => orders.filter((o) => o.status === 'Menunggu Pembayaran').length,
    [orders]
  );
  const processingCount = useMemo(
    () => orders.filter((o) => o.status === 'Diproses').length,
    [orders]
  );
  const shippedCount = useMemo(
    () => orders.filter((o) => o.status === 'Dikirim').length,
    [orders]
  );
  const completedCount = useMemo(
    () => orders.filter((o) => o.status === 'Selesai').length,
    [orders]
  );
  const cancelledCount = useMemo(
    () => orders.filter((o) => o.status === 'Dibatalkan').length,
    [orders]
  );

  const getTabCount = (key: OrderFilterTab): number | undefined => {
    switch (key) {
      case 'all':
        return orders.length;
      case 'unpaid':
        return unpaidCount;
      case 'processing':
        return processingCount;
      case 'shipped':
        return shippedCount;
      case 'completed':
        return completedCount;
      case 'cancelled':
        return cancelledCount;
      default:
        return undefined;
    }
  };

  const getStatusBadgeVariant = (
    status: OrderStatus
  ): 'brand' | 'success' | 'warning' | 'danger' | 'info' | 'neutral' => {
    switch (status) {
      case 'Menunggu Pembayaran':
        return 'warning';
      case 'Diproses':
        return 'info';
      case 'Dikirim':
        return 'brand';
      case 'Selesai':
        return 'success';
      case 'Dibatalkan':
        return 'danger';
      default:
        return 'neutral';
    }
  };

  const handleShipSubmit = async () => {
    if (!selectedOrderForShip || !trackingNumberInput.trim()) return;
    setIsShipping(true);
    try {
      await shipOrder(selectedOrderForShip.id, trackingNumberInput.trim());
      if (selectedOrderReceipt?.id === selectedOrderForShip.id) {
        setSelectedOrderReceipt({
          ...selectedOrderReceipt,
          status: 'Dikirim',
          trackingNumber: trackingNumberInput.trim(),
        });
      }
      setSelectedOrderForShip(null);
      setTrackingNumberInput('');
    } finally {
      setIsShipping(false);
    }
  };

  const handleConfirmCancel = async () => {
    if (!cancelTargetOrder) return;
    setIsCancelling(true);
    try {
      await cancelOrder(cancelTargetOrder.id, 'Dibatalkan oleh penjual');
      if (selectedOrderReceipt?.id === cancelTargetOrder.id) {
        setSelectedOrderReceipt(null);
      }
      setCancelTargetOrder(null);
    } finally {
      setIsCancelling(false);
    }
  };

  const showPaymentNotice = (
    title: string,
    message: string,
    variant: 'success' | 'info' | 'warning' | 'error'
  ) => {
    useToastStore.getState().addToast({ title, message, variant });
    if (Platform.OS !== 'web') {
      Alert.alert(title, message);
    }
  };

  const isNonCodUnpaidOrder = (order: Order): boolean => {
    const pm = (order.paymentMethod || '').toLowerCase();
    const isCod = pm.includes('cod') || pm.includes('bayar di tempat');
    if (isCod) return false;
    if (order.status === 'Dibatalkan' || order.status === 'Selesai') return false;
    if ((order.paymentStatus || '').toLowerCase() === 'lunas') return false;
    return true;
  };

  const handleSyncPayment = async (order: Order) => {
    if (isSyncingPaymentId) return;
    setIsSyncingPaymentId(order.id);
    try {
      const res = await syncPaymentStatus(order.orderNumber || order.id);
      if (res.order && selectedOrderReceipt?.id === order.id) {
        setSelectedOrderReceipt(res.order);
      }
      const statusLabel = res.paymentStatus || res.orderStatus;
      if (!res.sync) {
        showPaymentNotice(
          'Status Pembayaran (Lokal)',
          `${order.orderNumber}: ${res.orderStatus} • ${statusLabel}. ${res.message}`,
          'warning'
        );
        return;
      }

      const isPaid =
        statusLabel.toLowerCase() === 'lunas' ||
        res.transactionStatus === 'settlement' ||
        res.transactionStatus === 'capture';
      const isCancelled =
        res.orderStatus === 'Dibatalkan' ||
        ['expire', 'cancel', 'deny'].includes(res.transactionStatus);

      showPaymentNotice(
        isPaid
          ? 'Pembayaran Diterima (Lunas)'
          : isCancelled
          ? 'Pembayaran Kedaluwarsa / Dibatalkan'
          : 'Status Pembayaran Diperiksa',
        `Pesanan ${order.orderNumber}: ${res.orderStatus} (${statusLabel})${
          res.transactionStatus ? ` • Midtrans: ${res.transactionStatus.toUpperCase()}` : ''
        }`,
        isPaid ? 'success' : isCancelled ? 'warning' : 'info'
      );
    } catch (err) {
      showPaymentNotice(
        'Gagal Sinkronisasi Midtrans',
        err instanceof Error
          ? err.message
          : 'Tidak dapat memeriksa status pembayaran ke Midtrans saat ini.',
        'error'
      );
    } finally {
      setIsSyncingPaymentId(null);
    }
  };

  const handleOpenOrderInvoice = async (order: Order, openPrintDirectly = false) => {
    if (isPreparingInvoice) return;
    setIsPreparingInvoice(true);
    try {
      const inv = await invoiceService.getOrCreateInvoiceForOrder(order);
      setReturnToReceiptOrder(order);
      setSelectedOrderReceipt(null);
      if (openPrintDirectly) {
        setPrintTargetInvoice(inv);
      } else {
        setActiveOrderInvoice(inv);
      }
    } catch (err) {
      showPaymentNotice(
        'Gagal Membuka Nota',
        err instanceof Error ? err.message : 'Tidak dapat menyiapkan nota pesanan.',
        'error'
      );
    } finally {
      setIsPreparingInvoice(false);
    }
  };

  const handleExecutePrint = async (size: InvoicePaperSize) => {
    if (!printTargetInvoice) return;
    const inv = printTargetInvoice;
    setPrintTargetInvoice(null);
    await useInvoiceStore.getState().printInvoice(inv, size);
    if (returnToReceiptOrder && !activeOrderInvoice) {
      setSelectedOrderReceipt(returnToReceiptOrder);
      setReturnToReceiptOrder(null);
    }
  };

  const handleChatWithBuyer = async (buyerName: string) => {
    setSelectedOrderReceipt(null);
    try {
      const room = await useChatStore.getState().openRoomWithBuyer(buyerName);
      navigation.navigate('ChatRoom', {
        roomId: room.id,
        buyerName,
      });
    } catch (e) {
      // Fallback with temporary id if needed
      navigation.navigate('ChatRoom', {
        roomId: `temp-${Date.now()}`,
        buyerName,
      });
    }
  };

  return (
    <SafeAreaView
      style={[styles.safeArea, { backgroundColor: isDark ? themeColors.background : '#FAF9F6' }]}
      edges={['top']}
    >
      {/* 1. Subtle Botanical Canvas Gradient */}
      <LinearGradient
        colors={themeColors.gradients.main}
        locations={[0, 0.22, 0.55, 1]}
        start={{ x: 0.5, y: 0 }}
        end={{ x: 0.5, y: 1 }}
        style={StyleSheet.absoluteFill}
      />

      {/* 2. Screen Header — Compact Premium Organic Header */}
      <FadeInUp delay={0}>
        <View
          style={[
            styles.bubbleHeroHeader,
            {
              backgroundColor: isDark ? 'rgba(20, 52, 35, 0.95)' : '#FFFFFF',
              borderBottomColor: isDark ? 'rgba(209, 245, 232, 0.16)' : '#DCEAE1',
            },
          ]}
        >
          {/* Subtle curved inner gradient */}
          <LinearGradient
            colors={
              isDark
                ? ['rgba(25, 68, 45, 0.96)', 'rgba(16, 44, 29, 0.98)']
                : ['#FFFFFF', '#F5FAF7']
            }
            start={{ x: 0.5, y: 0 }}
            end={{ x: 0.5, y: 1 }}
            style={StyleSheet.absoluteFill}
          />

          {/* Organic Background Bubble Accent in Header */}
          <View
            style={[
              styles.headerDecorBubble,
              {
                backgroundColor: isDark
                  ? 'rgba(209, 245, 232, 0.05)'
                  : 'rgba(64, 145, 108, 0.04)',
              },
            ]}
            pointerEvents="none"
          />

          {/* Top Hairline Sheen Line */}
          <View
            style={[
              styles.sheenLine,
              {
                backgroundColor: isDark
                  ? 'rgba(255, 255, 255, 0.18)'
                  : 'rgba(255, 255, 255, 0.95)',
              },
            ]}
          />

          <View style={styles.headerContentRow}>
            <View style={styles.headerTitleWrap}>
              <Text
                style={[
                  styles.bubbleHeaderTitle,
                  { color: isDark ? '#FFFFFF' : '#143826' },
                ]}
                numberOfLines={1}
              >
                Pesanan
              </Text>
            </View>

            <View style={styles.headerBubbleActions}>
              <PressableScale
                onPress={handleRefresh}
                disabled={isRefreshing || isLoading}
                hitSlop={{ top: 8, bottom: 8, left: 8, right: 8 }}
                style={[
                  styles.headerBubbleBtn,
                  {
                    backgroundColor: isDark ? 'rgba(209, 245, 232, 0.10)' : '#F2F8F4',
                    borderColor: isDark ? 'rgba(209, 245, 232, 0.18)' : '#D6E5DC',
                  },
                ]}
                accessibilityLabel="Segarkan data pesanan"
              >
                {isRefreshing ? (
                  <ActivityIndicator size="small" color={isDark ? themeColors.mint : themeColors.primary} />
                ) : (
                  <RotateCw size={16} color={isDark ? themeColors.mint : themeColors.primary} />
                )}
              </PressableScale>
            </View>
          </View>
        </View>
      </FadeInUp>

      {/* 3. Search Input */}
      <FadeInUp delay={40}>
        <View style={styles.searchContainer}>
          <SearchInput
            value={searchQuery}
            onChangeText={setSearchQuery}
            placeholder="Cari pesanan, pembeli, atau produk..."
            variant="glass"
            style={styles.searchBarInput}
          />
        </View>

        {/* 4. Status Filter Tabs */}
        <View style={styles.tabsSection}>
          <FilterChipGroup contentContainerStyle={styles.chipsRowPadding}>
            {TABS.map((tab) => {
              const isSelected = activeTab === tab.key;
              return (
                <FilterChip
                  key={tab.key}
                  label={tab.label}
                  selected={isSelected}
                  count={getTabCount(tab.key)}
                  size="sm"
                  onPress={() => setActiveTab(tab.key)}
                />
              );
            })}
          </FilterChipGroup>
        </View>
      </FadeInUp>

      {/* 5. Quick Orders KPI Compact Summary Bar (Responsive on 320dp) */}
      <FadeInUp delay={70}>
        <View
          style={[
            styles.summaryStrip,
            {
              backgroundColor: isDark ? 'rgba(20, 52, 35, 0.75)' : '#FFFFFF',
              borderColor: isDark ? 'rgba(209, 245, 232, 0.16)' : '#DCE8E0',
            },
          ]}
        >
          {/* Segment 1: Total */}
          <TouchableOpacity
            activeOpacity={0.7}
            onPress={() => setActiveTab('all')}
            style={[
              styles.summaryItem,
              activeTab === 'all' && (isDark ? styles.summaryItemActiveDark : styles.summaryItemActiveLight),
            ]}
          >
            <View style={[styles.summaryDot, { backgroundColor: isDark ? 'rgba(209, 245, 232, 0.18)' : '#EAF5EE' }]}>
              <Package size={12} color={isDark ? themeColors.mint : themeColors.primary} />
            </View>
            <View style={styles.summaryTextWrap}>
              <Text style={[styles.summaryNum, { color: isDark ? '#FFFFFF' : '#143826' }]}>
                {orders.length}
              </Text>
              <Text style={[styles.summaryName, { color: isDark ? '#A7C4B5' : '#64746A' }]}>
                Total
              </Text>
            </View>
          </TouchableOpacity>

          <View style={[styles.summaryDivider, { backgroundColor: isDark ? 'rgba(209, 245, 232, 0.12)' : '#E5EDE7' }]} />

          {/* Segment 2: Diproses */}
          <TouchableOpacity
            activeOpacity={0.7}
            onPress={() => setActiveTab('processing')}
            style={[
              styles.summaryItem,
              activeTab === 'processing' && (isDark ? styles.summaryItemActiveDark : styles.summaryItemActiveLight),
            ]}
          >
            <View style={[styles.summaryDot, { backgroundColor: isDark ? 'rgba(82, 183, 136, 0.20)' : '#E8F5EE' }]}>
              <Clock size={12} color={isDark ? '#74C69D' : '#2D6A4F'} />
            </View>
            <View style={styles.summaryTextWrap}>
              <Text style={[styles.summaryNum, { color: isDark ? '#74C69D' : '#2D6A4F' }]}>
                {processingCount}
              </Text>
              <Text style={[styles.summaryName, { color: isDark ? '#A7C4B5' : '#64746A' }]}>
                Diproses
              </Text>
            </View>
          </TouchableOpacity>

          <View style={[styles.summaryDivider, { backgroundColor: isDark ? 'rgba(209, 245, 232, 0.12)' : '#E5EDE7' }]} />

          {/* Segment 3: Dikirim */}
          <TouchableOpacity
            activeOpacity={0.7}
            onPress={() => setActiveTab('shipped')}
            style={[
              styles.summaryItem,
              activeTab === 'shipped' && (isDark ? styles.summaryItemActiveDark : styles.summaryItemActiveLight),
            ]}
          >
            <View style={[styles.summaryDot, { backgroundColor: isDark ? 'rgba(45, 106, 79, 0.35)' : '#E2F3E9' }]}>
              <Truck size={12} color={isDark ? '#95D5B2' : '#1B4332'} />
            </View>
            <View style={styles.summaryTextWrap}>
              <Text style={[styles.summaryNum, { color: isDark ? '#95D5B2' : '#1B4332' }]}>
                {shippedCount}
              </Text>
              <Text style={[styles.summaryName, { color: isDark ? '#A7C4B5' : '#64746A' }]}>
                Dikirim
              </Text>
            </View>
          </TouchableOpacity>

          <View style={[styles.summaryDivider, { backgroundColor: isDark ? 'rgba(209, 245, 232, 0.12)' : '#E5EDE7' }]} />

          {/* Segment 4: Unpaid */}
          <TouchableOpacity
            activeOpacity={0.7}
            onPress={() => setActiveTab('unpaid')}
            style={[
              styles.summaryItem,
              activeTab === 'unpaid' && (isDark ? styles.summaryItemActiveDark : styles.summaryItemActiveLight),
            ]}
          >
            <View style={[styles.summaryDot, { backgroundColor: isDark ? 'rgba(217, 119, 6, 0.18)' : '#FEF3C7' }]}>
              <CreditCard size={12} color={isDark ? '#FBBF24' : '#D97706'} />
            </View>
            <View style={styles.summaryTextWrap}>
              <Text style={[styles.summaryNum, { color: isDark ? '#FBBF24' : '#D97706' }]}>
                {unpaidCount}
              </Text>
              <Text style={[styles.summaryName, { color: isDark ? '#A7C4B5' : '#64746A' }]}>
                Unpaid
              </Text>
            </View>
          </TouchableOpacity>
        </View>
      </FadeInUp>

      {/* 6. Orders List (Using Refactored Responsive OrderCard) */}
      <ScrollView
        contentContainerStyle={[styles.listContent, { paddingBottom: bottomSpace + 40 }]}
        showsVerticalScrollIndicator={false}
        refreshControl={
          <RefreshControl
            refreshing={isRefreshing}
            onRefresh={handleRefresh}
            tintColor={isDark ? themeColors.mint : themeColors.primary}
            colors={[isDark ? themeColors.mint : themeColors.primary]}
          />
        }
      >
        {isLoading && orders.length === 0 ? (
          <LoadingState message="Memuat pesanan masuk..." style={styles.loadingState} />
        ) : orders.length === 0 ? (
          <EmptyState
            variant="orders"
            title="Tidak Ada Pesanan"
            description="Tidak ada pesanan yang sesuai dengan filter atau kata kunci pencarian yang dipilih."
          />
        ) : (
          orders.map((order, index) => (
            <FadeInUp key={order.id} delay={100 + Math.min(index, 6) * 35}>
              <OrderCard
                order={order}
                onPress={() => setSelectedOrderReceipt(order)}
                onShipPress={
                  order.status === 'Diproses'
                    ? () => {
                        setSelectedOrderForShip(order);
                        setTrackingNumberInput(`AGRO-${Math.floor(1000000 + Math.random() * 9000000)}`);
                      }
                    : undefined
                }
                onCompletePress={
                  order.status === 'Dikirim'
                    ? async () => {
                        await completeOrder(order.id);
                      }
                    : undefined
                }
                onDetailPress={() => setSelectedOrderReceipt(order)}
                onCancelPress={
                  order.status === 'Diproses' || order.status === 'Menunggu Pembayaran'
                    ? () => setCancelTargetOrder(order)
                    : undefined
                }
                onSyncPaymentPress={
                  isNonCodUnpaidOrder(order)
                    ? () => handleSyncPayment(order)
                    : undefined
                }
                isSyncingPayment={isSyncingPaymentId === order.id}
              />
            </FadeInUp>
          ))
        )}
      </ScrollView>

      {/* MODAL: INPUT RESI PENGIRIMAN */}
      <Modal
        visible={!!selectedOrderForShip}
        transparent
        animationType="fade"
        onRequestClose={() => setSelectedOrderForShip(null)}
      >
        <KeyboardAvoidingView
          behavior={Platform.OS === 'ios' ? 'padding' : undefined}
          style={styles.modalBackdrop}
        >
          <View
            style={[
              styles.shipModalBox,
              {
                backgroundColor: isDark ? 'rgba(22, 58, 38, 0.98)' : '#FFFFFF',
                borderColor: isDark ? 'rgba(209, 245, 232, 0.20)' : '#DDE8E0',
              },
            ]}
          >
            {/* Top Sheen */}
            <View
              style={[
                styles.sheenLine,
                {
                  backgroundColor: isDark
                    ? 'rgba(255, 255, 255, 0.18)'
                    : 'rgba(255, 255, 255, 0.95)',
                },
              ]}
            />
            <View style={styles.shipModalHeaderRow}>
              <View style={styles.shipIconCircle}>
                <Truck size={22} color={themeColors.primary} />
              </View>
              <View style={{ flex: 1 }}>
                <Text style={[styles.shipModalTitle, { color: isDark ? '#FFFFFF' : '#183326' }]}>
                  Input Resi Pengiriman
                </Text>
                <Text style={[styles.shipModalDesc, { color: isDark ? '#D1F5E8' : '#64746A' }]}>
                  Pesanan {selectedOrderForShip?.orderNumber} • {selectedOrderForShip?.courier}
                </Text>
              </View>
            </View>

            <View style={{ marginTop: 6 }}>
              <Input
                label="Nomor Resi / AWB Ekspedisi *"
                value={trackingNumberInput}
                onChangeText={setTrackingNumberInput}
                placeholder="Contoh: AGRO-8821943"
                autoFocus
              />
            </View>

            <TouchableOpacity
              onPress={() => {
                setTrackingNumberInput(`AGRO-${Math.floor(1000000 + Math.random() * 9000000)}`);
              }}
              style={styles.autoResiButton}
              activeOpacity={0.7}
            >
              <Copy size={12} color={isDark ? themeColors.mint : themeColors.primary} />
              <Text style={[styles.autoResiText, { color: isDark ? themeColors.mint : themeColors.primary }]}>
                Gunakan Resi Mitra Otomatis
              </Text>
            </TouchableOpacity>

            <View style={styles.shipModalActions}>
              <Button
                variant="ghost"
                size="md"
                onPress={() => setSelectedOrderForShip(null)}
                disabled={isShipping}
              >
                Batal
              </Button>
              <Button
                variant="primary"
                size="md"
                onPress={handleShipSubmit}
                isLoading={isShipping}
              >
                Konfirmasi Kirim
              </Button>
            </View>
          </View>
        </KeyboardAvoidingView>
      </Modal>

      {/* MODAL: RINCIAN DETAIL PESANAN */}
      <Modal
        visible={!!selectedOrderReceipt}
        transparent
        animationType="slide"
        onRequestClose={() => setSelectedOrderReceipt(null)}
      >
        <View style={styles.modalBackdrop}>
          <View
            style={[
              styles.detailModalBox,
              {
                backgroundColor: isDark ? 'rgba(22, 58, 38, 0.98)' : '#FFFFFF',
                borderColor: isDark ? 'rgba(209, 245, 232, 0.20)' : '#DDE8E0',
              },
            ]}
          >
            {/* Modal Header */}
            <View
              style={[
                styles.detailModalHeader,
                { borderBottomColor: isDark ? 'rgba(255, 255, 255, 0.10)' : '#EFF4F0' },
              ]}
            >
              <View style={styles.detailHeaderLeft}>
                <Receipt size={18} color={themeColors.primary} />
                <Text style={[styles.detailModalTitle, { color: isDark ? '#FFFFFF' : '#183326' }]}>
                  Rincian Pesanan
                </Text>
              </View>

              <TouchableOpacity
                onPress={() => setSelectedOrderReceipt(null)}
                style={[
                  styles.closeBtn,
                  {
                    backgroundColor: isDark ? 'rgba(255, 255, 255, 0.10)' : '#F2FBF5',
                  },
                ]}
                hitSlop={{ top: 8, bottom: 8, left: 8, right: 8 }}
                accessibilityLabel="Tutup rincian pesanan"
              >
                <X size={18} color={isDark ? '#D1F5E8' : '#64746A'} />
              </TouchableOpacity>
            </View>

            {selectedOrderReceipt ? (
              <ScrollView
                showsVerticalScrollIndicator={false}
                contentContainerStyle={[
                  styles.detailContent,
                  { paddingBottom: Math.max(insets.bottom, 24) },
                ]}
              >
                {/* 1. Status Banner Card */}
                <View
                  style={[
                    styles.statusBannerCard,
                    {
                      backgroundColor: isDark ? 'rgba(64, 145, 108, 0.18)' : '#F2FBF5',
                      borderColor: isDark ? 'rgba(209, 245, 232, 0.20)' : '#DDE8E0',
                    },
                  ]}
                >
                  <View style={styles.statusBannerLeft}>
                    <Text style={[styles.statusBannerNo, { color: isDark ? '#FFFFFF' : '#183326' }]}>
                      {selectedOrderReceipt.orderNumber}
                    </Text>
                    <Text style={[styles.statusBannerDate, { color: isDark ? '#8BA899' : '#7E9180' }]}>
                      Dipesan pada {formatDate(selectedOrderReceipt.createdAt)}
                    </Text>
                  </View>
                  <Badge variant={getStatusBadgeVariant(selectedOrderReceipt.status)} size="md" dot>
                    {selectedOrderReceipt.status}
                  </Badge>
                </View>

                {/* 2. Informasi Pembeli & Kontak */}
                <View
                  style={[
                    styles.infoSectionCard,
                    {
                      backgroundColor: isDark ? 'rgba(22, 58, 38, 0.65)' : '#FFFFFF',
                      borderColor: isDark ? 'rgba(209, 245, 232, 0.16)' : '#DDE8E0',
                    },
                  ]}
                >
                  <View style={styles.sectionHeaderRow}>
                    <User size={15} color={isDark ? themeColors.mint : themeColors.primary} />
                    <Text style={[styles.sectionCardTitle, { color: isDark ? '#FFFFFF' : '#183326' }]}>
                      Informasi Pembeli
                    </Text>
                  </View>

                  <View style={[styles.buyerDetailRow, { flexWrap: 'wrap', gap: 8 }]}>
                    <View style={{ flexDirection: 'row', alignItems: 'center', gap: 10, flex: 1, minWidth: 140 }}>
                      {resolveAvatarUrl(selectedOrderReceipt.buyerAvatar) ? (
                        <Image
                          source={{ uri: resolveAvatarUrl(selectedOrderReceipt.buyerAvatar) }}
                          style={{
                            width: 34,
                            height: 34,
                            borderRadius: 17,
                            borderWidth: 1,
                            borderColor: isDark ? 'rgba(209, 245, 232, 0.35)' : '#CBE5D4',
                          }}
                        />
                      ) : (
                        <View
                          style={{
                            width: 34,
                            height: 34,
                            borderRadius: 17,
                            backgroundColor: isDark ? 'rgba(64, 145, 108, 0.25)' : '#EAF5EE',
                            alignItems: 'center',
                            justifyContent: 'center',
                          }}
                        >
                          <User size={16} color={isDark ? themeColors.mint : themeColors.primary} />
                        </View>
                      )}
                      <Text style={[styles.buyerNameLarge, { color: isDark ? '#FFFFFF' : '#183326', flex: 1 }]}>
                        {selectedOrderReceipt.buyerName}
                      </Text>
                    </View>
                    <View style={styles.buyerActionRow}>
                      <PressableScale
                        onPress={() => handleChatWithBuyer(selectedOrderReceipt.buyerName)}
                        style={styles.chatBuyerBtn}
                        accessibilityLabel="Chat Pembeli"
                      >
                        <MessageCircle size={12} color="#FFFFFF" />
                        <Text style={styles.chatBuyerBtnText}>Chat</Text>
                      </PressableScale>
                      <View style={styles.phoneTag}>
                        <Phone size={12} color={isDark ? '#D1F5E8' : '#31572C'} />
                        <Text style={[styles.phoneTagText, { color: isDark ? '#D1F5E8' : '#31572C' }]}>
                          {selectedOrderReceipt.buyerPhone}
                        </Text>
                      </View>
                    </View>
                  </View>

                  <View style={styles.addressBox}>
                    <MapPin size={14} color={isDark ? '#8BA899' : '#7E9180'} style={{ marginTop: 2 }} />
                    <Text style={[styles.addressDetailText, { color: isDark ? '#D1F5E8' : '#64746A' }]}>
                      {selectedOrderReceipt.buyerAddress?.trim() || 'Alamat pengiriman belum diisi pembeli'}
                    </Text>
                  </View>

                  {selectedOrderReceipt.note ? (
                    <View
                      style={[
                        styles.noteBox,
                        {
                          backgroundColor: isDark ? 'rgba(245, 158, 11, 0.12)' : '#FEF9E7',
                          borderColor: isDark ? 'rgba(245, 158, 11, 0.30)' : '#FDE68A',
                        },
                      ]}
                    >
                      <FileText size={13} color="#D97706" style={{ marginTop: 2 }} />
                      <Text style={[styles.noteText, { color: isDark ? '#FCD34D' : '#92400E' }]}>
                        Catatan: "{selectedOrderReceipt.note}"
                      </Text>
                    </View>
                  ) : null}
                </View>

                {/* 3. Logistik & Resi */}
                <View
                  style={[
                    styles.infoSectionCard,
                    {
                      backgroundColor: isDark ? 'rgba(22, 58, 38, 0.65)' : '#FFFFFF',
                      borderColor: isDark ? 'rgba(209, 245, 232, 0.16)' : '#DDE8E0',
                    },
                  ]}
                >
                  <View style={styles.sectionHeaderRow}>
                    <Truck size={15} color={isDark ? themeColors.mint : themeColors.primary} />
                    <Text style={[styles.sectionCardTitle, { color: isDark ? '#FFFFFF' : '#183326' }]}>
                      Ekspedisi & Pengiriman
                    </Text>
                  </View>

                  <View style={styles.logisticsRow}>
                    <View style={{ flex: 1, minWidth: 0, gap: 3 }}>
                      <Text
                        style={[styles.logisticsCourier, { color: isDark ? '#FFFFFF' : '#183326' }]}
                        numberOfLines={2}
                      >
                        {selectedOrderReceipt.courier}
                        {selectedOrderReceipt.shippingService &&
                        !selectedOrderReceipt.courier
                          .toLowerCase()
                          .includes(selectedOrderReceipt.shippingService.toLowerCase())
                          ? ` • ${selectedOrderReceipt.shippingService}`
                          : ''}
                      </Text>
                      {selectedOrderReceipt.destinationCityId ? (
                        <Text
                          style={{
                            fontSize: 11,
                            color: isDark ? '#A7C4B5' : '#64746A',
                          }}
                        >
                          RajaOngkir Kota Tujuan #{selectedOrderReceipt.destinationCityId}
                        </Text>
                      ) : null}
                    </View>
                    {selectedOrderReceipt.trackingNumber ? (
                      <View style={styles.resiBadge}>
                        <Text
                          style={[styles.resiText, { color: isDark ? '#D1F5E8' : '#31572C' }]}
                          numberOfLines={1}
                        >
                          Resi: {selectedOrderReceipt.trackingNumber}
                        </Text>
                      </View>
                    ) : (
                      <Badge variant="warning" size="sm">
                        Belum Dikirim
                      </Badge>
                    )}
                  </View>
                </View>

                {/* 4. Daftar Produk */}
                <View
                  style={[
                    styles.infoSectionCard,
                    {
                      backgroundColor: isDark ? 'rgba(22, 58, 38, 0.65)' : '#FFFFFF',
                      borderColor: isDark ? 'rgba(209, 245, 232, 0.16)' : '#DDE8E0',
                    },
                  ]}
                >
                  <View style={styles.sectionHeaderRow}>
                    <CreditCard size={15} color={isDark ? themeColors.mint : themeColors.primary} />
                    <Text style={[styles.sectionCardTitle, { color: isDark ? '#FFFFFF' : '#183326' }]}>
                      Daftar Produk ({selectedOrderReceipt.items.length})
                    </Text>
                  </View>

                  <View style={styles.orderItemsList}>
                    {selectedOrderReceipt.items.map((it, idx) => (
                      <View
                        key={idx}
                        style={[
                          styles.receiptItemRow,
                          idx !== selectedOrderReceipt.items.length - 1 && {
                            borderBottomWidth: 1,
                            borderBottomColor: isDark ? 'rgba(255, 255, 255, 0.08)' : '#EFF4F0',
                            paddingBottom: 10,
                            marginBottom: 10,
                          },
                        ]}
                      >
                        <Image
                          source={resolveProductImage(it.productImage, it.productName)}
                          style={[
                            styles.receiptItemThumb,
                            {
                              backgroundColor: isDark ? 'rgba(255, 255, 255, 0.06)' : '#F8FAF8',
                              borderColor: isDark ? 'rgba(209, 245, 232, 0.16)' : '#DDE8E0',
                            },
                          ]}
                          resizeMode="cover"
                        />

                        <View style={{ flex: 1, gap: 2 }}>
                          <Text style={[styles.receiptItemName, { color: isDark ? '#FFFFFF' : '#183326' }]}>
                            {it.productName}
                          </Text>
                          <Text style={[styles.receiptItemUnit, { color: isDark ? '#D1F5E8' : '#64746A' }]}>
                            {it.quantity} {it.unit || 'unit'} × {formatRupiah(it.unitPrice)}
                          </Text>
                        </View>

                        <Text style={[styles.receiptItemPrice, { color: isDark ? '#ECF39E' : themeColors.primaryDark }]}>
                          {formatRupiah(it.unitPrice * it.quantity)}
                        </Text>
                      </View>
                    ))}
                  </View>
                </View>

                {/* 5. Rincian Pembayaran */}
                {(() => {
                  const rawSub = selectedOrderReceipt.items.reduce(
                    (acc, i) => acc + (i.subtotal || i.unitPrice * i.quantity),
                    0
                  );
                  const shipFee = selectedOrderReceipt.shippingFee || 0;
                  const productSubtotal =
                    rawSub > 0
                      ? rawSub
                      : Math.max(0, selectedOrderReceipt.totalAmount - shipFee);
                  const serviceFee =
                    rawSub > 0
                      ? Math.max(0, selectedOrderReceipt.totalAmount - rawSub - shipFee)
                      : 0;
                  const payStatus =
                    selectedOrderReceipt.paymentStatus ||
                    (selectedOrderReceipt.status === 'Menunggu Pembayaran'
                      ? 'Menunggu Pembayaran'
                      : 'Lunas');

                  return (
                    <View
                      style={[
                        styles.infoSectionCard,
                        {
                          backgroundColor: isDark ? 'rgba(22, 58, 38, 0.65)' : '#FFFFFF',
                          borderColor: isDark ? 'rgba(209, 245, 232, 0.16)' : '#DDE8E0',
                        },
                      ]}
                    >
                      <Text style={[styles.sectionCardTitle, { color: isDark ? '#FFFFFF' : '#183326', marginBottom: 10 }]}>
                        Rincian Pembayaran
                      </Text>

                      <View style={styles.paymentLineRow}>
                        <Text style={[styles.paymentLineLabel, { color: isDark ? '#D1F5E8' : '#64746A' }]}>
                          Subtotal Produk
                        </Text>
                        <Text style={[styles.paymentLineValue, { color: isDark ? '#FFFFFF' : '#183326' }]}>
                          {formatRupiah(productSubtotal)}
                        </Text>
                      </View>

                      <View style={styles.paymentLineRow}>
                        <Text style={[styles.paymentLineLabel, { color: isDark ? '#D1F5E8' : '#64746A' }]}>
                          Ongkos Kirim ({selectedOrderReceipt.shippingService || selectedOrderReceipt.courier})
                        </Text>
                        <Text style={[styles.paymentLineValue, { color: isDark ? '#FFFFFF' : '#183326' }]}>
                          {formatRupiah(shipFee)}
                        </Text>
                      </View>

                      {serviceFee > 0 ? (
                        <View style={styles.paymentLineRow}>
                          <Text style={[styles.paymentLineLabel, { color: isDark ? '#D1F5E8' : '#64746A' }]}>
                            Biaya Layanan
                          </Text>
                          <Text style={[styles.paymentLineValue, { color: isDark ? '#FFFFFF' : '#183326' }]}>
                            {formatRupiah(serviceFee)}
                          </Text>
                        </View>
                      ) : null}

                      <View style={styles.paymentLineRow}>
                        <Text style={[styles.paymentLineLabel, { color: isDark ? '#D1F5E8' : '#64746A' }]}>
                          Metode Pembayaran
                        </Text>
                        <Text
                          style={[styles.paymentLineValue, { color: isDark ? '#D1F5E8' : '#31572C' }]}
                          numberOfLines={2}
                        >
                          {selectedOrderReceipt.paymentMethod}
                        </Text>
                      </View>

                      <View style={styles.paymentLineRow}>
                        <Text style={[styles.paymentLineLabel, { color: isDark ? '#D1F5E8' : '#64746A' }]}>
                          Status Pembayaran
                        </Text>
                        <Text
                          style={[
                            styles.paymentLineValue,
                            {
                              color:
                                payStatus === 'Lunas'
                                  ? '#10B981'
                                  : payStatus === 'Dibatalkan'
                                  ? '#EF4444'
                                  : '#D97706',
                            },
                          ]}
                        >
                          {payStatus}
                        </Text>
                      </View>

                      {selectedOrderReceipt.paymentVaNumber ? (
                        <View style={styles.paymentLineRow}>
                          <Text style={[styles.paymentLineLabel, { color: isDark ? '#D1F5E8' : '#64746A' }]}>
                            Nomor Virtual Account
                          </Text>
                          <Text
                            style={[styles.paymentLineValue, { color: isDark ? '#FFFFFF' : '#183326' }]}
                            selectable
                          >
                            {selectedOrderReceipt.paymentVaNumber}
                          </Text>
                        </View>
                      ) : null}

                      {selectedOrderReceipt.paymentBillKey ? (
                        <View style={styles.paymentLineRow}>
                          <Text style={[styles.paymentLineLabel, { color: isDark ? '#D1F5E8' : '#64746A' }]}>
                            Kode Pembayaran Mandiri
                          </Text>
                          <Text
                            style={[styles.paymentLineValue, { color: isDark ? '#FFFFFF' : '#183326' }]}
                            selectable
                          >
                            {selectedOrderReceipt.paymentBillerCode
                              ? `${selectedOrderReceipt.paymentBillerCode} / ${selectedOrderReceipt.paymentBillKey}`
                              : selectedOrderReceipt.paymentBillKey}
                          </Text>
                        </View>
                      ) : null}

                      <View
                        style={[
                          styles.receiptTotalRow,
                          {
                            borderTopColor: isDark ? 'rgba(255, 255, 255, 0.10)' : '#DDE8E0',
                          },
                        ]}
                      >
                        <Text style={[styles.receiptTotalLabel, { color: isDark ? '#FFFFFF' : '#183326' }]}>
                          Total Pembayaran:
                        </Text>
                        <Text style={[styles.receiptTotalVal, { color: isDark ? '#ECF39E' : themeColors.primaryDark }]}>
                          {formatRupiah(selectedOrderReceipt.totalAmount)}
                        </Text>
                      </View>
                    </View>
                  );
                })()}

                {/* 6. Contextual Detail Actions */}
                <View style={styles.detailActionsRow}>
                  {isNonCodUnpaidOrder(selectedOrderReceipt) ? (
                    <>
                      <Button
                        variant="primary"
                        size="md"
                        style={{ flex: 1 }}
                        isLoading={isSyncingPaymentId === selectedOrderReceipt.id}
                        leftIcon={<RotateCw size={15} color="#FFFFFF" />}
                        onPress={() => handleSyncPayment(selectedOrderReceipt)}
                      >
                        Cek Status Pembayaran
                      </Button>

                      <Button
                        variant="ghost"
                        size="md"
                        textStyle={{ color: '#EF4444' }}
                        onPress={() => {
                          const o = selectedOrderReceipt;
                          setSelectedOrderReceipt(null);
                          setCancelTargetOrder(o);
                        }}
                      >
                        Batalkan
                      </Button>
                    </>
                  ) : selectedOrderReceipt.status === 'Diproses' ? (
                    <>
                      <Button
                        variant="primary"
                        size="md"
                        style={{ flex: 1 }}
                        leftIcon={<Truck size={15} color="#FFFFFF" />}
                        onPress={() => {
                          const o = selectedOrderReceipt;
                          setSelectedOrderReceipt(null);
                          setSelectedOrderForShip(o);
                          setTrackingNumberInput(`AGRO-${Math.floor(1000000 + Math.random() * 9000000)}`);
                        }}
                      >
                        Kirim Pesanan
                      </Button>

                      <Button
                        variant="ghost"
                        size="md"
                        textStyle={{ color: '#EF4444' }}
                        onPress={() => {
                          const o = selectedOrderReceipt;
                          setSelectedOrderReceipt(null);
                          setCancelTargetOrder(o);
                        }}
                      >
                        Batalkan
                      </Button>
                    </>
                  ) : selectedOrderReceipt.status === 'Dikirim' ? (
                    <Button
                      variant="primary"
                      size="md"
                      style={{ flex: 1 }}
                      leftIcon={<CheckCircle2 size={15} color="#FFFFFF" />}
                      onPress={async () => {
                        await completeOrder(selectedOrderReceipt.id);
                        setSelectedOrderReceipt(null);
                      }}
                    >
                      Konfirmasi Pesanan Selesai
                    </Button>
                  ) : (
                    <Button
                      variant="secondary"
                      size="md"
                      style={{ flex: 1 }}
                      onPress={() => setSelectedOrderReceipt(null)}
                    >
                      Tutup
                    </Button>
                  )}
                </View>

                {/* 7. Nota Penjualan langsung di Rincian Pesanan */}
                {selectedOrderReceipt.status !== 'Dibatalkan' && (
                  <View
                    style={[
                      styles.infoSectionCard,
                      {
                        backgroundColor: isDark ? 'rgba(64, 145, 108, 0.14)' : '#F5FAF7',
                        borderColor: isDark ? 'rgba(209, 245, 232, 0.22)' : '#CBE5D4',
                      },
                    ]}
                  >
                    <View style={[styles.sectionHeaderRow, { justifyContent: 'space-between' }]}>
                      <View style={styles.sectionHeaderRow}>
                        <Receipt size={15} color={isDark ? themeColors.mint : themeColors.primary} />
                        <Text style={[styles.sectionCardTitle, { color: isDark ? '#FFFFFF' : '#183326' }]}>
                          Nota Penjualan
                        </Text>
                      </View>
                      <Badge
                        variant={selectedOrderReceipt.paymentStatus === 'Lunas' ? 'success' : 'warning'}
                        size="sm"
                        dot
                      >
                        {selectedOrderReceipt.paymentStatus === 'Lunas' ? 'Lunas' : 'Belum Lunas'}
                      </Badge>
                    </View>

                    <Text style={{ fontSize: 12, color: isDark ? '#D1F5E8' : '#355840', fontFamily: typography.fontFamily.semibold }}>
                      No. Nota: {formatInvoiceNumber(selectedOrderReceipt)}
                    </Text>
                    <Text style={{ fontSize: 11, color: isDark ? '#A7C4B5' : '#64746A', lineHeight: 16 }}>
                      Lihat rincian nota resmi atau cetak struk thermal (58mm/80mm) & dokumen A4 langsung dari pesanan ini.
                    </Text>

                    <View style={{ flexDirection: 'row', gap: 8, marginTop: 2 }}>
                      <Button
                        variant="outline"
                        size="sm"
                        style={{ flex: 1 }}
                        isLoading={isPreparingInvoice}
                        leftIcon={<Eye size={14} color={isDark ? themeColors.mint : themeColors.primary} />}
                        onPress={() => void handleOpenOrderInvoice(selectedOrderReceipt, false)}
                      >
                        Lihat Nota
                      </Button>
                      <Button
                        variant="primary"
                        size="sm"
                        style={{ flex: 1 }}
                        isLoading={isPreparingInvoice}
                        leftIcon={<Printer size={14} color="#FFFFFF" />}
                        onPress={() => void handleOpenOrderInvoice(selectedOrderReceipt, true)}
                      >
                        Cetak Nota
                      </Button>
                    </View>
                  </View>
                )}
              </ScrollView>
            ) : null}
          </View>
        </View>
      </Modal>

      {/* CONFIRMATION MODAL: BATALKAN PESANAN */}
      <ConfirmationModal
        isOpen={!!cancelTargetOrder}
        onClose={() => setCancelTargetOrder(null)}
        onConfirm={handleConfirmCancel}
        title="Batalkan Pesanan?"
        message={`Apakah Anda yakin ingin membatalkan pesanan ${cancelTargetOrder?.orderNumber} atas nama ${cancelTargetOrder?.buyerName}? Stok produk akan dikembalikan ke katalog toko.`}
        confirmLabel="Batalkan Pesanan"
        cancelLabel="Kembali"
        type="danger"
        isLoading={isCancelling}
      />

      {/* MODAL: DETAIL NOTA PENJUALAN LANGSUNG DARI RINCIAN PESANAN */}
      <InvoiceDetailModal
        visible={!!activeOrderInvoice}
        invoice={activeOrderInvoice}
        onClose={() => {
          setActiveOrderInvoice(null);
          if (returnToReceiptOrder) {
            setSelectedOrderReceipt(returnToReceiptOrder);
            setReturnToReceiptOrder(null);
          }
        }}
        onPrint={(inv) => {
          setActiveOrderInvoice(null);
          setPrintTargetInvoice(inv);
        }}
      />

      {/* MODAL: PILIH UKURAN CETAK NOTA */}
      <PrintSizeSelectModal
        visible={!!printTargetInvoice}
        onClose={() => {
          setPrintTargetInvoice(null);
          if (returnToReceiptOrder) {
            setSelectedOrderReceipt(returnToReceiptOrder);
            setReturnToReceiptOrder(null);
          }
        }}
        onSelectSize={(size) => void handleExecutePrint(size)}
      />
    </SafeAreaView>
  );
}

const styles = StyleSheet.create({
  safeArea: {
    flex: 1,
  },
  // 1. Header Styles — Compact Premium Organic Header
  bubbleHeroHeader: {
    paddingHorizontal: 16,
    paddingTop: 8,
    paddingBottom: 14,
    borderBottomLeftRadius: 26,
    borderBottomRightRadius: 26,
    borderBottomWidth: 1.2,
    position: 'relative',
    overflow: 'hidden',
    shadowColor: '#183326',
    shadowOffset: { width: 0, height: 4 },
    shadowOpacity: 0.05,
    shadowRadius: 10,
    elevation: 3,
  },
  headerDecorBubble: {
    position: 'absolute',
    top: -12,
    right: 40,
    width: 80,
    height: 80,
    borderRadius: 40,
  },
  headerTitleWrap: {
    flex: 1,
    minWidth: 0,
  },
  bubbleHeaderTitle: {
    fontSize: 22,
    fontFamily: typography.fontFamily.extrabold,
    letterSpacing: -0.4,
  },
  headerBubbleActions: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 7,
    flexShrink: 0,
  },
  headerBubbleBtn: {
    width: 36,
    height: 36,
    borderRadius: 18,
    borderWidth: 1,
    alignItems: 'center',
    justifyContent: 'center',
    shadowColor: '#183326',
    shadowOffset: { width: 0, height: 1 },
    shadowOpacity: 0.03,
    shadowRadius: 3,
    elevation: 1,
  },
  sheenLine: {
    position: 'absolute',
    top: 0,
    left: 0,
    right: 0,
    height: 1.5,
  },
  headerContentRow: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    gap: 12,
  },

  // 2. Search & Filter
  searchContainer: {
    paddingHorizontal: 16,
    marginTop: 10,
    marginBottom: 6,
  },
  searchBarInput: {
    borderRadius: 16,
    height: 42,
  },
  tabsSection: {
    marginBottom: 8,
  },
  chipsRowPadding: {
    paddingHorizontal: 16,
  },

  // 3. Compact Horizontal Summary Bar (Responsive)
  summaryStrip: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    marginHorizontal: 16,
    marginBottom: 10,
    borderRadius: 16,
    borderWidth: 1,
    paddingVertical: 7,
    paddingHorizontal: 8,
    shadowColor: '#183326',
    shadowOffset: { width: 0, height: 2 },
    shadowOpacity: 0.03,
    shadowRadius: 6,
    elevation: 1,
  },
  summaryItem: {
    flex: 1,
    minWidth: 0,
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    gap: 4,
    paddingVertical: 3,
    borderRadius: 10,
  },
  summaryItemActiveDark: {
    backgroundColor: 'rgba(255, 255, 255, 0.06)',
  },
  summaryItemActiveLight: {
    backgroundColor: '#F0F8F3',
  },
  summaryDot: {
    width: 22,
    height: 22,
    borderRadius: 11,
    alignItems: 'center',
    justifyContent: 'center',
    flexShrink: 0,
  },
  summaryTextWrap: {
    gap: 1,
    minWidth: 0,
  },
  summaryNum: {
    fontSize: 13,
    fontFamily: typography.fontFamily.extrabold,
    letterSpacing: -0.2,
  },
  summaryName: {
    fontSize: 9,
    fontFamily: typography.fontFamily.semibold,
    textTransform: 'uppercase',
    letterSpacing: 0.2,
  },
  summaryDivider: {
    width: 1,
    height: 18,
    flexShrink: 0,
  },

  // 4. Orders List & Cards
  listContent: {
    paddingHorizontal: 16,
    paddingTop: 2,
  },
  loadingState: {
    paddingVertical: 40,
  },

  // 5. Modal Styles: Input Resi
  modalBackdrop: {
    flex: 1,
    backgroundColor: 'rgba(0, 0, 0, 0.60)',
    justifyContent: 'flex-end',
  },
  shipModalBox: {
    borderTopLeftRadius: 24,
    borderTopRightRadius: 24,
    borderWidth: 1,
    padding: 20,
    gap: 14,
    position: 'relative',
    overflow: 'hidden',
  },
  shipModalHeaderRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 12,
  },
  shipIconCircle: {
    width: 44,
    height: 44,
    borderRadius: 22,
    backgroundColor: 'rgba(64, 145, 108, 0.15)',
    alignItems: 'center',
    justifyContent: 'center',
  },
  shipModalTitle: {
    fontSize: 16,
    fontFamily: typography.fontFamily.bold,
  },
  shipModalDesc: {
    fontSize: 12,
    fontFamily: typography.fontFamily.regular,
    marginTop: 2,
  },
  autoResiButton: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 6,
    paddingVertical: 4,
    alignSelf: 'flex-start',
  },
  autoResiText: {
    fontSize: 12,
    fontFamily: typography.fontFamily.semibold,
  },
  shipModalActions: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'flex-end',
    gap: 10,
    marginTop: 8,
  },

  // 6. Modal Styles: Detail Rincian Pesanan
  detailModalBox: {
    borderTopLeftRadius: 24,
    borderTopRightRadius: 24,
    borderWidth: 1,
    maxHeight: '90%',
  },
  detailModalHeader: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    paddingHorizontal: 18,
    paddingVertical: 14,
    borderBottomWidth: 1,
  },
  detailHeaderLeft: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 8,
  },
  detailModalTitle: {
    fontSize: 16,
    fontFamily: typography.fontFamily.bold,
  },
  closeBtn: {
    width: 32,
    height: 32,
    borderRadius: 16,
    alignItems: 'center',
    justifyContent: 'center',
  },
  detailContent: {
    padding: 16,
    gap: 12,
  },
  statusBannerCard: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    padding: 12,
    borderRadius: 14,
    borderWidth: 1,
  },
  statusBannerLeft: {
    gap: 2,
    flex: 1,
    minWidth: 0,
  },
  statusBannerNo: {
    fontSize: 13.5,
    fontFamily: typography.fontFamily.bold,
  },
  statusBannerDate: {
    fontSize: 11,
    fontFamily: typography.fontFamily.regular,
  },
  infoSectionCard: {
    padding: 14,
    borderRadius: 14,
    borderWidth: 1,
    gap: 10,
  },
  sectionHeaderRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 7,
  },
  sectionCardTitle: {
    fontSize: 13,
    fontFamily: typography.fontFamily.bold,
  },
  buyerDetailRow: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    gap: 8,
  },
  buyerActionRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 6,
  },
  chatBuyerBtn: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 4,
    paddingHorizontal: 8,
    paddingVertical: 3,
    borderRadius: 8,
    backgroundColor: '#2D6A4F',
  },
  chatBuyerBtnText: {
    fontSize: 11,
    fontFamily: typography.fontFamily.semibold,
    color: '#FFFFFF',
  },
  buyerNameLarge: {
    fontSize: 13.5,
    fontFamily: typography.fontFamily.bold,
    flexShrink: 1,
  },
  phoneTag: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 4,
    paddingHorizontal: 8,
    paddingVertical: 3,
    borderRadius: 8,
    backgroundColor: 'rgba(64, 145, 108, 0.12)',
  },
  phoneTagText: {
    fontSize: 11,
    fontFamily: typography.fontFamily.medium,
  },
  addressBox: {
    flexDirection: 'row',
    alignItems: 'flex-start',
    gap: 6,
  },
  addressDetailText: {
    fontSize: 12,
    fontFamily: typography.fontFamily.regular,
    flex: 1,
    lineHeight: 17,
  },
  noteBox: {
    flexDirection: 'row',
    alignItems: 'flex-start',
    gap: 6,
    padding: 8,
    borderRadius: 8,
    borderWidth: 1,
  },
  noteText: {
    fontSize: 11.5,
    fontFamily: typography.fontFamily.regular,
    flex: 1,
    lineHeight: 16,
  },
  logisticsRow: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    gap: 10,
    minWidth: 0,
  },
  logisticsCourier: {
    fontSize: 13,
    fontFamily: typography.fontFamily.semibold,
    flex: 1,
    minWidth: 0,
  },
  resiBadge: {
    paddingHorizontal: 8,
    paddingVertical: 4,
    borderRadius: 8,
    backgroundColor: 'rgba(64, 145, 108, 0.12)',
    flexShrink: 0,
    maxWidth: '50%',
  },
  resiText: {
    fontSize: 11,
    fontFamily: typography.fontFamily.bold,
    flexShrink: 1,
  },
  orderItemsList: {
    gap: 6,
  },
  receiptItemRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 10,
    minWidth: 0,
  },
  receiptItemThumb: {
    width: 44,
    height: 44,
    borderRadius: 8,
    borderWidth: 1,
    flexShrink: 0,
  },
  receiptItemName: {
    fontSize: 12.5,
    fontFamily: typography.fontFamily.semibold,
    flexShrink: 1,
  },
  receiptItemUnit: {
    fontSize: 11,
    fontFamily: typography.fontFamily.regular,
    flexShrink: 1,
  },
  receiptItemPrice: {
    fontSize: 13,
    fontFamily: typography.fontFamily.bold,
    flexShrink: 0,
    textAlign: 'right',
  },
  paymentLineRow: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    gap: 10,
    minWidth: 0,
  },
  paymentLineLabel: {
    fontSize: 12,
    fontFamily: typography.fontFamily.regular,
    flexShrink: 0,
  },
  paymentLineValue: {
    fontSize: 12.5,
    fontFamily: typography.fontFamily.semibold,
    flex: 1,
    minWidth: 0,
    textAlign: 'right',
  },
  receiptTotalRow: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    paddingTop: 10,
    borderTopWidth: 1,
    marginTop: 4,
    gap: 8,
    minWidth: 0,
  },
  receiptTotalLabel: {
    fontSize: 13,
    fontFamily: typography.fontFamily.bold,
    flexShrink: 0,
  },
  receiptTotalVal: {
    fontSize: 16,
    fontFamily: typography.fontFamily.extrabold,
    flexShrink: 0,
    textAlign: 'right',
  },
  detailActionsRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 10,
    marginTop: 4,
  },
});
