import React, { useState, useEffect, useMemo } from 'react';
import {
  StyleSheet,
  Text,
  TouchableOpacity,
  View,
  ScrollView,
  ActivityIndicator,
} from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';
import { LinearGradient } from 'expo-linear-gradient';
import { analyticsService } from '@/services/analyticsService';
import { AnalyticsSummary } from '@/types';
import { Card } from '@/components/cards/Card';
import { Badge } from '@/components/common/Badge';
import { formatRupiah, formatNumber } from '@/constants';
import { typography } from '@/theme/typography';
import { useTheme } from '@/theme';
import { useBottomTabSpace, useSellerNavigation } from '@/navigation/hooks';
import { FadeInUp, PressableScale } from '@/components/common/Motion';
import {
  ArrowLeft,
  TrendingUp,
  ShoppingCart,
  DollarSign,
  BarChart3,
  PackageCheck,
  Calendar,
  Sparkles,
  RotateCw,
} from 'lucide-react-native';

export function AnalyticsScreen() {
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
  const [data, setData] = useState<AnalyticsSummary | null>(null);
  const [isRefreshing, setIsRefreshing] = useState(false);
  const [timeframe, setTimeframe] = useState<'daily' | 'weekly' | 'monthly'>('daily');
  const [metricView, setMetricView] = useState<'revenue' | 'orders'>('revenue');
  const [selectedBarIdx, setSelectedBarIdx] = useState<number | null>(null);

  const fetchAnalyticsData = async () => {
    try {
      const res = await analyticsService.getAnalytics();
      setData(res);
    } catch (e) {
      console.error(e);
    }
  };

  useEffect(() => {
    let isMounted = true;
    analyticsService.getAnalytics().then((res) => {
      if (isMounted) {
        setData(res);
      }
    });
    return () => {
      isMounted = false;
    };
  }, []);

  const handleRefresh = async () => {
    setIsRefreshing(true);
    try {
      await fetchAnalyticsData();
    } finally {
      setIsRefreshing(false);
    }
  };

  const handleTimeframeChange = (t: 'daily' | 'weekly' | 'monthly') => {
    setTimeframe(t);
    setSelectedBarIdx(null);
  };

  const handleMetricChange = (m: 'revenue' | 'orders') => {
    setMetricView(m);
    setSelectedBarIdx(null);
  };

  const currentChartData = useMemo(() => {
    if (!data) return [];
    return timeframe === 'daily'
      ? data.dailyData
      : timeframe === 'weekly'
      ? data.weeklyData
      : data.monthlyData;
  }, [data, timeframe]);

  const maxVal = useMemo(() => {
    if (!currentChartData.length) return 1;
    return Math.max(
      ...currentChartData.map((d) => (metricView === 'revenue' ? d.penjualan : d.pesanan)),
      1
    );
  }, [currentChartData, metricView]);

  const totalProductsSold = useMemo(() => {
    const summaryCount = (data?.summary as { totalProductsSold?: number } | undefined)
      ?.totalProductsSold;
    if (typeof summaryCount === 'number' && summaryCount > 0) return summaryCount;
    if (!data?.topProducts) return 0;
    return data.topProducts.reduce((sum, p) => sum + p.soldCount, 0);
  }, [data]);

  if (!data) {
    return (
      <SafeAreaView
        style={[styles.safeArea, { backgroundColor: isDark ? themeColors.background : '#FAF9F6' }]}
        edges={['top']}
      >
        <View style={styles.loadingContainer}>
          <ActivityIndicator size="large" color={themeColors.primary} />
          <Text
            style={[
              styles.loadingText,
              { color: isDark ? themeColors.textSecondary : '#64746A' },
            ]}
          >
            Memuat analitik performa toko...
          </Text>
        </View>
      </SafeAreaView>
    );
  }

  const formatBarValue = (val: number) => {
    if (metricView === 'orders') return `${val}`;
    if (val >= 1000000) {
      const millions = val / 1000000;
      return millions % 1 === 0 ? `${millions}jt` : `${millions.toFixed(1)}jt`;
    }
    if (val >= 1000) {
      return `${Math.round(val / 1000)}rb`;
    }
    return `${val}`;
  };

  const periodDescription =
    timeframe === 'daily'
      ? '7 Hari Terakhir'
      : timeframe === 'weekly'
      ? '4 Minggu Terakhir'
      : '6 Bulan Terakhir';

  const selectedItemData =
    selectedBarIdx !== null && currentChartData[selectedBarIdx]
      ? currentChartData[selectedBarIdx]
      : null;

  return (
    <SafeAreaView
      style={[styles.safeArea, { backgroundColor: isDark ? themeColors.background : '#FAF9F6' }]}
      edges={['top']}
    >
      {/* 1. Subtle Botanical Canvas Gradient Background */}
      <LinearGradient
        colors={themeColors.gradients.main}
        locations={[0, 0.22, 0.55, 1]}
        start={{ x: 0.5, y: 0 }}
        end={{ x: 0.5, y: 1 }}
        style={StyleSheet.absoluteFill}
      />

      {/* 2. Soft Ambient Mint Orb */}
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

      {/* 3. Screen Header — Soft Organic Bubble Header (Consistent with Finance & Orders) */}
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
                Analisis Penjualan
              </Text>
            </View>

            <View style={styles.headerBubbleActions}>
              <PressableScale
                onPress={handleRefresh}
                disabled={isRefreshing}
                hitSlop={{ top: 8, bottom: 8, left: 8, right: 8 }}
                style={[
                  styles.headerBubbleBtn,
                  {
                    backgroundColor: isDark ? 'rgba(209, 245, 232, 0.12)' : '#FFFFFF',
                    borderColor: isDark ? 'rgba(209, 245, 232, 0.22)' : '#D8E5DC',
                  },
                ]}
                accessibilityLabel="Segarkan data analisis"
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

      <ScrollView
        contentContainerStyle={[styles.scrollContent, { paddingBottom: bottomSpace }]}
        showsVerticalScrollIndicator={false}
      >
        {/* Filter Periode / Timeframe Switcher */}
        <FadeInUp delay={40}>
          <View
            style={[
              styles.timeframeRow,
              {
                backgroundColor: isDark ? 'rgba(22, 58, 38, 0.72)' : '#FFFFFF',
                borderColor: isDark ? 'rgba(209, 245, 232, 0.16)' : '#DDE8E0',
              },
            ]}
          >
            {(['daily', 'weekly', 'monthly'] as const).map((t) => {
              const isActive = timeframe === t;
              return (
                <TouchableOpacity
                  key={t}
                  onPress={() => handleTimeframeChange(t)}
                  style={[
                    styles.timeframeBtn,
                    isActive && {
                      backgroundColor: themeColors.primary,
                      shadowColor: '#183326',
                      shadowOffset: { width: 0, height: 2 },
                      shadowOpacity: 0.15,
                      shadowRadius: 4,
                      elevation: 2,
                    },
                  ]}
                  activeOpacity={0.75}
                >
                  <Text
                    style={[
                      styles.timeframeBtnText,
                      { color: isDark ? '#D1F5E8' : '#64746A' },
                      isActive && styles.timeframeBtnTextActive,
                    ]}
                    numberOfLines={1}
                    adjustsFontSizeToFit
                    minimumFontScale={0.85}
                  >
                    {t === 'daily' ? 'Harian (7 Hari)' : t === 'weekly' ? 'Mingguan' : 'Bulanan'}
                  </Text>
                </TouchableOpacity>
              );
            })}
          </View>
        </FadeInUp>

        {/* 4 Summary Stat Cards — Responsive 2x2 Grid with Protected Text Layout */}
        <FadeInUp delay={80}>
          <View style={styles.statsRow}>
            {/* Card 1: Total Penjualan */}
            <Card
              style={[
                styles.statCardCustom,
                {
                  backgroundColor: isDark ? 'rgba(22, 58, 38, 0.72)' : '#FFFFFF',
                  borderColor: isDark ? 'rgba(209, 245, 232, 0.16)' : '#DDE8E0',
                },
              ]}
            >
              <View style={styles.statCardTop}>
                <View
                  style={[
                    styles.statIconBox,
                    {
                      backgroundColor: isDark ? 'rgba(64,145,108,0.25)' : '#EAF4EE',
                    },
                  ]}
                >
                  <DollarSign size={18} color={isDark ? '#D1F5E8' : themeColors.primary} />
                </View>
                <View
                  style={[
                    styles.trendBadge,
                    {
                      backgroundColor: isDark ? 'rgba(64,145,108,0.20)' : '#EAF5EE',
                      borderColor: isDark ? 'rgba(209, 245, 232, 0.25)' : '#CBE5D4',
                    },
                  ]}
                >
                  <Text
                    style={[
                      styles.trendBadgeText,
                      { color: isDark ? '#ECF39E' : themeColors.primaryDark },
                    ]}
                  >
                    Aktual
                  </Text>
                </View>
              </View>

              <View style={styles.statTextCol}>
                <Text
                  style={[styles.statCardLabel, { color: isDark ? '#8BA899' : '#64746A' }]}
                  numberOfLines={1}
                >
                  Total Penjualan
                </Text>
                <Text
                  style={[styles.statCardValue, { color: isDark ? '#FFFFFF' : '#183326' }]}
                  numberOfLines={1}
                  adjustsFontSizeToFit
                  minimumFontScale={0.75}
                >
                  {formatRupiah((data.summary as { totalRevenue?: number }).totalRevenue ?? data.summary.totalOrders * data.summary.averageOrderValue)}
                </Text>
                <Text
                  style={[styles.statCardSub, { color: isDark ? '#D1F5E8' : '#7E9180' }]}
                  numberOfLines={1}
                >
                  Rata-rata {formatRupiah(data.summary.averageOrderValue)}/order
                </Text>
              </View>
            </Card>

            {/* Card 2: Jumlah Transaksi */}
            <Card
              style={[
                styles.statCardCustom,
                {
                  backgroundColor: isDark ? 'rgba(22, 58, 38, 0.72)' : '#FFFFFF',
                  borderColor: isDark ? 'rgba(209, 245, 232, 0.16)' : '#DDE8E0',
                },
              ]}
            >
              <View style={styles.statCardTop}>
                <View
                  style={[
                    styles.statIconBox,
                    {
                      backgroundColor: isDark ? 'rgba(37,99,235,0.22)' : '#EFF6FF',
                    },
                  ]}
                >
                  <ShoppingCart size={18} color="#3B82F6" />
                </View>
                <View
                  style={[
                    styles.trendBadge,
                    {
                      backgroundColor: isDark ? 'rgba(37,99,235,0.18)' : '#EFF6FF',
                      borderColor: isDark ? 'rgba(59,130,246,0.30)' : '#BFDBFE',
                    },
                  ]}
                >
                  <Text style={[styles.trendBadgeText, { color: '#3B82F6' }]}>Tercatat</Text>
                </View>
              </View>

              <View style={styles.statTextCol}>
                <Text
                  style={[styles.statCardLabel, { color: isDark ? '#8BA899' : '#64746A' }]}
                  numberOfLines={1}
                >
                  Jumlah Transaksi
                </Text>
                <Text
                  style={[styles.statCardValue, { color: isDark ? '#FFFFFF' : '#183326' }]}
                  numberOfLines={1}
                  adjustsFontSizeToFit
                  minimumFontScale={0.8}
                >
                  {data.summary.totalOrders} Pesanan
                </Text>
                <Text
                  style={[styles.statCardSub, { color: isDark ? '#D1F5E8' : '#7E9180' }]}
                  numberOfLines={1}
                >
                  {periodDescription}
                </Text>
              </View>
            </Card>
          </View>
        </FadeInUp>

        <FadeInUp delay={120}>
          <View style={styles.statsRow}>
            {/* Card 3: Produk Terjual (Dari data topProducts aktual) */}
            <Card
              style={[
                styles.statCardCustom,
                {
                  backgroundColor: isDark ? 'rgba(22, 58, 38, 0.72)' : '#FFFFFF',
                  borderColor: isDark ? 'rgba(209, 245, 232, 0.16)' : '#DDE8E0',
                },
              ]}
            >
              <View style={styles.statCardTop}>
                <View
                  style={[
                    styles.statIconBox,
                    {
                      backgroundColor: isDark ? 'rgba(144,169,85,0.25)' : '#F2F7ED',
                    },
                  ]}
                >
                  <PackageCheck size={18} color={isDark ? '#ECF39E' : '#40916C'} />
                </View>
                <View
                  style={[
                    styles.trendBadge,
                    {
                      backgroundColor: isDark ? 'rgba(144,169,85,0.20)' : '#F2F7ED',
                      borderColor: isDark ? 'rgba(236,243,158,0.30)' : '#D6E6CC',
                    },
                  ]}
                >
                  <Sparkles size={11} color={isDark ? '#ECF39E' : themeColors.primaryDark} />
                  <Text
                    style={[
                      styles.trendBadgeText,
                      { color: isDark ? '#ECF39E' : themeColors.primaryDark },
                    ]}
                  >
                    Katalog
                  </Text>
                </View>
              </View>

              <View style={styles.statTextCol}>
                <Text
                  style={[styles.statCardLabel, { color: isDark ? '#8BA899' : '#64746A' }]}
                  numberOfLines={1}
                >
                  Produk Terjual
                </Text>
                <Text
                  style={[styles.statCardValue, { color: isDark ? '#FFFFFF' : '#183326' }]}
                  numberOfLines={1}
                  adjustsFontSizeToFit
                  minimumFontScale={0.8}
                >
                  {formatNumber(totalProductsSold)} Pcs
                </Text>
                <Text
                  style={[styles.statCardSub, { color: isDark ? '#D1F5E8' : '#7E9180' }]}
                  numberOfLines={1}
                >
                  Dari produk unggulan toko
                </Text>
              </View>
            </Card>

            {/* Card 4: Rata-rata Nilai Order */}
            <Card
              style={[
                styles.statCardCustom,
                {
                  backgroundColor: isDark ? 'rgba(22, 58, 38, 0.72)' : '#FFFFFF',
                  borderColor: isDark ? 'rgba(209, 245, 232, 0.16)' : '#DDE8E0',
                },
              ]}
            >
              <View style={styles.statCardTop}>
                <View
                  style={[
                    styles.statIconBox,
                    {
                      backgroundColor: isDark ? 'rgba(245,158,11,0.22)' : '#FFFBEB',
                    },
                  ]}
                >
                  <TrendingUp size={18} color="#F59E0B" />
                </View>
                <View
                  style={[
                    styles.trendBadge,
                    {
                      backgroundColor: isDark ? 'rgba(245,158,11,0.18)' : '#FFFBEB',
                      borderColor: isDark ? 'rgba(245,158,11,0.30)' : '#FDE68A',
                    },
                  ]}
                >
                  <Text style={[styles.trendBadgeText, { color: '#F59E0B' }]}>
                    Per Order
                  </Text>
                </View>
              </View>

              <View style={styles.statTextCol}>
                <Text
                  style={[styles.statCardLabel, { color: isDark ? '#8BA899' : '#64746A' }]}
                  numberOfLines={1}
                >
                  Rata-rata Order
                </Text>
                <Text
                  style={[styles.statCardValue, { color: isDark ? '#FFFFFF' : '#183326' }]}
                  numberOfLines={1}
                  adjustsFontSizeToFit
                  minimumFontScale={0.75}
                >
                  {formatRupiah(data.summary.averageOrderValue)}
                </Text>
                <Text
                  style={[styles.statCardSub, { color: isDark ? '#D1F5E8' : '#7E9180' }]}
                  numberOfLines={1}
                >
                  Dari {data.summary.totalOrders} pesanan aktif
                </Text>
              </View>
            </Card>
          </View>
        </FadeInUp>

        {/* Interactive Responsive Bar Chart Card */}
        <FadeInUp delay={160}>
          <Card
            style={[
              styles.chartCard,
              {
                backgroundColor: isDark ? 'rgba(22, 58, 38, 0.72)' : '#FFFFFF',
                borderColor: isDark ? 'rgba(209, 245, 232, 0.16)' : '#DDE8E0',
              },
            ]}
          >
            {/* Chart Header with Metric Selector */}
            <View style={styles.chartHeader}>
              <View style={styles.chartHeaderLeft}>
                <Text style={[styles.chartTitle, { color: isDark ? '#FFFFFF' : '#183326' }]}>
                  Grafik Tren Penjualan
                </Text>
                <View style={styles.chartSubRow}>
                  <Text style={[styles.chartSub, { color: isDark ? '#D1F5E8' : '#64746A' }]}>
                    {metricView === 'revenue' ? 'Omset Penjualan (Rp)' : 'Volume Jumlah Pesanan'} · {periodDescription}
                  </Text>
                </View>
              </View>

              <View
                style={[
                  styles.metricSwitchRow,
                  {
                    backgroundColor: isDark
                      ? 'rgba(255, 255, 255, 0.08)'
                      : '#F0F5F1',
                  },
                ]}
              >
                <TouchableOpacity
                  onPress={() => handleMetricChange('revenue')}
                  style={[
                    styles.metricSwitchChip,
                    metricView === 'revenue' && {
                      backgroundColor: isDark ? themeColors.surface : '#FFFFFF',
                      shadowColor: '#183326',
                      shadowOffset: { width: 0, height: 1 },
                      shadowOpacity: 0.12,
                      shadowRadius: 2,
                      elevation: 1,
                    },
                  ]}
                  activeOpacity={0.75}
                >
                  <Text
                    style={[
                      styles.metricSwitchText,
                      { color: isDark ? '#8BA899' : '#64746A' },
                      metricView === 'revenue' && {
                        color: isDark ? '#FFFFFF' : '#183326',
                        fontWeight: '700',
                      },
                    ]}
                  >
                    Omset
                  </Text>
                </TouchableOpacity>

                <TouchableOpacity
                  onPress={() => handleMetricChange('orders')}
                  style={[
                    styles.metricSwitchChip,
                    metricView === 'orders' && {
                      backgroundColor: isDark ? themeColors.surface : '#FFFFFF',
                      shadowColor: '#183326',
                      shadowOffset: { width: 0, height: 1 },
                      shadowOpacity: 0.12,
                      shadowRadius: 2,
                      elevation: 1,
                    },
                  ]}
                  activeOpacity={0.75}
                >
                  <Text
                    style={[
                      styles.metricSwitchText,
                      { color: isDark ? '#8BA899' : '#64746A' },
                      metricView === 'orders' && {
                        color: isDark ? '#FFFFFF' : '#183326',
                        fontWeight: '700',
                      },
                    ]}
                  >
                    Pesanan
                  </Text>
                </TouchableOpacity>
              </View>
            </View>

            {/* Tap Detail Info Banner */}
            {selectedItemData ? (
              <View
                style={[
                  styles.selectedBarBanner,
                  {
                    backgroundColor: isDark ? 'rgba(64, 145, 108, 0.20)' : '#EAF5EE',
                    borderColor: isDark ? 'rgba(209, 245, 232, 0.22)' : '#CBE5D4',
                  },
                ]}
              >
                <Calendar size={13} color={isDark ? '#ECF39E' : themeColors.primary} />
                <Text style={[styles.selectedBarText, { color: isDark ? '#FFFFFF' : '#183326' }]}>
                  {'date' in selectedItemData
                    ? (selectedItemData as { date: string }).date
                    : 'week' in selectedItemData
                    ? (selectedItemData as { week: string }).week
                    : (selectedItemData as { month: string }).month}
                  : <Text style={{ fontWeight: '800' }}>{formatRupiah(selectedItemData.penjualan)}</Text> ({selectedItemData.pesanan} pesanan)
                </Text>
              </View>
            ) : null}

            {/* Bar Chart Visualization */}
            <View style={styles.barChartContainer}>
              {currentChartData.map((item, idx) => {
                const val = metricView === 'revenue' ? item.penjualan : item.pesanan;
                const barHeightPct = Math.max(14, Math.round((val / maxVal) * 100));
                const isSelected = selectedBarIdx === idx;
                const label =
                  'date' in item
                    ? (item as { date: string }).date
                    : 'week' in item
                    ? (item as { week: string }).week
                    : (item as { month: string }).month;

                return (
                  <TouchableOpacity
                    key={idx}
                    style={styles.barColumn}
                    onPress={() => setSelectedBarIdx(selectedBarIdx === idx ? null : idx)}
                    activeOpacity={0.75}
                  >
                    <Text
                      style={[
                        styles.barValueText,
                        {
                          color: isSelected
                            ? isDark
                              ? '#ECF39E'
                              : themeColors.primaryDark
                            : isDark
                            ? '#8BA899'
                            : '#64746A',
                          fontWeight: isSelected ? '800' : '600',
                        },
                      ]}
                      numberOfLines={1}
                      adjustsFontSizeToFit
                      minimumFontScale={0.75}
                    >
                      {formatBarValue(val)}
                    </Text>
                    <View
                      style={[
                        styles.barTrack,
                        {
                          backgroundColor: isDark
                            ? 'rgba(255, 255, 255, 0.06)'
                            : '#F0F5F1',
                          borderColor: isSelected
                            ? isDark
                              ? '#ECF39E'
                              : themeColors.primary
                            : 'transparent',
                          borderWidth: isSelected ? 1 : 0,
                        },
                      ]}
                    >
                      <View
                        style={[
                          styles.barFill,
                          {
                            height: `${barHeightPct}%`,
                            backgroundColor: isSelected
                              ? isDark
                                ? '#ECF39E'
                                : '#31572C'
                              : isDark
                              ? '#40916C'
                              : themeColors.primary,
                          },
                        ]}
                      />
                    </View>
                    <Text
                      style={[
                        styles.barLabelText,
                        {
                          color: isSelected
                            ? isDark
                              ? '#FFFFFF'
                              : '#183326'
                            : isDark
                            ? '#D1F5E8'
                            : '#64746A',
                          fontWeight: isSelected ? '800' : '600',
                        },
                      ]}
                      numberOfLines={1}
                      adjustsFontSizeToFit
                      minimumFontScale={0.75}
                    >
                      {label}
                    </Text>
                  </TouchableOpacity>
                );
              })}
            </View>
          </Card>
        </FadeInUp>

        {/* Top Selling Products List */}
        <FadeInUp delay={200}>
          <Card
            style={[
              styles.topProductsCard,
              {
                backgroundColor: isDark ? 'rgba(22, 58, 38, 0.72)' : '#FFFFFF',
                borderColor: isDark ? 'rgba(209, 245, 232, 0.16)' : '#DDE8E0',
              },
            ]}
          >
            <View style={styles.topProductsHeader}>
              <View
                style={[
                  styles.topProductsIconBadge,
                  {
                    backgroundColor: isDark ? 'rgba(64,145,108,0.25)' : '#EAF4EE',
                  },
                ]}
              >
                <BarChart3 size={16} color={isDark ? '#D1F5E8' : themeColors.primary} />
              </View>
              <View style={styles.topProductsTitleCol}>
                <Text
                  style={[styles.topProductsTitle, { color: isDark ? '#FFFFFF' : '#183326' }]}
                >
                  Produk Terjual &amp; Terlaris
                </Text>
                <Text
                  style={[styles.topProductsSubtitle, { color: isDark ? '#8BA899' : '#64746A' }]}
                >
                  Rincian produk yang terjual beserta jumlah dan omzet aktual
                </Text>
              </View>
            </View>

            {data.topProducts.length === 0 ? (
              <Text
                style={{
                  fontSize: 13,
                  color: isDark ? '#8BA899' : '#64746A',
                  textAlign: 'center',
                  paddingVertical: 16,
                }}
              >
                Belum ada produk terjual pada periode ini.
              </Text>
            ) : (
              data.topProducts.map((prod, idx) => (
              <View
                key={idx}
                style={[
                  styles.topProductRow,
                  {
                    borderBottomColor: isDark
                      ? 'rgba(255, 255, 255, 0.08)'
                      : '#F0F5F1',
                  },
                ]}
              >
                <View
                  style={[
                    styles.rankCircle,
                    {
                      backgroundColor:
                        idx === 0
                          ? isDark
                            ? 'rgba(236, 243, 158, 0.25)'
                            : '#FEF3C7'
                          : isDark
                          ? 'rgba(64,145,108,0.2)'
                          : '#EAF4EE',
                      borderColor:
                        idx === 0
                          ? isDark
                            ? 'rgba(236, 243, 158, 0.40)'
                            : '#FDE68A'
                          : 'transparent',
                      borderWidth: idx === 0 ? 1 : 0,
                    },
                  ]}
                >
                  <Text
                    style={[
                      styles.rankText,
                      {
                        color:
                          idx === 0
                            ? isDark
                              ? '#ECF39E'
                              : '#D97706'
                            : isDark
                            ? '#D1F5E8'
                            : themeColors.primaryDark,
                      },
                    ]}
                  >
                    {idx + 1}
                  </Text>
                </View>

                <View style={styles.topProductDetails}>
                  <Text
                    style={[styles.topProductName, { color: isDark ? '#FFFFFF' : '#183326' }]}
                    numberOfLines={1}
                  >
                    {prod.name}
                  </Text>
                  <Text
                    style={[styles.topProductSub, { color: isDark ? '#8BA899' : '#64746A' }]}
                    numberOfLines={1}
                  >
                    {prod.category} · Terjual {prod.soldCount} pcs
                  </Text>
                </View>

                <View style={styles.topProductRight}>
                  <Text
                    style={[
                      styles.topProductRevenue,
                      { color: isDark ? '#ECF39E' : themeColors.primaryDark },
                    ]}
                    numberOfLines={1}
                    adjustsFontSizeToFit
                    minimumFontScale={0.8}
                  >
                    {formatRupiah(prod.revenue)}
                  </Text>
                  <Badge variant="brand" size="sm">
                    {`${prod.soldCount} terjual`}
                  </Badge>
                </View>
              </View>
            ))
            )}
          </Card>
        </FadeInUp>
      </ScrollView>
    </SafeAreaView>
  );
}

const styles = StyleSheet.create({
  safeArea: {
    flex: 1,
  },
  loadingContainer: {
    flex: 1,
    alignItems: 'center',
    justifyContent: 'center',
    gap: 12,
  },
  loadingText: {
    fontSize: 13,
    fontFamily: typography.fontFamily.regular,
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
  scrollContent: {
    paddingTop: 14,
    paddingHorizontal: 16,
    gap: 14,
  },
  timeframeRow: {
    flexDirection: 'row',
    borderWidth: 1,
    borderRadius: 16,
    padding: 4,
    gap: 4,
  },
  timeframeBtn: {
    flex: 1,
    paddingVertical: 8,
    borderRadius: 12,
    alignItems: 'center',
  },
  timeframeBtnText: {
    fontSize: 11,
    fontWeight: '600',
    fontFamily: typography.fontFamily.semibold,
  },
  timeframeBtnTextActive: {
    color: '#FFFFFF',
    fontWeight: '700',
  },
  statsRow: {
    flexDirection: 'row',
    gap: 10,
  },
  statCardCustom: {
    flex: 1,
    minWidth: 0,
    padding: 14,
    borderRadius: 20,
    borderWidth: 1,
    gap: 10,
  },
  statCardTop: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    gap: 6,
  },
  statIconBox: {
    width: 36,
    height: 36,
    borderRadius: 12,
    alignItems: 'center',
    justifyContent: 'center',
  },
  trendBadge: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 2,
    paddingHorizontal: 7,
    paddingVertical: 3,
    borderRadius: 8,
    borderWidth: 1,
  },
  trendBadgeText: {
    fontSize: 10,
    fontWeight: '700',
    fontFamily: typography.fontFamily.bold,
  },
  statTextCol: {
    gap: 2,
  },
  statCardLabel: {
    fontSize: 11,
    fontFamily: typography.fontFamily.medium,
  },
  statCardValue: {
    fontSize: 16,
    fontWeight: '800',
    fontFamily: typography.fontFamily.bold,
    letterSpacing: -0.2,
  },
  statCardSub: {
    fontSize: 10,
    fontFamily: typography.fontFamily.regular,
    marginTop: 1,
  },
  chartCard: {
    padding: 16,
    gap: 14,
    borderRadius: 20,
    borderWidth: 1,
  },
  chartHeader: {
    flexDirection: 'row',
    alignItems: 'flex-start',
    justifyContent: 'space-between',
    gap: 8,
  },
  chartHeaderLeft: {
    flex: 1,
    minWidth: 0,
    gap: 3,
  },
  chartTitle: {
    fontSize: 14,
    fontWeight: '700',
    fontFamily: typography.fontFamily.bold,
  },
  chartSubRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 5,
  },
  legendDot: {
    width: 6,
    height: 6,
    borderRadius: 3,
  },
  chartSub: {
    fontSize: 10.5,
    fontFamily: typography.fontFamily.regular,
    flexShrink: 1,
  },
  metricSwitchRow: {
    flexDirection: 'row',
    borderRadius: 10,
    padding: 2,
    gap: 2,
  },
  metricSwitchChip: {
    paddingHorizontal: 8,
    paddingVertical: 4,
    borderRadius: 8,
  },
  metricSwitchText: {
    fontSize: 10,
    fontWeight: '600',
    fontFamily: typography.fontFamily.semibold,
  },
  selectedBarBanner: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 6,
    paddingHorizontal: 12,
    paddingVertical: 6,
    borderRadius: 10,
    borderWidth: 1,
  },
  selectedBarText: {
    fontSize: 11,
    fontFamily: typography.fontFamily.regular,
  },
  barChartContainer: {
    flexDirection: 'row',
    alignItems: 'flex-end',
    justifyContent: 'space-between',
    height: 160,
    paddingTop: 16,
    paddingBottom: 4,
  },
  barColumn: {
    flex: 1,
    alignItems: 'center',
    height: '100%',
    justifyContent: 'flex-end',
    gap: 4,
    minWidth: 0,
  },
  barValueText: {
    fontSize: 9.5,
    fontFamily: typography.fontFamily.semibold,
  },
  barTrack: {
    width: 22,
    height: 110,
    borderRadius: 8,
    overflow: 'hidden',
    justifyContent: 'flex-end',
  },
  barFill: {
    width: '100%',
    borderTopLeftRadius: 6,
    borderTopRightRadius: 6,
  },
  barLabelText: {
    fontSize: 9.5,
    fontFamily: typography.fontFamily.semibold,
  },
  topProductsCard: {
    padding: 16,
    gap: 12,
    borderRadius: 20,
    borderWidth: 1,
  },
  topProductsHeader: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 10,
    paddingBottom: 4,
  },
  topProductsIconBadge: {
    width: 32,
    height: 32,
    borderRadius: 10,
    alignItems: 'center',
    justifyContent: 'center',
  },
  topProductsTitleCol: {
    flex: 1,
    gap: 1,
  },
  topProductsTitle: {
    fontSize: 14,
    fontWeight: '700',
    fontFamily: typography.fontFamily.bold,
  },
  topProductsSubtitle: {
    fontSize: 10.5,
    fontFamily: typography.fontFamily.regular,
  },
  topProductRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 10,
    paddingVertical: 10,
    borderBottomWidth: 1,
  },
  rankCircle: {
    width: 26,
    height: 26,
    borderRadius: 13,
    alignItems: 'center',
    justifyContent: 'center',
    flexShrink: 0,
  },
  rankText: {
    fontSize: 11,
    fontWeight: '800',
    fontFamily: typography.fontFamily.bold,
  },
  topProductDetails: {
    flex: 1,
    gap: 2,
    minWidth: 0,
  },
  topProductName: {
    fontSize: 12.5,
    fontWeight: '700',
    fontFamily: typography.fontFamily.bold,
  },
  topProductSub: {
    fontSize: 10.5,
    fontFamily: typography.fontFamily.regular,
  },
  topProductRight: {
    alignItems: 'flex-end',
    gap: 4,
    flexShrink: 0,
  },
  topProductRevenue: {
    fontSize: 12.5,
    fontWeight: '700',
    fontFamily: typography.fontFamily.bold,
  },
});
