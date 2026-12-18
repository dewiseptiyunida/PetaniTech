import React, { useState, useEffect, useCallback } from 'react';
import {
  StyleSheet,
  Text,
  TouchableOpacity,
  View,
  ScrollView,
  Modal,
  Alert,
  RefreshControl,
} from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';
import { LinearGradient } from 'expo-linear-gradient';
import { promotionService } from '@/services/promotionService';
import { Promotion, PromotionType, PromotionStatus } from '@/types';
import { Card } from '@/components/cards/Card';
import { Button } from '@/components/common/Button';
import { Badge } from '@/components/common/Badge';
import { EmptyState } from '@/components/common/EmptyState';
import { FilterChip, FilterChipGroup } from '@/components/common/FilterChip';
import { FadeInUp, PressableScale } from '@/components/common/Motion';
import { ConfirmationModal } from '@/components/common/ConfirmationModal';
import { SellerVerificationBanner } from '@/components/common/SellerVerificationBanner';
import { SearchInput } from '@/components/forms/SearchInput';
import { Input } from '@/components/forms/Input';
import { useAuthStore } from '@/store/useAuthStore';
import { formatRupiah } from '@/constants';
import {
  isNegativeNumericInput,
  rejectNegativeInput,
  showSellerAlert,
} from '@/utils/validation';
import { typography } from '@/theme/typography';
import { useTheme } from '@/theme/ThemeContext';
import { useBottomTabSpace, useSellerNavigation } from '@/navigation/hooks';
import {
  ArrowLeft,
  Plus,
  Tag,
  Percent,
  Calendar,
  X,
  Ticket,
  Clock,
  Sparkles,
  Edit2,
  Trash2,
  Power,
} from 'lucide-react-native';

const PROMO_TYPES: PromotionType[] = ['Diskon Produk', 'Voucher', 'Campaign'];
const PROMO_CATEGORIES = ['Semua Kategori', 'Pupuk', 'Pestisida', 'Benih', 'Alat Pertanian'];
const DURATION_OPTIONS = [7, 14, 30];

export function PromotionsScreen() {
  const { colors: themeColors, isDark } = useTheme();
  const navigation = useSellerNavigation();
  const bottomSpace = useBottomTabSpace(28);
  const user = useAuthStore((state) => state.user);
  const isVerifiedSeller = user?.status === 'Seller Terverifikasi';

  const handleGoBack = () => {
    if (navigation.canGoBack()) {
      navigation.goBack();
    } else {
      navigation.navigate('Dashboard');
    }
  };

  const [promotions, setPromotions] = useState<Promotion[]>([]);
  const [activeTab, setActiveTab] = useState<'all' | 'Diskon Produk' | 'Voucher' | 'Campaign'>('all');
  const [statusFilter, setStatusFilter] = useState<'all' | PromotionStatus>('all');
  const [searchQuery, setSearchQuery] = useState('');
  const [isRefreshing, setIsRefreshing] = useState(false);

  // Create / Edit modal state
  const [isCreateModalOpen, setIsCreateModalOpen] = useState(false);
  const [editingPromo, setEditingPromo] = useState<Promotion | null>(null);
  const [promoCode, setPromoCode] = useState('');
  const [promoName, setPromoName] = useState('');
  const [promoType, setPromoType] = useState<PromotionType>('Diskon Produk');
  const [discountType, setDiscountType] = useState<'percentage' | 'fixed'>('percentage');
  const [discountValue, setDiscountValue] = useState('15');
  const [maxDiscount, setMaxDiscount] = useState('');
  const [minPurchase, setMinPurchase] = useState('50000');
  const [targetCategory, setTargetCategory] = useState('Semua Kategori');
  const [quota, setQuota] = useState('100');
  const [durationDays, setDurationDays] = useState(30);
  const [promoNumericError, setPromoNumericError] = useState<string | null>(null);
  const [isSubmitting, setIsSubmitting] = useState(false);

  // Delete confirmation
  const [deleteTarget, setDeleteTarget] = useState<Promotion | null>(null);
  const [isDeleting, setIsDeleting] = useState(false);

  const loadPromos = useCallback(async () => {
    try {
      const list = await promotionService.getPromotions();
      setPromotions(list);
    } catch (err) {
      console.warn('loadPromos error:', err);
    }
  }, []);

  useEffect(() => {
    void loadPromos();
  }, [loadPromos]);

  const handleRefresh = async () => {
    setIsRefreshing(true);
    try {
      await loadPromos();
    } finally {
      setIsRefreshing(false);
    }
  };

  const requireVerifiedSeller = (): boolean => {
    if (isVerifiedSeller) return true;
    showSellerAlert(
      'Menunggu Verifikasi Admin',
      `Akun toko Anda berstatus "${user?.status || 'Menunggu Verifikasi'}". Fitur promosi dapat digunakan setelah verifikasi Admin.`,
      'error'
    );
    return false;
  };

  const openCreateModal = () => {
    if (!requireVerifiedSeller()) return;
    setEditingPromo(null);
    setPromoCode('');
    setPromoName('');
    setPromoType('Voucher');
    setDiscountType('percentage');
    setDiscountValue('15');
    setMaxDiscount('');
    setMinPurchase('50000');
    setTargetCategory('Semua Kategori');
    setQuota('100');
    setDurationDays(30);
    setIsCreateModalOpen(true);
  };

  const openEditModal = (promo: Promotion) => {
    setEditingPromo(promo);
    setPromoCode(promo.code || promo.id);
    setPromoName(promo.name);
    setPromoType(promo.type);
    setDiscountType(promo.discountType);
    setDiscountValue(String(promo.discountValue));
    setMaxDiscount(promo.maxDiscount ? String(promo.maxDiscount) : '');
    setMinPurchase(String(promo.minPurchase ?? 0));
    setTargetCategory(promo.targetCategory || 'Semua Kategori');
    setQuota(String(promo.totalQuota));
    setDurationDays(30);
    setIsCreateModalOpen(true);
  };

  const formatDateISO = (d: Date) => {
    return `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}-${String(d.getDate()).padStart(2, '0')}`;
  };

  const toIsoDateString = (raw: string | undefined, fallback: Date) => {
    const trimmed = raw?.trim() || '';
    if (/^\d{4}-\d{2}-\d{2}/.test(trimmed)) {
      return trimmed.slice(0, 10);
    }
    return formatDateISO(fallback);
  };

  const handleSavePromo = async () => {
    if (!promoName.trim() || !discountValue) {
      showSellerAlert('Perhatian', 'Lengkapi nama promosi dan nominal diskon.', 'error');
      return;
    }
    if (
      isNegativeNumericInput(discountValue) ||
      isNegativeNumericInput(quota) ||
      isNegativeNumericInput(maxDiscount) ||
      isNegativeNumericInput(minPurchase)
    ) {
      const msg = 'Nilai diskon, kuota, maks. potongan, dan min. pembelian tidak boleh bernilai minus.';
      setPromoNumericError(msg);
      showSellerAlert('Angka Minus Ditolak', msg, 'error');
      return;
    }
    const discNum = Number(discountValue);
    const quotaNum = Number(quota);
    const maxDiscNum = maxDiscount.trim() ? Number(maxDiscount) : 0;
    const minPurchNum = minPurchase.trim() ? Number(minPurchase) : 0;

    if (isNaN(discNum) || discNum <= 0) {
      showSellerAlert('Perhatian', 'Nilai diskon harus lebih besar dari 0.', 'error');
      return;
    }
    if (discountType === 'percentage' && discNum > 100) {
      showSellerAlert('Perhatian', 'Persentase diskon maksimal 100%.', 'error');
      return;
    }
    if (isNaN(quotaNum) || quotaNum <= 0 || isNaN(maxDiscNum) || maxDiscNum < 0 || isNaN(minPurchNum) || minPurchNum < 0) {
      showSellerAlert('Perhatian', 'Kuota harus > 0 serta maks. potongan dan min. pembelian minimal 0.', 'error');
      return;
    }

    const start = new Date();
    const end = new Date();
    end.setDate(end.getDate() + durationDays);

    setIsSubmitting(true);
    try {
      const payload = {
        code: promoCode.trim() ? promoCode.trim().toUpperCase().replace(/\s+/g, '') : undefined,
        name: promoName.trim(),
        type: promoType,
        discountType,
        discountValue: discNum,
        maxDiscount: maxDiscount.trim() ? Number(maxDiscount) : 0,
        minPurchase: Number(minPurchase) || 0,
        startDate: toIsoDateString(editingPromo?.startDate, start),
        endDate: toIsoDateString(editingPromo?.endDate, end),
        status: editingPromo?.status || ('Aktif' as PromotionStatus),
        targetCategory,
        totalQuota: Number(quota) || 100,
      };

      if (editingPromo) {
        await promotionService.updatePromotion(editingPromo.id, payload);
        Alert.alert('Sukses', 'Promosi berhasil diperbarui.');
      } else {
        await promotionService.createPromotion(payload);
        Alert.alert('Sukses', 'Promosi baru berhasil dibuat & langsung tersedia untuk pembeli!');
      }
      setIsCreateModalOpen(false);
      await loadPromos();
    } catch (err: unknown) {
      Alert.alert('Gagal', err instanceof Error ? err.message : 'Gagal menyimpan promosi');
    } finally {
      setIsSubmitting(false);
    }
  };

  const handleToggleStatus = async (promo: Promotion) => {
    if (!requireVerifiedSeller()) return;
    const nextStatus: PromotionStatus = promo.status === 'Aktif' ? 'Nonaktif' : 'Aktif';
    try {
      await promotionService.updatePromotion(promo.id, { status: nextStatus });
      await loadPromos();
    } catch (err: unknown) {
      Alert.alert('Gagal', err instanceof Error ? err.message : 'Gagal mengubah status promosi');
    }
  };

  const handleConfirmDelete = async () => {
    if (!deleteTarget) return;
    setIsDeleting(true);
    try {
      await promotionService.deletePromotion(deleteTarget.id);
      setDeleteTarget(null);
      await loadPromos();
    } catch (err: unknown) {
      Alert.alert('Gagal', err instanceof Error ? err.message : 'Gagal menghapus promosi');
    } finally {
      setIsDeleting(false);
    }
  };

  // KPI Calculations
  const totalPromos = promotions.length;
  const activePromos = promotions.filter((p) => p.status === 'Aktif').length;
  const upcomingPromos = promotions.filter((p) => p.status === 'Akan Datang').length;
  const endedPromos = promotions.filter((p) => p.status === 'Berakhir' || p.status === 'Nonaktif').length;

  const filtered = promotions.filter((p) => {
    const matchesTab = activeTab === 'all' || p.type === activeTab;
    const matchesStatus = statusFilter === 'all' || p.status === statusFilter;
    const matchesQuery =
      !searchQuery.trim() ||
      p.name.toLowerCase().includes(searchQuery.toLowerCase()) ||
      (p.code && p.code.toLowerCase().includes(searchQuery.toLowerCase())) ||
      p.id.toLowerCase().includes(searchQuery.toLowerCase()) ||
      (p.targetCategory && p.targetCategory.toLowerCase().includes(searchQuery.toLowerCase()));
    return matchesTab && matchesStatus && matchesQuery;
  });

  const typeTabs: { key: 'all' | 'Diskon Produk' | 'Voucher' | 'Campaign'; label: string }[] = [
    { key: 'all', label: 'Semua Tipe' },
    { key: 'Diskon Produk', label: 'Diskon' },
    { key: 'Voucher', label: 'Voucher' },
    { key: 'Campaign', label: 'Campaign' },
  ];

  const statusFilters: { key: 'all' | PromotionStatus; label: string }[] = [
    { key: 'all', label: 'Semua Status' },
    { key: 'Aktif', label: 'Aktif' },
    { key: 'Nonaktif', label: 'Nonaktif' },
    { key: 'Berakhir', label: 'Berakhir' },
  ];

  return (
    <SafeAreaView
      style={[styles.safeArea, { backgroundColor: isDark ? themeColors.background : '#FAF9F6' }]}
      edges={['top']}
    >
      {/* 1. Botanical Canvas Gradient */}
      <LinearGradient
        colors={themeColors.gradients.main}
        locations={[0, 0.22, 0.55, 1]}
        start={{ x: 0.5, y: 0 }}
        end={{ x: 0.5, y: 1 }}
        style={StyleSheet.absoluteFill}
      />

      {/* 2. Soft Ambient Orb */}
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

      {/* 3. Screen Header — Unified Bubble Hero Header */}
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
                Promosi Toko
              </Text>
            </View>

            <View style={styles.headerBubbleActions}>
              <Button
                variant="primary"
                size="sm"
                leftIcon={<Plus size={15} color="#FFFFFF" />}
                onPress={openCreateModal}
              >
                Buat
              </Button>
            </View>
          </View>
        </View>
      </FadeInUp>

      <ScrollView
        contentContainerStyle={[styles.scrollContent, { paddingBottom: bottomSpace }]}
        showsVerticalScrollIndicator={false}
        refreshControl={
          <RefreshControl
            refreshing={isRefreshing}
            onRefresh={handleRefresh}
            colors={[themeColors.primary]}
            tintColor={themeColors.primary}
          />
        }
      >
        <SellerVerificationBanner />
        {/* KPI Summary Cards — 2x2 Responsive Grid */}
        <FadeInUp delay={40}>
          <View style={styles.kpiContainer}>
            <View style={styles.kpiRow}>
              {/* Total Promosi */}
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
                    <Tag size={18} color={isDark ? '#D1F5E8' : '#2D6A4F'} />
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
                      Total
                    </Text>
                  </View>
                </View>
                <View style={styles.kpiTextCol}>
                  <Text
                    style={[styles.kpiLabel, { color: isDark ? '#8BA899' : '#64746A' }]}
                    numberOfLines={1}
                  >
                    Total Promosi
                  </Text>
                  <Text
                    style={[styles.kpiValue, { color: isDark ? '#FFFFFF' : '#183326' }]}
                    numberOfLines={1}
                    adjustsFontSizeToFit
                    minimumFontScale={0.75}
                  >
                    {totalPromos} Program
                  </Text>
                </View>
              </Card>

              {/* Promosi Aktif */}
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
                    <Sparkles size={18} color={isDark ? '#ECF39E' : '#2D6A4F'} />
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
                        { color: isDark ? '#ECF39E' : themeColors.primaryDark },
                      ]}
                    >
                      Berjalan
                    </Text>
                  </View>
                </View>
                <View style={styles.kpiTextCol}>
                  <Text
                    style={[styles.kpiLabel, { color: isDark ? '#8BA899' : '#64746A' }]}
                    numberOfLines={1}
                  >
                    Promosi Aktif
                  </Text>
                  <Text
                    style={[styles.kpiValue, { color: isDark ? '#D1F5E8' : '#2D6A4F' }]}
                    numberOfLines={1}
                    adjustsFontSizeToFit
                    minimumFontScale={0.75}
                  >
                    {activePromos} Promo
                  </Text>
                </View>
              </Card>
            </View>

            <View style={styles.kpiRow}>
              {/* Akan Datang / Terjadwal */}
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
                    <Calendar size={18} color="#3B82F6" />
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
                    <Text style={[styles.kpiBadgeText, { color: '#3B82F6' }]}>Terjadwal</Text>
                  </View>
                </View>
                <View style={styles.kpiTextCol}>
                  <Text
                    style={[styles.kpiLabel, { color: isDark ? '#8BA899' : '#64746A' }]}
                    numberOfLines={1}
                  >
                    Akan Datang
                  </Text>
                  <Text
                    style={[styles.kpiValue, { color: isDark ? '#93C5FD' : '#2563EB' }]}
                    numberOfLines={1}
                    adjustsFontSizeToFit
                    minimumFontScale={0.75}
                  >
                    {upcomingPromos} Jadwal
                  </Text>
                </View>
              </Card>

              {/* Selesai / Berakhir */}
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
                        backgroundColor: isDark ? 'rgba(156,163,175,0.22)' : '#F3F4F6',
                      },
                    ]}
                  >
                    <Clock size={18} color={isDark ? '#9CA3AF' : '#6B7280'} />
                  </View>
                  <View
                    style={[
                      styles.kpiBadge,
                      {
                        backgroundColor: isDark ? 'rgba(156,163,175,0.18)' : '#F3F4F6',
                        borderColor: isDark ? 'rgba(156,163,175,0.30)' : '#E5E7EB',
                      },
                    ]}
                  >
                    <Text style={[styles.kpiBadgeText, { color: isDark ? '#D1D5DB' : '#6B7280' }]}>
                      Selesai
                    </Text>
                  </View>
                </View>
                <View style={styles.kpiTextCol}>
                  <Text
                    style={[styles.kpiLabel, { color: isDark ? '#8BA899' : '#64746A' }]}
                    numberOfLines={1}
                  >
                    Promosi Selesai
                  </Text>
                  <Text
                    style={[styles.kpiValue, { color: isDark ? '#D1D5DB' : '#6B7280' }]}
                    numberOfLines={1}
                    adjustsFontSizeToFit
                    minimumFontScale={0.75}
                  >
                    {endedPromos} Riwayat
                  </Text>
                </View>
              </Card>
            </View>
          </View>
        </FadeInUp>

        {/* Search Input & Filter Chips */}
        <FadeInUp delay={60}>
          <View style={styles.searchRow}>
            <SearchInput
              value={searchQuery}
              onChangeText={setSearchQuery}
              placeholder="Cari voucher, nama promo, kategori..."
              variant="glass"
            />
          </View>

          {/* Type Filter Chips */}
          <View style={styles.filterSection}>
            <FilterChipGroup contentContainerStyle={styles.filterRowPadding}>
              {typeTabs.map((tab) => {
                const isActive = activeTab === tab.key;
                return (
                  <FilterChip
                    key={tab.key}
                    label={tab.label}
                    selected={isActive}
                    size="sm"
                    onPress={() => setActiveTab(tab.key)}
                  />
                );
              })}
            </FilterChipGroup>
          </View>

          {/* Status Filter Chips */}
          <View style={styles.filterSection}>
            <FilterChipGroup contentContainerStyle={styles.filterRowPadding}>
              {statusFilters.map((st) => {
                const isActive = statusFilter === st.key;
                return (
                  <FilterChip
                    key={st.key}
                    label={st.label}
                    selected={isActive}
                    size="sm"
                    onPress={() => setStatusFilter(st.key)}
                  />
                );
              })}
            </FilterChipGroup>
          </View>
        </FadeInUp>

        {/* Promo / Voucher Cards List */}
        {filtered.length === 0 ? (
          <EmptyState
            variant="default"
            title="Tidak Ada Promosi"
            description={
              searchQuery.trim()
                ? `Tidak ditemukan promosi yang cocok dengan "${searchQuery}".`
                : 'Belum ada promosi pada filter ini. Buat program diskon atau voucher belanja untuk pembeli.'
            }
            action={{
              label: 'Buat Promosi Baru',
              onPress: openCreateModal,
            }}
          />
        ) : (
          filtered.map((promo, index) => {
            const usagePercent = promo.totalQuota
              ? Math.min(100, Math.round((promo.usedCount / promo.totalQuota) * 100))
              : 0;

            return (
              <FadeInUp key={promo.id} delay={100 + Math.min(index, 6) * 35}>
                <Card
                  sheen
                  variant="elevated"
                  style={[
                    styles.promoCard,
                    {
                      backgroundColor: isDark ? 'rgba(22, 58, 38, 0.72)' : '#FFFFFF',
                      borderColor: isDark ? 'rgba(209, 245, 232, 0.16)' : '#DDE8E0',
                    },
                  ]}
                >
                  {/* Header: Type & Code + Status Badge */}
                  <View style={styles.promoHeader}>
                    <View style={styles.promoHeaderLeft}>
                      <View style={styles.promoTagRow}>
                        <View
                          style={[
                            styles.promoCodeBadge,
                            {
                              backgroundColor: isDark
                                ? 'rgba(64, 145, 108, 0.25)'
                                : '#EAF5EE',
                              borderColor: isDark
                                ? 'rgba(209, 245, 232, 0.22)'
                                : '#CDE5D5',
                            },
                          ]}
                        >
                          <Ticket size={11} color={isDark ? '#D1F5E8' : '#2D6A4F'} />
                          <Text
                            style={[
                              styles.promoCodeText,
                              { color: isDark ? '#D1F5E8' : '#2D6A4F' },
                            ]}
                            numberOfLines={1}
                          >
                            {promo.code || promo.id}
                          </Text>
                        </View>
                        <View
                          style={[
                            styles.promoTypeBadge,
                            {
                              backgroundColor: isDark
                                ? 'rgba(255, 255, 255, 0.08)'
                                : '#F2F6F3',
                              borderColor: isDark
                                ? 'rgba(209, 245, 232, 0.12)'
                                : '#E1EBE4',
                            },
                          ]}
                        >
                          <Text
                            style={[
                              styles.promoTypeText,
                              { color: isDark ? '#8BA899' : '#64746A' },
                            ]}
                          >
                            {promo.type}
                          </Text>
                        </View>
                      </View>
                      <Text
                        style={[styles.promoName, { color: isDark ? '#FFFFFF' : '#183326' }]}
                        numberOfLines={2}
                      >
                        {promo.name}
                      </Text>
                      {promo.targetCategory ? (
                        <Text
                          style={[styles.promoCategory, { color: isDark ? '#8BA899' : '#7E9180' }]}
                          numberOfLines={1}
                        >
                          Target: {promo.targetCategory}
                        </Text>
                      ) : null}
                    </View>

                    <Badge
                      variant={
                        promo.status === 'Aktif'
                          ? 'brand'
                          : promo.status === 'Akan Datang'
                          ? 'info'
                          : 'neutral'
                      }
                      size="sm"
                      dot
                    >
                      {promo.status}
                    </Badge>
                  </View>

                  {/* Discount Stub & Min Purchase Box */}
                  <View
                    style={[
                      styles.discountStub,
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
                    <View style={styles.discountHighlight}>
                      <View
                        style={[
                          styles.discountIconBox,
                          {
                            backgroundColor: isDark
                              ? 'rgba(64, 145, 108, 0.28)'
                              : '#EAF5EE',
                          },
                        ]}
                      >
                        <Percent size={14} color={isDark ? '#D1F5E8' : '#2D6A4F'} />
                      </View>
                      <View style={styles.discountTextCol}>
                        <Text
                          style={[
                            styles.discountMainValue,
                            { color: isDark ? '#ECF39E' : themeColors.primaryDark },
                          ]}
                          numberOfLines={1}
                          adjustsFontSizeToFit
                          minimumFontScale={0.8}
                        >
                          {promo.discountType === 'percentage'
                            ? `Diskon ${promo.discountValue}%`
                            : `Potongan ${formatRupiah(promo.discountValue)}`}
                        </Text>
                        <Text
                          style={[
                            styles.discountSubLabel,
                            { color: isDark ? '#8BA899' : '#64746A' },
                          ]}
                          numberOfLines={1}
                        >
                          {promo.discountType === 'percentage'
                            ? 'Potongan Persentase'
                            : 'Potongan Langsung'}
                        </Text>
                      </View>
                    </View>

                    <View style={styles.minPurchaseCol}>
                      <Text
                        style={[styles.minPurchaseLabel, { color: isDark ? '#8BA899' : '#7E9180' }]}
                        numberOfLines={1}
                      >
                        Min. Belanja
                      </Text>
                      <Text
                        style={[styles.minPurchaseVal, { color: isDark ? '#FFFFFF' : '#183326' }]}
                        numberOfLines={1}
                        adjustsFontSizeToFit
                        minimumFontScale={0.8}
                      >
                        {formatRupiah(promo.minPurchase || 0)}
                      </Text>
                    </View>
                  </View>

                  {/* Quota Section */}
                  <View style={styles.quotaSection}>
                    <View style={styles.quotaHeader}>
                      <Text style={[styles.quotaLabel, { color: isDark ? '#8BA899' : '#64746A' }]}>
                        Kuota Penggunaan
                      </Text>
                      <Text style={[styles.quotaValue, { color: isDark ? '#FFFFFF' : '#183326' }]}>
                        {promo.usedCount} / {promo.totalQuota} ({usagePercent}%)
                      </Text>
                    </View>
                    <View
                      style={[
                        styles.progressBarBg,
                        {
                          backgroundColor: isDark
                            ? 'rgba(255, 255, 255, 0.08)'
                            : '#EFF4F0',
                        },
                      ]}
                    >
                      <View
                        style={[
                          styles.progressBarFill,
                          {
                            width: `${usagePercent}%`,
                            backgroundColor:
                              promo.status === 'Berakhir'
                                ? isDark
                                  ? '#6B7280'
                                  : '#9CA3AF'
                                : isDark
                                ? '#D1F5E8'
                                : '#2D6A4F',
                          },
                        ]}
                      />
                    </View>
                  </View>

                  {/* Date & Validity Footer + Action Buttons */}
                  <View
                    style={[
                      styles.dateFooter,
                      { borderTopColor: isDark ? 'rgba(255, 255, 255, 0.08)' : '#EFF4F0' },
                    ]}
                  >
                    <View style={styles.dateRow}>
                      <Calendar size={13} color={isDark ? '#8BA899' : '#64746A'} />
                      <Text
                        style={[styles.dateText, { color: isDark ? '#8BA899' : '#64746A' }]}
                        numberOfLines={1}
                      >
                        {promo.startDate} - {promo.endDate}
                      </Text>
                    </View>
                    <View style={{ flexDirection: 'row', alignItems: 'center', gap: 6 }}>
                      <TouchableOpacity
                        onPress={() => void handleToggleStatus(promo)}
                        style={{
                          paddingHorizontal: 8,
                          paddingVertical: 5,
                          borderRadius: 8,
                          flexDirection: 'row',
                          alignItems: 'center',
                          gap: 4,
                          backgroundColor: promo.status === 'Aktif'
                            ? isDark ? 'rgba(245, 158, 11, 0.18)' : '#FEF3C7'
                            : isDark ? 'rgba(16, 185, 129, 0.22)' : '#EAF5EE',
                        }}
                      >
                        <Power
                          size={12}
                          color={promo.status === 'Aktif' ? '#D97706' : '#2D6A4F'}
                        />
                        <Text
                          style={{
                            fontSize: 10.5,
                            fontWeight: '700',
                            color: promo.status === 'Aktif' ? '#D97706' : '#2D6A4F',
                          }}
                        >
                          {promo.status === 'Aktif' ? 'Nonaktifkan' : 'Aktifkan'}
                        </Text>
                      </TouchableOpacity>
                      <TouchableOpacity
                        onPress={() => openEditModal(promo)}
                        style={{
                          padding: 6,
                          borderRadius: 8,
                          backgroundColor: isDark ? 'rgba(255,255,255,0.08)' : '#F2F8F4',
                        }}
                        accessibilityLabel="Edit promosi"
                      >
                        <Edit2 size={13} color={isDark ? '#D1F5E8' : '#2D6A4F'} />
                      </TouchableOpacity>
                      <TouchableOpacity
                        onPress={() => setDeleteTarget(promo)}
                        style={{
                          padding: 6,
                          borderRadius: 8,
                          backgroundColor: isDark ? 'rgba(239,68,68,0.18)' : '#FEF2F2',
                        }}
                        accessibilityLabel="Hapus promosi"
                      >
                        <Trash2 size={13} color="#EF4444" />
                      </TouchableOpacity>
                    </View>
                  </View>
                </Card>
              </FadeInUp>
            );
          })
        )}
      </ScrollView>

      {/* Create / Edit Promo Modal */}
      <Modal
        visible={isCreateModalOpen}
        transparent
        animationType="fade"
        onRequestClose={() => setIsCreateModalOpen(false)}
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
            <View style={styles.modalHeader}>
              <Text style={[styles.modalTitle, { color: isDark ? '#FFFFFF' : '#183326' }]}>
                {editingPromo ? 'Ubah Promosi Toko' : 'Buat Promosi Toko Baru'}
              </Text>
              <PressableScale
                onPress={() => setIsCreateModalOpen(false)}
                hitSlop={{ top: 8, bottom: 8, left: 8, right: 8 }}
                style={[
                  styles.closeCircleBtn,
                  { backgroundColor: isDark ? 'rgba(255,255,255,0.10)' : '#F2FBF5' },
                ]}
              >
                <X size={18} color={isDark ? '#D1F5E8' : '#64746A'} />
              </PressableScale>
            </View>

            <ScrollView
              style={styles.modalScroll}
              contentContainerStyle={{ gap: 12, paddingBottom: 8 }}
              keyboardShouldPersistTaps="handled"
              showsVerticalScrollIndicator={false}
            >
              <Input
                label="Nama Promosi / Diskon *"
                value={promoName}
                onChangeText={setPromoName}
                placeholder="Contoh: Diskon Pupuk Panen 20%"
              />

              <Input
                label="Kode Voucher (Opsional, otomatis jika kosong)"
                value={promoCode}
                onChangeText={setPromoCode}
                autoCapitalize="characters"
                placeholder="Contoh: PANEN20"
              />

              <View style={styles.formGroup}>
                <Text style={[styles.formLabel, { color: isDark ? '#D1F5E8' : '#64746A' }]}>
                  Tipe Promosi
                </Text>
                <View style={styles.typeChipsRow}>
                  {PROMO_TYPES.map((t) => {
                    const isActive = promoType === t;
                    return (
                      <TouchableOpacity
                        key={t}
                        onPress={() => setPromoType(t)}
                        style={[
                          styles.typeChip,
                          {
                            backgroundColor: isDark ? 'rgba(255, 255, 255, 0.08)' : '#F4F7F4',
                            borderColor: isDark ? 'rgba(209, 245, 232, 0.16)' : '#DDE8E0',
                          },
                          isActive && {
                            backgroundColor: themeColors.primary,
                            borderColor: themeColors.primary,
                          },
                        ]}
                        activeOpacity={0.75}
                      >
                        <Text
                          style={[
                            styles.typeChipText,
                            { color: isDark ? '#D1F5E8' : '#64746A' },
                            isActive && styles.typeChipTextActive,
                          ]}
                        >
                          {t}
                        </Text>
                      </TouchableOpacity>
                    );
                  })}
                </View>
              </View>

              <View style={styles.formGroup}>
                <Text style={[styles.formLabel, { color: isDark ? '#D1F5E8' : '#64746A' }]}>
                  Jenis Potongan
                </Text>
                <View style={styles.typeChipsRow}>
                  {([
                    { key: 'percentage', label: 'Persentase (%)' },
                    { key: 'fixed', label: 'Nominal (Rp)' },
                  ] as const).map((dt) => {
                    const isActive = discountType === dt.key;
                    return (
                      <TouchableOpacity
                        key={dt.key}
                        onPress={() => setDiscountType(dt.key)}
                        style={[
                          styles.typeChip,
                          {
                            backgroundColor: isDark ? 'rgba(255, 255, 255, 0.08)' : '#F4F7F4',
                            borderColor: isDark ? 'rgba(209, 245, 232, 0.16)' : '#DDE8E0',
                          },
                          isActive && {
                            backgroundColor: themeColors.primary,
                            borderColor: themeColors.primary,
                          },
                        ]}
                        activeOpacity={0.75}
                      >
                        <Text
                          style={[
                            styles.typeChipText,
                            { color: isDark ? '#D1F5E8' : '#64746A' },
                            isActive && styles.typeChipTextActive,
                          ]}
                        >
                          {dt.label}
                        </Text>
                      </TouchableOpacity>
                    );
                  })}
                </View>
              </View>

              <View style={styles.formRow}>
                <View style={{ flex: 1 }}>
                  <Input
                    label={discountType === 'percentage' ? 'Diskon (%) *' : 'Potongan (Rp) *'}
                    value={discountValue}
                    onChangeText={(val) =>
                      rejectNegativeInput(
                        val,
                        discountType === 'percentage' ? 'Diskon (%)' : 'Potongan (Rp)',
                        setDiscountValue,
                        setPromoNumericError
                      )
                    }
                    keyboardType="numeric"
                    placeholder={discountType === 'percentage' ? '15' : '20000'}
                  />
                </View>
                <View style={{ flex: 1 }}>
                  <Input
                    label="Kuota Voucher *"
                    value={quota}
                    onChangeText={(val) =>
                      rejectNegativeInput(val, 'Kuota voucher', setQuota, setPromoNumericError)
                    }
                    keyboardType="numeric"
                    placeholder="100"
                  />
                </View>
              </View>

              {discountType === 'percentage' ? (
                <Input
                  label="Maks. Potongan (Rp, opsional)"
                  value={maxDiscount}
                  onChangeText={(val) =>
                    rejectNegativeInput(val, 'Maksimal potongan', setMaxDiscount, setPromoNumericError)
                  }
                  keyboardType="numeric"
                  placeholder="Contoh: 50000"
                />
              ) : null}

              <Input
                label="Minimum Pembelian (Rp)"
                value={minPurchase}
                onChangeText={(val) =>
                  rejectNegativeInput(val, 'Minimum pembelian', setMinPurchase, setPromoNumericError)
                }
                keyboardType="numeric"
                placeholder="50000"
                error={promoNumericError ?? undefined}
              />

              <View style={styles.formGroup}>
                <Text style={[styles.formLabel, { color: isDark ? '#D1F5E8' : '#64746A' }]}>
                  Kategori Target
                </Text>
                <View style={styles.typeChipsRow}>
                  {PROMO_CATEGORIES.map((cat) => {
                    const isActive = targetCategory === cat;
                    return (
                      <TouchableOpacity
                        key={cat}
                        onPress={() => setTargetCategory(cat)}
                        style={[
                          styles.typeChip,
                          {
                            backgroundColor: isDark ? 'rgba(255, 255, 255, 0.08)' : '#F4F7F4',
                            borderColor: isDark ? 'rgba(209, 245, 232, 0.16)' : '#DDE8E0',
                          },
                          isActive && {
                            backgroundColor: themeColors.primary,
                            borderColor: themeColors.primary,
                          },
                        ]}
                        activeOpacity={0.75}
                      >
                        <Text
                          style={[
                            styles.typeChipText,
                            { color: isDark ? '#D1F5E8' : '#64746A' },
                            isActive && styles.typeChipTextActive,
                          ]}
                        >
                          {cat}
                        </Text>
                      </TouchableOpacity>
                    );
                  })}
                </View>
              </View>

              {!editingPromo ? (
                <View style={styles.formGroup}>
                  <Text style={[styles.formLabel, { color: isDark ? '#D1F5E8' : '#64746A' }]}>
                    Masa Berlaku
                  </Text>
                  <View style={styles.typeChipsRow}>
                    {DURATION_OPTIONS.map((days) => {
                      const isActive = durationDays === days;
                      return (
                        <TouchableOpacity
                          key={days}
                          onPress={() => setDurationDays(days)}
                          style={[
                            styles.typeChip,
                            {
                              backgroundColor: isDark ? 'rgba(255, 255, 255, 0.08)' : '#F4F7F4',
                              borderColor: isDark ? 'rgba(209, 245, 232, 0.16)' : '#DDE8E0',
                            },
                            isActive && {
                              backgroundColor: themeColors.primary,
                              borderColor: themeColors.primary,
                            },
                          ]}
                          activeOpacity={0.75}
                        >
                          <Text
                            style={[
                              styles.typeChipText,
                              { color: isDark ? '#D1F5E8' : '#64746A' },
                              isActive && styles.typeChipTextActive,
                            ]}
                          >
                            {days} Hari
                          </Text>
                        </TouchableOpacity>
                      );
                    })}
                  </View>
                </View>
              ) : null}
            </ScrollView>

            <View style={styles.modalActions}>
              <Button
                variant="ghost"
                size="sm"
                onPress={() => setIsCreateModalOpen(false)}
                disabled={isSubmitting}
              >
                Batal
              </Button>
              <Button
                variant="primary"
                size="sm"
                onPress={handleSavePromo}
                isLoading={isSubmitting}
              >
                {editingPromo ? 'Simpan Perubahan' : 'Aktifkan Promosi'}
              </Button>
            </View>
          </View>
        </View>
      </Modal>

      <ConfirmationModal
        isOpen={!!deleteTarget}
        onClose={() => setDeleteTarget(null)}
        onConfirm={handleConfirmDelete}
        title="Hapus Promosi?"
        message={`Apakah Anda yakin ingin menghapus "${deleteTarget?.name}"? Pembeli tidak akan dapat menggunakan kode ${deleteTarget?.code || ''} lagi.`}
        confirmLabel="Hapus"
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
  bannerCard: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 12,
    padding: 14,
    marginHorizontal: 16,
    marginBottom: 12,
    borderRadius: 18,
    borderWidth: 1,
  },
  bannerIconBox: {
    width: 38,
    height: 38,
    borderRadius: 12,
    backgroundColor: '#40916C',
    alignItems: 'center',
    justifyContent: 'center',
    flexShrink: 0,
  },
  bannerText: {
    flex: 1,
    gap: 2,
    minWidth: 0,
  },
  bannerTitle: {
    fontSize: 12.5,
    fontWeight: '700',
    fontFamily: typography.fontFamily.bold,
  },
  bannerSub: {
    fontSize: 11,
    fontFamily: typography.fontFamily.regular,
    lineHeight: 15,
  },
  promoCard: {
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
  promoHeader: {
    flexDirection: 'row',
    alignItems: 'flex-start',
    justifyContent: 'space-between',
    gap: 10,
  },
  promoHeaderLeft: {
    flex: 1,
    gap: 4,
    minWidth: 0,
  },
  promoTagRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 6,
    flexWrap: 'wrap',
  },
  promoCodeBadge: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 4,
    paddingHorizontal: 7,
    paddingVertical: 2.5,
    borderRadius: 6,
    borderWidth: 1,
  },
  promoCodeText: {
    fontSize: 10.5,
    fontWeight: '700',
    fontFamily: typography.fontFamily.bold,
    letterSpacing: 0.3,
  },
  promoTypeBadge: {
    paddingHorizontal: 6,
    paddingVertical: 2.5,
    borderRadius: 6,
    borderWidth: 1,
  },
  promoTypeText: {
    fontSize: 10,
    fontWeight: '600',
    fontFamily: typography.fontFamily.medium,
  },
  promoName: {
    fontSize: 14,
    fontWeight: '700',
    fontFamily: typography.fontFamily.bold,
    lineHeight: 19,
  },
  promoCategory: {
    fontSize: 11,
    fontFamily: typography.fontFamily.regular,
  },
  discountStub: {
    flexDirection: 'row',
    borderRadius: 14,
    borderWidth: 1,
    padding: 10,
    alignItems: 'center',
    justifyContent: 'space-between',
    gap: 10,
  },
  discountHighlight: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 8,
    flex: 1,
    minWidth: 0,
  },
  discountIconBox: {
    width: 32,
    height: 32,
    borderRadius: 10,
    alignItems: 'center',
    justifyContent: 'center',
    flexShrink: 0,
  },
  discountTextCol: {
    flex: 1,
    gap: 1,
    minWidth: 0,
  },
  discountMainValue: {
    fontSize: 13.5,
    fontWeight: '800',
    fontFamily: typography.fontFamily.bold,
  },
  discountSubLabel: {
    fontSize: 10,
    fontFamily: typography.fontFamily.regular,
  },
  minPurchaseCol: {
    alignItems: 'flex-end',
    gap: 1,
    flexShrink: 0,
  },
  minPurchaseLabel: {
    fontSize: 10,
    fontFamily: typography.fontFamily.medium,
  },
  minPurchaseVal: {
    fontSize: 12.5,
    fontWeight: '800',
    fontFamily: typography.fontFamily.bold,
  },
  quotaSection: {
    gap: 4,
  },
  quotaHeader: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
    gap: 4,
  },
  quotaLabel: {
    fontSize: 10.5,
    fontFamily: typography.fontFamily.medium,
  },
  quotaValue: {
    fontSize: 10.5,
    fontWeight: '700',
    fontFamily: typography.fontFamily.bold,
  },
  progressBarBg: {
    height: 6,
    borderRadius: 3,
    overflow: 'hidden',
  },
  progressBarFill: {
    height: '100%',
    borderRadius: 3,
  },
  dateFooter: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    paddingTop: 8,
    borderTopWidth: 1,
  },
  dateRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 6,
    flex: 1,
    minWidth: 0,
  },
  dateText: {
    fontSize: 10.5,
    fontFamily: typography.fontFamily.regular,
    flexShrink: 1,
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
    padding: 22,
    gap: 12,
    borderWidth: 1,
    shadowColor: '#183326',
    shadowOffset: { width: 0, height: 8 },
    shadowOpacity: 0.18,
    shadowRadius: 18,
    elevation: 8,
  },
  modalHeader: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
    gap: 8,
  },
  modalTitle: {
    fontSize: 16,
    fontWeight: '800',
    fontFamily: typography.fontFamily.bold,
    flex: 1,
  },
  closeCircleBtn: {
    width: 32,
    height: 32,
    borderRadius: 16,
    alignItems: 'center',
    justifyContent: 'center',
    flexShrink: 0,
  },
  modalScroll: {
    marginTop: 6,
    flexGrow: 0,
  },
  formGroup: {
    gap: 6,
  },
  formRow: {
    flexDirection: 'row',
    gap: 10,
  },
  formLabel: {
    fontSize: 12,
    fontWeight: '600',
    fontFamily: typography.fontFamily.semibold,
  },
  typeChipsRow: {
    flexDirection: 'row',
    gap: 8,
    flexWrap: 'wrap',
  },
  typeChip: {
    paddingHorizontal: 12,
    paddingVertical: 6,
    borderRadius: 12,
    borderWidth: 1,
  },
  typeChipText: {
    fontSize: 11,
    fontFamily: typography.fontFamily.medium,
  },
  typeChipTextActive: {
    color: '#FFFFFF',
    fontFamily: typography.fontFamily.bold,
    fontWeight: '700',
  },
  modalActions: {
    flexDirection: 'row',
    justifyContent: 'flex-end',
    gap: 10,
    marginTop: 6,
  },
});
