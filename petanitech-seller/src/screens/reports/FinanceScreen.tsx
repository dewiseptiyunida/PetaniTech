import React, { useEffect, useState, useMemo } from 'react';
import {
  StyleSheet,
  Text,
  View,
  ScrollView,
  Modal,
  ActivityIndicator,
  RefreshControl,
  KeyboardAvoidingView,
  Platform,
} from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';
import { LinearGradient } from 'expo-linear-gradient';
import { useFinanceStore } from '@/store/useFinanceStore';
import { useAuthStore } from '@/store/useAuthStore';
import { Card } from '@/components/cards/Card';
import { Button } from '@/components/common/Button';
import { Badge } from '@/components/common/Badge';
import { FilterChip, FilterChipGroup } from '@/components/common/FilterChip';
import { EmptyState } from '@/components/common/EmptyState';
import { FadeInUp, PressableScale } from '@/components/common/Motion';
import { Input } from '@/components/forms/Input';
import { BankAccountModal } from '@/components/forms/BankAccountModal';
import { formatRupiah } from '@/utils/formatters';
import {
  isNegativeNumericInput,
  rejectNegativeInput,
  showSellerAlert,
} from '@/utils/validation';
import { typography } from '@/theme/typography';
import { useTheme } from '@/theme/ThemeContext';
import { useBottomTabSpace } from '@/navigation/hooks';
import {
  Wallet,
  ArrowUpRight,
  ArrowDownLeft,
  Building2,
  Clock,
  X,
  Eye,
  EyeOff,
  ShieldCheck,
  TrendingUp,
  CheckCircle2,
  Receipt,
  RotateCw,
  Sparkles,
  Edit3,
} from 'lucide-react-native';

type FilterType = 'all' | 'Penjualan' | 'Pencairan';

export function FinanceScreen() {
  const { colors: themeColors, isDark } = useTheme();
  const bottomSpace = useBottomTabSpace(28);

  const { summary, transactions, isLoading, fetchFinance, withdrawBalance } = useFinanceStore();
  const { user } = useAuthStore();

  const [isWithdrawModalOpen, setIsWithdrawModalOpen] = useState(false);
  const [isBankModalOpen, setIsBankModalOpen] = useState(false);
  const [withdrawAmount, setWithdrawAmount] = useState('');
  const [withdrawError, setWithdrawError] = useState<string | null>(null);
  const [isSubmitting, setIsSubmitting] = useState(false);
  const [isRefreshing, setIsRefreshing] = useState(false);
  const [filterType, setFilterType] = useState<FilterType>('all');
  const [isBalanceHidden, setIsBalanceHidden] = useState(false);

  useEffect(() => {
    fetchFinance();
  }, [fetchFinance]);

  const handleRefresh = async () => {
    setIsRefreshing(true);
    try {
      await fetchFinance();
    } finally {
      setIsRefreshing(false);
    }
  };

  const handleWithdraw = async () => {
    if (isNegativeNumericInput(withdrawAmount)) {
      const msg = 'Nominal penarikan dana tidak boleh bernilai minus.';
      setWithdrawError(msg);
      showSellerAlert('Angka Minus Ditolak', msg, 'error');
      return;
    }
    const num = Number(withdrawAmount);
    if (!withdrawAmount || isNaN(num) || num <= 0) {
      showSellerAlert('Nominal Tidak Valid', 'Masukkan nominal penarikan dana yang valid.', 'error');
      return;
    }

    if (num < 50000) {
      showSellerAlert('Minimal Penarikan', 'Nominal penarikan dana minimal Rp 50.000.', 'error');
      return;
    }

    const available = summary?.availableBalance || 0;
    if (num > available) {
      showSellerAlert(
        'Saldo Tidak Mencukupi',
        `Nominal penarikan (${formatRupiah(num)}) melebihi saldo tersedia (${formatRupiah(available)}).`,
        'error'
      );
      return;
    }

    const bankName = user?.bankAccount?.bankName?.trim();
    const accNumber = user?.bankAccount?.accountNumber?.trim();
    if (!bankName || !accNumber) {
      showSellerAlert(
        'Rekening Bank Belum Diatur',
        'Silakan atur rekening bank tujuan Anda terlebih dahulu sebelum melakukan penarikan dana.',
        'error'
      );
      return;
    }

    setIsSubmitting(true);
    try {
      const bankInfo = `${bankName} (${accNumber})`;

      await withdrawBalance(num, bankInfo);
      setIsWithdrawModalOpen(false);
      setWithdrawAmount('');
      setWithdrawError(null);
      showSellerAlert(
        'Penarikan Berhasil Diproses',
        `Pencairan dana ${formatRupiah(num)} sedang dikirim ke rekening ${bankInfo}. Saldo Anda telah diperbarui.`,
        'success'
      );
    } catch (err: unknown) {
      showSellerAlert('Gagal Memproses Penarikan', err instanceof Error ? err.message : 'Terjadi kesalahan sistem.', 'error');
    } finally {
      setIsSubmitting(false);
    }
  };

  // Filter transactions
  const filteredTransactions = useMemo(() => {
    if (filterType === 'all') return transactions;
    return transactions.filter((tx) => tx.type === filterType);
  }, [transactions, filterType]);

  const salesCount = useMemo(
    () => transactions.filter((tx) => tx.type === 'Penjualan').length,
    [transactions]
  );
  const withdrawCount = useMemo(
    () => transactions.filter((tx) => tx.type === 'Pencairan').length,
    [transactions]
  );

  // Mask bank account number safely preserving real digits
  const maskedAccountNumber = useMemo(() => {
    const raw = user?.bankAccount?.accountNumber?.trim();
    if (!raw) return '-';
    const parts = raw.split('-');
    if (parts.length >= 3) {
      return `${parts[0]}-${parts[1]}-••••••-${parts[parts.length - 1]}`;
    }
    if (raw.length > 6) {
      return `${raw.slice(0, 4)} •••• ${raw.slice(-4)}`;
    }
    return raw;
  }, [user?.bankAccount?.accountNumber]);

  const availableBalanceDisplay = isBalanceHidden
    ? '••••••••'
    : formatRupiah(summary?.availableBalance ?? 0);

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

      {/* 3. Screen Header — Soft Bubble Header */}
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
            <Text
              style={[
                styles.bubbleHeaderTitle,
                { color: isDark ? '#FFFFFF' : '#183326' },
              ]}
              numberOfLines={1}
            >
              Keuangan
            </Text>

            <View style={styles.headerBubbleActions}>
              <PressableScale
                onPress={handleRefresh}
                disabled={isRefreshing || isLoading}
                hitSlop={{ top: 8, bottom: 8, left: 8, right: 8 }}
                style={[
                  styles.headerBubbleBtn,
                  {
                    backgroundColor: isDark ? 'rgba(209, 245, 232, 0.12)' : '#FFFFFF',
                    borderColor: isDark ? 'rgba(209, 245, 232, 0.22)' : '#D8E5DC',
                  },
                ]}
                accessibilityLabel="Segarkan data keuangan"
              >
                {isRefreshing ? (
                  <ActivityIndicator size="small" color={isDark ? themeColors.mint : themeColors.primary} />
                ) : (
                  <RotateCw size={18} color={isDark ? themeColors.mint : themeColors.primary} />
                )}
              </PressableScale>
            </View>
          </View>
        </View>
      </FadeInUp>

      {/* Scrollable Content */}
      <ScrollView
        contentContainerStyle={[styles.scrollContent, { paddingBottom: bottomSpace + 16 }]}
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
        {/* 1. HERO BALANCE CARD (Premium Fintech Balance Card) */}
        <FadeInUp delay={50}>
          <View style={styles.heroCardContainer}>
            <LinearGradient
              colors={
                isDark
                  ? ['#133825', '#1B4B32', '#153A27']
                  : ['#E4F6ED', '#D4F0E2', '#C6EAD7']
              }
              start={{ x: 0, y: 0 }}
              end={{ x: 1, y: 1 }}
              style={[
                styles.heroCardGradient,
                {
                  borderColor: isDark
                    ? 'rgba(209, 245, 232, 0.22)'
                    : 'rgba(64, 145, 108, 0.25)',
                },
              ]}
            >
              {/* Organic Translucent Bubble Shapes */}
              <View
                style={[
                  styles.balanceCardOrbTop,
                  {
                    backgroundColor: isDark
                      ? 'rgba(209, 245, 232, 0.08)'
                      : 'rgba(45, 106, 79, 0.08)',
                    borderColor: isDark
                      ? 'rgba(209, 245, 232, 0.12)'
                      : 'rgba(45, 106, 79, 0.10)',
                  },
                ]}
                pointerEvents="none"
              />
              <View
                style={[
                  styles.balanceCardOrbBottom,
                  {
                    backgroundColor: isDark
                      ? 'rgba(236, 243, 158, 0.06)'
                      : 'rgba(64, 145, 108, 0.06)',
                  },
                ]}
                pointerEvents="none"
              />

              {/* Top Hairline Sheen */}
              <View
                style={[
                  styles.heroSheen,
                  {
                    backgroundColor: isDark
                      ? 'rgba(255, 255, 255, 0.22)'
                      : 'rgba(255, 255, 255, 0.85)',
                  },
                ]}
              />

              {/* Header: Label + Eye Privacy Toggle */}
              <View style={styles.heroTopRow}>
                <View
                  style={[
                    styles.heroLabelBox,
                    {
                      backgroundColor: isDark
                        ? 'rgba(209, 245, 232, 0.12)'
                        : 'rgba(255, 255, 255, 0.75)',
                      borderColor: isDark
                        ? 'rgba(209, 245, 232, 0.18)'
                        : 'rgba(45, 106, 79, 0.14)',
                    },
                  ]}
                >
                  <View
                    style={[
                      styles.heroWalletIconWrap,
                      {
                        backgroundColor: isDark
                          ? 'rgba(209, 245, 232, 0.16)'
                          : '#EAF5EE',
                      },
                    ]}
                  >
                    <Wallet size={14} color={isDark ? themeColors.mint : '#2D6A4F'} />
                  </View>
                  <Text
                    style={[
                      styles.heroLabelText,
                      { color: isDark ? '#D1F5E8' : '#18432C' },
                    ]}
                  >
                    SALDO TERSEDIA
                  </Text>
                </View>

                <PressableScale
                  onPress={() => setIsBalanceHidden(!isBalanceHidden)}
                  hitSlop={{ top: 10, bottom: 10, left: 10, right: 10 }}
                  style={[
                    styles.heroEyeButton,
                    {
                      backgroundColor: isDark
                        ? 'rgba(209, 245, 232, 0.12)'
                        : 'rgba(255, 255, 255, 0.75)',
                      borderColor: isDark
                        ? 'rgba(209, 245, 232, 0.18)'
                        : 'rgba(45, 106, 79, 0.14)',
                    },
                  ]}
                  accessibilityLabel="Sembunyikan saldo"
                >
                  {isBalanceHidden ? (
                    <EyeOff size={16} color={isDark ? '#D1F5E8' : '#18432C'} />
                  ) : (
                    <Eye size={16} color={isDark ? '#D1F5E8' : '#18432C'} />
                  )}
                </PressableScale>
              </View>

              {/* Main Balance Value */}
              <View style={styles.heroBalanceRow}>
                <Text
                  style={[
                    styles.heroBalanceValue,
                    { color: isDark ? '#FFFFFF' : '#143D26' },
                  ]}
                  numberOfLines={1}
                  adjustsFontSizeToFit
                  minimumFontScale={0.70}
                >
                  {availableBalanceDisplay}
                </Text>
              </View>

              {/* Pending Balance Indicator in Mini Translucent Bubble Card */}
              {summary?.pendingBalance ? (
                <View
                  style={[
                    styles.pendingBubbleCard,
                    {
                      backgroundColor: isDark
                        ? 'rgba(209, 245, 232, 0.10)'
                        : 'rgba(255, 255, 255, 0.75)',
                      borderColor: isDark
                        ? 'rgba(209, 245, 232, 0.18)'
                        : 'rgba(45, 106, 79, 0.14)',
                    },
                  ]}
                >
                  <View
                    style={[
                      styles.pendingIconWrap,
                      {
                        backgroundColor: isDark
                          ? 'rgba(209, 245, 232, 0.15)'
                          : '#EAF5EE',
                      },
                    ]}
                  >
                    <Clock size={13} color={isDark ? themeColors.mint : '#2D6A4F'} />
                  </View>
                  <Text
                    style={[
                      styles.pendingText,
                      { color: isDark ? '#D1F5E8' : '#18432C' },
                    ]}
                    numberOfLines={2}
                  >
                    <Text style={{ fontFamily: typography.fontFamily.bold }}>
                      {formatRupiah(summary.pendingBalance)}
                    </Text>{' '}
                    sedang diproses penyelesaian pesanan
                  </Text>
                </View>
              ) : null}

              {/* Tarik Saldo Primary Action Button */}
              <PressableScale
                onPress={() => setIsWithdrawModalOpen(true)}
                style={[
                  styles.withdrawHeroButton,
                  {
                    backgroundColor: isDark ? '#D1F5E8' : '#18432C',
                  },
                ]}
              >
                <Text
                  style={[
                    styles.withdrawHeroButtonText,
                    { color: isDark ? '#0F2E1E' : '#FFFFFF' },
                  ]}
                >
                  Tarik Saldo ke Rekening
                </Text>
                <View
                  style={[
                    styles.withdrawHeroIconCircle,
                    {
                      backgroundColor: isDark
                        ? 'rgba(15, 46, 30, 0.18)'
                        : 'rgba(255, 255, 255, 0.20)',
                    },
                  ]}
                >
                  <ArrowUpRight size={15} color={isDark ? '#0F2E1E' : '#FFFFFF'} />
                </View>
              </PressableScale>
            </LinearGradient>
          </View>
        </FadeInUp>

        {/* 2. SUPPORTING FINANCIAL METRICS (Neutral Clean Cards) */}
        <FadeInUp delay={90}>
          <View style={styles.metricsRow}>
            {/* Card 1: Pendapatan Bulan Ini */}
            <Card
              sheen
              variant="elevated"
              style={[
                styles.metricCard,
                {
                  backgroundColor: isDark ? 'rgba(22, 58, 38, 0.70)' : '#FFFFFF',
                  borderColor: isDark ? 'rgba(209, 245, 232, 0.18)' : '#DDE8E0',
                },
              ]}
            >
              <View style={styles.metricTop}>
                <View
                  style={[
                    styles.metricIconWrap,
                    {
                      backgroundColor: isDark
                        ? 'rgba(64, 145, 108, 0.22)'
                        : '#EAF4EE',
                    },
                  ]}
                >
                  <TrendingUp size={16} color={isDark ? themeColors.mint : themeColors.primary} />
                </View>
                <View
                  style={[
                    styles.trendBadge,
                    {
                      backgroundColor: isDark
                        ? 'rgba(64, 145, 108, 0.25)'
                        : '#EAF4EE',
                    },
                  ]}
                >
                  <Text
                    style={[
                      styles.trendBadgeText,
                      { color: isDark ? '#D1F5E8' : '#2D6A4F' },
                    ]}
                  >
                    Bulan Ini
                  </Text>
                </View>
              </View>

              <Text style={[styles.metricLabel, { color: isDark ? '#D1F5E8' : '#64746A' }]}>
                Pendapatan Bulan Ini
              </Text>
              <Text
                style={[styles.metricValue, { color: isDark ? '#FFFFFF' : '#183326' }]}
                numberOfLines={1}
                adjustsFontSizeToFit
                minimumFontScale={0.75}
              >
                {formatRupiah(summary?.monthlyRevenue ?? 0)}
              </Text>
              <Text style={[styles.metricSubtext, { color: isDark ? '#8BA899' : '#7E9180' }]}>
                Dari transaksi pesanan selesai
              </Text>
            </Card>

            {/* Card 2: Total Sudah Ditarik */}
            <Card
              sheen
              variant="elevated"
              style={[
                styles.metricCard,
                {
                  backgroundColor: isDark ? 'rgba(22, 58, 38, 0.70)' : '#FFFFFF',
                  borderColor: isDark ? 'rgba(209, 245, 232, 0.18)' : '#DDE8E0',
                },
              ]}
            >
              <View style={styles.metricTop}>
                <View
                  style={[
                    styles.metricIconWrap,
                    {
                      backgroundColor: isDark
                        ? 'rgba(209, 245, 232, 0.15)'
                        : '#F2FBF5',
                    },
                  ]}
                >
                  <CheckCircle2 size={16} color={isDark ? themeColors.mint : '#40916C'} />
                </View>
                <View
                  style={[
                    styles.statusPill,
                    {
                      backgroundColor: isDark
                        ? 'rgba(255, 255, 255, 0.08)'
                        : '#F4F7F2',
                    },
                  ]}
                >
                  <Text
                    style={[
                      styles.statusPillText,
                      { color: isDark ? '#D1F5E8' : '#64746A' },
                    ]}
                  >
                    Mutasi Bank
                  </Text>
                </View>
              </View>

              <Text style={[styles.metricLabel, { color: isDark ? '#D1F5E8' : '#64746A' }]}>
                Total Sudah Ditarik
              </Text>
              <Text
                style={[styles.metricValue, { color: isDark ? '#FFFFFF' : '#183326' }]}
                numberOfLines={1}
                adjustsFontSizeToFit
                minimumFontScale={0.75}
              >
                {formatRupiah(summary?.totalWithdrawn ?? 0)}
              </Text>
              <Text style={[styles.metricSubtext, { color: isDark ? '#8BA899' : '#7E9180' }]}>
                Berhasil ditransfer ke rekening
              </Text>
            </Card>
          </View>
        </FadeInUp>

        {/* 3. REGISTERED PAYOUT ACCOUNT */}
        <FadeInUp delay={130}>
          <Card
            sheen
            variant="elevated"
            style={[
              styles.payoutCard,
              {
                backgroundColor: isDark ? 'rgba(22, 58, 38, 0.75)' : '#FFFFFF',
                borderColor: isDark ? 'rgba(209, 245, 232, 0.18)' : '#DDE8E0',
              },
            ]}
          >
            {/* Header Row: Bank Icon + Title + Verified Badge */}
            <View style={styles.payoutHeaderRow}>
              <View style={styles.payoutHeaderLeft}>
                <View
                  style={[
                    styles.payoutIconCircle,
                    {
                      backgroundColor: isDark
                        ? 'rgba(64, 145, 108, 0.22)'
                        : '#EAF4EE',
                    },
                  ]}
                >
                  <Building2 size={16} color={isDark ? themeColors.mint : themeColors.primary} />
                </View>
                <Text
                  style={[styles.payoutHeaderTitle, { color: isDark ? '#FFFFFF' : '#183326' }]}
                  numberOfLines={1}
                >
                  Rekening Pencairan
                </Text>
              </View>

              {/* Verification Status Badge */}
              <View style={styles.payoutBadgeWrap}>
                <Badge
                  variant={
                    user?.bankAccount?.bankName && user?.bankAccount?.accountNumber
                      ? 'brand'
                      : 'warning'
                  }
                  size="sm"
                  dot
                >
                  {user?.bankAccount?.bankName && user?.bankAccount?.accountNumber
                    ? 'Terdaftar'
                    : 'Belum Diatur'}
                </Badge>
              </View>
            </View>

            {/* Account Details Box */}
            <View
              style={[
                styles.payoutDetailBox,
                {
                  backgroundColor: isDark
                    ? 'rgba(11, 32, 20, 0.65)'
                    : '#FAF9F6',
                  borderColor: isDark
                    ? 'rgba(209, 245, 232, 0.12)'
                    : '#EDF2EE',
                },
              ]}
            >
              <View style={styles.payoutInfoBlock}>
                <Text style={[styles.payoutFieldLabel, { color: isDark ? '#8BA899' : '#7E9180' }]}>
                  Bank Tujuan
                </Text>
                <Text
                  style={[styles.payoutBankName, { color: isDark ? '#FFFFFF' : '#183326' }]}
                  numberOfLines={1}
                >
                  {user?.bankAccount?.bankName?.trim() || 'Belum diatur'}
                </Text>
              </View>

              <View style={styles.payoutInfoBlock}>
                <Text style={[styles.payoutFieldLabel, { color: isDark ? '#8BA899' : '#7E9180' }]}>
                  Nomor Rekening
                </Text>
                <Text
                  style={[styles.payoutAccountNumber, { color: isDark ? themeColors.mint : '#2D6A4F' }]}
                  numberOfLines={1}
                >
                  {maskedAccountNumber}
                </Text>
              </View>

              <View style={styles.payoutInfoBlock}>
                <Text style={[styles.payoutFieldLabel, { color: isDark ? '#8BA899' : '#7E9180' }]}>
                  Atas Nama
                </Text>
                <Text
                  style={[styles.payoutHolderName, { color: isDark ? '#FFFFFF' : '#183326' }]}
                  numberOfLines={1}
                >
                  {user?.bankAccount?.accountHolder?.trim() || '-'}
                </Text>
              </View>
            </View>

            <Button
              variant="outline"
              size="sm"
              leftIcon={<Edit3 size={14} color={isDark ? themeColors.mint : themeColors.primary} />}
              onPress={() => setIsBankModalOpen(true)}
            >
              {user?.bankAccount?.accountNumber ? 'Ubah Rekening Pencairan' : 'Atur Rekening Pencairan'}
            </Button>

            {/* Security Guarantee Note */}
            <View
              style={[
                styles.payoutSecurityRow,
                {
                  backgroundColor: isDark ? 'rgba(209, 245, 232, 0.06)' : '#F2FBF5',
                  borderColor: isDark ? 'rgba(209, 245, 232, 0.12)' : '#E2EFE6',
                },
              ]}
            >
              <ShieldCheck size={14} color={isDark ? themeColors.mint : '#40916C'} style={styles.securityIcon} />
              <Text style={[styles.payoutSecurityText, { color: isDark ? '#A3CBB9' : '#52796F' }]}>
                Dilindungi verifikasi biometrik & notifikasi mutasi otomatis
              </Text>
            </View>
          </Card>
        </FadeInUp>

        {/* 4. TRANSACTION HISTORY SECTION */}
        <FadeInUp delay={170}>
          <View style={styles.txSectionHeader}>
            <View style={styles.txTitleRow}>
              <Text style={[styles.txSectionTitle, { color: isDark ? '#FFFFFF' : '#183326' }]}>
                Riwayat Transaksi
              </Text>
              <View
                style={[
                  styles.txCountBadge,
                  {
                    backgroundColor: isDark
                      ? 'rgba(209, 245, 232, 0.15)'
                      : '#EAF4EE',
                  },
                ]}
              >
                <Text
                  style={[
                    styles.txCountText,
                    { color: isDark ? themeColors.mint : themeColors.primary },
                  ]}
                >
                  {filteredTransactions.length}
                </Text>
              </View>
            </View>
          </View>

          {/* Filter Chips */}
          <FilterChipGroup style={styles.filterChipGroup} contentContainerStyle={styles.filterChipContent}>
            <FilterChip
              label="Semua"
              count={transactions.length}
              selected={filterType === 'all'}
              onPress={() => setFilterType('all')}
              size="sm"
            />
            <FilterChip
              label="Penjualan"
              count={salesCount}
              selected={filterType === 'Penjualan'}
              onPress={() => setFilterType('Penjualan')}
              size="sm"
            />
            <FilterChip
              label="Pencairan"
              count={withdrawCount}
              selected={filterType === 'Pencairan'}
              onPress={() => setFilterType('Pencairan')}
              size="sm"
            />
          </FilterChipGroup>
        </FadeInUp>

        {/* Transactions List */}
        {isLoading && transactions.length === 0 ? (
          <View style={styles.loadingContainer}>
            <ActivityIndicator size="large" color={themeColors.primary} />
            <Text style={[styles.loadingText, { color: isDark ? '#D1F5E8' : '#64746A' }]}>
              Memuat mutasi keuangan...
            </Text>
          </View>
        ) : filteredTransactions.length === 0 ? (
          <EmptyState
            variant="transactions"
            title="Belum Ada Transaksi"
            description="Riwayat transaksi penjualan dan mutasi pencairan akan otomatis tercatat di sini."
          />
        ) : (
          filteredTransactions.map((tx, index) => {
            const isNegative = tx.amount < 0;
            const isPenjualan = tx.type === 'Penjualan';
            const isPencairan = tx.type === 'Pencairan';

            return (
              <FadeInUp key={tx.id} delay={190 + Math.min(index, 6) * 35}>
                <Card
                  sheen
                  variant="elevated"
                  style={[
                    styles.txCard,
                    {
                      backgroundColor: isDark ? 'rgba(22, 58, 38, 0.65)' : '#FFFFFF',
                      borderColor: isDark ? 'rgba(209, 245, 232, 0.16)' : '#DDE8E0',
                    },
                  ]}
                >
                  {/* Top Row: Icon + Description + Amount */}
                  <View style={styles.txTopRow}>
                    <View
                      style={[
                        styles.txIconBox,
                        {
                          backgroundColor: isPenjualan
                            ? isDark
                              ? 'rgba(64, 145, 108, 0.25)'
                              : '#EAF4EE'
                            : isPencairan
                              ? isDark
                                ? 'rgba(239, 68, 68, 0.18)'
                                : '#FEF2F2'
                              : isDark
                                ? 'rgba(255, 255, 255, 0.08)'
                                : '#F1F5F9',
                        },
                      ]}
                    >
                      {isPenjualan ? (
                        <ArrowDownLeft size={16} color={isDark ? themeColors.mint : '#2D6A4F'} />
                      ) : isPencairan ? (
                        <ArrowUpRight size={16} color={isDark ? '#F87171' : '#DC2626'} />
                      ) : tx.type === 'Cashback Promo' ? (
                        <Sparkles size={16} color={isDark ? themeColors.mint : '#0D9488'} />
                      ) : (
                        <Receipt size={16} color={isDark ? '#94A3B8' : '#475569'} />
                      )}
                    </View>

                    <View style={styles.txDescCol}>
                      <Text
                        style={[styles.txTitle, { color: isDark ? '#FFFFFF' : '#183326' }]}
                        numberOfLines={1}
                      >
                        {tx.description}
                      </Text>
                      <Text style={[styles.txTypeTag, { color: isDark ? '#D1F5E8' : '#40916C' }]}>
                        {tx.type}
                      </Text>
                    </View>

                    <Text
                      style={[
                        styles.txAmountText,
                        {
                          color: isNegative
                            ? isDark
                              ? '#F87171'
                              : '#DC2626'
                            : isDark
                              ? themeColors.mint
                              : '#2D6A4F',
                        },
                      ]}
                      numberOfLines={1}
                      adjustsFontSizeToFit
                    >
                      {isNegative ? '-' : '+'}{formatRupiah(Math.abs(tx.amount))}
                    </Text>
                  </View>

                  {/* Bottom Row: Date & Ref + Status Badge */}
                  <View
                    style={[
                      styles.txBottomRow,
                      { borderTopColor: isDark ? 'rgba(255, 255, 255, 0.08)' : '#F1F5F0' },
                    ]}
                  >
                    <View style={styles.txMetaRow}>
                      <Clock size={11} color={isDark ? '#8BA899' : '#7E9180'} />
                      <Text style={[styles.txDateText, { color: isDark ? '#8BA899' : '#7E9180' }]}>
                        {tx.date}
                      </Text>
                      <Text style={[styles.txDividerBullet, { color: isDark ? '#8BA899' : '#7E9180' }]}>
                        •
                      </Text>
                      <Text style={[styles.txRefText, { color: isDark ? '#D1F5E8' : '#64746A' }]}>
                        Ref: {tx.referenceNo}
                      </Text>
                    </View>

                    <Badge
                      variant={
                        tx.status === 'Berhasil'
                          ? 'brand'
                          : tx.status === 'Diproses'
                            ? 'warning'
                            : 'danger'
                      }
                      size="sm"
                    >
                      {tx.status}
                    </Badge>
                  </View>
                </Card>
              </FadeInUp>
            );
          })
        )}
      </ScrollView>

      {/* 5. WITHDRAWAL MODAL (Tarik Saldo ke Rekening) */}
      <Modal
        visible={isWithdrawModalOpen}
        transparent
        animationType="fade"
        onRequestClose={() => {
          if (!isSubmitting) setIsWithdrawModalOpen(false);
        }}
      >
        <KeyboardAvoidingView
          behavior={Platform.OS === 'ios' ? 'padding' : undefined}
          style={styles.modalOverlay}
        >
          <View
            style={[
              styles.modalCard,
              {
                backgroundColor: isDark ? '#163A26' : '#FFFFFF',
                borderColor: isDark ? 'rgba(209, 245, 232, 0.22)' : '#DDE8E0',
              },
            ]}
          >
            {/* Modal Header */}
            <View style={styles.modalHeaderRow}>
              <View style={styles.modalHeaderTitleCol}>
                <Text style={[styles.modalTitle, { color: isDark ? '#FFFFFF' : '#183326' }]}>
                  Tarik Saldo ke Rekening
                </Text>
                <Text style={[styles.modalSubtitle, { color: isDark ? '#D1F5E8' : '#64746A' }]}>
                  Pencairan dana langsung diproses ke rekening tujuan
                </Text>
              </View>
              <PressableScale
                onPress={() => setIsWithdrawModalOpen(false)}
                disabled={isSubmitting}
                hitSlop={{ top: 8, bottom: 8, left: 8, right: 8 }}
                style={[
                  styles.modalCloseBtn,
                  {
                    backgroundColor: isDark ? 'rgba(255, 255, 255, 0.10)' : '#F2FBF5',
                  },
                ]}
                accessibilityLabel="Tutup modal penarikan"
              >
                <X size={18} color={isDark ? '#D1F5E8' : '#64746A'} />
              </PressableScale>
            </View>

            <ScrollView
              style={{ maxHeight: 420 }}
              contentContainerStyle={{ gap: 12, paddingBottom: 4 }}
              keyboardShouldPersistTaps="handled"
              showsVerticalScrollIndicator={false}
            >
              {/* Available Balance Indicator */}
              <View
                style={[
                  styles.modalBalanceBanner,
                  {
                    backgroundColor: isDark ? 'rgba(64, 145, 108, 0.18)' : '#EAF4EE',
                    borderColor: isDark ? 'rgba(209, 245, 232, 0.25)' : '#C3DBC7',
                  },
                ]}
              >
                <View style={styles.modalBalanceLabelRow}>
                  <Wallet size={14} color={isDark ? themeColors.mint : themeColors.primary} />
                  <Text style={[styles.modalBalanceLabel, { color: isDark ? '#D1F5E8' : '#64746A' }]}>
                    Saldo Tersedia Saat Ini:
                  </Text>
                </View>
                <Text
                  style={[
                    styles.modalBalanceAmount,
                    { color: isDark ? themeColors.mint : '#183D2A' },
                  ]}
                >
                  {formatRupiah(summary?.availableBalance || 0)}
                </Text>
              </View>

              {/* Input Nominal Penarikan */}
              <Input
                label="Nominal Penarikan (Rp)"
                value={withdrawAmount}
                onChangeText={(val) =>
                  rejectNegativeInput(val, 'Nominal penarikan', setWithdrawAmount, setWithdrawError)
                }
                keyboardType="numeric"
                placeholder="Contoh: 1000000"
                hint="Minimal penarikan dana Rp 50.000"
                error={withdrawError ?? undefined}
              />

              {/* Quick Amount Chips */}
              <View style={styles.quickAmountRow}>
                {[50000, 500000, 1000000, ...(summary?.availableBalance && summary.availableBalance >= 50000 ? [summary.availableBalance] : [])].map((amt, idx, arr) => {
                  const isAll = idx === arr.length - 1 && summary?.availableBalance && amt === summary.availableBalance;
                  const label = isAll ? 'Semua Saldo' : `${amt / 1000}rb`;
                  const isSelected = withdrawAmount === String(amt);

                  return (
                    <PressableScale
                      key={idx}
                      onPress={() => setWithdrawAmount(String(amt))}
                      style={[
                        styles.quickChip,
                        {
                          backgroundColor: isSelected
                            ? isDark
                              ? 'rgba(64, 145, 108, 0.35)'
                              : '#D1F5E8'
                            : isDark
                              ? 'rgba(255, 255, 255, 0.08)'
                              : '#FAF9F6',
                          borderColor: isSelected
                            ? isDark
                              ? themeColors.mint
                              : '#40916C'
                            : isDark
                              ? 'rgba(209, 245, 232, 0.18)'
                              : '#E6EDE7',
                        },
                      ]}
                    >
                      <Text
                        style={[
                          styles.quickChipText,
                          {
                            color: isSelected
                              ? isDark
                                ? '#FFFFFF'
                                : '#183D2A'
                              : isDark
                                ? '#FFFFFF'
                                : '#183326',
                            fontFamily: isSelected
                              ? typography.fontFamily.bold
                              : typography.fontFamily.medium,
                          },
                        ]}
                      >
                        {label}
                      </Text>
                    </PressableScale>
                  );
                })}
              </View>

              {/* Target Account Summary Box */}
              <View
                style={[
                  styles.modalBankBox,
                  {
                    backgroundColor: isDark ? 'rgba(11, 32, 20, 0.70)' : '#FAF9F6',
                    borderColor: isDark ? 'rgba(209, 245, 232, 0.14)' : '#EDF2EE',
                  },
                ]}
              >
                <View style={styles.modalBankHeader}>
                  <Building2 size={15} color={isDark ? themeColors.mint : themeColors.primary} />
                  <Text style={[styles.modalBankTitle, { color: isDark ? '#FFFFFF' : '#183326' }]}>
                    {user?.bankAccount?.bankName?.trim() || 'Rekening bank belum diatur'}
                  </Text>
                </View>
                <Text style={[styles.modalBankAcc, { color: isDark ? '#D1F5E8' : '#64746A' }]}>
                  {user?.bankAccount?.accountNumber
                    ? `${maskedAccountNumber} • a.n. ${user?.bankAccount?.accountHolder || user?.name || '-'}`
                    : 'Atur rekening bank asli Anda terlebih dahulu sebelum menarik saldo.'}
                </Text>
                {!user?.bankAccount?.accountNumber && (
                  <Button
                    variant="outline"
                    size="sm"
                    onPress={() => {
                      setIsWithdrawModalOpen(false);
                      setIsBankModalOpen(true);
                    }}
                    style={{ marginTop: 4 }}
                  >
                    Atur Rekening Sekarang
                  </Button>
                )}
                <Text style={[styles.modalBankGuarantee, { color: isDark ? '#8BA899' : '#7E9180' }]}>
                  ✓ Transfer otomatis diproses dalam 1-5 menit
                </Text>
              </View>
            </ScrollView>

            {/* Action Buttons */}
            <View style={styles.modalActionRow}>
              <Button
                variant="ghost"
                size="md"
                onPress={() => setIsWithdrawModalOpen(false)}
                disabled={isSubmitting}
                style={styles.modalCancelBtn}
              >
                Batal
              </Button>
              <Button
                variant="primary"
                size="md"
                onPress={handleWithdraw}
                isLoading={isSubmitting}
                style={styles.modalSubmitBtn}
              >
                Konfirmasi Penarikan
              </Button>
            </View>
          </View>
        </KeyboardAvoidingView>
      </Modal>
      {/* 6. MODAL ATUR / UBAH REKENING PENCAIRAN */}
      <BankAccountModal
        visible={isBankModalOpen}
        onClose={() => setIsBankModalOpen(false)}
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
  decorativeOrbMiddleLeft: {
    position: 'absolute',
    top: 360,
    left: -80,
    width: 240,
    height: 240,
    borderRadius: 120,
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
  scrollContent: {
    padding: 16,
    gap: 16,
  },

  // 1. Hero Balance Card (Premium Fintech Balance Card)
  heroCardContainer: {
    borderRadius: 28,
    overflow: 'hidden',
    shadowColor: '#183D2A',
    shadowOffset: { width: 0, height: 8 },
    shadowOpacity: 0.16,
    shadowRadius: 16,
    elevation: 5,
  },
  heroCardGradient: {
    padding: 20,
    gap: 16,
    position: 'relative',
    overflow: 'hidden',
    borderRadius: 28,
    borderWidth: 1.2,
  },
  balanceCardOrbTop: {
    position: 'absolute',
    top: -40,
    right: -40,
    width: 150,
    height: 150,
    borderRadius: 75,
    borderWidth: 1,
  },
  balanceCardOrbBottom: {
    position: 'absolute',
    bottom: -50,
    left: -30,
    width: 140,
    height: 140,
    borderRadius: 70,
  },
  heroSheen: {
    position: 'absolute',
    top: 0,
    left: 0,
    right: 0,
    height: 1.5,
  },
  heroTopRow: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    gap: 10,
  },
  heroLabelBox: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 6,
    paddingHorizontal: 10,
    paddingVertical: 5,
    borderRadius: 9999,
    borderWidth: 1,
  },
  heroWalletIconWrap: {
    width: 22,
    height: 22,
    borderRadius: 11,
    alignItems: 'center',
    justifyContent: 'center',
  },
  heroLabelText: {
    fontSize: 10.5,
    fontFamily: typography.fontFamily.bold,
    letterSpacing: 0.6,
  },
  heroEyeButton: {
    width: 32,
    height: 32,
    borderRadius: 16,
    borderWidth: 1,
    alignItems: 'center',
    justifyContent: 'center',
  },
  heroBalanceRow: {
    paddingVertical: 2,
  },
  heroBalanceValue: {
    fontSize: 32,
    fontFamily: typography.fontFamily.extrabold,
    letterSpacing: -0.8,
    lineHeight: 40,
  },
  pendingBubbleCard: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 9,
    paddingHorizontal: 12,
    paddingVertical: 9,
    borderRadius: 16,
    borderWidth: 1,
  },
  pendingIconWrap: {
    width: 24,
    height: 24,
    borderRadius: 12,
    alignItems: 'center',
    justifyContent: 'center',
    flexShrink: 0,
  },
  pendingText: {
    fontSize: 11.5,
    fontFamily: typography.fontFamily.medium,
    lineHeight: 16,
    flex: 1,
  },
  withdrawHeroButton: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    paddingVertical: 13,
    paddingHorizontal: 18,
    borderRadius: 18,
    gap: 8,
    shadowColor: '#183326',
    shadowOffset: { width: 0, height: 3 },
    shadowOpacity: 0.10,
    shadowRadius: 8,
    elevation: 2,
  },
  withdrawHeroButtonText: {
    fontSize: 13.5,
    fontFamily: typography.fontFamily.bold,
    letterSpacing: -0.2,
  },
  withdrawHeroIconCircle: {
    width: 24,
    height: 24,
    borderRadius: 12,
    alignItems: 'center',
    justifyContent: 'center',
  },
  headerTitleWrap: {
    flex: 1,
    minWidth: 0,
    gap: 2,
  },
  headerBubbleChip: {
    display: 'none',
  },
  headerBubbleDot: {
    display: 'none',
  },
  headerBubbleLabel: {
    display: 'none',
  },
  curvedHeaderTitle: {
    fontSize: 24,
    fontFamily: typography.fontFamily.extrabold,
    letterSpacing: -0.5,
  },
  compactHeader: {
    position: 'relative',
  },
  compactScreenTitle: {
    fontSize: 22,
    fontFamily: typography.fontFamily.extrabold,
  },
  headerActions: {
    flexDirection: 'row',
  },
  headerActionButton: {
    width: 38,
    height: 38,
  },
  header: {
    position: 'relative',
  },
  screenTitle: {
    fontSize: 22,
    fontFamily: typography.fontFamily.extrabold,
  },
  screenSubtitle: {
    fontSize: 12,
  },
  refreshButton: {
    width: 38,
    height: 38,
  },
  pendingRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 6,
  },

  // 2. Metrics Row
  metricsRow: {
    flexDirection: 'row',
    gap: 12,
  },
  metricCard: {
    flex: 1,
    minWidth: 130,
    padding: 14,
    gap: 4,
    borderRadius: 22,
    borderWidth: 1.5,
    shadowColor: '#183326',
    shadowOffset: { width: 0, height: 3 },
    shadowOpacity: 0.05,
    shadowRadius: 10,
    elevation: 2,
    overflow: 'hidden',
  },
  metricTop: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    marginBottom: 6,
  },
  metricIconWrap: {
    width: 32,
    height: 32,
    borderRadius: 10,
    alignItems: 'center',
    justifyContent: 'center',
  },
  trendBadge: {
    paddingHorizontal: 8,
    paddingVertical: 3,
    borderRadius: 9999,
  },
  trendBadgeText: {
    fontSize: 11,
    fontFamily: typography.fontFamily.bold,
  },
  statusPill: {
    paddingHorizontal: 8,
    paddingVertical: 3,
    borderRadius: 9999,
  },
  statusPillText: {
    fontSize: 10.5,
    fontFamily: typography.fontFamily.semibold,
  },
  metricLabel: {
    fontSize: 11.5,
    fontFamily: typography.fontFamily.medium,
  },
  metricValue: {
    fontSize: 16,
    fontFamily: typography.fontFamily.extrabold,
    letterSpacing: -0.3,
  },
  metricSubtext: {
    fontSize: 10.5,
    fontFamily: typography.fontFamily.regular,
    marginTop: 2,
  },

  // 3. Payout Card
  payoutCard: {
    padding: 16,
    borderRadius: 22,
    borderWidth: 1.5,
    gap: 12,
    shadowColor: '#183326',
    shadowOffset: { width: 0, height: 3 },
    shadowOpacity: 0.05,
    shadowRadius: 10,
    elevation: 2,
    overflow: 'hidden',
  },
  payoutHeaderRow: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    gap: 8,
  },
  payoutHeaderLeft: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 10,
    flex: 1,
    minWidth: 0,
  },
  payoutIconCircle: {
    width: 34,
    height: 34,
    borderRadius: 11,
    alignItems: 'center',
    justifyContent: 'center',
    flexShrink: 0,
  },
  payoutHeaderTitle: {
    fontSize: 14.5,
    fontFamily: typography.fontFamily.bold,
    letterSpacing: -0.2,
    flexShrink: 1,
  },
  payoutBadgeWrap: {
    flexShrink: 0,
  },
  payoutDetailBox: {
    padding: 14,
    borderRadius: 14,
    borderWidth: 1,
    gap: 10,
  },
  payoutInfoBlock: {
    gap: 2,
  },
  payoutFieldLabel: {
    fontSize: 10.5,
    fontFamily: typography.fontFamily.medium,
    textTransform: 'uppercase',
    letterSpacing: 0.5,
  },
  payoutBankName: {
    fontSize: 13.5,
    fontFamily: typography.fontFamily.bold,
    letterSpacing: -0.1,
  },
  payoutAccountNumber: {
    fontSize: 14,
    fontFamily: typography.fontFamily.bold,
    letterSpacing: 0.8,
  },
  payoutHolderName: {
    fontSize: 13,
    fontFamily: typography.fontFamily.semibold,
  },
  payoutSecurityRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 8,
    paddingHorizontal: 10,
    paddingVertical: 8,
    borderRadius: 10,
    borderWidth: 1,
  },
  securityIcon: {
    flexShrink: 0,
  },
  payoutSecurityText: {
    fontSize: 11,
    fontFamily: typography.fontFamily.regular,
    lineHeight: 15,
    flex: 1,
  },

  // 4. Transaction History
  txSectionHeader: {
    paddingTop: 4,
  },
  txTitleRow: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
  },
  txSectionTitle: {
    fontSize: 15,
    fontFamily: typography.fontFamily.bold,
    letterSpacing: -0.2,
  },
  txCountBadge: {
    paddingHorizontal: 9,
    paddingVertical: 3,
    borderRadius: 9999,
  },
  txCountText: {
    fontSize: 11.5,
    fontFamily: typography.fontFamily.bold,
  },
  filterChipGroup: {
    marginHorizontal: -16,
  },
  filterChipContent: {
    paddingHorizontal: 16,
    gap: 8,
  },
  txCard: {
    padding: 14,
    borderRadius: 20,
    borderWidth: 1.5,
    shadowColor: '#183326',
    shadowOffset: { width: 0, height: 2 },
    shadowOpacity: 0.04,
    shadowRadius: 8,
    elevation: 2,
    overflow: 'hidden',
    gap: 10,
  },
  txTopRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 10,
  },
  txIconBox: {
    width: 36,
    height: 36,
    borderRadius: 12,
    alignItems: 'center',
    justifyContent: 'center',
    flexShrink: 0,
  },
  txDescCol: {
    flex: 1,
    minWidth: 0,
    gap: 2,
  },
  txTitle: {
    fontSize: 12.5,
    fontFamily: typography.fontFamily.bold,
    letterSpacing: -0.2,
  },
  txTypeTag: {
    fontSize: 10,
    fontFamily: typography.fontFamily.medium,
  },
  txAmountText: {
    fontSize: 13.5,
    fontFamily: typography.fontFamily.bold,
    letterSpacing: -0.2,
    flexShrink: 0,
    textAlign: 'right',
  },
  txBottomRow: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    paddingTop: 8,
    borderTopWidth: 1,
    gap: 8,
  },
  txMetaRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 5,
    flex: 1,
    minWidth: 0,
    flexWrap: 'wrap',
  },
  txDateText: {
    fontSize: 10.5,
    fontFamily: typography.fontFamily.regular,
  },
  txDividerBullet: {
    fontSize: 10,
  },
  txRefText: {
    fontSize: 10.5,
    fontFamily: typography.fontFamily.medium,
  },
  loadingContainer: {
    paddingVertical: 36,
    alignItems: 'center',
    justifyContent: 'center',
    gap: 10,
  },
  loadingText: {
    fontSize: 12.5,
    fontFamily: typography.fontFamily.medium,
  },

  // 5. Modal
  modalOverlay: {
    flex: 1,
    backgroundColor: 'rgba(24, 51, 38, 0.55)',
    justifyContent: 'center',
    alignItems: 'center',
    padding: 18,
  },
  modalCard: {
    width: '100%',
    maxWidth: 420,
    borderRadius: 24,
    padding: 20,
    borderWidth: 1.5,
    gap: 14,
    shadowColor: '#183326',
    shadowOffset: { width: 0, height: 10 },
    shadowOpacity: 0.22,
    shadowRadius: 20,
    elevation: 8,
    overflow: 'hidden',
  },
  modalHeaderRow: {
    flexDirection: 'row',
    alignItems: 'flex-start',
    justifyContent: 'space-between',
    gap: 10,
  },
  modalHeaderTitleCol: {
    flex: 1,
    gap: 2,
  },
  modalTitle: {
    fontSize: 17,
    fontFamily: typography.fontFamily.extrabold,
    letterSpacing: -0.3,
  },
  modalSubtitle: {
    fontSize: 11.5,
    fontFamily: typography.fontFamily.regular,
  },
  modalCloseBtn: {
    width: 32,
    height: 32,
    borderRadius: 16,
    alignItems: 'center',
    justifyContent: 'center',
  },
  modalBalanceBanner: {
    padding: 12,
    borderRadius: 14,
    borderWidth: 1,
    gap: 4,
  },
  modalBalanceLabelRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 6,
  },
  modalBalanceLabel: {
    fontSize: 11,
    fontFamily: typography.fontFamily.medium,
  },
  modalBalanceAmount: {
    fontSize: 18,
    fontFamily: typography.fontFamily.extrabold,
    letterSpacing: -0.3,
  },
  quickAmountRow: {
    flexDirection: 'row',
    gap: 8,
  },
  quickChip: {
    flex: 1,
    paddingVertical: 8,
    borderRadius: 12,
    borderWidth: 1,
    alignItems: 'center',
    justifyContent: 'center',
  },
  quickChipText: {
    fontSize: 11,
  },
  modalBankBox: {
    padding: 12,
    borderRadius: 14,
    borderWidth: 1,
    gap: 4,
  },
  modalBankHeader: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 6,
  },
  modalBankTitle: {
    fontSize: 12.5,
    fontFamily: typography.fontFamily.bold,
  },
  modalBankAcc: {
    fontSize: 11,
    fontFamily: typography.fontFamily.medium,
  },
  modalBankGuarantee: {
    fontSize: 10.5,
    fontFamily: typography.fontFamily.medium,
    marginTop: 2,
  },
  modalActionRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 10,
    marginTop: 4,
  },
  modalCancelBtn: {
    flex: 1,
  },
  modalSubmitBtn: {
    flex: 2,
  },
});