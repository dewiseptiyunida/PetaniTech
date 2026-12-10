import React, { useEffect, useState, useMemo } from 'react';
import {
  StyleSheet,
  Text,
  View,
  ScrollView,
  Image,
  Modal,
  TouchableOpacity,
  ActivityIndicator,
} from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';
import { LinearGradient } from 'expo-linear-gradient';
import { useProductStore } from '@/store/useProductStore';
import { ProductFilterTab, Product } from '@/types';
import { ProductCard } from '@/components/cards/ProductCard';
import { Button } from '@/components/common/Button';
import { Badge } from '@/components/common/Badge';
import { FilterChip, FilterChipGroup } from '@/components/common/FilterChip';
import { EmptyState } from '@/components/common/EmptyState';
import { LoadingState } from '@/components/common/LoadingState';
import { ConfirmationModal } from '@/components/common/ConfirmationModal';
import { SellerVerificationBanner } from '@/components/common/SellerVerificationBanner';
import { FadeInUp, PressableScale } from '@/components/common/Motion';
import { SearchInput } from '@/components/forms/SearchInput';
import { Input } from '@/components/forms/Input';
import { ProductFormModal } from '@/components/products/ProductFormModal';
import { useAuthStore } from '@/store/useAuthStore';
import { formatRupiah, PRODUCT_CATEGORIES } from '@/constants';
import { resolveProductImage } from '@/utils/productImage';
import {
  isNegativeNumericInput,
  rejectNegativeInput,
  showSellerAlert,
} from '@/utils/validation';
import { typography } from '@/theme/typography';
import { useTheme } from '@/theme/ThemeContext';
import { useBottomTabSpace } from '@/navigation/hooks';
import {
  Plus,
  Edit2,
  Boxes,
  X,
  Package,
  RotateCw,
  CheckCircle2,
  AlertTriangle,
  AlertCircle,
} from 'lucide-react-native';

const STATUS_TABS: { key: ProductFilterTab; label: string }[] = [
  { key: 'all', label: 'Semua' },
  { key: 'active', label: 'Aktif' },
  { key: 'low_stock', label: 'Stok Menipis' },
  { key: 'out_of_stock', label: 'Habis' },
  { key: 'review', label: 'Review' },
];

export function ProductsScreen() {
  const { colors: themeColors, isDark } = useTheme();
  const bottomSpace = useBottomTabSpace(28);
  const user = useAuthStore((state) => state.user);
  const isVerifiedSeller = user?.status === 'Seller Terverifikasi';

  const {
    products,
    isLoading,
    activeTab,
    searchQuery,
    selectedCategory,
    fetchProducts,
    setActiveTab,
    setSearchQuery,
    setSelectedCategory,
    addProduct,
    updateProduct,
    deleteProduct,
    updateStock,
  } = useProductStore();

  const [isAddModalOpen, setIsAddModalOpen] = useState(false);
  const [editingProduct, setEditingProduct] = useState<Product | null>(null);
  const [detailProduct, setDetailProduct] = useState<Product | null>(null);
  const [stockModalProduct, setStockModalProduct] = useState<Product | null>(null);
  const [newStockInput, setNewStockInput] = useState('');
  const [stockError, setStockError] = useState<string | null>(null);
  const [isStockSaving, setIsStockSaving] = useState(false);

  // Delete confirmation state
  const [deleteTargetProduct, setDeleteTargetProduct] = useState<Product | null>(null);
  const [isDeleting, setIsDeleting] = useState(false);
  const [isRefreshing, setIsRefreshing] = useState(false);

  const handleRefresh = async () => {
    setIsRefreshing(true);
    try {
      await fetchProducts();
    } finally {
      setIsRefreshing(false);
    }
  };

  useEffect(() => {
    fetchProducts();
  }, [fetchProducts]);

  // Status counts for filter chips
  const activeCount = useMemo(
    () => products.filter((p) => p.status === 'Aktif').length,
    [products]
  );
  const lowStockCount = useMemo(
    () => products.filter((p) => p.stock > 0 && p.stock <= p.minStockAlert).length,
    [products]
  );
  const outOfStockCount = useMemo(
    () => products.filter((p) => p.stock === 0).length,
    [products]
  );
  const reviewCount = useMemo(
    () => products.filter((p) => p.status === 'Sedang Diperiksa').length,
    [products]
  );

  const getTabCount = (key: ProductFilterTab): number | undefined => {
    switch (key) {
      case 'all':
        return products.length;
      case 'active':
        return activeCount;
      case 'low_stock':
        return lowStockCount;
      case 'out_of_stock':
        return outOfStockCount;
      case 'review':
        return reviewCount;
      default:
        return undefined;
    }
  };

  const handleStockSave = async () => {
    if (!stockModalProduct) return;
    if (isNegativeNumericInput(newStockInput)) {
      const msg = 'Jumlah stok tidak boleh bernilai minus (minimal 0).';
      setStockError(msg);
      showSellerAlert('Stok Tidak Valid', msg, 'error');
      return;
    }
    if (newStockInput.trim() === '') {
      const msg = 'Masukkan jumlah stok terlebih dahulu.';
      setStockError(msg);
      showSellerAlert('Stok Tidak Valid', msg, 'error');
      return;
    }
    const num = parseInt(newStockInput, 10);
    if (isNaN(num) || num < 0) {
      const msg = 'Jumlah stok tidak boleh bernilai minus (minimal 0).';
      setStockError(msg);
      showSellerAlert('Stok Tidak Valid', msg, 'error');
      return;
    }

    setIsStockSaving(true);
    try {
      await updateStock(stockModalProduct.id, num);
      setStockModalProduct(null);
      setNewStockInput('');
      setStockError(null);
      showSellerAlert('Stok Diperbarui', `Stok ${stockModalProduct.name} menjadi ${num} ${stockModalProduct.unit}.`, 'success');
    } catch (err) {
      const msg = err instanceof Error ? err.message : 'Gagal memperbarui stok.';
      setStockError(msg);
      showSellerAlert('Gagal Menyimpan Stok', msg, 'error');
    } finally {
      setIsStockSaving(false);
    }
  };

  const handleConfirmDelete = async () => {
    if (!deleteTargetProduct) return;
    setIsDeleting(true);
    try {
      await deleteProduct(deleteTargetProduct.id);
      if (detailProduct?.id === deleteTargetProduct.id) {
        setDetailProduct(null);
      }
      setDeleteTargetProduct(null);
    } finally {
      setIsDeleting(false);
    }
  };

  const requireVerifiedSeller = (): boolean => {
    if (isVerifiedSeller) return true;
    showSellerAlert(
      'Menunggu Verifikasi Admin',
      `Akun toko Anda berstatus "${user?.status || 'Menunggu Verifikasi'}". Anda dapat menambahkan atau menjual produk setelah KTP & NPWP diverifikasi oleh Admin.`,
      'error'
    );
    return false;
  };

  const handleOpenAddModal = () => {
    if (!requireVerifiedSeller()) return;
    setEditingProduct(null);
    setIsAddModalOpen(true);
  };

  const getStatusBadgeVariant = (status: Product['status']): 'brand' | 'warning' | 'danger' | 'neutral' => {
    switch (status) {
      case 'Aktif':
        return 'brand';
      case 'Stok Menipis':
        return 'warning';
      case 'Habis':
        return 'danger';
      case 'Sedang Diperiksa':
      default:
        return 'neutral';
    }
  };

  return (
    <SafeAreaView
      style={[styles.safeArea, { backgroundColor: isDark ? themeColors.background : '#FAF9F6' }]}
      edges={['top']}
    >
      {/* 1. Subtle Botanical Canvas Gradient (Matches Login/Register Source of Truth) */}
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

      <View style={styles.decorativeOrbMiddleLeft} pointerEvents="none">
        <LinearGradient
          colors={
            isDark
              ? ['rgba(236, 243, 158, 0.16)', 'rgba(144, 169, 85, 0.04)', 'transparent']
              : ['rgba(236, 243, 158, 0.22)', 'rgba(209, 245, 232, 0.08)', 'transparent']
          }
          start={{ x: 0.3, y: 0.3 }}
          end={{ x: 1, y: 1 }}
          style={StyleSheet.absoluteFill}
        />
      </View>

      {/* Main Screen ScrollView with Native Sticky Header (Indices [1]) */}
      <ScrollView
        style={styles.mainScrollView}
        contentContainerStyle={[styles.mainScrollContent, { paddingBottom: bottomSpace + 40 }]}
        showsVerticalScrollIndicator={false}
        stickyHeaderIndices={[1]}
      >
        {/* Child 0: Non-sticky Top Area (Header Bubble & Search Bar scroll away) */}
        <View style={styles.nonStickyHeaderArea}>
          {/* 3. Screen Header — Premium Organic Bubble Header */}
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
                    : ['#FFFFFF', '#F2F8F4']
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
                      : 'rgba(64, 145, 108, 0.06)',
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

              {/* Baris 1: Label pill horizontal di kiri & Tombol refresh circular di kanan */}
              <View style={styles.headerRowOne}>
                <View
                  style={[
                    styles.eyebrowPill,
                    {
                      backgroundColor: isDark ? 'rgba(209, 245, 232, 0.12)' : '#EAF5EE',
                      borderColor: isDark ? 'rgba(209, 245, 232, 0.22)' : '#CDE5D6',
                    },
                  ]}
                >
                  <Text
                    style={[
                      styles.eyebrowPillText,
                      { color: isDark ? themeColors.mint : themeColors.primary },
                    ]}
                    numberOfLines={1}
                  >
                    KATALOG & PRODUK
                  </Text>
                </View>

                <PressableScale
                  onPress={handleRefresh}
                  disabled={isRefreshing || isLoading}
                  hitSlop={{ top: 8, bottom: 8, left: 8, right: 8 }}
                  style={[
                    styles.refreshCircleBtn,
                    {
                      backgroundColor: isDark ? 'rgba(209, 245, 232, 0.10)' : '#F2F8F4',
                      borderColor: isDark ? 'rgba(209, 245, 232, 0.18)' : '#D6E5DC',
                    },
                  ]}
                  accessibilityLabel="Segarkan katalog produk"
                >
                  {isRefreshing ? (
                    <ActivityIndicator size="small" color={isDark ? themeColors.mint : themeColors.primary} />
                  ) : (
                    <RotateCw size={15} color={isDark ? themeColors.mint : themeColors.primary} />
                  )}
                </PressableScale>
              </View>

              {/* Baris 2: Judul "Manajemen Produk" */}
              <Text
                style={[
                  styles.bubbleHeaderTitle,
                  { color: isDark ? '#FFFFFF' : '#143826' },
                ]}
              >
                Manajemen Produk
              </Text>

              {/* Baris 3: Tombol "Tambah Produk" rata kanan bergradien hijau */}
              <View style={styles.headerRowFour}>
                <PressableScale
                  onPress={handleOpenAddModal}
                  style={[styles.headerAddBtn, !isVerifiedSeller && { opacity: 0.55 }]}
                  accessibilityRole="button"
                  accessibilityLabel="Tambah Produk"
                >
                  <LinearGradient
                    colors={themeColors.gradients.button as unknown as [string, string, ...string[]]}
                    start={{ x: 0, y: 0 }}
                    end={{ x: 1, y: 0.8 }}
                    style={styles.headerAddBtnGradient}
                  >
                    <Plus size={14} color="#FFFFFF" strokeWidth={2.5} />
                    <Text style={styles.headerAddBtnText}>Tambah Produk</Text>
                  </LinearGradient>
                </PressableScale>
              </View>
            </View>
          </FadeInUp>

          {/* Search Input Container */}
          <FadeInUp delay={40}>
            <View style={styles.searchContainer}>
              <SearchInput
                value={searchQuery}
                onChangeText={setSearchQuery}
                placeholder="Cari nama produk, SKU, kategori..."
                variant="glass"
                style={styles.searchBarInput}
              />
            </View>
            <SellerVerificationBanner compact />
          </FadeInUp>
        </View>

        {/* Child 1: STICKY FILTER & STOCK SUMMARY CONTAINER */}
        <View
          style={[
            styles.stickyFilterContainer,
            {
              backgroundColor: isDark ? themeColors.background : '#FAF9F6',
              borderBottomColor: isDark ? 'rgba(209, 245, 232, 0.16)' : '#DCEAE1',
            },
          ]}
        >
          {/* 1. Status Filter Tabs */}
          <View style={styles.tabsSection}>
            <FilterChipGroup contentContainerStyle={styles.chipsRowPadding}>
              {STATUS_TABS.map((tab) => {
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

          {/* 2. Category Filter Chips */}
          <View style={styles.categorySection}>
            <FilterChipGroup contentContainerStyle={styles.chipsRowPadding}>
              {PRODUCT_CATEGORIES.map((cat) => {
                const isSelected = selectedCategory === cat;
                return (
                  <FilterChip
                    key={cat}
                    label={cat}
                    selected={isSelected}
                    size="sm"
                    onPress={() => setSelectedCategory(cat)}
                  />
                );
              })}
            </FilterChipGroup>
          </View>

          {/* 3. Quick Product KPI Compact Summary Strip */}
          <View style={styles.summaryBarWrap}>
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
                  <Package size={11} color={isDark ? themeColors.mint : themeColors.primary} />
                </View>
                <View style={styles.summaryTextWrap}>
                  <Text style={[styles.summaryNum, { color: isDark ? '#FFFFFF' : '#143826' }]}>
                    {products.length}
                  </Text>
                  <Text style={[styles.summaryName, { color: isDark ? '#A7C4B5' : '#64746A' }]}>
                    Total
                  </Text>
                </View>
              </TouchableOpacity>

              <View style={[styles.summaryDivider, { backgroundColor: isDark ? 'rgba(209, 245, 232, 0.12)' : '#E5EDE7' }]} />

              {/* Segment 2: Aktif */}
              <TouchableOpacity
                activeOpacity={0.7}
                onPress={() => setActiveTab('active')}
                style={[
                  styles.summaryItem,
                  activeTab === 'active' && (isDark ? styles.summaryItemActiveDark : styles.summaryItemActiveLight),
                ]}
              >
                <View style={[styles.summaryDot, { backgroundColor: isDark ? 'rgba(82, 183, 136, 0.20)' : '#E8F5EE' }]}>
                  <CheckCircle2 size={11} color={isDark ? '#74C69D' : '#2D6A4F'} />
                </View>
                <View style={styles.summaryTextWrap}>
                  <Text style={[styles.summaryNum, { color: isDark ? '#74C69D' : '#2D6A4F' }]}>
                    {activeCount}
                  </Text>
                  <Text style={[styles.summaryName, { color: isDark ? '#A7C4B5' : '#64746A' }]}>
                    Aktif
                  </Text>
                </View>
              </TouchableOpacity>

              <View style={[styles.summaryDivider, { backgroundColor: isDark ? 'rgba(209, 245, 232, 0.12)' : '#E5EDE7' }]} />

              {/* Segment 3: Menipis */}
              <TouchableOpacity
                activeOpacity={0.7}
                onPress={() => setActiveTab('low_stock')}
                style={[
                  styles.summaryItem,
                  activeTab === 'low_stock' && (isDark ? styles.summaryItemActiveDark : styles.summaryItemActiveLight),
                ]}
              >
                <View style={[styles.summaryDot, { backgroundColor: isDark ? 'rgba(245, 158, 11, 0.20)' : '#FEF3C7' }]}>
                  <AlertTriangle size={11} color="#D97706" />
                </View>
                <View style={styles.summaryTextWrap}>
                  <Text style={[styles.summaryNum, { color: '#D97706' }]}>
                    {lowStockCount}
                  </Text>
                  <Text style={[styles.summaryName, { color: isDark ? '#FCD34D' : '#B45309' }]}>
                    Menipis
                  </Text>
                </View>
              </TouchableOpacity>

              <View style={[styles.summaryDivider, { backgroundColor: isDark ? 'rgba(209, 245, 232, 0.12)' : '#E5EDE7' }]} />

              {/* Segment 4: Habis */}
              <TouchableOpacity
                activeOpacity={0.7}
                onPress={() => setActiveTab('out_of_stock')}
                style={[
                  styles.summaryItem,
                  activeTab === 'out_of_stock' && (isDark ? styles.summaryItemActiveDark : styles.summaryItemActiveLight),
                ]}
              >
                <View style={[styles.summaryDot, { backgroundColor: isDark ? 'rgba(239, 68, 68, 0.20)' : '#FEE2E2' }]}>
                  <AlertCircle size={11} color="#EF4444" />
                </View>
                <View style={styles.summaryTextWrap}>
                  <Text style={[styles.summaryNum, { color: '#EF4444' }]}>
                    {outOfStockCount}
                  </Text>
                  <Text style={[styles.summaryName, { color: isDark ? '#FCA5A5' : '#B91C1C' }]}>
                    Habis
                  </Text>
                </View>
              </TouchableOpacity>
            </View>
          </View>
        </View>

        {/* Child 2: Product Cards List (Normal scrolling underneath sticky area) */}
        <View style={styles.listContent}>
          {isLoading && products.length === 0 ? (
            <LoadingState message="Memuat katalog produk..." style={styles.loadingState} />
          ) : products.length === 0 ? (
            <EmptyState
              variant="products"
              title="Tidak Ada Produk"
              description={
                isVerifiedSeller
                  ? 'Tidak ada produk pertanian yang cocok dengan pencarian atau filter yang dipilih.'
                  : 'Produk dapat ditambahkan setelah akun toko Anda diverifikasi oleh Admin.'
              }
              action={
                isVerifiedSeller
                  ? {
                      label: 'Tambah Produk',
                      onPress: handleOpenAddModal,
                    }
                  : undefined
              }
            />
          ) : (
            products.map((product, index) => (
              <FadeInUp key={product.id} delay={110 + Math.min(index, 6) * 35}>
                <ProductCard
                  product={product}
                  onPress={() => setDetailProduct(product)}
                  onUpdateStock={() => {
                    if (!requireVerifiedSeller()) return;
                    setStockModalProduct(product);
                    setNewStockInput(String(product.stock));
                  }}
                  onEdit={() => {
                    if (!requireVerifiedSeller()) return;
                    setEditingProduct(product);
                    setIsAddModalOpen(true);
                  }}
                  onDelete={() => {
                    if (!requireVerifiedSeller()) return;
                    setDeleteTargetProduct(product);
                  }}
                />
              </FadeInUp>
            ))
          )}
        </View>
      </ScrollView>

      {/* DETAIL PRODUK MODAL */}
      <Modal
        visible={!!detailProduct}
        transparent
        animationType="slide"
        onRequestClose={() => setDetailProduct(null)}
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
            <View
              style={[
                styles.detailModalHeader,
                { borderBottomColor: isDark ? 'rgba(255, 255, 255, 0.10)' : '#EFF4F0' },
              ]}
            >
              <View style={styles.detailHeaderLeft}>
                <Package size={18} color={themeColors.primary} />
                <Text style={[styles.detailModalTitle, { color: isDark ? '#FFFFFF' : '#183326' }]}>
                  Detail Produk
                </Text>
              </View>
              <PressableScale
                onPress={() => setDetailProduct(null)}
                style={[
                  styles.closeBtn,
                  {
                    backgroundColor: isDark ? 'rgba(255, 255, 255, 0.10)' : '#F2FBF5',
                  },
                ]}
                hitSlop={{ top: 8, bottom: 8, left: 8, right: 8 }}
                accessibilityLabel="Tutup detail produk"
              >
                <X size={18} color={isDark ? '#D1F5E8' : '#64746A'} />
              </PressableScale>
            </View>

            {detailProduct && (
              <ScrollView showsVerticalScrollIndicator={false} contentContainerStyle={styles.detailContent}>
                {/* Hero Product Image */}
                <View
                  style={[
                    styles.detailHeroImageWrapper,
                    {
                      backgroundColor: isDark ? 'rgba(255, 255, 255, 0.05)' : '#FAF9F6',
                      borderColor: isDark ? 'rgba(209, 245, 232, 0.18)' : '#DDE8E0',
                    },
                  ]}
                >
                  <Image
                    source={resolveProductImage(detailProduct.image, detailProduct.name)}
                    style={styles.detailHeroImage}
                    resizeMode="contain"
                  />
                  <View style={styles.detailHeroBadgeRow}>
                    <Badge variant="brand" size="sm">
                      {detailProduct.category}
                    </Badge>
                    <Badge variant={getStatusBadgeVariant(detailProduct.status)} size="sm" dot>
                      {detailProduct.status}
                    </Badge>
                  </View>
                </View>

                {/* Product Title & Price */}
                <Text style={[styles.detailProductName, { color: isDark ? '#FFFFFF' : '#183326' }]}>
                  {detailProduct.name}
                </Text>

                <View style={styles.detailPriceRow}>
                  <Text style={[styles.detailPrice, { color: isDark ? '#ECF39E' : themeColors.primaryDark }]}>
                    {formatRupiah(detailProduct.price)}
                  </Text>
                  {detailProduct.originalPrice ? (
                    <Text style={[styles.detailOriginalPrice, { color: isDark ? '#8BA899' : '#7E9180' }]}>
                      {formatRupiah(detailProduct.originalPrice)}
                    </Text>
                  ) : null}
                </View>

                {/* Spec Summary Card */}
                <View
                  style={[
                    styles.detailSpecCard,
                    {
                      backgroundColor: isDark ? 'rgba(64, 145, 108, 0.20)' : '#F2FBF5',
                      borderColor: isDark ? 'rgba(209, 245, 232, 0.22)' : '#DDE8E0',
                    },
                  ]}
                >
                  <View style={styles.specItem}>
                    <Text style={[styles.specLabel, { color: isDark ? '#D1F5E8' : '#64746A' }]}>SKU Toko</Text>
                    <Text style={[styles.specValue, { color: isDark ? '#FFFFFF' : '#183326' }]}>{detailProduct.sku}</Text>
                  </View>
                  <View style={[styles.specDivider, { backgroundColor: isDark ? 'rgba(255, 255, 255, 0.10)' : '#DDE8E0' }]} />
                  <View style={styles.specItem}>
                    <Text style={[styles.specLabel, { color: isDark ? '#D1F5E8' : '#64746A' }]}>Sisa Stok</Text>
                    <Text style={[styles.specValue, { color: isDark ? '#D1F5E8' : themeColors.primary }]}>
                      {detailProduct.stock} {detailProduct.unit}
                    </Text>
                  </View>
                  <View style={[styles.specDivider, { backgroundColor: isDark ? 'rgba(255, 255, 255, 0.10)' : '#DDE8E0' }]} />
                  <View style={styles.specItem}>
                    <Text style={[styles.specLabel, { color: isDark ? '#D1F5E8' : '#64746A' }]}>Terjual</Text>
                    <Text style={[styles.specValue, { color: isDark ? '#FFFFFF' : '#183326' }]}>{detailProduct.soldCount} pcs</Text>
                  </View>
                </View>

                {/* Description */}
                <View style={styles.detailDescSection}>
                  <Text style={[styles.detailSectionTitle, { color: isDark ? '#FFFFFF' : '#183326' }]}>
                    Deskripsi & Spesifikasi
                  </Text>
                  <Text style={[styles.detailDescText, { color: isDark ? '#D1F5E8' : '#64746A' }]}>
                    {detailProduct.description}
                  </Text>
                </View>

                {/* Action Buttons */}
                <View style={styles.detailActionsRow}>
                  <Button
                    variant="secondary"
                    size="md"
                    style={{ flex: 1 }}
                    leftIcon={<Boxes size={16} color={isDark ? '#D1F5E8' : themeColors.primaryDark} />}
                    onPress={() => {
                      const p = detailProduct;
                      setDetailProduct(null);
                      setStockModalProduct(p);
                      setNewStockInput(String(p.stock));
                    }}
                  >
                    Ubah Stok
                  </Button>

                  <Button
                    variant="primary"
                    size="md"
                    style={{ flex: 1 }}
                    leftIcon={<Edit2 size={16} color="#FFFFFF" />}
                    onPress={() => {
                      const p = detailProduct;
                      setDetailProduct(null);
                      setEditingProduct(p);
                      setIsAddModalOpen(true);
                    }}
                  >
                    Edit Produk
                  </Button>
                </View>
              </ScrollView>
            )}
          </View>
        </View>
      </Modal>

      {/* ADD / EDIT PRODUCT MODAL */}
      {isAddModalOpen && (
        <ProductFormModal
          isOpen={isAddModalOpen}
          onClose={() => setIsAddModalOpen(false)}
          initialData={
            editingProduct
              ? {
                  name: editingProduct.name,
                  category: editingProduct.category,
                  price: editingProduct.price,
                  stock: editingProduct.stock,
                  unit: editingProduct.unit,
                  description: editingProduct.description,
                  minStockAlert: editingProduct.minStockAlert,
                  image: editingProduct.image,
                }
              : undefined
          }
          onSubmit={async (data) => {
            if (editingProduct) {
              await updateProduct(editingProduct.id, data);
            } else {
              await addProduct(data);
            }
            fetchProducts();
          }}
        />
      )}

      {/* QUICK STOCK MODAL */}
      <Modal
        visible={!!stockModalProduct}
        transparent
        animationType="fade"
        onRequestClose={() => setStockModalProduct(null)}
      >
        <View style={styles.modalBackdrop}>
          <View
            style={[
              styles.stockModalBox,
              {
                backgroundColor: isDark ? 'rgba(22, 58, 38, 0.98)' : '#FFFFFF',
                borderColor: isDark ? 'rgba(209, 245, 232, 0.20)' : '#DDE8E0',
              },
            ]}
          >
            <Text style={[styles.stockModalTitle, { color: isDark ? '#FFFFFF' : '#183326' }]}>
              Ubah Jumlah Stok
            </Text>
            <Text style={[styles.stockModalDesc, { color: isDark ? '#D1F5E8' : '#64746A' }]}>
              {stockModalProduct?.name} ({stockModalProduct?.unit})
            </Text>
            <Input
              value={newStockInput}
              onChangeText={(val) => rejectNegativeInput(val, 'Jumlah stok', setNewStockInput, setStockError)}
              keyboardType="numeric"
              placeholder="0"
              error={stockError ?? undefined}
              autoFocus
            />
            <View style={styles.stockModalActions}>
              <Button
                variant="ghost"
                size="sm"
                onPress={() => setStockModalProduct(null)}
              >
                Batal
              </Button>
              <Button
                variant="primary"
                size="sm"
                onPress={handleStockSave}
                isLoading={isStockSaving}
              >
                Simpan Stok
              </Button>
            </View>
          </View>
        </View>
      </Modal>

      {/* CONFIRMATION MODAL FOR DELETE */}
      <ConfirmationModal
        isOpen={!!deleteTargetProduct}
        onClose={() => setDeleteTargetProduct(null)}
        onConfirm={handleConfirmDelete}
        title="Hapus Produk?"
        message={`Apakah Anda yakin ingin menghapus "${deleteTargetProduct?.name}" dari katalog toko? Pembeli tidak akan dapat menemukan atau memesan produk ini lagi.`}
        confirmLabel="Hapus Produk"
        cancelLabel="Batal"
        type="danger"
        isLoading={isDeleting}
      />
    </SafeAreaView>
  );
}

const styles = StyleSheet.create({
  safeArea: {
    flex: 1,
  },
  mainScrollView: {
    flex: 1,
  },
  mainScrollContent: {
    flexGrow: 1,
  },
  nonStickyHeaderArea: {
    width: '100%',
  },
  stickyFilterContainer: {
    width: '100%',
    paddingTop: 8,
    paddingBottom: 4,
    zIndex: 20,
    elevation: 4,
    borderBottomWidth: 1,
    shadowColor: '#183326',
    shadowOffset: { width: 0, height: 4 },
    shadowOpacity: 0.05,
    shadowRadius: 8,
  },
  summaryBarWrap: {
    width: '100%',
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
  decorativeOrbMiddleLeft: {
    position: 'absolute',
    top: 360,
    left: -80,
    width: 240,
    height: 240,
    borderRadius: 120,
    overflow: 'hidden',
  },
  // 1. Header Styles — Premium Organic Bubble Header (4-Row Layout)
  bubbleHeroHeader: {
    paddingHorizontal: 16,
    paddingTop: 12,
    paddingBottom: 14,
    borderBottomLeftRadius: 28,
    borderBottomRightRadius: 28,
    borderBottomWidth: 1.2,
    position: 'relative',
    overflow: 'hidden',
    shadowColor: '#183326',
    shadowOffset: { width: 0, height: 4 },
    shadowOpacity: 0.04,
    shadowRadius: 10,
    elevation: 3,
  },
  headerDecorBubble: {
    position: 'absolute',
    top: -18,
    right: -10,
    width: 110,
    height: 110,
    borderRadius: 55,
    borderWidth: 1,
  },
  sheenLine: {
    position: 'absolute',
    top: 0,
    left: 0,
    right: 0,
    height: 1.5,
  },
  headerRowOne: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    marginBottom: 8,
  },
  eyebrowPill: {
    paddingHorizontal: 10,
    paddingVertical: 4.5,
    borderRadius: 20,
    borderWidth: 1,
    alignSelf: 'flex-start',
  },
  eyebrowPillText: {
    fontSize: 10,
    fontWeight: '700',
    fontFamily: typography.fontFamily.bold,
    letterSpacing: 0.9,
  },
  refreshCircleBtn: {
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
  bubbleHeaderTitle: {
    fontSize: 24,
    fontWeight: '800',
    fontFamily: typography.fontFamily.extrabold,
    letterSpacing: -0.4,
    lineHeight: 30,
  },
  headerRowFour: {
    flexDirection: 'row',
    justifyContent: 'flex-end',
    alignItems: 'center',
    alignSelf: 'flex-end',
    marginTop: 8,
  },
  headerAddBtn: {
    alignSelf: 'flex-end',
    borderRadius: 20,
    overflow: 'hidden',
    shadowColor: '#2D6A4F',
    shadowOffset: { width: 0, height: 2 },
    shadowOpacity: 0.16,
    shadowRadius: 4,
    elevation: 2,
  },
  headerAddBtnGradient: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    paddingHorizontal: 14,
    paddingVertical: 8,
    borderRadius: 20,
    gap: 6,
  },
  headerAddBtnText: {
    color: '#FFFFFF',
    fontSize: 12,
    fontWeight: '700',
    fontFamily: typography.fontFamily.bold,
    letterSpacing: 0.2,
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
  categorySection: {
    marginBottom: 10,
  },
  chipsRowPadding: {
    paddingHorizontal: 16,
  },

  // 3. Compact Horizontal Summary Strip (Responsive 4 Segments on 320dp)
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
    fontSize: 9.5,
    fontFamily: typography.fontFamily.semibold,
  },
  summaryDivider: {
    width: 1,
    height: 20,
    marginHorizontal: 2,
  },
  listContent: {
    paddingHorizontal: 16,
    gap: 12,
    paddingTop: 2,
  },
  loadingState: {
    paddingVertical: 40,
  },
  modalBackdrop: {
    flex: 1,
    backgroundColor: 'rgba(24, 51, 38, 0.55)',
    justifyContent: 'flex-end',
  },
  detailModalBox: {
    borderTopLeftRadius: 28,
    borderTopRightRadius: 28,
    borderWidth: 1,
    borderBottomWidth: 0,
    maxHeight: '85%',
    overflow: 'hidden',
  },
  detailModalHeader: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    paddingHorizontal: 20,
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
    fontWeight: '700',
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
    padding: 20,
    gap: 14,
  },
  detailHeroImageWrapper: {
    width: '100%',
    height: 190,
    borderRadius: 20,
    borderWidth: 1,
    alignItems: 'center',
    justifyContent: 'center',
    position: 'relative',
    overflow: 'hidden',
  },
  detailHeroImage: {
    width: '80%',
    height: '80%',
  },
  detailHeroBadgeRow: {
    position: 'absolute',
    top: 10,
    right: 10,
    flexDirection: 'row',
    gap: 6,
  },
  detailProductName: {
    fontSize: 18,
    fontWeight: '700',
    fontFamily: typography.fontFamily.bold,
    lineHeight: 24,
  },
  detailPriceRow: {
    flexDirection: 'row',
    alignItems: 'baseline',
    gap: 10,
  },
  detailPrice: {
    fontSize: 22,
    fontWeight: '800',
    fontFamily: typography.fontFamily.extrabold,
    letterSpacing: -0.4,
  },
  detailOriginalPrice: {
    fontSize: 14,
    fontFamily: typography.fontFamily.regular,
    textDecorationLine: 'line-through',
  },
  detailSpecCard: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-around',
    paddingVertical: 12,
    paddingHorizontal: 8,
    borderRadius: 16,
    borderWidth: 1,
  },
  specItem: {
    alignItems: 'center',
    gap: 3,
    flex: 1,
  },
  specDivider: {
    width: 1,
    height: 28,
  },
  specLabel: {
    fontSize: 10.5,
    fontFamily: typography.fontFamily.medium,
  },
  specValue: {
    fontSize: 12.5,
    fontWeight: '700',
    fontFamily: typography.fontFamily.bold,
  },
  detailDescSection: {
    gap: 6,
  },
  detailSectionTitle: {
    fontSize: 13.5,
    fontWeight: '700',
    fontFamily: typography.fontFamily.bold,
  },
  detailDescText: {
    fontSize: 12.5,
    lineHeight: 18,
    fontFamily: typography.fontFamily.regular,
  },
  detailActionsRow: {
    flexDirection: 'row',
    gap: 10,
    marginTop: 6,
    marginBottom: 8,
  },
  stockModalBox: {
    margin: 24,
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
  stockModalTitle: {
    fontSize: 17,
    fontWeight: '700',
    fontFamily: typography.fontFamily.bold,
  },
  stockModalDesc: {
    fontSize: 12.5,
    fontFamily: typography.fontFamily.regular,
    marginTop: -4,
  },
  stockModalActions: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'flex-end',
    gap: 10,
    marginTop: 6,
  },
});