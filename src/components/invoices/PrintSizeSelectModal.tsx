import React from 'react';
import {
  Modal,
  StyleSheet,
  Text,
  TouchableOpacity,
  View,
} from 'react-native';
import { Printer, X, Check } from 'lucide-react-native';
import { InvoicePaperSize } from '@/types/invoice';
import { typography } from '@/theme/typography';
import { useTheme } from '@/theme/ThemeContext';

interface PrintSizeOption {
  key: InvoicePaperSize;
  title: string;
  description: string;
  badge: string;
}

const PRINT_OPTIONS: PrintSizeOption[] = [
  {
    key: '58mm',
    title: 'Struk Thermal 58mm',
    description: 'Printer kasir Bluetooth kecil / mini POS mobile.',
    badge: 'Mini POS',
  },
  {
    key: '80mm',
    title: 'Struk Thermal 80mm',
    description: 'Ukuran standar printer kasir kasir toko fisik & desktop.',
    badge: 'Standar Kasir',
  },
  {
    key: 'a4',
    title: 'Dokumen Resmi A4',
    description: 'Nota lengkap standar kantor untuk PDF / printer biasa.',
    badge: 'Resmi / PDF',
  },
];

interface PrintSizeSelectModalProps {
  visible: boolean;
  onClose: () => void;
  onSelectSize: (size: InvoicePaperSize) => void;
}

export function PrintSizeSelectModal({
  visible,
  onClose,
  onSelectSize,
}: PrintSizeSelectModalProps) {
  const { colors, isDark } = useTheme();

  return (
    <Modal
      visible={visible}
      transparent
      animationType="fade"
      onRequestClose={onClose}
    >
      <View style={styles.backdrop}>
        <View
          style={[
            styles.dialogCard,
            {
              backgroundColor: isDark ? '#143826' : '#FFFFFF',
              borderColor: isDark ? 'rgba(209, 245, 232, 0.20)' : '#DCE8E0',
            },
          ]}
        >
          {/* Header Dialog */}
          <View
            style={[
              styles.headerRow,
              { borderBottomColor: isDark ? 'rgba(255, 255, 255, 0.08)' : '#F0F4F1' },
            ]}
          >
            <View style={styles.headerLeft}>
              <View
                style={[
                  styles.iconWrap,
                  { backgroundColor: isDark ? 'rgba(45, 106, 79, 0.35)' : '#E8F5E9' },
                ]}
              >
                <Printer size={18} color={colors.primary} />
              </View>
              <View>
                <Text
                  style={[
                    styles.dialogTitle,
                    { color: isDark ? '#FFFFFF' : '#183326' },
                  ]}
                >
                  Pilih Ukuran Cetak
                </Text>
                <Text style={styles.dialogSubtitle}>
                  Sesuaikan dengan jenis printer yang Anda gunakan
                </Text>
              </View>
            </View>

            <TouchableOpacity
              onPress={onClose}
              style={[
                styles.closeBtn,
                { backgroundColor: isDark ? 'rgba(255, 255, 255, 0.08)' : '#F1F5F9' },
              ]}
              accessibilityLabel="Tutup dialog"
            >
              <X size={16} color={isDark ? '#E2E8F0' : '#64748B'} />
            </TouchableOpacity>
          </View>

          {/* Options List */}
          <View style={styles.optionsList}>
            {PRINT_OPTIONS.map((opt) => (
              <TouchableOpacity
                key={opt.key}
                onPress={() => {
                  onSelectSize(opt.key);
                  onClose();
                }}
                activeOpacity={0.7}
                style={[
                  styles.optionCard,
                  {
                    backgroundColor: isDark
                      ? 'rgba(255, 255, 255, 0.04)'
                      : '#F8FAF8',
                    borderColor: isDark
                      ? 'rgba(209, 245, 232, 0.12)'
                      : '#E3EDE6',
                  },
                ]}
              >
                <View style={styles.optionContent}>
                  <View style={styles.optionTopRow}>
                    <Text
                      style={[
                        styles.optionTitle,
                        { color: isDark ? '#FFFFFF' : '#183326' },
                      ]}
                    >
                      {opt.title}
                    </Text>
                    <View
                      style={[
                        styles.badge,
                        {
                          backgroundColor: isDark
                            ? 'rgba(74, 222, 128, 0.15)'
                            : '#E8F5E9',
                        },
                      ]}
                    >
                      <Text
                        style={[
                          styles.badgeText,
                          { color: isDark ? '#A7F3D0' : '#2D6A4F' },
                        ]}
                      >
                        {opt.badge}
                      </Text>
                    </View>
                  </View>
                  <Text style={styles.optionDesc}>{opt.description}</Text>
                </View>

                <View
                  style={[
                    styles.arrowCircle,
                    {
                      backgroundColor: isDark
                        ? 'rgba(45, 106, 79, 0.40)'
                        : '#E8F5E9',
                    },
                  ]}
                >
                  <Check size={14} color={colors.primary} />
                </View>
              </TouchableOpacity>
            ))}
          </View>
        </View>
      </View>
    </Modal>
  );
}

const styles = StyleSheet.create({
  backdrop: {
    flex: 1,
    backgroundColor: 'rgba(10, 25, 18, 0.65)',
    justifyContent: 'center',
    alignItems: 'center',
    padding: 20,
  },
  dialogCard: {
    width: '100%',
    maxWidth: 420,
    borderRadius: 20,
    borderWidth: 1,
    padding: 18,
    shadowColor: '#000000',
    shadowOffset: { width: 0, height: 8 },
    shadowOpacity: 0.18,
    shadowRadius: 16,
    elevation: 8,
  },
  headerRow: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    paddingBottom: 14,
    borderBottomWidth: 1,
  },
  headerLeft: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 10,
    flex: 1,
  },
  iconWrap: {
    width: 38,
    height: 38,
    borderRadius: 12,
    alignItems: 'center',
    justifyContent: 'center',
  },
  dialogTitle: {
    fontSize: 16,
    fontWeight: '800',
    fontFamily: typography.fontFamily.extrabold,
    letterSpacing: -0.2,
  },
  dialogSubtitle: {
    fontSize: 11,
    fontFamily: typography.fontFamily.regular,
    color: '#64748B',
    marginTop: 1,
  },
  closeBtn: {
    width: 32,
    height: 32,
    borderRadius: 16,
    alignItems: 'center',
    justifyContent: 'center',
  },
  optionsList: {
    marginTop: 14,
    gap: 10,
  },
  optionCard: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    padding: 12,
    borderRadius: 14,
    borderWidth: 1,
  },
  optionContent: {
    flex: 1,
    paddingRight: 12,
  },
  optionTopRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 8,
    marginBottom: 4,
  },
  optionTitle: {
    fontSize: 13.5,
    fontWeight: '700',
    fontFamily: typography.fontFamily.bold,
  },
  badge: {
    paddingHorizontal: 8,
    paddingVertical: 2,
    borderRadius: 8,
  },
  badgeText: {
    fontSize: 9.5,
    fontWeight: '700',
    fontFamily: typography.fontFamily.bold,
  },
  optionDesc: {
    fontSize: 11,
    color: '#64748B',
    lineHeight: 15,
  },
  arrowCircle: {
    width: 28,
    height: 28,
    borderRadius: 14,
    alignItems: 'center',
    justifyContent: 'center',
  },
});
