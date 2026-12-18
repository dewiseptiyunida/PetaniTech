import React, { useState, useMemo } from 'react';
import {
  StyleSheet,
  Text,
  View,
  ScrollView,
  Image,
  Alert,
  Modal,
  Platform,
  Switch,
  TouchableOpacity,
} from 'react-native';
import { SafeAreaView, useSafeAreaInsets } from 'react-native-safe-area-context';
import { LinearGradient } from 'expo-linear-gradient';
import * as ImagePicker from 'expo-image-picker';
import { useAuthStore } from '@/store/useAuthStore';
import { useToastStore } from '@/store/useToastStore';
import { authService, SelectedImageFile } from '@/services/authService';
import { resolveAvatarUrl } from '@/utils/avatar';
import { Card } from '@/components/cards/Card';
import { Button } from '@/components/common/Button';
import { Badge } from '@/components/common/Badge';
import { FadeInUp, PressableScale } from '@/components/common/Motion';
import { DocumentUploadField } from '@/components/forms/DocumentUploadField';
import { BankAccountModal } from '@/components/forms/BankAccountModal';
import { WarehouseAddressModal } from '@/components/forms/WarehouseAddressModal';
import { Input } from '@/components/forms/Input';
import { ThemeSelector } from '@/components/theme/ThemeSelector';
import { typography } from '@/theme/typography';
import { useTheme } from '@/theme/ThemeContext';
import { useBottomTabSpace } from '@/navigation/hooks';
import {
  Mail,
  Phone,
  MapPin,
  LogOut,
  Edit3,
  X,
  Camera,
  Store,
  User,
  Building2,
  Palette,
  ShieldCheck,
  Bell,
  Star,
  CreditCard,
  FileBadge2,
  AlertTriangle,
} from 'lucide-react-native';

export function ProfileScreen() {
  const { user, logout, updateProfile } = useAuthStore();
  const { colors: themeColors, isDark } = useTheme();
  const insets = useSafeAreaInsets();
  const bottomSpace = useBottomTabSpace(28);

  const [isEditModalOpen, setIsEditModalOpen] = useState(false);
  const [isBankModalOpen, setIsBankModalOpen] = useState(false);
  const [isAddressModalOpen, setIsAddressModalOpen] = useState(false);
  const [isLogoutModalOpen, setIsLogoutModalOpen] = useState(false);
  const [isLoggingOut, setIsLoggingOut] = useState(false);
  const [storeName, setStoreName] = useState(user?.storeName || '');
  const [name, setName] = useState(user?.name || '');
  const [email, setEmail] = useState(user?.email || '');
  const [phone, setPhone] = useState(user?.phone || '');
  const [storeAddress, setStoreAddress] = useState(user?.storeAddress || '');

  const [notificationsEnabled, setNotificationsEnabled] = useState(true);
  const [storeIsOpen, setStoreIsOpen] = useState(true);
  const [isSaving, setIsSaving] = useState(false);
  const [avatarFailed, setAvatarFailed] = useState(false);

  const [ktpNumberDraft, setKtpNumberDraft] = useState<string | null>(null);
  const [ktpImageDraft, setKtpImageDraft] = useState<string | null>(null);
  const [npwpNumberDraft, setNpwpNumberDraft] = useState<string | null>(null);
  const [npwpImageDraft, setNpwpImageDraft] = useState<string | null>(null);
  const [isUploadingKtp, setIsUploadingKtp] = useState(false);
  const [isUploadingNpwp, setIsUploadingNpwp] = useState(false);
  const [isSavingDocs, setIsSavingDocs] = useState(false);

  const ktpNumber = ktpNumberDraft ?? user?.ktpNumber ?? '';
  const ktpImage = ktpImageDraft ?? user?.ktpImage ?? '';
  const npwpNumber = npwpNumberDraft ?? user?.npwpNumber ?? '';
  const npwpImage = npwpImageDraft ?? user?.npwpImage ?? '';

  const statusBadgeVariant = useMemo((): 'success' | 'warning' | 'danger' | 'brand' => {
    switch (user?.status) {
      case 'Seller Terverifikasi':
        return 'success';
      case 'Menunggu Verifikasi':
        return 'warning';
      case 'Verifikasi Ditolak':
      case 'Akun Ditangguhkan':
        return 'danger';
      default:
        return 'brand';
    }
  }, [user?.status]);

  const handleUploadLegalDoc = async (kind: 'ktp' | 'npwp', file: SelectedImageFile) => {
    const setUploading = kind === 'ktp' ? setIsUploadingKtp : setIsUploadingNpwp;
    setUploading(true);
    try {
      const uploadedPath = await authService.uploadDocument(file.uri, file.fileName, kind);
      if (kind === 'ktp') {
        setKtpImageDraft(uploadedPath);
      } else {
        setNpwpImageDraft(uploadedPath);
      }
      showFeedback(
        `Foto ${kind.toUpperCase()} Terunggah`,
        'Jangan lupa tekan tombol "Simpan & Ajukan Verifikasi" agar Admin dapat memeriksa dokumen Anda.',
        'success'
      );
    } catch (err) {
      showFeedback(
        `Gagal Mengunggah ${kind.toUpperCase()}`,
        err instanceof Error ? err.message : 'Terjadi kendala saat mengunggah foto dokumen.',
        'error'
      );
    } finally {
      setUploading(false);
    }
  };

  const handleSaveLegalDocs = async () => {
    if (!ktpNumber.trim() || !ktpImage.trim()) {
      showFeedback('Data KTP Belum Lengkap', 'Nomor NIK KTP dan foto KTP wajib diisi.', 'error');
      return;
    }
    if (!npwpNumber.trim() || !npwpImage.trim()) {
      showFeedback('Data NPWP Belum Lengkap', 'Nomor NPWP dan foto NPWP wajib diisi.', 'error');
      return;
    }
    setIsSavingDocs(true);
    try {
      await updateProfile({
        ktpNumber: ktpNumber.trim(),
        ktpImage: ktpImage.trim(),
        npwpNumber: npwpNumber.trim(),
        npwpImage: npwpImage.trim(),
      });
      setKtpNumberDraft(null);
      setKtpImageDraft(null);
      setNpwpNumberDraft(null);
      setNpwpImageDraft(null);
      showFeedback(
        'Dokumen Verifikasi Tersimpan',
        'KTP dan NPWP berhasil dikirim. Status akun Anda kini Menunggu Verifikasi Admin.',
        'success'
      );
    } catch (err) {
      showFeedback(
        'Gagal Menyimpan Dokumen',
        err instanceof Error ? err.message : 'Gagal menyimpan data verifikasi toko.',
        'error'
      );
    } finally {
      setIsSavingDocs(false);
    }
  };

  const resolvedUserAvatar = resolveAvatarUrl(user?.avatar);

  // Pick Image from Gallery or Camera and upload to backend
  const pickImage = async (useCamera = false) => {
    try {
      if (useCamera) {
        const { status } = await ImagePicker.requestCameraPermissionsAsync();
        if (status !== 'granted') {
          Alert.alert('Izin Kamera Ditolak', 'Aplikasi membutuhkan izin kamera untuk mengambil foto.');
          return;
        }
        const result = await ImagePicker.launchCameraAsync({
          allowsEditing: true,
          aspect: [1, 1],
          quality: 0.8,
        });
        if (!result.canceled && result.assets && result.assets.length > 0 && result.assets[0].uri) {
          const asset = result.assets[0];
          const uploadedPath = await authService.uploadAvatar(asset.uri, asset.fileName ?? undefined);
          await updateProfile({ avatar: uploadedPath });
          setAvatarFailed(false);
          Alert.alert('Foto Profil Diperbarui', 'Foto profil toko Anda berhasil diunggah dan diperbarui.');
        }
      } else {
        if (Platform.OS !== 'web') {
          const { status } = await ImagePicker.requestMediaLibraryPermissionsAsync();
          if (status !== 'granted') {
            Alert.alert(
              'Izin Galeri Ditolak',
              'Aplikasi membutuhkan izin galeri untuk memilih foto dari perangkat Anda.'
            );
            return;
          }
        }
        const result = await ImagePicker.launchImageLibraryAsync({
          mediaTypes: ['images'],
          allowsEditing: true,
          aspect: [1, 1],
          quality: 0.8,
        });
        if (!result.canceled && result.assets && result.assets.length > 0 && result.assets[0].uri) {
          const asset = result.assets[0];
          const uploadedPath = await authService.uploadAvatar(asset.uri, asset.fileName ?? undefined);
          await updateProfile({ avatar: uploadedPath });
          setAvatarFailed(false);
          Alert.alert('Foto Profil Diperbarui', 'Foto profil toko berhasil diunggah dan diperbarui.');
        }
      }
    } catch (err: unknown) {
      Alert.alert(
        'Gagal Mengunggah Gambar',
        err instanceof Error ? err.message : 'Terjadi kendala saat memilih atau mengunggah foto.'
      );
    }
  };

  const handleAvatarPress = () => {
    if (Platform.OS === 'web') {
      void pickImage(false);
      return;
    }
    Alert.alert(
      'Ganti Foto Profil Toko',
      'Pilih sumber gambar dari perangkat Anda:',
      [
        { text: 'Batal', style: 'cancel' },
        {
          text: 'Pilih dari Galeri Perangkat',
          onPress: () => void pickImage(false),
        },
        {
          text: 'Ambil Foto dengan Kamera',
          onPress: () => void pickImage(true),
        },
      ]
    );
  };

  const showFeedback = (title: string, message: string, variant: 'error' | 'success' = 'success') => {
    if (Platform.OS === 'web') {
      useToastStore.getState().addToast({ title, message, variant });
    } else {
      Alert.alert(title, message);
    }
  };

  const handleLogout = () => {
    setIsLogoutModalOpen(true);
  };

  const confirmLogout = async () => {
    setIsLoggingOut(true);
    try {
      await logout();
    } finally {
      setIsLoggingOut(false);
      setIsLogoutModalOpen(false);
    }
  };

  const handleStoreOpenToggle = (nextVal: boolean) => {
    if (!nextVal) {
      if (Platform.OS === 'web') {
        const confirmed =
          typeof window !== 'undefined' && typeof window.confirm === 'function'
            ? window.confirm(
                'Saat toko ditutup, pembeli tidak dapat membuat pesanan baru hingga Anda mengaktifkannya kembali.'
              )
            : true;
        if (confirmed) setStoreIsOpen(false);
        return;
      }
      Alert.alert(
        'Tutup Toko Sementara?',
        'Saat toko ditutup, pembeli tidak dapat membuat pesanan baru hingga Anda mengaktifkannya kembali.',
        [
          { text: 'Batal', style: 'cancel' },
          {
            text: 'Tutup Toko',
            style: 'destructive',
            onPress: () => setStoreIsOpen(false),
          },
        ]
      );
    } else {
      setStoreIsOpen(true);
    }
  };

  const handleSaveProfile = async () => {
    if (!storeName.trim() || !name.trim() || !email.trim() || !storeAddress.trim()) {
      showFeedback('Perhatian', 'Nama toko, nama pemilik, email, dan alamat tidak boleh kosong.', 'error');
      return;
    }

    setIsSaving(true);
    try {
      await updateProfile({
        name: name.trim(),
        storeName: storeName.trim(),
        email: email.trim(),
        phone: phone.trim(),
        storeAddress: storeAddress.trim(),
      });
      setIsEditModalOpen(false);
      showFeedback('Sukses', 'Informasi profil toko berhasil diperbarui!', 'success');
    } catch (err: unknown) {
      showFeedback('Gagal', err instanceof Error ? err.message : 'Gagal memperbarui profil toko', 'error');
    } finally {
      setIsSaving(false);
    }
  };

  // Mask bank account number safely matching Finance screen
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

      {/* 3. Screen Header — Compact Premium Organic Bubble Header */}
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
                : ['#FFFFFF', '#F5FAF7']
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
            <View style={styles.headerTitleWrap}>
              <Text
                style={[
                  styles.bubbleHeaderTitle,
                  { color: isDark ? '#FFFFFF' : '#143826' },
                ]}
                numberOfLines={1}
              >
                Profil & Pengaturan Toko
              </Text>
            </View>
          </View>
        </View>
      </FadeInUp>

      <ScrollView
        contentContainerStyle={[styles.scrollContent, { paddingBottom: bottomSpace }]}
        showsVerticalScrollIndicator={false}
      >
        {/* 1. MAIN SELLER IDENTITY CARD */}
        <FadeInUp delay={50}>
          <Card
            sheen
            variant="elevated"
            style={[
              styles.profileCard,
              {
                backgroundColor: isDark ? 'rgba(22, 58, 38, 0.75)' : '#FFFFFF',
                borderColor: isDark ? 'rgba(209, 245, 232, 0.18)' : '#DDE8E0',
              },
            ]}
          >
            <View style={styles.profileHeader}>
              {/* Avatar & Camera Action */}
              <View style={styles.avatarContainer}>
                {resolvedUserAvatar && !avatarFailed ? (
                  <Image
                    source={{ uri: resolvedUserAvatar }}
                    onError={() => setAvatarFailed(true)}
                    style={[
                      styles.avatar,
                      {
                        borderColor: isDark ? 'rgba(209, 245, 232, 0.4)' : themeColors.primary,
                      },
                    ]}
                  />
                ) : (
                  <View
                    style={[
                      styles.avatar,
                      {
                        borderColor: isDark ? 'rgba(209, 245, 232, 0.4)' : themeColors.primary,
                        backgroundColor: isDark ? '#2D6A4F' : '#E8F5EE',
                        alignItems: 'center',
                        justifyContent: 'center',
                      },
                    ]}
                  >
                    <Store size={30} color={isDark ? '#D1F5E8' : '#2D6A4F'} />
                  </View>
                )}
                <PressableScale
                  onPress={handleAvatarPress}
                  style={[
                    styles.cameraBtn,
                    {
                      backgroundColor: themeColors.primary,
                      borderColor: isDark ? '#163A26' : '#FFFFFF',
                    },
                  ]}
                  accessibilityLabel="Ganti foto profil toko"
                >
                  <Camera size={13} color="#FFFFFF" />
                </PressableScale>
              </View>

              {/* Store Identification Details */}
              <View style={styles.profileDetails}>
                <Text
                  style={[styles.storeName, { color: isDark ? '#FFFFFF' : '#183326' }]}
                  numberOfLines={1}
                  adjustsFontSizeToFit
                  minimumFontScale={0.85}
                >
                  {user?.storeName || '-'}
                </Text>

                <View style={styles.badgeLine}>
                  <Badge variant={statusBadgeVariant} size="sm" dot>
                    {user?.status || 'Menunggu Verifikasi'}
                  </Badge>
                  <Text style={[styles.storeIdText, { color: isDark ? '#8BA899' : '#7E9180' }]}>
                    ID: {user?.storeId || '-'}
                  </Text>
                </View>

                <Text style={[styles.ownerText, { color: isDark ? '#D1F5E8' : '#64746A' }]}>
                  Pemilik:{' '}
                  <Text style={[styles.ownerNameText, { color: isDark ? '#FFFFFF' : '#183326' }]}>
                    {user?.name || '-'}
                  </Text>
                </Text>

                <View style={styles.tagRow}>
                  <View
                    style={[
                      styles.ratingBadge,
                      {
                        backgroundColor: isDark ? 'rgba(245, 158, 11, 0.18)' : '#FFFBEB',
                        borderColor: isDark ? 'rgba(245, 158, 11, 0.35)' : '#FDE68A',
                      },
                    ]}
                  >
                    <Star size={11} color="#D97706" fill="#D97706" />
                    <Text style={styles.ratingText}>
                      {(user?.totalReview ?? 0) > 0
                        ? `${Number(user?.rating ?? 0).toFixed(1)} (${user!.totalReview.toLocaleString('id-ID')} Ulasan)`
                        : 'Belum ada ulasan'}
                    </Text>
                  </View>
                  <View
                    style={[
                      styles.locationBadge,
                      {
                        backgroundColor: isDark ? 'rgba(64, 145, 108, 0.18)' : '#F2FBF5',
                        borderColor: isDark ? 'rgba(209, 245, 232, 0.22)' : '#DDE8E0',
                      },
                    ]}
                  >
                    <MapPin size={11} color={isDark ? themeColors.mint : themeColors.primary} />
                    <Text
                      style={[
                        styles.cityText,
                        { color: isDark ? themeColors.mint : themeColors.primaryDark },
                      ]}
                      numberOfLines={1}
                    >
                      {user?.storeAddress?.split(',').slice(-2).join(',').trim() || user?.storeAddress || '-'}
                    </Text>
                  </View>
                </View>
              </View>
            </View>

            {/* Edit Store Action */}
            <Button
              variant="outline"
              size="md"
              leftIcon={<Edit3 size={15} color={isDark ? themeColors.mint : themeColors.primaryDark} />}
              onPress={() => {
                setName(user?.name || '');
                setStoreName(user?.storeName || '');
                setEmail(user?.email || '');
                setPhone(user?.phone || '');
                setStoreAddress(user?.storeAddress || '');
                setIsEditModalOpen(true);
              }}
              style={styles.editProfileBtn}
            >
              Ubah Informasi Toko & Kontak
            </Button>
          </Card>
        </FadeInUp>

        {/* 2. CONTACT & WAREHOUSE INFORMATION */}
        <FadeInUp delay={90}>
          <Card
            sheen
            variant="elevated"
            style={[
              styles.sectionCard,
              {
                backgroundColor: isDark ? 'rgba(22, 58, 38, 0.75)' : '#FFFFFF',
                borderColor: isDark ? 'rgba(209, 245, 232, 0.18)' : '#DDE8E0',
              },
            ]}
          >
            <View style={styles.sectionHeaderRow}>
              <Text style={[styles.sectionHeading, { color: isDark ? '#D1F5E8' : '#64746A' }]}>
                INFORMASI KONTAK & GUDANG
              </Text>
            </View>

            {/* Owner Row */}
            <View style={styles.infoRow}>
              <View
                style={[
                  styles.infoIconBox,
                  {
                    backgroundColor: isDark ? 'rgba(64, 145, 108, 0.22)' : '#EAF4EE',
                  },
                ]}
              >
                <User size={17} color={isDark ? themeColors.mint : themeColors.primary} />
              </View>
              <View style={styles.infoTextBox}>
                <Text style={[styles.infoLabel, { color: isDark ? '#8BA899' : '#7E9180' }]}>
                  Nama Pemilik Toko
                </Text>
                <Text style={[styles.infoValue, { color: isDark ? '#FFFFFF' : '#183326' }]}>
                  {user?.name || '-'}
                </Text>
              </View>
            </View>

            <View style={[styles.divider, { backgroundColor: isDark ? 'rgba(209, 245, 232, 0.08)' : '#EFF4F0' }]} />

            {/* Email Row */}
            <View style={styles.infoRow}>
              <View
                style={[
                  styles.infoIconBox,
                  {
                    backgroundColor: isDark ? 'rgba(59, 130, 246, 0.22)' : '#EFF6FF',
                  },
                ]}
              >
                <Mail size={17} color="#3B82F6" />
              </View>
              <View style={styles.infoTextBox}>
                <Text style={[styles.infoLabel, { color: isDark ? '#8BA899' : '#7E9180' }]}>
                  Email Resmi Toko
                </Text>
                <Text style={[styles.infoValue, { color: isDark ? '#FFFFFF' : '#183326' }]}>
                  {user?.email || '-'}
                </Text>
              </View>
            </View>

            <View style={[styles.divider, { backgroundColor: isDark ? 'rgba(209, 245, 232, 0.08)' : '#EFF4F0' }]} />

            {/* Phone Row */}
            <View style={styles.infoRow}>
              <View
                style={[
                  styles.infoIconBox,
                  {
                    backgroundColor: isDark ? 'rgba(64, 145, 108, 0.22)' : '#EAF4EE',
                  },
                ]}
              >
                <Phone size={17} color={isDark ? themeColors.mint : themeColors.primary} />
              </View>
              <View style={styles.infoTextBox}>
                <Text style={[styles.infoLabel, { color: isDark ? '#8BA899' : '#7E9180' }]}>
                  Nomor WhatsApp / Kontak
                </Text>
                <Text style={[styles.infoValue, { color: isDark ? '#FFFFFF' : '#183326' }]}>
                  {user?.phone || '-'}
                </Text>
              </View>
            </View>

            <View style={[styles.divider, { backgroundColor: isDark ? 'rgba(209, 245, 232, 0.08)' : '#EFF4F0' }]} />

            {/* Warehouse Address Row */}
            <View style={styles.infoRow}>
              <View
                style={[
                  styles.infoIconBox,
                  {
                    backgroundColor: isDark ? 'rgba(245, 158, 11, 0.22)' : '#FFFBEB',
                  },
                ]}
              >
                <MapPin size={17} color="#F59E0B" />
              </View>
              <View style={[styles.infoTextBox, { minWidth: 0 }]}>
                <View style={{ flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between', flexWrap: 'wrap', gap: 6 }}>
                  <Text
                    style={[
                      styles.infoLabel,
                      { color: isDark ? '#8BA899' : '#7E9180', flexShrink: 1 },
                    ]}
                  >
                    Alamat Gudang Asal Pengiriman
                  </Text>
                  <TouchableOpacity
                    onPress={() => setIsAddressModalOpen(true)}
                    activeOpacity={0.75}
                    style={{
                      flexDirection: 'row',
                      alignItems: 'center',
                      gap: 4,
                      paddingHorizontal: 9,
                      paddingVertical: 4,
                      borderRadius: 999,
                      flexShrink: 0,
                      backgroundColor: isDark ? 'rgba(64, 145, 108, 0.22)' : '#EAF4EE',
                    }}
                  >
                    <Edit3 size={11} color={isDark ? themeColors.mint : themeColors.primaryDark} />
                    <Text
                      style={{
                        fontSize: 11,
                        fontFamily: typography.fontFamily.semibold,
                        color: isDark ? themeColors.mint : themeColors.primaryDark,
                      }}
                    >
                      {user?.storeAddress?.trim() ? 'Ubah Alamat' : 'Atur Alamat'}
                    </Text>
                  </TouchableOpacity>
                </View>
                <Text
                  style={[
                    styles.infoValue,
                    styles.addressValue,
                    {
                      color: user?.storeAddress?.trim()
                        ? isDark ? '#FFFFFF' : '#183326'
                        : isDark ? '#FCD34D' : '#B45309',
                    },
                  ]}
                >
                  {user?.storeAddress?.trim() || 'Belum diatur — silakan isi alamat gudang asli toko Anda'}
                </Text>
              </View>
            </View>
          </Card>
        </FadeInUp>

        {/* 3. PAYOUT ACCOUNT (Aligned with Finance Screen) */}
        <FadeInUp delay={130}>
          <Card
            sheen
            variant="elevated"
            style={[
              styles.sectionCard,
              {
                backgroundColor: isDark ? 'rgba(22, 58, 38, 0.75)' : '#FFFFFF',
                borderColor: isDark ? 'rgba(209, 245, 232, 0.18)' : '#DDE8E0',
              },
            ]}
          >
            {/* Header Row */}
            <View style={styles.payoutHeaderRow}>
              <View style={styles.payoutTitleWrap}>
                <View
                  style={[
                    styles.payoutIconCircle,
                    {
                      backgroundColor: isDark ? 'rgba(64, 145, 108, 0.22)' : '#EAF4EE',
                    },
                  ]}
                >
                  <Building2 size={17} color={isDark ? themeColors.mint : themeColors.primary} />
                </View>
                <View style={styles.payoutTitleCol}>
                  <Text style={[styles.payoutHeaderTitle, { color: isDark ? '#FFFFFF' : '#183326' }]}>
                    Rekening Pencairan Terdaftar
                  </Text>
                  <Text style={[styles.payoutHeaderSub, { color: isDark ? '#8BA899' : '#7E9180' }]}>
                    Pencairan instan tanpa biaya admin
                  </Text>
                </View>
              </View>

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

            {/* Account Detail Box */}
            <View
              style={[
                styles.payoutDetailBox,
                {
                  backgroundColor: isDark ? 'rgba(11, 32, 20, 0.65)' : '#FAF9F6',
                  borderColor: isDark ? 'rgba(209, 245, 232, 0.12)' : '#EDF2EE',
                },
              ]}
            >
              <View style={styles.payoutBankRow}>
                <Text style={[styles.payoutBankName, { color: isDark ? '#FFFFFF' : '#183326' }]}>
                  {user?.bankAccount?.bankName?.trim() || 'Belum diatur'}
                </Text>
                <Text style={[styles.payoutAccountNumber, { color: isDark ? '#D1F5E8' : '#2D6A4F' }]}>
                  {maskedAccountNumber}
                </Text>
              </View>

              <View style={styles.payoutHolderRow}>
                <Text style={[styles.payoutHolderLabel, { color: isDark ? '#8BA899' : '#7E9180' }]}>
                  Atas Nama:
                </Text>
                <Text style={[styles.payoutHolderName, { color: isDark ? '#FFFFFF' : '#183326' }]}>
                  {user?.bankAccount?.accountHolder?.trim() || '-'}
                </Text>
              </View>
            </View>

            <Button
              variant="outline"
              size="sm"
              leftIcon={<Edit3 size={14} color={isDark ? themeColors.mint : themeColors.primaryDark} />}
              onPress={() => setIsBankModalOpen(true)}
            >
              {user?.bankAccount?.accountNumber ? 'Ubah Rekening Pencairan' : 'Atur Rekening Pencairan'}
            </Button>

            {/* Security Guarantee Note */}
            <View style={styles.payoutSecurityRow}>
              <ShieldCheck size={13} color={isDark ? themeColors.mint : '#40916C'} />
              <Text style={[styles.payoutSecurityText, { color: isDark ? '#8BA899' : '#7E9180' }]}>
                Dilindungi verifikasi biometrik & notifikasi mutasi otomatis
              </Text>
            </View>
          </Card>
        </FadeInUp>

        {/* 3B. LEGAL VERIFICATION DOCUMENTS (KTP & NPWP) */}
        <FadeInUp delay={150}>
          <Card
            sheen
            variant="elevated"
            style={[
              styles.sectionCard,
              {
                backgroundColor: isDark ? 'rgba(22, 58, 38, 0.75)' : '#FFFFFF',
                borderColor: isDark ? 'rgba(209, 245, 232, 0.18)' : '#DDE8E0',
              },
            ]}
          >
            <View style={styles.payoutHeaderRow}>
              <View style={styles.payoutTitleWrap}>
                <View
                  style={[
                    styles.payoutIconCircle,
                    { backgroundColor: isDark ? 'rgba(64, 145, 108, 0.22)' : '#EAF4EE' },
                  ]}
                >
                  <FileBadge2 size={17} color={isDark ? themeColors.mint : themeColors.primary} />
                </View>
                <View style={styles.payoutTitleCol}>
                  <Text style={[styles.payoutHeaderTitle, { color: isDark ? '#FFFFFF' : '#183326' }]}>
                    Verifikasi Legalitas (KTP & NPWP)
                  </Text>
                  <Text style={[styles.payoutHeaderSub, { color: isDark ? '#8BA899' : '#7E9180' }]}>
                    Diperiksa oleh Admin di Manajemen Seller
                  </Text>
                </View>
              </View>

              <Badge variant={statusBadgeVariant} size="sm" dot>
                {user?.status || 'Menunggu Verifikasi'}
              </Badge>
            </View>

            {user?.verificationNote ? (
              <View
                style={{
                  flexDirection: 'row',
                  alignItems: 'flex-start',
                  gap: 8,
                  padding: 10,
                  borderRadius: 12,
                  backgroundColor:
                    user?.status === 'Verifikasi Ditolak'
                      ? isDark
                        ? 'rgba(239, 68, 68, 0.16)'
                        : '#FEF2F2'
                      : isDark
                      ? 'rgba(245, 158, 11, 0.15)'
                      : '#FFFBEB',
                  borderWidth: 1,
                  borderColor:
                    user?.status === 'Verifikasi Ditolak'
                      ? isDark
                        ? 'rgba(239, 68, 68, 0.35)'
                        : '#FECACA'
                      : isDark
                      ? 'rgba(245, 158, 11, 0.35)'
                      : '#FDE68A',
                }}
              >
                <AlertTriangle
                  size={15}
                  color={user?.status === 'Verifikasi Ditolak' ? '#EF4444' : '#D97706'}
                  style={{ marginTop: 1 }}
                />
                <Text
                  style={{
                    flex: 1,
                    fontSize: 12,
                    lineHeight: 17,
                    color:
                      user?.status === 'Verifikasi Ditolak'
                        ? isDark
                          ? '#FCA5A5'
                          : '#991B1B'
                        : isDark
                        ? '#FDE68A'
                        : '#92400E',
                  }}
                >
                  Catatan Admin: {user.verificationNote}
                </Text>
              </View>
            ) : null}

            <Input
              label="Nomor NIK KTP Pemilik"
              placeholder="16 digit NIK sesuai KTP"
              value={ktpNumber}
              onChangeText={setKtpNumberDraft}
              leftIcon={<CreditCard size={17} color={isDark ? themeColors.mint : themeColors.primary} />}
              keyboardType="number-pad"
              required
            />

            <DocumentUploadField
              label="Foto KTP"
              hint="Pastikan NIK, nama, dan foto wajah pada KTP terbaca jelas."
              imageUriOrPath={ktpImage}
              isUploading={isUploadingKtp}
              onSelectImage={(file) => handleUploadLegalDoc('ktp', file)}
              required
            />

            <Input
              label="Nomor NPWP Pemilik / Toko"
              placeholder="Contoh: 09.254.294.3-407.000"
              value={npwpNumber}
              onChangeText={setNpwpNumberDraft}
              leftIcon={<FileBadge2 size={17} color={isDark ? themeColors.mint : themeColors.primary} />}
              required
            />

            <DocumentUploadField
              label="Foto NPWP"
              hint="Unggah foto kartu atau dokumen NPWP yang berlaku."
              imageUriOrPath={npwpImage}
              isUploading={isUploadingNpwp}
              onSelectImage={(file) => handleUploadLegalDoc('npwp', file)}
              required
            />

            <Button
              variant="primary"
              size="md"
              isLoading={isSavingDocs}
              disabled={isUploadingKtp || isUploadingNpwp}
              onPress={() => void handleSaveLegalDocs()}
            >
              Simpan & Ajukan Verifikasi
            </Button>
          </Card>
        </FadeInUp>

        {/* 4. THEME & DISPLAY PREFERENCES */}
        <FadeInUp delay={170}>
          <Card
            sheen
            variant="elevated"
            style={[
              styles.sectionCard,
              {
                backgroundColor: isDark ? 'rgba(22, 58, 38, 0.75)' : '#FFFFFF',
                borderColor: isDark ? 'rgba(209, 245, 232, 0.18)' : '#DDE8E0',
              },
            ]}
          >
            <View style={styles.sectionTitleRow}>
              <View
                style={[
                  styles.sectionIconWrap,
                  { backgroundColor: isDark ? 'rgba(64, 145, 108, 0.22)' : '#EAF4EE' },
                ]}
              >
                <Palette size={16} color={isDark ? themeColors.mint : themeColors.primary} />
              </View>
              <View style={styles.sectionHeaderCol}>
                <Text style={[styles.sectionHeading, { color: isDark ? '#D1F5E8' : '#64746A' }]}>
                  PENGATURAN TEMA & TAMPILAN
                </Text>
                <Text style={[styles.sectionSubheading, { color: isDark ? '#8BA899' : '#7E9180' }]}>
                  Sesuaikan preferensi visual tema aplikasi sesuai kenyamanan Anda
                </Text>
              </View>
            </View>

            <ThemeSelector />
          </Card>
        </FadeInUp>

        {/* 5. OPERATIONAL SETTINGS */}
        <FadeInUp delay={210}>
          <Card
            sheen
            variant="elevated"
            style={[
              styles.sectionCard,
              {
                backgroundColor: isDark ? 'rgba(22, 58, 38, 0.75)' : '#FFFFFF',
                borderColor: isDark ? 'rgba(209, 245, 232, 0.18)' : '#DDE8E0',
              },
            ]}
          >
            <View style={styles.sectionTitleRow}>
              <View
                style={[
                  styles.sectionIconWrap,
                  { backgroundColor: isDark ? 'rgba(64, 145, 108, 0.22)' : '#EAF4EE' },
                ]}
              >
                <Store size={16} color={isDark ? themeColors.mint : themeColors.primary} />
              </View>
              <View style={styles.sectionHeaderCol}>
                <Text style={[styles.sectionHeading, { color: isDark ? '#D1F5E8' : '#64746A' }]}>
                  PENGATURAN OPERASIONAL TOKO
                </Text>
                <Text style={[styles.sectionSubheading, { color: isDark ? '#8BA899' : '#7E9180' }]}>
                  Kontrol ketersediaan toko dan penerimaan notifikasi pesanan
                </Text>
              </View>
            </View>

            {/* Switch 1: Status Toko Aktif */}
            <View style={[styles.switchRow, { borderBottomColor: isDark ? 'rgba(209, 245, 232, 0.08)' : '#EFF4F0' }]}>
              <View style={styles.switchTextCol}>
                <View style={styles.switchLabelRow}>
                  <Text style={[styles.switchTitle, { color: isDark ? '#FFFFFF' : '#183326' }]}>
                    Status Toko Buka & Menerima Pesanan
                  </Text>
                </View>
                <Text style={[styles.switchSub, { color: isDark ? '#8BA899' : '#7E9180' }]}>
                  {storeIsOpen
                    ? 'Toko aktif. Pembeli dapat memesan seluruh produk yang tersedia'
                    : 'Toko libur. Pembeli tidak dapat membuat checkout pesanan baru'}
                </Text>
              </View>
              <Switch
                value={storeIsOpen}
                onValueChange={handleStoreOpenToggle}
                trackColor={{ false: '#CBD5E1', true: '#A7C8A9' }}
                thumbColor={storeIsOpen ? themeColors.primary : '#F1F5F9'}
              />
            </View>

            {/* Switch 2: Notifikasi Pesanan & Chat */}
            <View style={styles.switchRow}>
              <View style={styles.switchTextCol}>
                <View style={styles.switchLabelRow}>
                  <Bell size={14} color={notificationsEnabled ? (isDark ? themeColors.mint : themeColors.primary) : (isDark ? '#8BA899' : '#7E9180')} />
                  <Text style={[styles.switchTitle, { color: isDark ? '#FFFFFF' : '#183326' }]}>
                    Notifikasi Pesanan & Chat Baru
                  </Text>
                </View>
                <Text style={[styles.switchSub, { color: isDark ? '#8BA899' : '#7E9180' }]}>
                  Dapatkan notifikasi seketika saat ada pesanan baru atau pesan dari pembeli
                </Text>
              </View>
              <Switch
                value={notificationsEnabled}
                onValueChange={setNotificationsEnabled}
                trackColor={{ false: '#CBD5E1', true: '#A7C8A9' }}
                thumbColor={notificationsEnabled ? themeColors.primary : '#F1F5F9'}
              />
            </View>
          </Card>
        </FadeInUp>

        {/* 6. LOGOUT BUTTON */}
        <FadeInUp delay={250}>
          <PressableScale
            onPress={handleLogout}
            style={[
              styles.logoutBtn,
              {
                backgroundColor: isDark ? 'rgba(239, 68, 68, 0.14)' : '#FFF1F2',
                borderColor: isDark ? 'rgba(239, 68, 68, 0.3)' : '#FECDD3',
              },
            ]}
          >
            <LogOut size={17} color="#EF4444" />
            <Text style={styles.logoutText}>Keluar dari Akun Seller</Text>
          </PressableScale>
        </FadeInUp>
      </ScrollView>

      {/* 7. MODAL EDIT INFORMASI TOKO */}
      <Modal
        visible={isEditModalOpen}
        animationType="slide"
        transparent
        onRequestClose={() => {
          if (!isSaving) setIsEditModalOpen(false);
        }}
      >
        <View style={styles.modalOverlay}>
          <View
            style={[
              styles.modalContent,
              {
                backgroundColor: isDark ? '#163A26' : '#FFFFFF',
                borderColor: isDark ? 'rgba(209, 245, 232, 0.20)' : '#DDE8E0',
              },
            ]}
          >
            {/* Modal Header */}
            <View
              style={[
                styles.modalHeader,
                { borderBottomColor: isDark ? 'rgba(209, 245, 232, 0.12)' : '#EFF4F0' },
              ]}
            >
              <View style={styles.modalHeaderTitleCol}>
                <Text style={[styles.modalTitle, { color: isDark ? '#FFFFFF' : '#183326' }]}>
                  Ubah Informasi Toko
                </Text>
                <Text style={[styles.modalSub, { color: isDark ? '#D1F5E8' : '#64746A' }]}>
                  Perbarui identitas toko dan alamat gudang pengiriman
                </Text>
              </View>
              <PressableScale
                onPress={() => setIsEditModalOpen(false)}
                disabled={isSaving}
                hitSlop={{ top: 10, bottom: 10, left: 10, right: 10 }}
                style={[
                  styles.modalCloseBtn,
                  { backgroundColor: isDark ? 'rgba(255, 255, 255, 0.10)' : '#F2FBF5' },
                ]}
                accessibilityLabel="Tutup modal edit profil"
              >
                <X size={18} color={isDark ? '#D1F5E8' : '#64746A'} />
              </PressableScale>
            </View>

            {/* Modal Form Scroll */}
            <ScrollView
              contentContainerStyle={[
                styles.modalScroll,
                { paddingBottom: Math.max(insets.bottom, 24) },
              ]}
              keyboardShouldPersistTaps="handled"
              showsVerticalScrollIndicator={false}
            >
              <Input
                label="Nama Pemilik Toko"
                value={name}
                onChangeText={setName}
                leftIcon={<User size={18} color={isDark ? '#8BA899' : '#7E9180'} />}
                required
              />

              <Input
                label="Nama Toko"
                value={storeName}
                onChangeText={setStoreName}
                leftIcon={<Store size={18} color={isDark ? '#8BA899' : '#7E9180'} />}
                required
              />

              <Input
                label="Email Resmi"
                value={email}
                onChangeText={setEmail}
                leftIcon={<Mail size={18} color={isDark ? '#8BA899' : '#7E9180'} />}
                keyboardType="email-address"
                autoCapitalize="none"
                required
              />

              <Input
                label="Nomor WhatsApp / Kontak"
                value={phone}
                onChangeText={setPhone}
                leftIcon={<Phone size={18} color={isDark ? '#8BA899' : '#7E9180'} />}
                keyboardType="phone-pad"
                required
              />

              <Input
                label="Alamat Lengkap Gudang / Pengiriman"
                placeholder="Contoh: Jl. Merdeka No. 10, Kec. Coblong, Kota Bandung, Jawa Barat 40132"
                value={storeAddress}
                onChangeText={setStoreAddress}
                leftIcon={<MapPin size={18} color={isDark ? '#8BA899' : '#7E9180'} />}
                multiline
                required
              />

              {/* Modal Actions */}
              <View style={styles.modalActions}>
                <Button
                  variant="outline"
                  size="md"
                  onPress={() => setIsEditModalOpen(false)}
                  disabled={isSaving}
                  style={styles.cancelBtn}
                >
                  Batal
                </Button>
                <Button
                  variant="primary"
                  size="md"
                  isLoading={isSaving}
                  onPress={() => void handleSaveProfile()}
                  style={styles.saveBtn}
                >
                  Simpan Perubahan
                </Button>
              </View>
            </ScrollView>
          </View>
        </View>
      </Modal>

      {/* 8. MODAL KONFIRMASI KELUAR AKUN (Cross-platform Web & Mobile) */}
      <Modal
        visible={isLogoutModalOpen}
        animationType="fade"
        transparent
        onRequestClose={() => {
          if (!isLoggingOut) setIsLogoutModalOpen(false);
        }}
      >
        <View style={styles.confirmOverlay}>
          <View
            style={[
              styles.confirmCard,
              {
                backgroundColor: isDark ? '#163A26' : '#FFFFFF',
                borderColor: isDark ? 'rgba(209, 245, 232, 0.20)' : '#DDE8E0',
              },
            ]}
          >
            <Text style={[styles.modalTitle, { color: themeColors.text }]}>
              Konfirmasi Keluar
            </Text>
            <Text style={[styles.modalSub, { color: themeColors.textSecondary, marginTop: 6, lineHeight: 18 }]}>
              Apakah Anda yakin ingin keluar dari akun Petani Tech Seller Center?
            </Text>
            <View style={styles.modalActions}>
              <Button
                variant="outline"
                size="md"
                onPress={() => setIsLogoutModalOpen(false)}
                disabled={isLoggingOut}
                style={styles.cancelBtn}
              >
                Batal
              </Button>
              <Button
                variant="danger"
                size="md"
                isLoading={isLoggingOut}
                onPress={() => void confirmLogout()}
                style={styles.saveBtn}
              >
                Ya, Keluar
              </Button>
            </View>
          </View>
        </View>
      </Modal>
      {/* 9. MODAL ATUR / UBAH REKENING PENCAIRAN */}
      <BankAccountModal
        visible={isBankModalOpen}
        onClose={() => setIsBankModalOpen(false)}
      />

      {/* 10. MODAL ATUR / UBAH ALAMAT GUDANG PENGIRIMAN */}
      <WarehouseAddressModal
        visible={isAddressModalOpen}
        onClose={() => setIsAddressModalOpen(false)}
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
    paddingTop: 8,
    paddingBottom: 14,
    borderBottomLeftRadius: 26,
    borderBottomRightRadius: 26,
    borderBottomWidth: 1.2,
    position: 'relative',
    overflow: 'hidden',
    shadowColor: '#183326',
    shadowOffset: { width: 0, height: 4 },
    shadowOpacity: 0.05,
    shadowRadius: 10,
    elevation: 3,
  },
  headerDecorBubble: {
    position: 'absolute',
    top: -12,
    right: 40,
    width: 80,
    height: 80,
    borderRadius: 40,
    borderWidth: 1,
  },
  headerTitleWrap: {
    flex: 1,
    minWidth: 0,
  },
  bubbleHeaderTitle: {
    fontSize: 22,
    fontFamily: typography.fontFamily.extrabold,
    letterSpacing: -0.4,
  },
  headerBubbleActions: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 7,
    flexShrink: 0,
  },
  headerBubbleBtn: {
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

  // 1. Profile Card
  profileCard: {
    padding: 18,
    borderRadius: 22,
    gap: 16,
    borderWidth: 1.5,
    shadowColor: '#183326',
    shadowOffset: { width: 0, height: 3 },
    shadowOpacity: 0.05,
    shadowRadius: 10,
    elevation: 2,
    overflow: 'hidden',
  },
  profileHeader: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 14,
  },
  avatarContainer: {
    position: 'relative',
  },
  avatar: {
    width: 72,
    height: 72,
    borderRadius: 36,
    borderWidth: 2.5,
  },
  cameraBtn: {
    position: 'absolute',
    bottom: -2,
    right: -2,
    width: 26,
    height: 26,
    borderRadius: 13,
    alignItems: 'center',
    justifyContent: 'center',
    borderWidth: 2,
    shadowColor: '#183326',
    shadowOffset: { width: 0, height: 1 },
    shadowOpacity: 0.2,
    shadowRadius: 3,
    elevation: 2,
  },
  profileDetails: {
    flex: 1,
    minWidth: 0,
    gap: 4,
  },
  storeName: {
    fontSize: 17,
    fontFamily: typography.fontFamily.extrabold,
    letterSpacing: -0.3,
  },
  badgeLine: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 8,
    marginTop: 1,
    flexWrap: 'wrap',
  },
  storeIdText: {
    fontSize: 10.5,
    fontFamily: typography.fontFamily.medium,
  },
  ownerText: {
    fontSize: 11.5,
    fontFamily: typography.fontFamily.regular,
    marginTop: 1,
  },
  ownerNameText: {
    fontFamily: typography.fontFamily.bold,
  },
  tagRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 6,
    marginTop: 4,
    flexWrap: 'wrap',
  },
  ratingBadge: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 4,
    paddingHorizontal: 8,
    paddingVertical: 3,
    borderRadius: 8,
    borderWidth: 1,
  },
  ratingText: {
    fontSize: 10.5,
    color: '#D97706',
    fontFamily: typography.fontFamily.semibold,
  },
  locationBadge: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 4,
    paddingHorizontal: 8,
    paddingVertical: 3,
    borderRadius: 8,
    borderWidth: 1,
    maxWidth: '100%',
  },
  cityText: {
    fontSize: 10.5,
    fontFamily: typography.fontFamily.semibold,
    flexShrink: 1,
  },
  editProfileBtn: {
    marginTop: 2,
  },

  // 2. Sections
  sectionCard: {
    padding: 16,
    borderRadius: 20,
    gap: 12,
    borderWidth: 1.5,
    shadowColor: '#183326',
    shadowOffset: { width: 0, height: 3 },
    shadowOpacity: 0.05,
    shadowRadius: 10,
    elevation: 2,
    overflow: 'hidden',
  },
  sectionHeaderRow: {
    marginBottom: 2,
  },
  sectionTitleRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 10,
    marginBottom: 4,
  },
  sectionIconWrap: {
    width: 32,
    height: 32,
    borderRadius: 10,
    alignItems: 'center',
    justifyContent: 'center',
  },
  sectionHeaderCol: {
    flex: 1,
    gap: 1,
  },
  sectionHeading: {
    fontSize: 11.5,
    fontFamily: typography.fontFamily.bold,
    letterSpacing: 0.6,
  },
  sectionSubheading: {
    fontSize: 11,
    fontFamily: typography.fontFamily.regular,
  },
  infoRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 12,
  },
  infoIconBox: {
    width: 36,
    height: 36,
    borderRadius: 11,
    alignItems: 'center',
    justifyContent: 'center',
  },
  infoTextBox: {
    flex: 1,
    gap: 2,
  },
  infoLabel: {
    fontSize: 11,
    fontFamily: typography.fontFamily.regular,
  },
  infoValue: {
    fontSize: 12.5,
    fontFamily: typography.fontFamily.semibold,
  },
  addressValue: {
    lineHeight: 18,
  },
  divider: {
    height: 1,
    marginVertical: 2,
  },

  // 3. Payout Card
  payoutHeaderRow: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    gap: 10,
  },
  payoutTitleWrap: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 10,
    flex: 1,
  },
  payoutIconCircle: {
    width: 36,
    height: 36,
    borderRadius: 12,
    alignItems: 'center',
    justifyContent: 'center',
  },
  payoutTitleCol: {
    flex: 1,
    gap: 2,
  },
  payoutHeaderTitle: {
    fontSize: 13,
    fontFamily: typography.fontFamily.bold,
    letterSpacing: -0.2,
  },
  payoutHeaderSub: {
    fontSize: 10.5,
    fontFamily: typography.fontFamily.regular,
  },
  payoutDetailBox: {
    padding: 12,
    borderRadius: 14,
    borderWidth: 1,
    gap: 6,
  },
  payoutBankRow: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    flexWrap: 'wrap',
    gap: 6,
  },
  payoutBankName: {
    fontSize: 13,
    fontFamily: typography.fontFamily.bold,
    flexShrink: 1,
  },
  payoutAccountNumber: {
    fontSize: 12,
    fontFamily: typography.fontFamily.semibold,
    letterSpacing: 0.4,
  },
  payoutHolderRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 6,
  },
  payoutHolderLabel: {
    fontSize: 11,
    fontFamily: typography.fontFamily.regular,
  },
  payoutHolderName: {
    fontSize: 11.5,
    fontFamily: typography.fontFamily.semibold,
  },
  payoutSecurityRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 6,
    paddingHorizontal: 2,
  },
  payoutSecurityText: {
    fontSize: 10.5,
    fontFamily: typography.fontFamily.regular,
    flex: 1,
  },

  // 4. Switches
  switchRow: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    gap: 12,
    paddingVertical: 8,
    borderBottomWidth: 1,
  },
  switchTextCol: {
    flex: 1,
    gap: 2,
  },
  switchLabelRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 6,
  },
  switchTitle: {
    fontSize: 12.5,
    fontFamily: typography.fontFamily.semibold,
  },
  storeStatusDot: {
    width: 7,
    height: 7,
    borderRadius: 3.5,
  },
  switchSub: {
    fontSize: 11,
    fontFamily: typography.fontFamily.regular,
    lineHeight: 15,
  },

  // 5. Logout
  logoutBtn: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    gap: 8,
    borderWidth: 1,
    borderRadius: 18,
    paddingVertical: 14,
    paddingHorizontal: 16,
    marginTop: 2,
  },
  logoutText: {
    color: '#EF4444',
    fontSize: 13.5,
    fontFamily: typography.fontFamily.bold,
  },

  // 6. Modal
  modalOverlay: {
    flex: 1,
    backgroundColor: 'rgba(24, 51, 38, 0.55)',
    justifyContent: 'flex-end',
  },
  confirmOverlay: {
    flex: 1,
    backgroundColor: 'rgba(24, 51, 38, 0.55)',
    justifyContent: 'center',
    alignItems: 'center',
    padding: 20,
  },
  confirmCard: {
    width: '100%',
    maxWidth: 400,
    borderRadius: 24,
    padding: 22,
    borderWidth: 1,
  },
  modalContent: {
    borderTopLeftRadius: 28,
    borderTopRightRadius: 28,
    padding: 22,
    maxHeight: '90%',
    borderTopWidth: 1,
  },
  modalHeader: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    marginBottom: 16,
    paddingBottom: 12,
    borderBottomWidth: 1,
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
  modalSub: {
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
  modalScroll: {
    gap: 14,
    paddingBottom: 24,
  },
  modalActions: {
    flexDirection: 'row',
    gap: 10,
    marginTop: 8,
  },
  cancelBtn: {
    flex: 1,
  },
  saveBtn: {
    flex: 1.6,
  },
});