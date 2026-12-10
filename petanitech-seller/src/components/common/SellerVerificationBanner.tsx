import React from 'react';
import { StyleSheet, Text, TouchableOpacity, View } from 'react-native';
import { AlertTriangle, Clock, ShieldAlert, ArrowRight } from 'lucide-react-native';
import { useAuthStore } from '@/store/useAuthStore';
import { useTheme } from '@/theme/ThemeContext';
import { typography } from '@/theme/typography';
import { useSellerNavigation } from '@/navigation/hooks';

export interface SellerVerificationBannerProps {
  compact?: boolean;
}

/**
 * Displays a clear verification status notice whenever the logged-in seller
 * has not been verified by Admin ("Seller Terverifikasi").
 */
export const SellerVerificationBanner: React.FC<SellerVerificationBannerProps> = ({
  compact = false,
}) => {
  const user = useAuthStore((s) => s.user);
  const { isDark } = useTheme();
  const navigation = useSellerNavigation();

  if (!user || user.status === 'Seller Terverifikasi') {
    return null;
  }

  const isRejectedOrSuspended =
    user.status === 'Verifikasi Ditolak' || user.status === 'Akun Ditangguhkan';

  const title =
    user.status === 'Verifikasi Ditolak'
      ? 'Verifikasi Toko Ditolak'
      : user.status === 'Akun Ditangguhkan'
      ? 'Akun Toko Ditangguhkan'
      : 'Menunggu Verifikasi Admin';

  const description =
    user.status === 'Verifikasi Ditolak'
      ? `${user.verificationNote ? `Catatan: ${user.verificationNote}. ` : ''}Perbaiki foto KTP & NPWP di Profil agar Admin dapat memverifikasi ulang.`
      : user.status === 'Akun Ditangguhkan'
      ? `${user.verificationNote ? `Alasan: ${user.verificationNote}. ` : ''}Hubungi Admin untuk mengaktifkan kembali toko Anda.`
      : 'Dokumen KTP & NPWP Anda sedang menunggu pemeriksaan Admin. Anda belum dapat menambahkan produk atau berjualan sampai akun diverifikasi.';

  return (
    <View
      style={[
        styles.banner,
        compact && styles.bannerCompact,
        {
          backgroundColor: isRejectedOrSuspended
            ? isDark
              ? 'rgba(239, 68, 68, 0.16)'
              : '#FEF2F2'
            : isDark
            ? 'rgba(245, 158, 11, 0.16)'
            : '#FFFBEB',
          borderColor: isRejectedOrSuspended
            ? isDark
              ? 'rgba(239, 68, 68, 0.36)'
              : '#FECACA'
            : isDark
            ? 'rgba(245, 158, 11, 0.36)'
            : '#FDE68A',
        },
      ]}
    >
      <View style={styles.row}>
        <View
          style={[
            styles.iconCircle,
            {
              backgroundColor: isRejectedOrSuspended
                ? isDark
                  ? 'rgba(239, 68, 68, 0.25)'
                  : '#FEE2E2'
                : isDark
                ? 'rgba(245, 158, 11, 0.25)'
                : '#FEF3C7',
            },
          ]}
        >
          {user.status === 'Akun Ditangguhkan' ? (
            <ShieldAlert size={18} color="#EF4444" />
          ) : user.status === 'Verifikasi Ditolak' ? (
            <AlertTriangle size={18} color="#EF4444" />
          ) : (
            <Clock size={18} color="#D97706" />
          )}
        </View>

        <View style={styles.textCol}>
          <Text
            style={[
              styles.title,
              {
                color: isRejectedOrSuspended
                  ? isDark
                    ? '#FCA5A5'
                    : '#991B1B'
                  : isDark
                  ? '#FDE68A'
                  : '#92400E',
              },
            ]}
          >
            {title}
          </Text>
          <Text
            style={[
              styles.desc,
              {
                color: isRejectedOrSuspended
                  ? isDark
                    ? '#FECACA'
                    : '#B91C1C'
                  : isDark
                  ? '#FEF3C7'
                  : '#A16207',
              },
            ]}
          >
            {description}
          </Text>
        </View>
      </View>

      {user.status !== 'Akun Ditangguhkan' && (
        <TouchableOpacity
          onPress={() => navigation.navigate('Profile')}
          activeOpacity={0.8}
          style={[
            styles.actionBtn,
            {
              backgroundColor: isRejectedOrSuspended
                ? '#DC2626'
                : isDark
                ? '#D97706'
                : '#B45309',
            },
          ]}
        >
          <Text style={styles.actionText}>
            {user.status === 'Verifikasi Ditolak' ? 'Perbaiki KTP & NPWP' : 'Cek Dokumen di Profil'}
          </Text>
          <ArrowRight size={14} color="#FFFFFF" />
        </TouchableOpacity>
      )}
    </View>
  );
};

const styles = StyleSheet.create({
  banner: {
    borderRadius: 18,
    borderWidth: 1.2,
    padding: 14,
    gap: 10,
  },
  bannerCompact: {
    marginHorizontal: 16,
    marginBottom: 10,
  },
  row: {
    flexDirection: 'row',
    alignItems: 'flex-start',
    gap: 10,
  },
  iconCircle: {
    width: 34,
    height: 34,
    borderRadius: 17,
    alignItems: 'center',
    justifyContent: 'center',
    flexShrink: 0,
  },
  textCol: {
    flex: 1,
    gap: 3,
  },
  title: {
    fontSize: 13,
    fontFamily: typography.fontFamily.bold,
  },
  desc: {
    fontSize: 11.5,
    fontFamily: typography.fontFamily.regular,
    lineHeight: 16.5,
  },
  actionBtn: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    gap: 6,
    paddingVertical: 8,
    paddingHorizontal: 12,
    borderRadius: 12,
    alignSelf: 'flex-start',
  },
  actionText: {
    color: '#FFFFFF',
    fontSize: 12,
    fontFamily: typography.fontFamily.semibold,
  },
});
