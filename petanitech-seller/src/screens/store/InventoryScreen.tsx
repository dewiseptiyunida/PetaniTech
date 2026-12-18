import React, { useEffect, useState } from 'react';
import {
  StyleSheet,
  Text,
  View,
  ScrollView,
  Modal,
  Image,
} from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';
import { LinearGradient } from 'expo-linear-gradient';
import { useInventoryStore } from '@/store/useInventoryStore';
import { useAuthStore } from '@/store/useAuthStore';
import { useToastStore } from '@/store/useToastStore';
import { InventoryItem } from '@/types';
import { Card } from '@/components/cards/Card';
import { Button } from '@/components/common/Button';
import { Badge } from '@/components/common/Badge';
import { EmptyState } from '@/components/common/EmptyState';
import { SellerVerificationBanner } from '@/components/common/SellerVerificationBanner';
import { FilterChip, FilterChipGroup } from '@/components/common/FilterChip';
import { FadeInUp, PressableScale } from '@/components/common/Motion';
import { SearchInput } from '@/components/forms/SearchInput';
import { Input } from '@/components/forms/Input';
import { formatRupiah, PRODUCT_CATEGORIES } from '@/constants';
import { resolveProductImage } from '@/utils/productImage';
import {
  isNegativeNumericInput,
  rejectNegativeInput,
  showSellerAlert,
} from '@/utils/validation';
import { typography } from '@/theme/typography';
import { useTheme } from '@/theme/ThemeContext';
import { useBottomTabSpace, useSellerNavigation } from '@/navigation/hooks';
import {
  Boxes,
  AlertTriangle,
  XCircle,
  Plus,
  Minus,
  History,
  ArrowLeft,
  ArrowUp,
  ArrowDown,
  X,
  MapPin,
  Wallet,
} from 'lucide-react-native';

type ModalMode = 'add' | 'remove' | 'movement' | null;

export function InventoryScreen() {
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
    items,
    movements,
    summary,
    fetchInventory,
    fetchMovements,
    fetchSuppliers,
    addStock,
    removeStock,
    setFilterStatus,
    setFilterCategory,
    setSearchQuery,
    filterStatus,
    filterCategory,
    searchQuery,
  } = useInventoryStore();

  const toast = useToastStore();
  const user = useAuthStore((state) => state.user);
  const isVerifiedSeller = user?.status === 'Seller Terverifikasi';

  const [selectedItem, setSelectedItem] = useState<InventoryItem | null>(null);
  const [modalMode, setModalMode] = useState<ModalMode>(null);
  const [qty, setQty] = useState('');
  const [reason, setReason] = useState('');
  const [qtyError, setQtyError] = useState<string | null>(null);
  const [isSubmitting, setIsSubmitting] = useState(false);

  useEffect(() => {
    fetchInventory();
    fetchSuppliers();
  }, [fetchInventory, fetchSuppliers]);

  const openModal = (item: InventoryItem, mode: ModalMode) => {
    if ((mode === 'add' || mode === 'remove') && !isVerifiedSeller) {
      showSellerAlert(
        'Menunggu Verifikasi Admin',
        `Akun toko Anda berstatus "${user?.status || 'Menunggu Verifikasi'}". Penyesuaian stok hanya tersedia setelah verifikasi Admin.`,
        'error'
      );
      return;
    }
    setSelectedItem(item);
    setModalMode(mode);
    setQty('');
    setReason('');
    setQtyError(null);
    if (mode === 'movement') {
      fetchMovements(item.id);
    }
  };

  const closeModal = () => {
    setSelectedItem(null);
    setModalMode(null);
    setQty('');
    setReason('');
    setQtyError(null);
  };

  const handleSubmitStock = async () => {
    if (!selectedItem) return;

    if (isNegativeNumericInput(qty)) {
      const msg = 'Jumlah stok tidak boleh bernilai minus.';
      setQtyError(msg);
      showSellerAlert('Angka Minus Ditolak', msg, 'error');
      return;
    }

    const numQty = Number(qty.trim());
    if (!qty.trim() || Number.isNaN(numQty) || numQty <= 0) {
      const msg = 'Masukkan jumlah stok yang valid (lebih dari 0).';
      setQtyError(msg);
      showSellerAlert('Jumlah Tidak Valid', msg, 'error');
      return;
    }

    if (modalMode === 'remove' && numQty > selectedItem.currentStock) {
      const msg = `Jumlah pengurangan (${numQty}) melebihi sisa stok saat ini (${selectedItem.currentStock} ${selectedItem.unit}).`;
      setQtyError(msg);
      showSellerAlert('Stok Tidak Mencukupi', msg, 'error');
      return;
    }

    const finalReason =
      reason.trim() ||
      (modalMode === 'add' ? 'Penambahan stok masuk' : 'Pengurangan stok keluar');

    setQtyError(null);
    setIsSubmitting(true);
    try {
      if (modalMode === 'add') {
        await addStock(selectedItem.id, numQty, finalReason);
        closeModal();
        toast.success('Stok Berhasil Masuk', `+${numQty} ${selectedItem.unit} telah ditambahkan`);
      } else if (modalMode === 'remove') {
        await removeStock(selectedItem.id, numQty, finalReason);
        closeModal();
        toast.warning('Stok Berhasil Keluar', `-${numQty} ${selectedItem.unit} telah dikurangi`);
      }
    } catch (err: unknown) {
      const msg = err instanceof Error ? err.message : 'Gagal menyimpan perubahan stok';
      setQtyError(msg);
      showSellerAlert('Gagal Menyimpan Stok', msg, 'error');
    } finally {
      setIsSubmitting(false);
    }
  };

  const statusFilters = [
    { key: 'all', label: 'Semua' },
    { key: 'Aman', label: 'Stok Aman' },
    { key: 'Menipis', label: 'Menipis' },
    { key: 'Habis', label: 'Habis' },
  ];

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

      {/* 2. Soft Ambient Mint Orbs */}
      <View
        style={[
          styles.decorativeOrbTopRight,
          {
            borderColor: isDark ? 'rgba(209, 245, 232, 0.12)' : 'rgba(64, 145, 108, 0.06)',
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

      {/* 3. Screen Header — Professional Botanical Pattern */}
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
          <LinearGradient
            colors={
              isDark
                ? ['rgba(25, 68, 45, 0.96)', 'rgba(16, 44, 29, 0.98)']
                : ['#FFFFFF', '#F2F8F4']
            }
            start={{ x: 0.5, y: 0 }}
            end={{ x: 0.5, y: 1 }}
            style={StyleSheet.absoluteFill}
          />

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
                Persediaan & Stok
              </Text>
            </View>

            <View style={styles.headerBubbleActions}>
              <View
                style={[
                  styles.headerBubbleBtn,
                  {
                    backgroundColor: isDark ? 'rgba(64, 145, 108, 0.20)' : '#FFFFFF',
                    borderColor: isDark ? 'rgba(209, 245, 232, 0.22)' : '#D8E5DC',
                  },
                ]}
              >
                <Boxes size={18} color={isDark ? themeColors.mint : themeColors.primary} />
              </View>
            </View>
          </View>
        </View>
      </FadeInUp>

      <ScrollView
        contentContainerStyle={[styles.scrollContent, { paddingBottom: bottomSpace }]}
        showsVerticalScrollIndicator={false}
      >
        <SellerVerificationBanner />
        {/* KPI Summary Cards — 2x2 Grid with Protected Text Layout */}
        {summary ? (
          <FadeInUp delay={40}>
            <View style={styles.kpiContainer}>
              <View style={styles.kpiRow}>
                {/* Total Item */}
                <Card
                  style={[
                    styles.kpiCardCustom,
                    {
                      backgroundColor: isDark ? 'rgba(22, 58, 38, 0.72)' : '#FFFFFF',
                      borderColor: isDark ? 'rgba(209, 245, 232, 0.16)' : '#DDE8E0',
                    },
                  ]}
                >
                  <View style={styles.kpiCardTop}>
                    <View
                      style={[
                        styles.kpiIconBox,
                        {
                          backgroundColor: isDark ? 'rgba(64,145,108,0.25)' : '#EAF5EE',
                        },
                      ]}
                    >
                      <Boxes size={18} color={isDark ? '#D1F5E8' : '#2D6A4F'} />
                    </View>
                    <View
                      style={[
                        styles.kpiBadge,
                        {
                          backgroundColor: isDark ? 'rgba(64,145,108,0.20)' : '#EAF5EE',
                          borderColor: isDark ? 'rgba(209, 245, 232, 0.25)' : '#CBE5D4',
                        },
                      ]}
                    >
                      <Text
                        style={[
                          styles.kpiBadgeText,
                          { color: isDark ? '#D1F5E8' : themeColors.primaryDark },
                        ]}
                      >
                        Katalog
                      </Text>
                    </View>
                  </View>
                  <View style={styles.kpiTextCol}>
                    <Text
                      style={[styles.kpiLabel, { color: isDark ? '#8BA899' : '#64746A' }]}
                      numberOfLines={1}
                    >
                      Total Item
                    </Text>
                    <Text
                      style={[styles.kpiValue, { color: isDark ? '#FFFFFF' : '#183326' }]}
                      numberOfLines={1}
                      adjustsFontSizeToFit
                      minimumFontScale={0.75}
                    >
                      {summary.totalItems} Produk
                    </Text>
                  </View>
                </Card>

                {/* Nilai Inventori */}
                <Card
                  style={[
                    styles.kpiCardCustom,
                    {
                      backgroundColor: isDark ? 'rgba(22, 58, 38, 0.72)' : '#FFFFFF',
                      borderColor: isDark ? 'rgba(209, 245, 232, 0.16)' : '#DDE8E0',
                    },
                  ]}
                >
                  <View style={styles.kpiCardTop}>
                    <View
                      style={[
                        styles.kpiIconBox,
                        {
                          backgroundColor: isDark ? 'rgba(37,99,235,0.22)' : '#EFF6FF',
                        },
                      ]}
                    >
                      <Wallet size={18} color="#3B82F6" />
                    </View>
                    <View
                      style={[
                        styles.kpiBadge,
                        {
                          backgroundColor: isDark ? 'rgba(37,99,235,0.18)' : '#EFF6FF',
                          borderColor: isDark ? 'rgba(59,130,246,0.30)' : '#BFDBFE',
                        },
                      ]}
                    >
                      <Text style={[styles.kpiBadgeText, { color: '#3B82F6' }]}>Aset</Text>
                    </View>
                  </View>
                  <View style={styles.kpiTextCol}>
                    <Text
                      style={[styles.kpiLabel, { color: isDark ? '#8BA899' : '#64746A' }]}
                      numberOfLines={1}
                    >
                      Nilai Inventori
                    </Text>
                    <Text
                      style={[styles.kpiValue, { color: isDark ? '#FFFFFF' : '#183326' }]}
                      numberOfLines={1}
                      adjustsFontSizeToFit
                      minimumFontScale={0.75}
                    >
                      {formatRupiah(summary.totalStockValue)}
                    </Text>
                  </View>
                </Card>
              </View>

              <View style={styles.kpiRow}>
                {/* Stok Menipis */}
                <Card
                  style={[
                    styles.kpiCardCustom,
                    {
                      backgroundColor: isDark ? 'rgba(22, 58, 38, 0.72)' : '#FFFFFF',
                      borderColor: isDark ? 'rgba(209, 245, 232, 0.16)' : '#DDE8E0',
                    },
                  ]}
                >
                  <View style={styles.kpiCardTop}>
                    <View
                      style={[
                        styles.kpiIconBox,
                        {
                          backgroundColor: isDark ? 'rgba(245,158,11,0.22)' : '#FFFBEB',
                        },
                      ]}
                    >
                      <AlertTriangle size={18} color="#F59E0B" />
                    </View>
                    <View
                      style={[
                        styles.kpiBadge,
                        {
                          backgroundColor: isDark ? 'rgba(245,158,11,0.18)' : '#FFFBEB',
                          borderColor: isDark ? 'rgba(245,158,11,0.30)' : '#FDE68A',
                        },
                      ]}
                    >
                      <Text style={[styles.kpiBadgeText, { color: '#F59E0B' }]}>Perlu Restok</Text>
                    </View>
                  </View>
                  <View style={styles.kpiTextCol}>
                    <Text
                      style={[styles.kpiLabel, { color: isDark ? '#8BA899' : '#64746A' }]}
                      numberOfLines={1}
                    >
                      Stok Menipis
                    </Text>
                    <Text
                      style={[styles.kpiValue, { color: isDark ? '#FCD34D' : '#D97706' }]}
                      numberOfLines={1}
                      adjustsFontSizeToFit
                      minimumFontScale={0.75}
                    >
                      {summary.lowItems} Produk
                    </Text>
                  </View>
                </Card>

                {/* Stok Habis */}
                <Card
                  style={[
                    styles.kpiCardCustom,
                    {
                      backgroundColor: isDark ? 'rgba(22, 58, 38, 0.72)' : '#FFFFFF',
                      borderColor: isDark ? 'rgba(209, 245, 232, 0.16)' : '#DDE8E0',
                    },
                  ]}
                >
                  <View style={styles.kpiCardTop}>
                    <View
                      style={[
                        styles.kpiIconBox,
                        {
                          backgroundColor: isDark ? 'rgba(239,68,68,0.22)' : '#FFF1F2',
                        },
                      ]}
                    >
                      <XCircle size={18} color="#EF4444" />
                    </View>
                    <View
                      style={[
                        styles.kpiBadge,
                        {
                          backgroundColor: isDark ? 'rgba(239,68,68,0.18)' : '#FFF1F2',
                          borderColor: isDark ? 'rgba(239,68,68,0.30)' : '#FECDD3',
                        },
                      ]}
                    >
                      <Text style={[styles.kpiBadgeText, { color: '#EF4444' }]}>Kosong</Text>
                    </View>
                  </View>
                  <View style={styles.kpiTextCol}>
                    <Text
                      style={[styles.kpiLabel, { color: isDark ? '#8BA899' : '#64746A' }]}
                      numberOfLines={1}
                    >
                      Stok Habis
                    </Text>
                    <Text
                      style={[styles.kpiValue, { color: isDark ? '#FDA4AF' : '#E11D48' }]}
                      numberOfLines={1}
                      adjustsFontSizeToFit
                      minimumFontScale={0.75}
                    >
                      {summary.emptyItems} Produk
                    </Text>
                  </View>
                </Card>
              </View>
            </View>
          </FadeInUp>
        ) : null}

        {/* Search Input */}
        <FadeInUp delay={70}>
          <View style={styles.searchRow}>
            <SearchInput
              value={searchQuery}
              onChangeText={(text) => {
                setSearchQuery(text);
                fetchInventory();
              }}
              placeholder="Cari SKU, nama produk, supplier..."
              variant="glass"
            />
          </View>

          {/* Status Filter Chips */}
          <View style={styles.filterSection}>
            <FilterChipGroup contentContainerStyle={styles.filterRowPadding}>
              {statusFilters.map((flt) => {
                const isActive = filterStatus === flt.key;
                return (
                  <FilterChip
                    key={flt.key}
                    label={flt.label}
                    selected={isActive}
                    size="sm"
                    onPress={() => {
                      setFilterStatus(flt.key);
                      fetchInventory();
                    }}
                  />
                );
              })}
            </FilterChipGroup>
          </View>

          {/* Category Filter Chips */}
          <View style={styles.filterSection}>
            <FilterChipGroup contentContainerStyle={styles.filterRowPadding}>
              {PRODUCT_CATEGORIES.map((cat) => {
                const isActive = filterCategory === cat;
                return (
                  <FilterChip
                    key={cat}
                    label={cat}
                    selected={isActive}
                    size="sm"
                    onPress={() => {
                      setFilterCategory(cat);
                      fetchInventory();
                    }}
                  />
                );
              })}
            </FilterChipGroup>
          </View>
        </FadeInUp>

        {/* Inventory Item Cards */}
        {items.length === 0 ? (
          <EmptyState
            variant="default"
            title="Tidak Ada Data Inventori"
            description="Tidak ada item gudang yang cocok dengan kriteria filter Anda."
          />
        ) : (
          items.map((item, index) => {
            const itemImg = (item as InventoryItem & { image?: string }).image;
            const productImg = resolveProductImage(itemImg, item.productName);

            return (
              <FadeInUp key={item.id} delay={100 + Math.min(index, 6) * 35}>
                <Card
                  sheen
                  variant="elevated"
                  style={[
                    styles.inventoryCard,
                    {
                      backgroundColor: isDark ? 'rgba(22, 58, 38, 0.72)' : '#FFFFFF',
                      borderColor: isDark ? 'rgba(209, 245, 232, 0.16)' : '#DDE8E0',
                    },
                  ]}
                >
                  {/* Top: Product Image + Info + Status Badge */}
                  <View style={styles.cardHeader}>
                    <View
                      style={[
                        styles.productImgContainer,
                        {
                          backgroundColor: isDark
                            ? 'rgba(255, 255, 255, 0.05)'
                            : '#F4F7F4',
                          borderColor: isDark
                            ? 'rgba(209, 245, 232, 0.18)'
                            : '#DDE8E0',
                        },
                      ]}
                    >
                      <Image
                        source={productImg}
                        style={styles.productImg}
                        resizeMode="cover"
                      />
                    </View>

                    <View style={styles.cardHeaderLeft}>
                      <View style={styles.skuRow}>
                        <Text
                          style={[styles.itemSku, { color: isDark ? '#8BA899' : '#7E9180' }]}
                          numberOfLines={1}
                        >
                          SKU: {item.sku}
                        </Text>
                      </View>
                      <Text
                        style={[styles.itemName, { color: isDark ? '#FFFFFF' : '#183326' }]}
                        numberOfLines={2}
                      >
                        {item.productName}
                      </Text>
                      <Text
                        style={[styles.itemCategory, { color: isDark ? '#D1F5E8' : '#64746A' }]}
                        numberOfLines={1}
                      >
                        {item.category}
                      </Text>
                    </View>

                    <Badge
                      variant={
                        item.status === 'Aman'
                          ? 'brand'
                          : item.status === 'Menipis'
                          ? 'warning'
                          : 'danger'
                      }
                      size="sm"
                      dot
                    >
                      {item.status}
                    </Badge>
                  </View>

                  {/* Stock Numbers Details Grid */}
                  <View
                    style={[
                      styles.stockDetailsGrid,
                      {
                        backgroundColor: isDark
                          ? 'rgba(255, 255, 255, 0.04)'
                          : '#F8FAF8',
                        borderColor: isDark
                          ? 'rgba(209, 245, 232, 0.14)'
                          : '#EFF4F0',
                      },
                    ]}
                  >
                    <View style={styles.stockCol}>
                      <Text
                        style={[styles.stockColLabel, { color: isDark ? '#8BA899' : '#7E9180' }]}
                        numberOfLines={1}
                      >
                        Stok Tersedia
                      </Text>
                      <Text
                        style={[
                          styles.stockColVal,
                          {
                            color:
                              item.status === 'Habis'
                                ? '#EF4444'
                                : item.status === 'Menipis'
                                ? isDark
                                  ? '#FCD34D'
                                  : '#D97706'
                                : isDark
                                ? '#FFFFFF'
                                : '#183326',
                          },
                        ]}
                        numberOfLines={1}
                        adjustsFontSizeToFit
                        minimumFontScale={0.8}
                      >
                        {item.currentStock} {item.unit}
                      </Text>
                    </View>

                    <View style={styles.stockCol}>
                      <Text
                        style={[styles.stockColLabel, { color: isDark ? '#8BA899' : '#7E9180' }]}
                        numberOfLines={1}
                      >
                        Batas Minimum
                      </Text>
                      <Text
                        style={[styles.stockColVal, { color: isDark ? '#8BA899' : '#64746A' }]}
                        numberOfLines={1}
                        adjustsFontSizeToFit
                        minimumFontScale={0.8}
                      >
                        {item.minimumStock} {item.unit}
                      </Text>
                    </View>

                    <View style={styles.stockCol}>
                      <Text
                        style={[styles.stockColLabel, { color: isDark ? '#8BA899' : '#7E9180' }]}
                        numberOfLines={1}
                      >
                        Harga Beli
                      </Text>
                      <Text
                        style={[
                          styles.stockColVal,
                          { color: isDark ? '#ECF39E' : themeColors.primaryDark },
                        ]}
                        numberOfLines={1}
                        adjustsFontSizeToFit
                        minimumFontScale={0.8}
                      >
                        {formatRupiah(item.purchasePrice)}
                      </Text>
                    </View>
                  </View>

                  {/* Warehouse Location Box */}
                  {item.warehouseLocation ? (
                    <View
                      style={[
                        styles.supplierLocBox,
                        {
                          backgroundColor: isDark
                            ? 'rgba(255, 255, 255, 0.03)'
                            : '#F2FBF5',
                        },
                      ]}
                    >
                      <View style={styles.locRow}>
                        <MapPin size={12} color={isDark ? '#D1F5E8' : '#40916C'} />
                        <Text
                          style={[styles.locText, { color: isDark ? '#D1F5E8' : '#64746A' }]}
                          numberOfLines={1}
                        >
                          Lokasi Toko: {item.warehouseLocation}
                        </Text>
                      </View>
                    </View>
                  ) : null}

                  {/* Stock Management Actions */}
                  <View
                    style={[
                      styles.actionsRow,
                      { borderTopColor: isDark ? 'rgba(255, 255, 255, 0.08)' : '#EFF4F0' },
                    ]}
                  >
                    <Button
                      variant="primary"
                      size="sm"
                      style={styles.actionBtn}
                      leftIcon={<Plus size={14} color="#FFFFFF" />}
                      onPress={() => openModal(item, 'add')}
                    >
                      Masuk
                    </Button>
                    <Button
                      variant="outline"
                      size="sm"
                      style={styles.actionBtn}
                      leftIcon={
                        <Minus
                          size={14}
                          color={isDark ? '#D1F5E8' : themeColors.primaryDark}
                        />
                      }
                      onPress={() => openModal(item, 'remove')}
                    >
                      Keluar
                    </Button>
                    <Button
                      variant="ghost"
                      size="sm"
                      style={styles.actionBtn}
                      leftIcon={
                        <History
                          size={14}
                          color={isDark ? '#D1F5E8' : '#64746A'}
                        />
                      }
                      onPress={() => openModal(item, 'movement')}
                    >
                      Riwayat
                    </Button>
                  </View>
                </Card>
              </FadeInUp>
            );
          })
        )}
      </ScrollView>

      {/* Adjust Stock Modal */}
      <Modal
        visible={modalMode === 'add' || modalMode === 'remove'}
        transparent
        animationType="fade"
        onRequestClose={closeModal}
      >
        <View style={styles.modalBackdrop}>
          <View
            style={[
              styles.modalBox,
              {
                backgroundColor: isDark ? 'rgba(22, 58, 38, 0.98)' : '#FFFFFF',
                borderColor: isDark ? 'rgba(209, 245, 232, 0.20)' : '#DDE8E0',
              },
            ]}
          >
            <View style={styles.movementHeader}>
              <Text style={[styles.modalTitle, { color: isDark ? '#FFFFFF' : '#183326' }]}>
                {modalMode === 'add' ? 'Tambah Stok Masuk' : 'Kurangi Stok Keluar'}
              </Text>
              <PressableScale
                onPress={closeModal}
                hitSlop={{ top: 8, bottom: 8, left: 8, right: 8 }}
                style={[
                  styles.closeCircleBtn,
                  { backgroundColor: isDark ? 'rgba(255,255,255,0.10)' : '#F2FBF5' },
                ]}
              >
                <X size={18} color={isDark ? '#D1F5E8' : '#64746A'} />
              </PressableScale>
            </View>

            <Text style={[styles.modalSub, { color: isDark ? '#D1F5E8' : '#64746A' }]}>
              {selectedItem?.productName} (Sisa saat ini: {selectedItem?.currentStock}{' '}
              {selectedItem?.unit})
            </Text>

            <ScrollView
              style={{ maxHeight: 320 }}
              contentContainerStyle={{ gap: 12 }}
              keyboardShouldPersistTaps="handled"
              showsVerticalScrollIndicator={false}
            >
              <Input
                label={`Jumlah (${selectedItem?.unit || 'Item'})`}
                value={qty}
                onChangeText={(val) => rejectNegativeInput(val, 'Jumlah stok', setQty, setQtyError)}
                keyboardType="numeric"
                placeholder="0"
                error={qtyError ?? undefined}
                autoFocus
              />

              <Input
                label="Keterangan / Alasan (Opsional)"
                value={reason}
                onChangeText={setReason}
                placeholder="Contoh: Kiriman dari distributor / Retur pembeli"
              />
            </ScrollView>

            <View style={styles.modalActions}>
              <Button variant="ghost" size="sm" onPress={closeModal} disabled={isSubmitting}>
                Batal
              </Button>
              <Button
                variant={modalMode === 'add' ? 'primary' : 'danger'}
                size="sm"
                onPress={handleSubmitStock}
                isLoading={isSubmitting}
              >
                Simpan
              </Button>
            </View>
          </View>
        </View>
      </Modal>

      {/* Movements History Modal */}
      <Modal
        visible={modalMode === 'movement'}
        transparent
        animationType="slide"
        onRequestClose={closeModal}
      >
        <View style={styles.modalBackdrop}>
          <View
            style={[
              styles.modalBox,
              {
                maxHeight: '82%',
                backgroundColor: isDark ? 'rgba(22, 58, 38, 0.98)' : '#FFFFFF',
                borderColor: isDark ? 'rgba(209, 245, 232, 0.20)' : '#DDE8E0',
              },
            ]}
          >
            <View style={styles.movementHeader}>
              <Text style={[styles.modalTitle, { color: isDark ? '#FFFFFF' : '#183326' }]}>
                Riwayat Mutasi Stok
              </Text>
              <PressableScale
                onPress={closeModal}
                hitSlop={{ top: 8, bottom: 8, left: 8, right: 8 }}
                style={[
                  styles.closeCircleBtn,
                  { backgroundColor: isDark ? 'rgba(255,255,255,0.10)' : '#F2FBF5' },
                ]}
              >
                <X size={18} color={isDark ? '#D1F5E8' : '#64746A'} />
              </PressableScale>
            </View>
            <Text style={[styles.modalSub, { color: isDark ? '#D1F5E8' : '#64746A' }]}>
              {selectedItem?.productName}
            </Text>

            <ScrollView
              style={styles.movementScroll}
              showsVerticalScrollIndicator={false}
              contentContainerStyle={{ paddingBottom: 8 }}
            >
              {movements.length === 0 ? (
                <Text
                  style={[styles.emptyMovementText, { color: isDark ? '#8BA899' : '#7E9180' }]}
                >
                  Belum ada riwayat mutasi barang.
                </Text>
              ) : (
                movements.map((mov) => (
                  <View
                    key={mov.id}
                    style={[
                      styles.movementRow,
                      {
                        borderBottomColor: isDark
                          ? 'rgba(255, 255, 255, 0.08)'
                          : '#EFF4F0',
                      },
                    ]}
                  >
                    <View
                      style={[
                        styles.movementIcon,
                        {
                          backgroundColor:
                            mov.type === 'masuk'
                              ? isDark
                                ? 'rgba(64, 145, 108, 0.30)'
                                : '#EAF5EE'
                              : isDark
                              ? 'rgba(239, 68, 68, 0.25)'
                              : '#FEF2F2',
                        },
                      ]}
                    >
                      {mov.type === 'masuk' ? (
                        <ArrowDown size={16} color={isDark ? '#D1F5E8' : '#2D6A4F'} />
                      ) : (
                        <ArrowUp size={16} color="#EF4444" />
                      )}
                    </View>
                    <View style={styles.movementDetails}>
                      <Text
                        style={[styles.movementReason, { color: isDark ? '#FFFFFF' : '#183326' }]}
                      >
                        {mov.reason}
                      </Text>
                      <Text
                        style={[styles.movementMeta, { color: isDark ? '#8BA899' : '#7E9180' }]}
                      >
                        {mov.date} · oleh {mov.performedBy}
                      </Text>
                    </View>
                    <Text
                      style={[
                        styles.movementQty,
                        mov.type === 'masuk'
                          ? { color: isDark ? '#D1F5E8' : '#2D6A4F' }
                          : styles.qtyRed,
                      ]}
                    >
                      {mov.type === 'masuk' ? `+${mov.quantity}` : `-${mov.quantity}`}
                    </Text>
                  </View>
                ))
              )}
            </ScrollView>
          </View>
        </View>
      </Modal>
    </SafeAreaView>
  );
}

const styles = StyleSheet.create({
  safeArea: {
    flex: 1,
  },
  decorativeOrbTopRight: {
    position: 'absolute',
    top: -80,
    right: -100,
    width: 300,
    height: 300,
    borderRadius: 150,
    overflow: 'hidden',
    borderWidth: 1,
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
  headerIconBadge: {
    width: 42,
    height: 42,
    borderRadius: 13,
    alignItems: 'center',
    justifyContent: 'center',
    borderWidth: 1,
    flexShrink: 0,
  },
  titleCol: {
    flex: 1,
    gap: 2,
    minWidth: 0,
  },
  eyebrowRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 5,
    marginBottom: 2,
  },
  eyebrowDot: {
    width: 5,
    height: 5,
    borderRadius: 3,
  },
  eyebrow: {
    fontSize: 10,
    fontWeight: '700',
    fontFamily: typography.fontFamily.bold,
    letterSpacing: 1,
  },
  screenTitle: {
    fontSize: 20,
    fontWeight: '800',
    fontFamily: typography.fontFamily.bold,
    letterSpacing: -0.3,
  },
  screenSubtitle: {
    fontSize: 11.5,
    fontFamily: typography.fontFamily.regular,
    marginTop: 1,
  },
  scrollContent: {
    paddingTop: 12,
  },
  kpiContainer: {
    paddingHorizontal: 16,
    gap: 10,
    marginBottom: 12,
  },
  kpiRow: {
    flexDirection: 'row',
    gap: 10,
  },
  kpiCardCustom: {
    flex: 1,
    minWidth: 0,
    padding: 13,
    borderRadius: 18,
    borderWidth: 1,
    gap: 8,
  },
  kpiCardTop: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    gap: 6,
  },
  kpiIconBox: {
    width: 34,
    height: 34,
    borderRadius: 11,
    alignItems: 'center',
    justifyContent: 'center',
  },
  kpiBadge: {
    paddingHorizontal: 7,
    paddingVertical: 3,
    borderRadius: 8,
    borderWidth: 1,
  },
  kpiBadgeText: {
    fontSize: 9.5,
    fontWeight: '700',
    fontFamily: typography.fontFamily.bold,
  },
  kpiTextCol: {
    gap: 2,
  },
  kpiLabel: {
    fontSize: 11,
    fontFamily: typography.fontFamily.medium,
  },
  kpiValue: {
    fontSize: 16,
    fontWeight: '800',
    fontFamily: typography.fontFamily.bold,
    letterSpacing: -0.2,
  },
  searchRow: {
    paddingHorizontal: 16,
    marginBottom: 10,
  },
  filterSection: {
    marginBottom: 8,
  },
  filterRowPadding: {
    paddingHorizontal: 16,
  },
  inventoryCard: {
    marginHorizontal: 16,
    marginBottom: 12,
    borderRadius: 20,
    borderWidth: 1,
    padding: 14,
    gap: 12,
    shadowColor: '#183326',
    shadowOffset: { width: 0, height: 3 },
    shadowOpacity: 0.05,
    shadowRadius: 10,
    elevation: 2,
    overflow: 'hidden',
  },
  cardHeader: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'flex-start',
    gap: 10,
  },
  productImgContainer: {
    width: 52,
    height: 52,
    borderRadius: 14,
    overflow: 'hidden',
    borderWidth: 1,
    flexShrink: 0,
  },
  productImg: {
    width: '100%',
    height: '100%',
  },
  cardHeaderLeft: {
    flex: 1,
    gap: 2,
    minWidth: 0,
  },
  skuRow: {
    flexDirection: 'row',
    alignItems: 'center',
  },
  itemSku: {
    fontSize: 10.5,
    fontFamily: typography.fontFamily.medium,
    letterSpacing: 0.2,
  },
  itemName: {
    fontSize: 13.5,
    fontWeight: '700',
    fontFamily: typography.fontFamily.bold,
    lineHeight: 18,
  },
  itemCategory: {
    fontSize: 11,
    fontFamily: typography.fontFamily.regular,
  },
  stockDetailsGrid: {
    flexDirection: 'row',
    borderRadius: 14,
    borderWidth: 1,
    padding: 10,
    justifyContent: 'space-between',
    gap: 6,
  },
  stockCol: {
    flex: 1,
    gap: 2,
    minWidth: 0,
  },
  stockColLabel: {
    fontSize: 10,
    fontFamily: typography.fontFamily.medium,
  },
  stockColVal: {
    fontSize: 12.5,
    fontWeight: '800',
    fontFamily: typography.fontFamily.bold,
  },
  supplierLocBox: {
    gap: 4,
    padding: 10,
    borderRadius: 12,
  },
  locRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 6,
  },
  locText: {
    fontSize: 11,
    fontFamily: typography.fontFamily.regular,
    flexShrink: 1,
  },
  actionsRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 8,
    paddingTop: 8,
    borderTopWidth: 1,
    flexWrap: 'wrap',
  },
  actionBtn: {
    flex: 1,
    minWidth: 80,
  },
  modalBackdrop: {
    flex: 1,
    backgroundColor: 'rgba(24, 51, 38, 0.55)',
    justifyContent: 'center',
    alignItems: 'center',
    padding: 20,
  },
  modalBox: {
    width: '100%',
    maxWidth: 400,
    maxHeight: '85%',
    borderRadius: 24,
    borderWidth: 1,
    padding: 22,
    gap: 12,
    shadowColor: '#183326',
    shadowOffset: { width: 0, height: 8 },
    shadowOpacity: 0.18,
    shadowRadius: 18,
    elevation: 8,
  },
  modalTitle: {
    fontSize: 16,
    fontWeight: '800',
    fontFamily: typography.fontFamily.bold,
    flex: 1,
  },
  modalSub: {
    fontSize: 12,
    fontFamily: typography.fontFamily.regular,
  },
  modalActions: {
    flexDirection: 'row',
    justifyContent: 'flex-end',
    gap: 10,
    marginTop: 6,
  },
  movementHeader: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
    gap: 8,
  },
  closeCircleBtn: {
    width: 32,
    height: 32,
    borderRadius: 16,
    alignItems: 'center',
    justifyContent: 'center',
    flexShrink: 0,
  },
  movementScroll: {
    marginTop: 12,
    flexGrow: 0,
  },
  emptyMovementText: {
    fontSize: 12,
    fontFamily: typography.fontFamily.regular,
    textAlign: 'center',
    paddingVertical: 20,
  },
  movementRow: {
    flexDirection: 'row',
    alignItems: 'center',
    paddingVertical: 10,
    borderBottomWidth: 1,
    gap: 10,
  },
  movementIcon: {
    width: 32,
    height: 32,
    borderRadius: 10,
    alignItems: 'center',
    justifyContent: 'center',
    flexShrink: 0,
  },
  movementDetails: {
    flex: 1,
    gap: 2,
    minWidth: 0,
  },
  movementReason: {
    fontSize: 12,
    fontWeight: '700',
    fontFamily: typography.fontFamily.bold,
  },
  movementMeta: {
    fontSize: 10.5,
    fontFamily: typography.fontFamily.regular,
  },
  movementQty: {
    fontSize: 13,
    fontWeight: '800',
    fontFamily: typography.fontFamily.bold,
    flexShrink: 0,
  },
  qtyRed: {
    color: '#EF4444',
  },
});
