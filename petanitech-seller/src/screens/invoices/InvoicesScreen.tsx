import React, { useEffect, useMemo, useState } from 'react';
import {
  FlatList,
  RefreshControl,
  StyleSheet,
  Text,
  TouchableOpacity,
  View,
} from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';
import { LinearGradient } from 'expo-linear-gradient';
import {
  ArrowLeft,
  Receipt,
  Printer,
  Eye,
  Calendar,
  User,
  ShoppingBag,
  TrendingUp,
  FileCheck2,
  DollarSign,
  Truck,
  RotateCw,
} from 'lucide-react-native';
import { useInvoiceStore } from '@/store/useInvoiceStore';
import { Invoice, InvoiceFilterPeriod, InvoicePaperSize } from '@/types/invoice';
import { Card } from '@/components/cards/Card';
import { Badge } from '@/components/common/Badge';
import { FilterChip, FilterChipGroup } from '@/components/common/FilterChip';
import { SearchInput } from '@/components/forms/SearchInput';
import { EmptyState } from '@/components/common/EmptyState';
import { LoadingState } from '@/components/common/LoadingState';
import { FadeInUp, PressableScale } from '@/components/common/Motion';
import { InvoiceDetailModal } from '@/components/invoices/InvoiceDetailModal';
import { PrintSizeSelectModal } from '@/components/invoices/PrintSizeSelectModal';
import { formatRupiah, formatDate } from '@/utils/formatters';
import { typography } from '@/theme/typography';
import { useTheme } from '@/theme/ThemeContext';
import { useBottomTabSpace, useSellerNavigation } from '@/navigation/hooks';
import { ActivityIndicator } from 'react-native';

const PERIOD_FILTERS: { key: InvoiceFilterPeriod; label: string }[] = [
  { key: 'all', label: 'Semua Nota' },
  { key: 'today', label: 'Hari Ini' },
  { key: 'this_week', label: 'Minggu Ini' },
  { key: 'this_month', label: 'Bulan Ini' },
];

export function InvoicesScreen() {
  const { colors: themeColors, isDark } = useTheme();
  const navigation = useSellerNavigation();
  const bottomSpace = useBottomTabSpace(28);

  const handleGoBack = () => {
    if (navigation.canGoBack()) {
      navigation.goBack();
    } else {
      navigation.navigate('Dashboard');
    }
  };

  const {
    invoices,
    isLoading,
    searchQuery,
    selectedPeriod,
    selectedInvoice,
    fetchInvoices,
    setSearchQuery,
    setSelectedPeriod,
    setSelectedInvoice,
    printInvoice,
  } = useInvoiceStore();

  const [refreshing, setRefreshing] = useState(false);
  const [printTargetInvoice, setPrintTargetInvoice] = useState<Invoice | null>(null);

  useEffect(() => {
    fetchInvoices();
  }, [fetchInvoices]);

  const handleRefresh = async () => {
    setRefreshing(true);
    try {
      await fetchInvoices();
    } finally {
      setRefreshing(false);
    }
  };

  const handleOpenPrintDialog = (invoice: Invoice) => {
    setPrintTargetInvoice(invoice);
  };

  const handleExecutePrint = (size: InvoicePaperSize) => {
    if (printTargetInvoice) {
      printInvoice(printTargetInvoice, size);
      setPrintTargetInvoice(null);
    }
  };

  // KPI Metrics Calculation
  const totalInvoicesCount = invoices.length;
  const totalSalesAmount = useMemo(
    () => invoices.reduce((sum, inv) => sum + inv.totalAmount, 0),
    [invoices]
  );
  const avgInvoiceAmount = useMemo(
    () => (totalInvoicesCount > 0 ? Math.round(totalSalesAmount / totalInvoicesCount) : 0),
    [totalInvoicesCount, totalSalesAmount]
  );

  const renderInvoiceCard = ({ item }: { item: Invoice }) => {
    const totalItemsCount = item.items.reduce((acc, it) => acc + it.quantity, 0);
    const firstItem = item.items[0];
    const firstItemName = firstItem?.productName || 'Produk Pertanian';
    const firstItemQty = firstItem ? `${firstItem.quantity} ${firstItem.unit || 'Pcs'}` : '';
    const otherItemsCount = item.items.length - 1;

    return (
      <FadeInUp delay={30}>
        <Card
          variant="elevated"
          style={[
            styles.invoiceCard,
            {
              backgroundColor: isDark ? 'rgba(22, 58, 38, 0.75)' : '#FFFFFF',
              borderColor: isDark ? 'rgba(209, 245, 232, 0.16)' : '#DDE8E0',
            },
          ]}
        >
          {/* A. Bagian Atas: Nomor nota, nomor pesanan terkait, badge status pembayaran */}
          <View style={styles.cardHeader}>
            <View style={styles.invoiceNumberRow}>
              <View
                style={[
                  styles.iconBadge,
                  {
                    backgroundColor: isDark
                      ? 'rgba(64, 145, 108, 0.28)'
                      : 'rgba(64, 145, 108, 0.12)',
                  },
                ]}
              >
                <Receipt size={16} color={themeColors.primary} />
              </View>
              <View style={styles.headerTextWrap}>
                <Text
                  style={[
                    styles.invoiceNumberText,
                    { color: isDark ? '#FFFFFF' : '#183326' },
                  ]}
                  numberOfLines={1}
                >
                  {item.invoiceNumber}
                </Text>
                <Text style={styles.orderNumberRef} numberOfLines={1}>
                  Pesanan: {item.orderNumber}
                </Text>
              </View>
            </View>

            <Badge variant="success" size="sm" dot>
              {item.paymentStatus}
            </Badge>
          </View>

          {/* Divider */}
          <View
            style={[
              styles.cardDivider,
              {
                borderTopColor: isDark
                  ? 'rgba(209, 245, 232, 0.10)'
                  : '#EEF2F0',
              },
            ]}
          />

          {/* B. Informasi Transaksi: Nama pembeli, tanggal transaksi, jumlah item */}
          <View style={styles.txInfoWrap}>
            <View style={styles.metaWithIcon}>
              <User size={12} color="#64748B" />
              <Text style={styles.metaLabel}>Pembeli:</Text>
              <Text
                style={[
                  styles.metaVal,
                  { color: isDark ? '#FFFFFF' : '#183326' },
                ]}
                numberOfLines={1}
              >
                {item.buyer.buyerName}
              </Text>
            </View>

            <View style={styles.metaWithIcon}>
              <Calendar size={12} color="#64748B" />
              <Text style={styles.metaLabel}>Transaksi:</Text>
              <Text style={styles.metaValSmall}>
                {formatDate(item.transactionDate)}
              </Text>
            </View>

            <View style={styles.metaWithIcon}>
              <ShoppingBag size={12} color="#64748B" />
              <Text style={styles.metaLabel}>Jumlah Item:</Text>
              <Text style={styles.metaValSmall}>
                {totalItemsCount} Unit ({item.items.length} macam)
              </Text>
            </View>
          </View>

          {/* C. Informasi Produk: Nama produk, jumlah pembelian, informasi pengiriman jika tersedia */}
          <View
            style={[
              styles.productSnippetBox,
              {
                backgroundColor: isDark
                  ? 'rgba(255, 255, 255, 0.03)'
                  : '#F8FAF7',
                borderColor: isDark
                  ? 'rgba(209, 245, 232, 0.10)'
                  : '#E6EFEA',
              },
            ]}
          >
            <View style={styles.productSnippetRow}>
              <Text
                style={[
                  styles.productSnippetText,
                  { color: isDark ? '#FFFFFF' : '#183326' },
                ]}
                numberOfLines={1}
              >
                {firstItemName}
              </Text>
              {firstItemQty ? (
                <Text style={[styles.productQtyBadge, { color: isDark ? '#A7F3D0' : '#2D6A4F' }]}>
                  {firstItemQty}
                </Text>
              ) : null}
            </View>

            {otherItemsCount > 0 ? (
              <Text style={styles.otherItemsText}>
                +{otherItemsCount} produk pertanian lainnya
              </Text>
            ) : null}

            {item.courier ? (
              <View style={styles.shippingMetaRow}>
                <Truck size={11} color="#64748B" />
                <Text style={styles.shippingMetaText} numberOfLines={1}>
                  {item.courier}
                  {item.trackingNumber ? ` • Resi: ${item.trackingNumber}` : ''}
                </Text>
              </View>
            ) : null}
          </View>

          {/* Divider */}
          <View
            style={[
              styles.cardDivider,
              {
                borderTopColor: isDark
                  ? 'rgba(209, 245, 232, 0.10)'
                  : '#EEF2F0',
              },
            ]}
          />

          {/* D. Bagian Bawah: Total transaksi tegas & 3 tombol aksi (Detail, Cetak, Unduh PDF) */}
          <View style={styles.cardFooter}>
            <View style={styles.totalBlock}>
              <Text style={styles.totalLabel}>Total Transaksi</Text>
              <Text
                style={[
                  styles.totalAmountText,
                  { color: isDark ? '#A7F3D0' : '#2D6A4F' },
                ]}
              >
                {formatRupiah(item.totalAmount)}
              </Text>
            </View>

            <View style={styles.actionsWrap}>
              <TouchableOpacity
                onPress={() => setSelectedInvoice(item)}
                style={[
                  styles.actionBtnSecondary,
                  {
                    backgroundColor: isDark
                      ? 'rgba(255, 255, 255, 0.08)'
                      : '#F1F5F9',
                  },
                ]}
                accessibilityLabel="Lihat Detail Nota"
              >
                <Eye size={13} color={isDark ? '#E2E8F0' : '#334155'} />
                <Text
                  style={[
                    styles.actionBtnLabel,
                    { color: isDark ? '#E2E8F0' : '#334155' },
                  ]}
                >
                  Detail
                </Text>
              </TouchableOpacity>

              <TouchableOpacity
                onPress={() => handleOpenPrintDialog(item)}
                style={[
                  styles.actionBtnPrimary,
                  {
                    backgroundColor: themeColors.primary,
                  },
                ]}
                accessibilityLabel="Cetak Nota"
              >
                <Printer size={13} color="#FFFFFF" />
                <Text style={styles.actionBtnLabelPrimary}>Cetak Nota</Text>
              </TouchableOpacity>
            </View>
          </View>
        </Card>
      </FadeInUp>
    );
  };

  return (
    <SafeAreaView
      style={[
        styles.safeArea,
        { backgroundColor: isDark ? themeColors.background : '#FAF9F6' },
      ]}
      edges={['top']}
    >
      {/* Botanical Background Gradient */}
      <LinearGradient
        colors={themeColors.gradients.main}
        locations={[0, 0.22, 0.55, 1]}
        start={{ x: 0.5, y: 0 }}
        end={{ x: 0.5, y: 1 }}
        style={StyleSheet.absoluteFill}
      />

      {/* Ambient mint orb */}
      <View
        style={[
          styles.decorativeOrbTopRight,
          {
            borderColor: isDark
              ? 'rgba(209, 245, 232, 0.12)'
              : 'rgba(64, 145, 108, 0.06)',
          },
        ]}
        pointerEvents="none"
      >
        <LinearGradient
          colors={
            isDark
              ? ['rgba(209, 245, 232, 0.18)', 'rgba(64, 145, 108, 0.04)', 'transparent']
              : ['rgba(209, 245, 232, 0.40)', 'rgba(255, 255, 255, 0.15)', 'transparent']
          }
          start={{ x: 0.2, y: 0.2 }}
          end={{ x: 1, y: 1 }}
          style={StyleSheet.absoluteFill}
        />
      </View>

      {/* Screen Header — Soft Organic Bubble Header (Consistent with Finance & Orders) */}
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
                : ['#FFFFFF', '#F4FAF6']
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
                borderColor: isDark
                  ? 'rgba(209, 245, 232, 0.10)'
                  : 'rgba(64, 145, 108, 0.07)',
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
            <View style={{ flexDirection: 'row', alignItems: 'center', gap: 10, flex: 1, minWidth: 0 }}>
              <PressableScale
                onPress={handleGoBack}
                hitSlop={{ top: 8, bottom: 8, left: 8, right: 8 }}
                style={[
                  styles.headerBubbleBtn,
                  {
                    backgroundColor: isDark ? 'rgba(209, 245, 232, 0.12)' : '#FFFFFF',
                    borderColor: isDark ? 'rgba(209, 245, 232, 0.22)' : '#D8E5DC',
                  },
                ]}
                accessibilityLabel="Kembali"
              >
                <ArrowLeft size={18} color={isDark ? themeColors.mint : themeColors.primary} />
              </PressableScale>
              <Text
                style={[
                  styles.bubbleHeaderTitle,
                  { color: isDark ? '#FFFFFF' : '#183326' },
                ]}
                numberOfLines={1}
              >
                Nota Penjualan
              </Text>
            </View>

            <View style={styles.headerBubbleActions}>
              <PressableScale
                onPress={handleRefresh}
                disabled={refreshing || isLoading}
                hitSlop={{ top: 8, bottom: 8, left: 8, right: 8 }}
                style={[
                  styles.headerBubbleBtn,
                  {
                    backgroundColor: isDark ? 'rgba(209, 245, 232, 0.12)' : '#FFFFFF',
                    borderColor: isDark ? 'rgba(209, 245, 232, 0.22)' : '#D8E5DC',
                  },
                ]}
                accessibilityLabel="Segarkan data nota"
              >
                {refreshing ? (
                  <ActivityIndicator size="small" color={isDark ? themeColors.mint : themeColors.primary} />
                ) : (
                  <RotateCw size={18} color={isDark ? themeColors.mint : themeColors.primary} />
                )}
              </PressableScale>
            </View>
          </View>
        </View>
      </FadeInUp>

      {/* Main List & Controls */}
      <FlatList
        data={invoices}
        keyExtractor={(item) => item.id}
        renderItem={renderInvoiceCard}
        contentContainerStyle={[
          styles.listContainer,
          { paddingBottom: bottomSpace },
        ]}
        refreshControl={
          <RefreshControl
            refreshing={refreshing}
            onRefresh={handleRefresh}
            tintColor={themeColors.primary}
            colors={[themeColors.primary]}
          />
        }
        ListHeaderComponent={
          <View style={styles.headerControls}>
            {/* KPI Cards Row */}
            <View style={styles.kpiRow}>
              {/* KPI 1: Total Nota */}
              <View
                style={[
                  styles.kpiCard,
                  {
                    backgroundColor: isDark
                      ? 'rgba(22, 58, 38, 0.72)'
                      : '#FFFFFF',
                    borderColor: isDark
                      ? 'rgba(209, 245, 232, 0.16)'
                      : '#DDE8E0',
                  },
                ]}
              >
                <View style={styles.kpiIconWrap}>
                  <FileCheck2 size={16} color={themeColors.primary} />
                </View>
                <Text style={styles.kpiLabel}>Nota Diterbitkan</Text>
                <Text
                  style={[
                    styles.kpiValue,
                    { color: isDark ? '#FFFFFF' : '#183326' },
                  ]}
                >
                  {totalInvoicesCount}
                </Text>
                <Text style={styles.kpiSub}>Transaksi Lunas</Text>
              </View>

              {/* KPI 2: Total Nilai Penjualan */}
              <View
                style={[
                  styles.kpiCard,
                  {
                    backgroundColor: isDark
                      ? 'rgba(22, 58, 38, 0.72)'
                      : '#FFFFFF',
                    borderColor: isDark
                      ? 'rgba(209, 245, 232, 0.16)'
                      : '#DDE8E0',
                  },
                ]}
              >
                <View style={styles.kpiIconWrap}>
                  <DollarSign size={16} color="#059669" />
                </View>
                <Text style={styles.kpiLabel}>Total Nilai Nota</Text>
                <Text
                  style={[
                    styles.kpiValue,
                    { color: isDark ? '#A7F3D0' : '#2D6A4F' },
                  ]}
                >
                  {formatRupiah(totalSalesAmount)}
                </Text>
                <Text style={styles.kpiSub}>Pendapatan Sah</Text>
              </View>

              {/* KPI 3: Rata-rata Transaksi */}
              <View
                style={[
                  styles.kpiCard,
                  {
                    backgroundColor: isDark
                      ? 'rgba(22, 58, 38, 0.72)'
                      : '#FFFFFF',
                    borderColor: isDark
                      ? 'rgba(209, 245, 232, 0.16)'
                      : '#DDE8E0',
                  },
                ]}
              >
                <View style={styles.kpiIconWrap}>
                  <TrendingUp size={16} color="#0284C7" />
                </View>
                <Text style={styles.kpiLabel}>Rata-rata Nota</Text>
                <Text
                  style={[
                    styles.kpiValue,
                    { color: isDark ? '#FFFFFF' : '#183326' },
                  ]}
                >
                  {formatRupiah(avgInvoiceAmount)}
                </Text>
                <Text style={styles.kpiSub}>Per Transaksi</Text>
              </View>
            </View>

            {/* Search Input Bar */}
            <View style={styles.searchSection}>
              <SearchInput
                value={searchQuery}
                onChangeText={setSearchQuery}
                placeholder="Cari nomor nota, pesanan, atau pembeli..."
              />
            </View>

            {/* Period Filter Chips */}
            <View style={styles.filterSection}>
              <FilterChipGroup>
                {PERIOD_FILTERS.map((f) => (
                  <FilterChip
                    key={f.key}
                    label={f.label}
                    selected={selectedPeriod === f.key}
                    onPress={() => setSelectedPeriod(f.key)}
                  />
                ))}
              </FilterChipGroup>
            </View>
          </View>
        }
        ListEmptyComponent={
          isLoading ? (
            <LoadingState message="Memuat arsip nota penjualan..." />
          ) : (
            <EmptyState
              variant={searchQuery ? 'search' : 'default'}
              emoji={searchQuery ? '🔍' : '🧾'}
              title={
                searchQuery
                  ? 'Nota Tidak Ditemukan'
                  : 'Belum Ada Nota Penjualan'
              }
              description={
                searchQuery
                  ? `Tidak ada nota penjualan yang cocok dengan kata kunci "${searchQuery}".`
                  : 'Nota penjualan dibuat secara otomatis ketika pesanan telah mencapai status transaksi yang sah (Diproses, Dikirim, atau Selesai).'
              }
              action={
                searchQuery
                  ? {
                      label: 'Reset Pencarian',
                      onPress: () => setSearchQuery(''),
                    }
                  : undefined
              }
            />
          )
        }
      />

      {/* Invoice Detail Modal */}
      <InvoiceDetailModal
        visible={!!selectedInvoice}
        invoice={selectedInvoice}
        onClose={() => setSelectedInvoice(null)}
        onPrint={(inv) => handleOpenPrintDialog(inv)}
      />

      {/* Print Paper Size Selection Modal */}
      <PrintSizeSelectModal
        visible={!!printTargetInvoice}
        onClose={() => setPrintTargetInvoice(null)}
        onSelectSize={handleExecutePrint}
      />
    </SafeAreaView>
  );
}

const styles = StyleSheet.create({
  safeArea: {
    flex: 1,
  },
  decorativeOrbTopRight: {
    position: 'absolute',
    top: -60,
    right: -40,
    width: 240,
    height: 240,
    borderRadius: 120,
    borderWidth: 1,
    overflow: 'hidden',
  },
  bubbleHeroHeader: {
    paddingHorizontal: 16,
    paddingTop: 10,
    paddingBottom: 16,
    borderBottomLeftRadius: 30,
    borderBottomRightRadius: 30,
    borderBottomWidth: 1.2,
    position: 'relative',
    overflow: 'hidden',
    shadowColor: '#183326',
    shadowOffset: { width: 0, height: 6 },
    shadowOpacity: 0.06,
    shadowRadius: 14,
    elevation: 4,
  },
  headerDecorBubble: {
    position: 'absolute',
    top: -20,
    right: 80,
    width: 110,
    height: 110,
    borderRadius: 55,
    borderWidth: 1,
  },
  bubbleHeaderTitle: {
    fontSize: 24,
    fontFamily: typography.fontFamily.extrabold,
    letterSpacing: -0.5,
    flex: 1,
    minWidth: 0,
  },
  headerBubbleActions: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 8,
    flexShrink: 0,
  },
  headerBubbleBtn: {
    width: 40,
    height: 40,
    borderRadius: 20,
    borderWidth: 1,
    alignItems: 'center',
    justifyContent: 'center',
    shadowColor: '#183326',
    shadowOffset: { width: 0, height: 2 },
    shadowOpacity: 0.04,
    shadowRadius: 4,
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
  listContainer: {
    padding: 16,
    gap: 14,
  },
  headerControls: {
    gap: 12,
    marginBottom: 8,
  },
  kpiRow: {
    flexDirection: 'row',
    gap: 8,
    flexWrap: 'wrap',
  },
  kpiCard: {
    flex: 1,
    minWidth: 92,
    padding: 10,
    borderRadius: 12,
    borderWidth: 1,
    gap: 3,
  },
  kpiIconWrap: {
    width: 28,
    height: 28,
    borderRadius: 8,
    backgroundColor: 'rgba(64, 145, 108, 0.1)',
    alignItems: 'center',
    justifyContent: 'center',
    marginBottom: 2,
  },
  kpiLabel: {
    fontSize: 10.5,
    fontFamily: typography.fontFamily.medium,
    color: '#64748B',
  },
  kpiValue: {
    fontSize: 14,
    fontFamily: typography.fontFamily.bold,
    fontWeight: '700',
  },
  kpiSub: {
    fontSize: 9.5,
    fontFamily: typography.fontFamily.regular,
    color: '#94A3B8',
  },
  searchSection: {
    marginTop: 2,
  },
  filterSection: {
    marginVertical: 2,
  },
  invoiceCard: {
    borderRadius: 16,
    borderWidth: 1.2,
    gap: 12,
  },
  cardHeader: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'flex-start',
  },
  invoiceNumberRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 10,
    flex: 1,
  },
  headerTextWrap: {
    flex: 1,
  },
  iconBadge: {
    width: 36,
    height: 36,
    borderRadius: 10,
    alignItems: 'center',
    justifyContent: 'center',
  },
  invoiceNumberText: {
    fontSize: 13.5,
    fontFamily: typography.fontFamily.bold,
    fontWeight: '700',
  },
  orderNumberRef: {
    fontSize: 11,
    fontFamily: typography.fontFamily.regular,
    color: '#64748B',
    marginTop: 1,
  },
  cardDivider: {
    borderTopWidth: 1,
    marginVertical: -2,
  },
  txInfoWrap: {
    gap: 6,
  },
  metaWithIcon: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 6,
  },
  metaLabel: {
    fontSize: 11,
    fontFamily: typography.fontFamily.regular,
    color: '#64748B',
  },
  metaVal: {
    fontSize: 11.5,
    fontFamily: typography.fontFamily.semibold,
    fontWeight: '600',
    flex: 1,
  },
  metaValSmall: {
    fontSize: 11,
    fontFamily: typography.fontFamily.medium,
    color: '#64748B',
  },
  productSnippetBox: {
    paddingHorizontal: 12,
    paddingVertical: 9,
    borderRadius: 10,
    borderWidth: 1,
    gap: 4,
  },
  productSnippetRow: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
    gap: 6,
  },
  productSnippetText: {
    fontSize: 12,
    fontFamily: typography.fontFamily.bold,
    fontWeight: '700',
    flex: 1,
  },
  productQtyBadge: {
    fontSize: 11,
    fontFamily: typography.fontFamily.bold,
    fontWeight: '700',
  },
  otherItemsText: {
    fontSize: 10.5,
    fontFamily: typography.fontFamily.regular,
    color: '#64748B',
    fontStyle: 'italic',
  },
  shippingMetaRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 5,
    marginTop: 1,
  },
  shippingMetaText: {
    fontSize: 10.5,
    fontFamily: typography.fontFamily.medium,
    color: '#64748B',
    flex: 1,
  },
  cardFooter: {
    borderTopWidth: 1,
    paddingTop: 8,
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
    flexWrap: 'wrap',
    gap: 8,
  },
  totalBlock: {
    minWidth: 100,
    gap: 1,
  },
  totalLabel: {
    fontSize: 10.5,
    fontFamily: typography.fontFamily.regular,
    color: '#64748B',
  },
  totalAmountText: {
    fontSize: 15,
    fontFamily: typography.fontFamily.extrabold,
    fontWeight: '800',
  },
  actionsWrap: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 6,
    flexWrap: 'wrap',
  },
  actionBtnSecondary: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 4,
    paddingHorizontal: 10,
    paddingVertical: 6.5,
    borderRadius: 8,
  },
  actionBtnLabel: {
    fontSize: 11,
    fontFamily: typography.fontFamily.semibold,
    fontWeight: '600',
  },
  actionBtnPrimary: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 4,
    paddingHorizontal: 11,
    paddingVertical: 6.5,
    borderRadius: 8,
  },
  actionBtnLabelPrimary: {
    fontSize: 11,
    fontFamily: typography.fontFamily.bold,
    fontWeight: '700',
    color: '#FFFFFF',
  },
});
