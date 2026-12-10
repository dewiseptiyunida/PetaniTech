import React, { useState } from 'react';
import {
  StyleSheet,
  Text,
  View,
  Image,
  StyleProp,
  ViewStyle,
} from 'react-native';
import { Order, OrderStatus } from '@/types/order';
import { Card } from './Card';
import { Badge } from '@/components/common/Badge';
import { Button } from '@/components/common/Button';
import { formatRupiah, formatDate } from '@/utils/formatters';
import { resolveProductImage } from '@/utils/productImage';
import { resolveAvatarUrl } from '@/utils/avatar';
import { typography } from '@/theme/typography';
import { useTheme } from '@/theme/ThemeContext';
import { Truck, MapPin, User, Phone, CheckCircle2, Clock, CreditCard, RotateCw } from 'lucide-react-native';

export interface OrderCardProps {
  order: Order;
  onPress?: () => void;
  // Specific contextual action handlers
  onShipPress?: () => void;
  onCompletePress?: () => void;
  onDetailPress?: () => void;
  onCancelPress?: () => void;
  onSyncPaymentPress?: () => void;
  isSyncingPayment?: boolean;
  // Backward compatibility legacy props
  onActionPress?: () => void;
  actionLabel?: string;
  style?: StyleProp<ViewStyle>;
}

const getOrderStatusBadgeVariant = (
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

export const OrderCard: React.FC<OrderCardProps> = ({
  order,
  onPress,
  onShipPress,
  onCompletePress,
  onDetailPress,
  onCancelPress,
  onSyncPaymentPress,
  isSyncingPayment = false,
  onActionPress,
  actionLabel,
  style,
}) => {
  const { colors, isDark } = useTheme();
  const [avatarFailed, setAvatarFailed] = useState(false);
  const resolvedBuyerAvatar = resolveAvatarUrl(order.buyerAvatar);

  const firstItem = order.items && order.items.length > 0 ? order.items[0] : null;
  const totalItemCount = order.items
    ? order.items.reduce((acc, i) => acc + i.quantity, 0)
    : 0;
  const extraItemsCount = order.items ? order.items.length - 1 : 0;

  // Resolve detail press handler
  const handleDetail = onDetailPress || onPress;

  return (
    <Card
      onPress={onPress}
      sheen
      variant="elevated"
      style={[
        styles.card,
        {
          backgroundColor: isDark ? 'rgba(20, 52, 35, 0.88)' : '#FFFFFF',
          borderColor: isDark ? 'rgba(209, 245, 232, 0.16)' : '#DCE8E0',
        },
        style,
      ]}
    >
      {/* 1. Header: Order ID, Date & Status */}
      <View style={styles.headerRow}>
        <View style={styles.idGroup}>
          <Text
            style={[
              styles.orderNumber,
              { color: isDark ? '#FFFFFF' : '#143826' },
            ]}
            numberOfLines={1}
          >
            {order.orderNumber || order.id}
          </Text>
          <View style={styles.dateRow}>
            <Clock size={11} color={isDark ? '#8BA899' : '#7E9180'} />
            <Text style={[styles.dateText, { color: isDark ? '#8BA899' : '#7E9180' }]}>
              {formatDate(order.createdAt)}
            </Text>
          </View>
        </View>

        <Badge variant={getOrderStatusBadgeVariant(order.status)} size="sm" dot>
          {order.status}
        </Badge>
      </View>

      {/* 2. Buyer Information Block (Structured, No Text Overlap) */}
      <View
        style={[
          styles.buyerInfoBlock,
          {
            backgroundColor: isDark ? 'rgba(255, 255, 255, 0.04)' : '#F7FAF8',
            borderColor: isDark ? 'rgba(209, 245, 232, 0.10)' : '#E8F0EA',
          },
        ]}
      >
        {/* Buyer Identity: Name and Phone */}
        <View style={styles.buyerIdentityRow}>
          <View style={styles.buyerIdentityLeft}>
            {resolvedBuyerAvatar && !avatarFailed ? (
              <Image
                source={{ uri: resolvedBuyerAvatar }}
                onError={() => setAvatarFailed(true)}
                style={{
                  width: 24,
                  height: 24,
                  borderRadius: 12,
                  borderWidth: 1,
                  borderColor: isDark ? 'rgba(209, 245, 232, 0.35)' : '#CBE5D4',
                }}
              />
            ) : (
              <View
                style={[
                  styles.buyerIconWrap,
                  {
                    backgroundColor: isDark
                      ? 'rgba(64, 145, 108, 0.22)'
                      : '#EAF5EE',
                  },
                ]}
              >
                <User size={12} color={isDark ? '#D1F5E8' : '#2D6A4F'} />
              </View>
            )}
            <Text
              style={[
                styles.buyerName,
                { color: isDark ? '#FFFFFF' : '#183326' },
              ]}
              numberOfLines={1}
            >
              {order.buyerName}
            </Text>
          </View>

          {order.buyerPhone ? (
            <View style={styles.buyerPhoneBadge}>
              <Phone size={10} color={isDark ? '#8BA899' : '#64746A'} />
              <Text
                style={[
                  styles.buyerPhoneText,
                  { color: isDark ? '#8BA899' : '#64746A' },
                ]}
                numberOfLines={1}
              >
                {order.buyerPhone}
              </Text>
            </View>
          ) : null}
        </View>

        {/* Delivery Address (Max 2 lines with clean ellipsis) */}
        <View style={styles.buyerAddressRow}>
          <View style={styles.addressIconWrap}>
            <MapPin size={11} color={isDark ? '#8BA899' : '#7E9180'} />
          </View>
          <Text
            style={[
              styles.addressText,
              { color: isDark ? '#D1F5E8' : '#526359' },
            ]}
            numberOfLines={2}
            ellipsizeMode="tail"
          >
            {order.buyerAddress?.trim() || 'Alamat pengiriman belum diisi pembeli'}
          </Text>
        </View>
      </View>

      {/* 3. Product Preview Row */}
      {firstItem ? (
        <View style={styles.productRow}>
          <Image
            source={resolveProductImage(firstItem.productImage, firstItem.productName)}
            style={[
              styles.productImage,
              {
                backgroundColor: isDark ? 'rgba(255, 255, 255, 0.06)' : '#F8FAF8',
                borderColor: isDark ? 'rgba(209, 245, 232, 0.16)' : '#DDE8E0',
              },
            ]}
            resizeMode="cover"
          />

          <View style={styles.productDetailsCol}>
            <Text
              style={[
                styles.productName,
                { color: isDark ? '#FFFFFF' : '#183326' },
              ]}
              numberOfLines={2}
            >
              {firstItem.productName}
            </Text>

            <Text style={[styles.productMeta, { color: isDark ? '#D1F5E8' : '#64746A' }]}>
              {firstItem.quantity} {firstItem.unit || 'unit'} × {formatRupiah(firstItem.unitPrice)}
            </Text>

            {extraItemsCount > 0 ? (
              <Text style={[styles.extraItemsText, { color: isDark ? colors.mint : colors.primary }]}>
                +{extraItemsCount} produk lainnya
              </Text>
            ) : null}
          </View>
        </View>
      ) : null}

      {/* 4. Shipping & Payment Information — Clean 2-Row Layout */}
      <View
        style={[
          styles.shippingInfoBox,
          {
            backgroundColor: isDark ? 'rgba(64, 145, 108, 0.15)' : '#F2F9F5',
            borderColor: isDark ? 'rgba(209, 245, 232, 0.14)' : '#E0EFE5',
          },
        ]}
      >
        {/* Row 1: Vehicle Icon + Ekspedisi Name + Ongkir */}
        <View style={styles.shippingCourierRow}>
          <Truck size={13} color={isDark ? '#D1F5E8' : '#2D6A4F'} />
          <Text
            style={[
              styles.shippingCourierName,
              { color: isDark ? '#FFFFFF' : '#183326' },
            ]}
            numberOfLines={1}
          >
            {order.courier}
            {order.shippingService &&
            !order.courier.toLowerCase().includes(order.shippingService.toLowerCase())
              ? ` (${order.shippingService})`
              : ''}
          </Text>
          {order.shippingFee > 0 ? (
            <Text
              style={[
                styles.shippingFeeTag,
                { color: isDark ? '#A7F3D0' : '#2D6A4F' },
              ]}
              numberOfLines={1}
            >
              Ongkir {formatRupiah(order.shippingFee)}
            </Text>
          ) : null}
        </View>

        {/* Row 2: Label Resi + Nomor Resi */}
        <View style={styles.shippingResiRow}>
          <Text style={[styles.shippingResiLabel, { color: isDark ? '#A7C4B5' : '#64746A' }]}>
            Resi:
          </Text>
          {order.trackingNumber ? (
            <Text
              style={[
                styles.shippingResiNumber,
                { color: isDark ? '#D1F5E8' : '#1B4332' },
              ]}
              numberOfLines={1}
              selectable
            >
              {order.trackingNumber}
            </Text>
          ) : (
            <Text
              style={[
                styles.shippingPendingStatus,
                { color: isDark ? '#FBBF24' : '#D97706' },
              ]}
              numberOfLines={1}
            >
              {order.status === 'Menunggu Pembayaran' ? 'Menunggu Pembayaran' : 'Siap Dikirim (Belum Ada Resi)'}
            </Text>
          )}
        </View>

        {/* Row 3: Payment Method & Status */}
        <View style={styles.shippingPaymentRow}>
          <CreditCard size={11} color={isDark ? '#A7C4B5' : '#64746A'} />
          <Text
            style={[styles.shippingPaymentMethod, { color: isDark ? '#D1F5E8' : '#526359' }]}
            numberOfLines={1}
          >
            {order.paymentMethod}
          </Text>
          <Text
            style={[
              styles.shippingPaymentStatus,
              {
                color:
                  order.paymentStatus === 'Lunas'
                    ? isDark
                      ? '#6EE7B7'
                      : '#059669'
                    : order.status === 'Dibatalkan' || order.paymentStatus === 'Dibatalkan'
                    ? '#EF4444'
                    : isDark
                    ? '#FBBF24'
                    : '#D97706',
              },
            ]}
            numberOfLines={1}
          >
            {order.paymentStatus || (order.status === 'Menunggu Pembayaran' ? 'Menunggu Pembayaran' : 'Lunas')}
          </Text>
        </View>
      </View>

      {/* 5. Transaction Summary (Strict Horizontal Row - NEVER Vertical) */}
      <View
        style={[
          styles.totalRow,
          { borderTopColor: isDark ? 'rgba(255, 255, 255, 0.08)' : '#EFF4F0' },
        ]}
      >
        <View style={styles.totalLabelWrap}>
          <Text style={[styles.totalLabel, { color: isDark ? '#A7C4B5' : '#64746A' }]}>
            TOTAL PESANAN
          </Text>
          {totalItemCount > 0 ? (
            <Text style={[styles.totalItemsCount, { color: isDark ? '#8BA899' : '#8A9A90' }]}>
              ({totalItemCount} barang)
            </Text>
          ) : null}
        </View>

        <Text
          style={[
            styles.totalAmount,
            { color: isDark ? '#ECF39E' : colors.primaryDark },
          ]}
          numberOfLines={1}
        >
          {formatRupiah(order.totalAmount)}
        </Text>
      </View>

      {/* 6. Contextual Action Buttons Row */}
      <View style={styles.actionBtnGroup}>
        {/* Cek Bayar Midtrans (Pesanan Non-COD Belum Lunas) */}
        {onSyncPaymentPress &&
        order.status !== 'Dibatalkan' &&
        order.status !== 'Selesai' &&
        order.paymentStatus !== 'Lunas' &&
        !(order.paymentMethod || '').toLowerCase().includes('cod') &&
        !(order.paymentMethod || '').toLowerCase().includes('bayar di tempat') ? (
          <Button
            variant="primary"
            size="sm"
            isLoading={isSyncingPayment}
            leftIcon={<RotateCw size={12} color="#FFFFFF" />}
            onPress={onSyncPaymentPress}
            style={styles.actionBtn}
          >
            {isSyncingPayment ? 'Mengecek...' : 'Cek Bayar'}
          </Button>
        ) : null}

        {/* Kirim Pesanan (Diproses) */}
        {order.status === 'Diproses' && onShipPress ? (
          <Button
            variant="primary"
            size="sm"
            leftIcon={<Truck size={12} color="#FFFFFF" />}
            onPress={onShipPress}
            style={styles.actionBtn}
          >
            Kirim
          </Button>
        ) : null}

        {/* Selesaikan Pesanan (Dikirim) */}
        {order.status === 'Dikirim' && onCompletePress ? (
          <Button
            variant="primary"
            size="sm"
            leftIcon={<CheckCircle2 size={12} color="#FFFFFF" />}
            onPress={onCompletePress}
            style={styles.actionBtn}
          >
            Selesaikan
          </Button>
        ) : null}

        {/* Legacy onActionPress Support */}
        {actionLabel && onActionPress && !onShipPress && !onCompletePress ? (
          <Button
            variant="primary"
            size="sm"
            onPress={onActionPress}
            style={styles.actionBtn}
          >
            {actionLabel}
          </Button>
        ) : null}

        {/* Detail Button */}
        {handleDetail ? (
          <Button
            variant="secondary"
            size="sm"
            onPress={handleDetail}
            style={styles.actionBtn}
          >
            Detail
          </Button>
        ) : null}

        {/* Batalkan Pesanan (Menunggu Pembayaran / Diproses) */}
        {(order.status === 'Diproses' || order.status === 'Menunggu Pembayaran') &&
        onCancelPress ? (
          <Button
            variant="ghost"
            size="sm"
            onPress={onCancelPress}
            textStyle={{ color: '#EF4444' }}
            style={styles.actionBtn}
          >
            Batal
          </Button>
        ) : null}
      </View>
    </Card>
  );
};

const styles = StyleSheet.create({
  card: {
    padding: 13,
    marginBottom: 10,
    borderRadius: 18,
    borderWidth: 1.2,
    gap: 9,
    shadowColor: '#183326',
    shadowOffset: { width: 0, height: 3 },
    shadowOpacity: 0.05,
    shadowRadius: 8,
    elevation: 2,
  },
  headerRow: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    gap: 8,
  },
  idGroup: {
    flex: 1,
    minWidth: 0,
    gap: 2,
  },
  orderNumber: {
    fontSize: 13.5,
    fontFamily: typography.fontFamily.bold,
    letterSpacing: -0.2,
  },
  dateRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 4,
  },
  dateText: {
    fontSize: 10.5,
    fontFamily: typography.fontFamily.regular,
  },

  // 2. Customer Info Block
  buyerInfoBlock: {
    paddingHorizontal: 10,
    paddingVertical: 7,
    borderRadius: 12,
    borderWidth: 1,
    gap: 5,
    overflow: 'hidden',
  },
  buyerIdentityRow: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    gap: 8,
    minWidth: 0,
  },
  buyerIdentityLeft: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 6,
    flex: 1,
    minWidth: 0,
  },
  buyerIconWrap: {
    width: 20,
    height: 20,
    borderRadius: 10,
    alignItems: 'center',
    justifyContent: 'center',
    flexShrink: 0,
  },
  buyerName: {
    fontSize: 12,
    fontFamily: typography.fontFamily.bold,
    flex: 1,
    minWidth: 0,
  },
  buyerPhoneBadge: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 3,
    flexShrink: 0,
    maxWidth: '45%',
  },
  buyerPhoneText: {
    fontSize: 10.5,
    fontFamily: typography.fontFamily.regular,
    flexShrink: 1,
  },
  buyerAddressRow: {
    flexDirection: 'row',
    alignItems: 'flex-start',
    gap: 5,
    minWidth: 0,
  },
  addressIconWrap: {
    width: 14,
    alignItems: 'center',
    justifyContent: 'center',
    marginTop: 2,
    flexShrink: 0,
  },
  addressText: {
    fontSize: 11,
    fontFamily: typography.fontFamily.regular,
    flex: 1,
    minWidth: 0,
    lineHeight: 15,
  },

  // 3. Product Row
  productRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 10,
    minWidth: 0,
  },
  productImage: {
    width: 50,
    height: 50,
    borderRadius: 10,
    borderWidth: 1,
    flexShrink: 0,
  },
  productDetailsCol: {
    flex: 1,
    minWidth: 0,
    gap: 2,
  },
  productName: {
    fontSize: 12.5,
    fontFamily: typography.fontFamily.bold,
    letterSpacing: -0.1,
    flexShrink: 1,
  },
  productMeta: {
    fontSize: 11,
    fontFamily: typography.fontFamily.regular,
    flexShrink: 1,
  },
  extraItemsText: {
    fontSize: 10.5,
    fontFamily: typography.fontFamily.semibold,
    flexShrink: 1,
  },

  // 4. Shipping Information Box (Clean 2-Row Layout)
  shippingInfoBox: {
    paddingHorizontal: 10,
    paddingVertical: 7,
    borderRadius: 11,
    borderWidth: 1,
    gap: 4,
    minWidth: 0,
    overflow: 'hidden',
  },
  shippingCourierRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 6,
    minWidth: 0,
  },
  shippingCourierName: {
    fontSize: 12,
    fontFamily: typography.fontFamily.bold,
    flex: 1,
    minWidth: 0,
  },
  shippingFeeTag: {
    fontSize: 11,
    fontFamily: typography.fontFamily.bold,
    flexShrink: 0,
  },
  shippingPaymentRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 5,
    paddingLeft: 19,
    minWidth: 0,
  },
  shippingPaymentMethod: {
    fontSize: 10.5,
    fontFamily: typography.fontFamily.medium,
    flexShrink: 1,
  },
  shippingPaymentStatus: {
    fontSize: 10.5,
    fontFamily: typography.fontFamily.bold,
    flexShrink: 0,
  },
  shippingResiRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 5,
    paddingLeft: 19,
    minWidth: 0,
  },
  shippingResiLabel: {
    fontSize: 11,
    fontFamily: typography.fontFamily.medium,
    flexShrink: 0,
  },
  shippingResiNumber: {
    fontSize: 11.5,
    fontFamily: typography.fontFamily.bold,
    letterSpacing: 0.2,
    flex: 1,
    minWidth: 0,
  },
  shippingPendingStatus: {
    fontSize: 11,
    fontFamily: typography.fontFamily.medium,
    fontStyle: 'italic',
    flex: 1,
    minWidth: 0,
  },

  // 5. Total Row (Strictly One Horizontal Line)
  totalRow: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    paddingTop: 8,
    borderTopWidth: 1,
    gap: 8,
    minWidth: 0,
  },
  totalLabelWrap: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 4,
    flex: 1,
    minWidth: 0,
  },
  totalLabel: {
    fontSize: 10.5,
    fontFamily: typography.fontFamily.semibold,
    textTransform: 'uppercase',
    letterSpacing: 0.3,
    flexShrink: 0,
  },
  totalItemsCount: {
    fontSize: 10,
    fontFamily: typography.fontFamily.regular,
    flexShrink: 1,
  },
  totalAmount: {
    fontSize: 15,
    fontFamily: typography.fontFamily.extrabold,
    letterSpacing: -0.3,
    flexShrink: 0,
    textAlign: 'right',
  },

  // 6. Action Button Group
  actionBtnGroup: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'flex-end',
    flexWrap: 'wrap',
    gap: 6,
    paddingTop: 2,
  },
  actionBtn: {
    minHeight: 34,
    paddingHorizontal: 11,
    paddingVertical: 5,
  },
});
