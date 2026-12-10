import React, { useState } from 'react';
import {
  KeyboardAvoidingView,
  Modal,
  Platform,
  ScrollView,
  StyleSheet,
  Text,
  TouchableOpacity,
  View,
} from 'react-native';
import { Building2, CreditCard, User, X } from 'lucide-react-native';
import { useAuthStore } from '@/store/useAuthStore';
import { useTheme } from '@/theme/ThemeContext';
import { typography } from '@/theme/typography';
import { Button } from '@/components/common/Button';
import { Input } from '@/components/forms/Input';
import { showSellerAlert } from '@/utils/validation';

const POPULAR_BANKS = [
  'Bank Rakyat Indonesia (BRI)',
  'Bank Central Asia (BCA)',
  'Bank Negara Indonesia (BNI)',
  'Bank Mandiri',
  'Bank Syariah Indonesia (BSI)',
];

export interface BankAccountModalProps {
  visible: boolean;
  onClose: () => void;
}

export const BankAccountModal: React.FC<BankAccountModalProps> = ({
  visible,
  onClose,
}) => {
  const { user, updateProfile } = useAuthStore();
  const { colors: themeColors, isDark } = useTheme();

  const [bankNameDraft, setBankNameDraft] = useState<string | null>(null);
  const [accNoDraft, setAccNoDraft] = useState<string | null>(null);
  const [accHolderDraft, setAccHolderDraft] = useState<string | null>(null);
  const [isSaving, setIsSaving] = useState(false);

  const bankName = bankNameDraft ?? user?.bankAccount?.bankName ?? '';
  const accountNumber = accNoDraft ?? user?.bankAccount?.accountNumber ?? '';
  const accountHolder =
    accHolderDraft ?? user?.bankAccount?.accountHolder ?? user?.name ?? '';

  const resetDrafts = () => {
    setBankNameDraft(null);
    setAccNoDraft(null);
    setAccHolderDraft(null);
  };

  const handleClose = () => {
    if (isSaving) return;
    resetDrafts();
    onClose();
  };

  const handleSave = async () => {
    const cleanBank = bankName.trim();
    const cleanNo = accountNumber.trim();
    const cleanHolder = accountHolder.trim();
    const digitsOnly = cleanNo.replace(/\D/g, '');

    if (!cleanBank) {
      showSellerAlert('Bank Belum Diisi', 'Pilih atau ketik nama bank tujuan pencairan.', 'error');
      return;
    }
    if (digitsOnly.length < 6) {
      showSellerAlert(
        'Nomor Rekening Tidak Valid',
        'Masukkan nomor rekening bank yang valid (minimal 6 digit).',
        'error'
      );
      return;
    }
    if (!cleanHolder) {
      showSellerAlert('Nama Pemilik Diperlukan', 'Masukkan nama pemilik rekening sesuai buku tabungan.', 'error');
      return;
    }

    setIsSaving(true);
    try {
      await updateProfile({
        bankAccount: {
          bankName: cleanBank,
          accountNumber: cleanNo,
          accountHolder: cleanHolder.toUpperCase(),
        },
      });
      resetDrafts();
      onClose();
      showSellerAlert(
        'Rekening Tersimpan',
        `Rekening ${cleanBank} (${cleanNo}) berhasil disimpan untuk pencairan dana.`,
        'success'
      );
    } catch (err) {
      showSellerAlert(
        'Gagal Menyimpan Rekening',
        err instanceof Error ? err.message : 'Terjadi kesalahan saat memperbarui rekening.',
        'error'
      );
    } finally {
      setIsSaving(false);
    }
  };

  return (
    <Modal
      visible={visible}
      transparent
      animationType="fade"
      onRequestClose={handleClose}
    >
      <KeyboardAvoidingView
        behavior={Platform.OS === 'ios' ? 'padding' : undefined}
        style={styles.overlay}
      >
        <View
          style={[
            styles.card,
            {
              backgroundColor: isDark ? '#163A26' : '#FFFFFF',
              borderColor: isDark ? 'rgba(209, 245, 232, 0.22)' : '#DDE8E0',
            },
          ]}
        >
          <View
            style={[
              styles.header,
              { borderBottomColor: isDark ? 'rgba(209, 245, 232, 0.12)' : '#EFF4F0' },
            ]}
          >
            <View style={{ flex: 1 }}>
              <Text style={[styles.title, { color: isDark ? '#FFFFFF' : '#183326' }]}>
                Atur Rekening Pencairan
              </Text>
              <Text style={[styles.subtitle, { color: isDark ? '#A7C4B5' : '#64746A' }]}>
                Gunakan rekening bank asli Anda untuk menerima pencairan saldo
              </Text>
            </View>

            <TouchableOpacity
              onPress={handleClose}
              disabled={isSaving}
              style={[
                styles.closeBtn,
                { backgroundColor: isDark ? 'rgba(255, 255, 255, 0.10)' : '#F2FBF5' },
              ]}
              accessibilityLabel="Tutup modal rekening"
            >
              <X size={18} color={isDark ? '#D1F5E8' : '#64746A'} />
            </TouchableOpacity>
          </View>

          <ScrollView
            style={{ maxHeight: 430 }}
            contentContainerStyle={styles.body}
            keyboardShouldPersistTaps="handled"
            showsVerticalScrollIndicator={false}
          >
            <Text style={[styles.chipLabel, { color: isDark ? '#D1F5E8' : '#31572C' }]}>
              Pilih Bank Populer
            </Text>
            <View style={styles.chipWrap}>
              {POPULAR_BANKS.map((bank) => {
                const selected = bankName === bank;
                const shortName = bank.match(/\(([^)]+)\)/)?.[1] || bank;
                return (
                  <TouchableOpacity
                    key={bank}
                    onPress={() => setBankNameDraft(bank)}
                    activeOpacity={0.8}
                    style={[
                      styles.bankChip,
                      {
                        backgroundColor: selected
                          ? isDark
                            ? 'rgba(64, 145, 108, 0.35)'
                            : '#EAF5EE'
                          : isDark
                          ? 'rgba(255, 255, 255, 0.06)'
                          : '#F8FAF8',
                        borderColor: selected
                          ? isDark
                            ? themeColors.mint
                            : '#40916C'
                          : isDark
                          ? 'rgba(209, 245, 232, 0.18)'
                          : '#DDE8E0',
                      },
                    ]}
                  >
                    <Text
                      style={[
                        styles.bankChipText,
                        {
                          color: selected
                            ? isDark
                              ? '#FFFFFF'
                              : '#183D2A'
                            : isDark
                            ? '#D1F5E8'
                            : '#526359',
                        },
                      ]}
                    >
                      {shortName}
                    </Text>
                  </TouchableOpacity>
                );
              })}
            </View>

            <Input
              label="Nama Bank Tujuan"
              placeholder="Contoh: Bank Central Asia (BCA)"
              value={bankName}
              onChangeText={setBankNameDraft}
              leftIcon={<Building2 size={17} color={isDark ? themeColors.mint : themeColors.primary} />}
              required
            />

            <Input
              label="Nomor Rekening"
              placeholder="Masukkan nomor rekening asli Anda"
              value={accountNumber}
              onChangeText={(val) => setAccNoDraft(val.replace(/[^0-9-\s]/g, ''))}
              leftIcon={<CreditCard size={17} color={isDark ? themeColors.mint : themeColors.primary} />}
              keyboardType="number-pad"
              required
            />

            <Input
              label="Nama Pemilik Rekening (Atas Nama)"
              placeholder="Sesuai nama pada buku tabungan"
              value={accountHolder}
              onChangeText={setAccHolderDraft}
              leftIcon={<User size={17} color={isDark ? themeColors.mint : themeColors.primary} />}
              autoCapitalize="characters"
              required
            />
          </ScrollView>

          <View style={styles.footer}>
            <Button
              variant="outline"
              size="md"
              onPress={handleClose}
              disabled={isSaving}
              style={{ flex: 1 }}
            >
              Batal
            </Button>
            <Button
              variant="primary"
              size="md"
              isLoading={isSaving}
              onPress={() => void handleSave()}
              style={{ flex: 1.5 }}
            >
              Simpan Rekening
            </Button>
          </View>
        </View>
      </KeyboardAvoidingView>
    </Modal>
  );
};

const styles = StyleSheet.create({
  overlay: {
    flex: 1,
    backgroundColor: 'rgba(10, 25, 18, 0.65)',
    justifyContent: 'center',
    alignItems: 'center',
    padding: 16,
  },
  card: {
    width: '100%',
    maxWidth: 460,
    borderRadius: 24,
    borderWidth: 1.2,
    overflow: 'hidden',
  },
  header: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    paddingHorizontal: 18,
    paddingVertical: 15,
    borderBottomWidth: 1,
    gap: 10,
  },
  title: {
    fontSize: 16,
    fontFamily: typography.fontFamily.bold,
  },
  subtitle: {
    fontSize: 11.5,
    fontFamily: typography.fontFamily.regular,
    marginTop: 2,
  },
  closeBtn: {
    width: 32,
    height: 32,
    borderRadius: 16,
    alignItems: 'center',
    justifyContent: 'center',
  },
  body: {
    padding: 18,
    gap: 12,
  },
  chipLabel: {
    fontSize: 12,
    fontFamily: typography.fontFamily.semibold,
  },
  chipWrap: {
    flexDirection: 'row',
    flexWrap: 'wrap',
    gap: 8,
  },
  bankChip: {
    paddingHorizontal: 12,
    paddingVertical: 7,
    borderRadius: 999,
    borderWidth: 1,
  },
  bankChipText: {
    fontSize: 12,
    fontFamily: typography.fontFamily.semibold,
  },
  footer: {
    flexDirection: 'row',
    gap: 10,
    paddingHorizontal: 18,
    paddingBottom: 18,
    paddingTop: 6,
  },
});
