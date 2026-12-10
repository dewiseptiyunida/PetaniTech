import React from 'react';
import {
  Modal,
  ScrollView,
  StyleSheet,
  Text,
  TouchableOpacity,
  View,
  useWindowDimensions,
} from 'react-native';
import {
  X,
  Printer,
  Store,
  MapPin,
  Phone,
  User,
  Calendar,
  Receipt,
  FileText,
  Package,
} from 'lucide-react-native';
import { Invoice } from '@/types/invoice';
import { Badge } from '@/components/common/Badge';
import { Button } from '@/components/common/Button';
import { formatRupiah, formatDate } from '@/utils/formatters';
import { typography } from '@/theme/typography';
import { useTheme } from '@/theme/ThemeContext';

interface InvoiceDetailModalProps {
  visible: boolean;
  invoice: Invoice | null;
  onClose: () => void;
  onPrint: (invoice: Invoice) => void;
}

export function InvoiceDetailModal({
  visible,
  invoice,
  onClose,
  onPrint,
}: InvoiceDetailModalProps) {
  const { colors, isDark } = useTheme();
  const { height: screenHeight } = useWindowDimensions();

  if (!invoice) return null;

  const isSmallScreen = screenHeight < 680;

  return (
    <Modal
      visible={visible}
      transparent
      animationType="fade"
      onRequestClose={onClose}
    >
      <View style={styles.modalOverlay}>
        <View
          style={[
            styles.modalContent,
            isSmallScreen && styles.modalContentSmallScreen,
            {
              backgroundColor: isDark ? colors.card : '#FFFFFF',
              borderColor: isDark ? 'rgba(209, 245, 232, 0.20)' : '#DDE8E0',
            },
          ]}
        >
          {/* A. HEADER */}
          <View
            style={[
              styles.modalHeader,
              {
                borderBottomColor: isDark
                  ? 'rgba(209, 245, 232, 0.12)'
                  : '#E2E8F0',
                backgroundColor: isDark ? 'rgba(22, 58, 38, 0.60)' : '#FAFDF9',
              },
            ]}
          >
            <View style={styles.headerLeft}>
              <View
                style={[
                  styles.headerIconContainer,
                  {
                    backgroundColor: isDark
                      ? 'rgba(64, 145, 108, 0.28)'
                      : '#E8F5E9',
                  },
                ]}
              >
                <Receipt color={colors.primary} size={18} strokeWidth={2.4} />
              </View>
              <View style={styles.headerTitleWrap}>
                <Text
                  style={[
                    styles.modalTitle,
                    { color: isDark ? '#FFFFFF' : '#183326' },
                  ]}
                  numberOfLines={1}
                >
                  Detail Nota Penjualan
                </Text>
                <Text
                  style={[
                    styles.modalSubtitle,
                    { color: isDark ? '#A7F3D0' : '#40916C' },
                  ]}
                  numberOfLines={1}
                >
                  {invoice.invoiceNumber}
                </Text>
              </View>
            </View>

            <TouchableOpacity
              onPress={onClose}
              style={[
                styles.closeButton,
                {
                  backgroundColor: isDark
                    ? 'rgba(255, 255, 255, 0.08)'
                    : '#F1F5F9',
                },
              ]}
              accessibilityLabel="Tutup nota"
              hitSlop={{ top: 8, bottom: 8, left: 8, right: 8 }}
            >
              <X color={isDark ? '#E2E8F0' : '#64748B'} size={18} />
            </TouchableOpacity>
          </View>

          {/* SCROLLABLE BODY */}
          <ScrollView
            contentContainerStyle={styles.scrollBody}
            showsVerticalScrollIndicator={false}
          >
            {/* B. IDENTITAS TOKO (Ringkas dalam 1 area) */}
            <View
              style={[
                styles.identityCard,
                {
                  backgroundColor: isDark
                    ? 'rgba(255, 255, 255, 0.03)'
                    : '#F8FAF7',
                  borderColor: isDark
                    ? 'rgba(209, 245, 232, 0.14)'
                    : '#DCE8E0',
                },
              ]}
            >
              <View style={styles.identityTopRow}>
                <View style={styles.storeBrandWrap}>
                  <Store size={14} color={colors.primary} />
                  <Text style={[styles.storeBrandName, { color: isDark ? '#FFFFFF' : '#183326' }]}>
                    {invoice.seller.storeName}
                  </Text>
                </View>
                <Badge variant={invoice.paymentStatus === 'Lunas' ? 'success' : 'warning'} size="sm" dot>
                  {invoice.paymentStatus}
                </Badge>
              </View>

              <View style={styles.storeMetaList}>
                {invoice.seller.storePhone ? (
                  <View style={styles.metaRow}>
                    <Phone size={11} color="#64748B" />
                    <Text style={styles.metaText}>{invoice.seller.storePhone}</Text>
                  </View>
                ) : null}
                <View style={styles.metaRow}>
                  <MapPin size={11} color="#64748B" />
                  <Text style={styles.metaText} numberOfLines={2}>
                    {invoice.seller.storeAddress}
                  </Text>
                </View>
              </View>
            </View>

            {/* C. INFORMASI TRANSAKSI */}
            <View
              style={[
                styles.transactionInfoCard,
                {
                  backgroundColor: isDark
                    ? 'rgba(255, 255, 255, 0.02)'
                    : '#FFFFFF',
                  borderColor: isDark
                    ? 'rgba(209, 245, 232, 0.12)'
                    : '#E6EFEA',
                },
              ]}
            >
              <View style={styles.sectionHeaderRow}>
                <FileText size={13} color={colors.primary} />
                <Text style={[styles.sectionHeading, { color: colors.primary }]}>
                  Informasi Transaksi
                </Text>
              </View>

              <View style={styles.infoGrid}>
                <View style={styles.infoCol}>
                  <Text style={styles.infoLabel}>Nomor Pesanan</Text>
                  <Text style={[styles.infoVal, { color: isDark ? '#FFFFFF' : '#183326' }]}>
                    {invoice.orderNumber}
                  </Text>
                </View>

                <View style={styles.infoCol}>
                  <Text style={styles.infoLabel}>Tanggal Transaksi</Text>
                  <View style={styles.inlineIconText}>
                    <Calendar size={11} color="#64748B" />
                    <Text style={styles.infoValSmall}>
                      {formatDate(invoice.transactionDate)}
                    </Text>
                  </View>
                </View>

                <View style={styles.infoCol}>
                  <Text style={styles.infoLabel}>Nama Pembeli</Text>
                  <View style={styles.inlineIconText}>
                    <User size={11} color="#64748B" />
                    <Text style={[styles.infoVal, { color: isDark ? '#FFFFFF' : '#183326' }]}>
                      {invoice.buyer.buyerName}
                    </Text>
                  </View>
                </View>

                {invoice.buyer.buyerPhone ? (
                  <View style={styles.infoCol}>
                    <Text style={styles.infoLabel}>Telepon Pembeli</Text>
                    <Text style={styles.infoValSmall}>
                      {invoice.buyer.buyerPhone}
                    </Text>
                  </View>
                ) : null}

                <View style={styles.infoCol}>
                  <Text style={styles.infoLabel}>Metode Bayar</Text>
                  <Text style={[styles.infoValSmall, { color: isDark ? '#A7F3D0' : '#2D6A4F', fontWeight: '600' }]}>
                    {invoice.paymentMethod}
                  </Text>
                </View>

                <View style={styles.infoCol}>
                  <Text style={styles.infoLabel}>Kurir & Pengiriman</Text>
                  <Text style={styles.infoValSmall}>
                    {invoice.courier}
                    {invoice.shippingService &&
                    !invoice.courier
                      .toLowerCase()
                      .includes(invoice.shippingService.toLowerCase())
                      ? ` (${invoice.shippingService})`
                      : ''}
                    {invoice.trackingNumber ? ` (${invoice.trackingNumber})` : ''}
                  </Text>
                </View>
              </View>
            </View>

            {/* D. DAFTAR BARANG (Daftar responsif, bukan tabel lebar yang memotong teks) */}
            <View style={styles.productsSection}>
              <View style={styles.sectionHeaderRow}>
                <Package size={13} color={colors.primary} />
                <Text style={[styles.sectionHeading, { color: colors.primary }]}>
                  Daftar Barang ({invoice.items.length})
                </Text>
              </View>

              <View style={styles.productListWrap}>
                {invoice.items.map((item, index) => (
                  <View
                    key={`${item.productId}-${index}`}
                    style={[
                      styles.productItemCard,
                      {
                        backgroundColor: isDark
                          ? 'rgba(255, 255, 255, 0.03)'
                          : '#FAFCF9',
                        borderColor: isDark
                          ? 'rgba(209, 245, 232, 0.10)'
                          : '#E8F0EA',
                      },
                    ]}
                  >
                    <Text
                      style={[
                        styles.productItemName,
                        { color: isDark ? '#FFFFFF' : '#183326' },
                      ]}
                    >
                      {item.productName}
                    </Text>
                    <View style={styles.productItemMetaRow}>
                      <Text style={styles.productItemQtyPrice}>
                        {item.quantity} {item.unit || 'Pcs'} × {formatRupiah(item.unitPrice)}
                      </Text>
                      <Text
                        style={[
                          styles.productItemSubtotal,
                          { color: isDark ? '#A7F3D0' : '#2D6A4F' },
                        ]}
                      >
                        Subtotal: {formatRupiah(item.subtotal)}
                      </Text>
                    </View>
                  </View>
                ))}
              </View>
            </View>

            {/* E. RINCIAN PEMBAYARAN */}
            <View
              style={[
                styles.paymentSummaryCard,
                {
                  backgroundColor: isDark
                    ? 'rgba(22, 58, 38, 0.40)'
                    : '#F9FAF7',
                  borderColor: isDark
                    ? 'rgba(209, 245, 232, 0.16)'
                    : '#DDE8E0',
                },
              ]}
            >
              <View style={styles.paymentRow}>
                <Text style={styles.paymentRowLabel}>Subtotal Produk</Text>
                <Text style={[styles.paymentRowVal, { color: isDark ? '#FFFFFF' : '#183326' }]}>
                  {formatRupiah(invoice.subtotal)}
                </Text>
              </View>

              {invoice.discount ? (
                <View style={styles.paymentRow}>
                  <Text style={styles.paymentRowLabel}>Diskon Penjual</Text>
                  <Text style={[styles.paymentRowVal, { color: '#EF4444' }]}>
                    -{formatRupiah(invoice.discount)}
                  </Text>
                </View>
              ) : null}

              <View style={styles.paymentRow}>
                <Text style={styles.paymentRowLabel}>Biaya Pengiriman</Text>
                <Text style={[styles.paymentRowVal, { color: isDark ? '#FFFFFF' : '#183326' }]}>
                  {formatRupiah(invoice.shippingFee)}
                </Text>
              </View>

              <View style={styles.paymentRow}>
                <Text style={styles.paymentRowLabel}>Biaya Layanan</Text>
                <Text style={[styles.paymentRowVal, { color: isDark ? '#FFFFFF' : '#183326' }]}>
                  {formatRupiah(invoice.additionalFee || 0)}
                </Text>
              </View>

              <View
                style={[
                  styles.paymentDivider,
                  {
                    borderTopColor: isDark
                      ? 'rgba(209, 245, 232, 0.18)'
                      : '#C8E6C9',
                  },
                ]}
              />

              {/* Total Pembayaran (Paling Menonjol) */}
              <View style={styles.grandTotalRow}>
                <Text
                  style={[
                    styles.grandTotalLabel,
                    { color: isDark ? '#FFFFFF' : '#183326' },
                  ]}
                >
                  Total Pembayaran
                </Text>
                <Text
                  style={[
                    styles.grandTotalVal,
                    { color: isDark ? '#A7F3D0' : '#2D6A4F' },
                  ]}
                >
                  {formatRupiah(invoice.totalAmount)}
                </Text>
              </View>
            </View>

            {/* F. CATATAN & FOOTER */}
            {invoice.note ? (
              <View
                style={[
                  styles.noteBox,
                  {
                    backgroundColor: isDark
                      ? 'rgba(255, 255, 255, 0.02)'
                      : '#FAF9F6',
                    borderColor: isDark
                      ? 'rgba(209, 245, 232, 0.10)'
                      : '#E8EFEA',
                  },
                ]}
              >
                <Text style={styles.noteTitle}>Catatan Transaksi:</Text>
                <Text style={styles.noteContent}>"{invoice.note}"</Text>
              </View>
            ) : null}

            <Text style={styles.thankYouFooterText}>
              {invoice.thankYouNote || 'Terima kasih telah berbelanja di Petani Tech!'}
            </Text>
          </ScrollView>

          {/* STICKY ACTION BUTTONS FOOTER */}
          <View
            style={[
              styles.modalFooter,
              {
                borderTopColor: isDark
                  ? 'rgba(209, 245, 232, 0.12)'
                  : '#E2E8F0',
                backgroundColor: isDark ? 'rgba(22, 58, 38, 0.85)' : '#FFFFFF',
              },
            ]}
          >
            <Button
              variant="primary"
              size="md"
              leftIcon={<Printer size={15} color="#FFFFFF" />}
              onPress={() => onPrint(invoice)}
              style={styles.actionBtnFull}
            >
              Cetak / Simpan Nota
            </Button>
          </View>
        </View>
      </View>
    </Modal>
  );
}

const styles = StyleSheet.create({
  modalOverlay: {
    flex: 1,
    backgroundColor: 'rgba(10, 25, 18, 0.65)',
    justifyContent: 'center',
    alignItems: 'center',
    padding: 16,
  },
  modalContent: {
    width: '100%',
    maxWidth: 520,
    maxHeight: '90%',
    borderRadius: 20,
    borderWidth: 1.2,
    overflow: 'hidden',
    shadowColor: '#000',
    shadowOffset: { width: 0, height: 8 },
    shadowOpacity: 0.22,
    shadowRadius: 18,
    elevation: 10,
  },
  modalContentSmallScreen: {
    maxHeight: '96%',
    borderRadius: 16,
  },
  modalHeader: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
    paddingHorizontal: 16,
    paddingVertical: 12,
    borderBottomWidth: 1,
  },
  headerLeft: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 10,
    flex: 1,
    marginRight: 8,
  },
  headerIconContainer: {
    width: 34,
    height: 34,
    borderRadius: 9,
    alignItems: 'center',
    justifyContent: 'center',
  },
  headerTitleWrap: {
    flex: 1,
  },
  modalTitle: {
    fontSize: 15,
    fontFamily: typography.fontFamily.bold,
    fontWeight: '700',
  },
  modalSubtitle: {
    fontSize: 11.5,
    fontFamily: typography.fontFamily.semibold,
    fontWeight: '600',
    marginTop: 1,
  },
  closeButton: {
    width: 32,
    height: 32,
    borderRadius: 16,
    alignItems: 'center',
    justifyContent: 'center',
  },
  scrollBody: {
    padding: 16,
    gap: 14,
  },

  // B. Identity Card
  identityCard: {
    padding: 12,
    borderRadius: 12,
    borderWidth: 1,
    gap: 8,
  },
  identityTopRow: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
  },
  storeBrandWrap: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 6,
    flex: 1,
  },
  storeBrandName: {
    fontSize: 14,
    fontFamily: typography.fontFamily.bold,
    fontWeight: '700',
  },
  storeMetaList: {
    gap: 4,
  },
  metaRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 6,
  },
  metaText: {
    fontSize: 11.5,
    color: '#64748B',
    fontFamily: typography.fontFamily.regular,
    flex: 1,
  },

  // C. Transaction Card
  transactionInfoCard: {
    padding: 12,
    borderRadius: 12,
    borderWidth: 1,
    gap: 8,
  },
  sectionHeaderRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 6,
    marginBottom: 2,
  },
  sectionHeading: {
    fontSize: 12,
    fontFamily: typography.fontFamily.bold,
    fontWeight: '700',
    letterSpacing: 0.3,
  },
  infoGrid: {
    flexDirection: 'row',
    flexWrap: 'wrap',
    rowGap: 8,
    columnGap: 12,
  },
  infoCol: {
    width: '47%',
    minWidth: 120,
    gap: 2,
  },
  infoLabel: {
    fontSize: 10.5,
    color: '#64748B',
    fontFamily: typography.fontFamily.medium,
  },
  infoVal: {
    fontSize: 12,
    fontFamily: typography.fontFamily.bold,
    fontWeight: '700',
  },
  infoValSmall: {
    fontSize: 11.5,
    color: '#64748B',
    fontFamily: typography.fontFamily.regular,
  },
  inlineIconText: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 4,
  },

  // D. Products Section
  productsSection: {
    gap: 6,
  },
  productListWrap: {
    gap: 6,
  },
  productItemCard: {
    padding: 10,
    borderRadius: 10,
    borderWidth: 1,
    gap: 4,
  },
  productItemName: {
    fontSize: 13,
    fontFamily: typography.fontFamily.bold,
    fontWeight: '700',
  },
  productItemMetaRow: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
    flexWrap: 'wrap',
    gap: 4,
  },
  productItemQtyPrice: {
    fontSize: 11.5,
    color: '#64748B',
    fontFamily: typography.fontFamily.medium,
  },
  productItemSubtotal: {
    fontSize: 12,
    fontFamily: typography.fontFamily.bold,
    fontWeight: '700',
  },

  // E. Payment Summary Card
  paymentSummaryCard: {
    padding: 12,
    borderRadius: 12,
    borderWidth: 1,
    gap: 6,
  },
  paymentRow: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
  },
  paymentRowLabel: {
    fontSize: 11.5,
    color: '#64748B',
    fontFamily: typography.fontFamily.regular,
  },
  paymentRowVal: {
    fontSize: 12,
    fontFamily: typography.fontFamily.semibold,
    fontWeight: '600',
  },
  paymentDivider: {
    borderTopWidth: 1,
    marginVertical: 4,
  },
  grandTotalRow: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
    paddingTop: 2,
  },
  grandTotalLabel: {
    fontSize: 13.5,
    fontFamily: typography.fontFamily.bold,
    fontWeight: '700',
  },
  grandTotalVal: {
    fontSize: 16,
    fontFamily: typography.fontFamily.extrabold,
    fontWeight: '800',
    letterSpacing: -0.3,
  },

  // F. Note & Footer
  noteBox: {
    padding: 10,
    borderRadius: 8,
    borderWidth: 1,
    gap: 2,
  },
  noteTitle: {
    fontSize: 10.5,
    fontFamily: typography.fontFamily.bold,
    fontWeight: '700',
    color: '#64748B',
  },
  noteContent: {
    fontSize: 11.5,
    fontFamily: typography.fontFamily.regular,
    color: '#64748B',
    fontStyle: 'italic',
  },
  thankYouFooterText: {
    fontSize: 11,
    fontFamily: typography.fontFamily.medium,
    color: '#64748B',
    textAlign: 'center',
    marginVertical: 4,
  },

  // Modal Footer
  modalFooter: {
    flexDirection: 'row',
    gap: 10,
    paddingHorizontal: 16,
    paddingVertical: 12,
    borderTopWidth: 1,
  },
  actionBtn: {
    flex: 1,
    height: 40,
    borderRadius: 12,
  },
  actionBtnFull: {
    flex: 1,
    height: 42,
    borderRadius: 12,
  },
});
