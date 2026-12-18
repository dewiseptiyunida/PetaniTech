import React, { useState } from 'react';
import {
  Alert,
  Dimensions,
  Image,
  KeyboardAvoidingView,
  Platform,
  ScrollView,
  StyleSheet,
  Text,
  TouchableOpacity,
  View,
} from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';
import { LinearGradient } from 'expo-linear-gradient';
import { useNavigation } from '@react-navigation/native';
import {
  Mail,
  Lock,
  Store,
  User,
  Phone,
  MapPin,
  ShieldCheck,
  ChevronLeft,
  Sparkles,
  ArrowRight,
  CreditCard,
  FileBadge2,
  Building2,
} from 'lucide-react-native';
import { useAuthStore } from '@/store/useAuthStore';
import { useToastStore } from '@/store/useToastStore';
import { SelectedImageFile } from '@/services/authService';
import { DocumentUploadField } from '@/components/forms/DocumentUploadField';
import { Input } from '@/components/forms/Input';
import { validatePasswordStrength } from '@/utils/validation';
import { assets } from '@/assets';
import { typography } from '@/theme/typography';
import { useTheme } from '@/theme';

const { width } = Dimensions.get('window');

export function RegisterScreen() {
  const { colors: themeColors, isDark } = useTheme();
  const navigation = useNavigation<any>();
  const register = useAuthStore((state) => state.register);
  const isLoading = useAuthStore((state) => state.isLoading);

  const [name, setName] = useState('');
  const [storeName, setStoreName] = useState('');
  const [phone, setPhone] = useState('');
  const [email, setEmail] = useState('');
  const [storeAddress, setStoreAddress] = useState('');
  const [ktpNumber, setKtpNumber] = useState('');
  const [npwpNumber, setNpwpNumber] = useState('');
  const [ktpFile, setKtpFile] = useState<SelectedImageFile | undefined>(undefined);
  const [npwpFile, setNpwpFile] = useState<SelectedImageFile | undefined>(undefined);
  const [bankName, setBankName] = useState('');
  const [accountNumber, setAccountNumber] = useState('');
  const [accountHolder, setAccountHolder] = useState('');
  const [password, setPassword] = useState('');

  const showAlert = (title: string, message: string, variant: 'error' | 'success' = 'error') => {
    useToastStore.getState().addToast({ title, message, variant });
    if (Platform.OS !== 'web') {
      Alert.alert(title, message);
    }
  };

  const handleRegister = async () => {
    if (!name.trim() || !storeName.trim() || !phone.trim() || !email.trim() || !storeAddress.trim() || !password) {
      showAlert('Data Belum Lengkap', 'Mohon lengkapi seluruh formulir registrasi toko termasuk alamat gudang dan kata sandi.');
      return;
    }
    const pwdError = validatePasswordStrength(password);
    if (pwdError) {
      showAlert('Kata Sandi Belum Memenuhi Syarat', pwdError);
      return;
    }
    if (!ktpNumber.trim() || !ktpFile) {
      showAlert('KTP Diperlukan', 'Mohon isi nomor NIK KTP dan unggah foto KTP pemilik toko.');
      return;
    }
    if (!npwpNumber.trim() || !npwpFile) {
      showAlert('NPWP Diperlukan', 'Mohon isi nomor NPWP dan unggah foto NPWP pemilik/toko.');
      return;
    }
    try {
      await register({
        name: name.trim(),
        storeName: storeName.trim(),
        phone: phone.trim(),
        email: email.trim(),
        storeAddress: storeAddress.trim(),
        ktpNumber: ktpNumber.trim(),
        npwpNumber: npwpNumber.trim(),
        ktpFile,
        npwpFile,
        bankName: bankName.trim(),
        accountNumber: accountNumber.trim(),
        accountHolder: accountHolder.trim(),
        password,
      });
      showAlert(
        'Pendaftaran Berhasil',
        'Toko terdaftar dan sedang menunggu verifikasi KTP & NPWP oleh Admin.',
        'success'
      );
    } catch (err: unknown) {
      showAlert('Gagal', err instanceof Error ? err.message : 'Gagal mendaftar');
    }
  };

  const handleGoToLogin = () => {
    navigation.navigate('Login', { initialTab: 'login' });
  };

  return (
    <View style={styles.container}>
      {/* Rich Deep Botanical Gradient Canvas (No Flat White!) */}
      <LinearGradient
        colors={
          isDark
            ? ['#07190D', '#0F2F19', '#1C4927', '#255431']
            : ['#F5FAF6', '#EAF5ED', '#DDF0E2', '#CCE7D2']
        }
        locations={[0, 0.35, 0.7, 1]}
        start={{ x: 0.5, y: 0 }}
        end={{ x: 0.5, y: 1 }}
        style={StyleSheet.absoluteFill}
      />

      {/* Floating Translucent Ambient Orbs */}
      <View pointerEvents="none" style={styles.bubbleTopRight}>
        <LinearGradient
          colors={
            isDark
              ? ['rgba(209, 245, 232, 0.30)', 'rgba(64, 145, 108, 0.05)', 'transparent']
              : ['rgba(64, 145, 108, 0.15)', 'rgba(209, 245, 232, 0.05)', 'transparent']
          }
          start={{ x: 0.2, y: 0.2 }}
          end={{ x: 1, y: 1 }}
          style={styles.orbFill}
        />
      </View>

      <View pointerEvents="none" style={styles.bubbleBottomLeft}>
        <LinearGradient
          colors={
            isDark
              ? ['rgba(236, 243, 158, 0.22)', 'rgba(144, 169, 85, 0.05)', 'transparent']
              : ['rgba(144, 169, 85, 0.15)', 'rgba(236, 243, 158, 0.05)', 'transparent']
          }
          start={{ x: 0.3, y: 0.3 }}
          end={{ x: 1, y: 1 }}
          style={styles.orbFill}
        />
      </View>

      <SafeAreaView style={styles.safeArea} edges={['top', 'bottom']}>
        <KeyboardAvoidingView
          style={styles.keyboardView}
          behavior={Platform.OS === 'ios' ? 'padding' : 'height'}
          keyboardVerticalOffset={Platform.OS === 'ios' ? 0 : 12}
        >
          <ScrollView
            style={styles.keyboardView}
            contentContainerStyle={styles.scrollContent}
            keyboardShouldPersistTaps="handled"
            keyboardDismissMode="on-drag"
            automaticallyAdjustKeyboardInsets
            showsVerticalScrollIndicator={false}
          >
            {/* Top Navigation Row: Back Button & Mini Brand Identity */}
            <View style={styles.topNavRow}>
              <TouchableOpacity
                onPress={() => navigation.goBack()}
                style={[
                  styles.glassBackBtn,
                  {
                    backgroundColor: isDark
                      ? 'rgba(255, 255, 255, 0.12)'
                      : 'rgba(255, 255, 255, 0.85)',
                    borderColor: isDark
                      ? 'rgba(255, 255, 255, 0.22)'
                      : '#DCE8DF',
                  },
                ]}
                activeOpacity={0.75}
                accessibilityLabel="Kembali"
              >
                <ChevronLeft size={20} color={isDark ? '#FFFFFF' : '#183326'} />
              </TouchableOpacity>

              <View
                style={[
                  styles.miniLogoBadge,
                  {
                    backgroundColor: isDark
                      ? 'rgba(255, 255, 255, 0.12)'
                      : 'rgba(255, 255, 255, 0.85)',
                    borderColor: isDark
                      ? 'rgba(255, 255, 255, 0.22)'
                      : '#DCE8DF',
                  },
                ]}
              >
                <Image source={assets.logo} style={styles.miniLogoImg} resizeMode="contain" />
                <Text
                  style={[
                    styles.miniLogoText,
                    { color: isDark ? '#FFFFFF' : '#183326' },
                  ]}
                >
                  Petani Tech
                </Text>
              </View>

              <View style={styles.badgeOfficial}>
                <Sparkles size={11} color={isDark ? '#ECF39E' : '#31572C'} />
                <Text
                  style={[
                    styles.badgeOfficialText,
                    !isDark && { color: '#31572C' },
                  ]}
                >
                  RESMI
                </Text>
              </View>
            </View>

            {/* Header Title Section */}
            <View style={styles.headerTitleSection}>
              <Text
                style={[
                  styles.screenHeading,
                  {
                    color: isDark ? '#FFFFFF' : '#183326',
                    textShadowColor: isDark
                      ? 'rgba(0, 0, 0, 0.4)'
                      : 'transparent',
                  },
                ]}
              >
                Buka Toko Pertanian
              </Text>
              <Text
                style={[
                  styles.screenSubheading,
                  { color: isDark ? '#D1F5E8' : '#64776B' },
                ]}
              >
                Gabung bersama ribuan distributor dan toko tani modern di Petani Tech
              </Text>
            </View>

            {/* Translucent Glassmorphism Auth Card */}
            <View
              style={[
                styles.glassAuthCard,
                {
                  backgroundColor: isDark
                    ? 'rgba(18, 61, 43, 0.90)'
                    : 'rgba(255, 255, 255, 0.95)',
                  borderColor: isDark
                    ? 'rgba(255, 255, 255, 0.18)'
                    : 'rgba(220, 232, 223, 0.8)',
                },
              ]}
            >
              <View pointerEvents="none" style={styles.cardTopSheen} />

              {/* Segmented Auth Switch: Bubble Capsule Style */}
              <View
                style={[
                  styles.segmentedCapsule,
                  {
                    backgroundColor: isDark
                      ? 'rgba(6, 31, 22, 0.65)'
                      : '#F0F6F2',
                    borderColor: isDark
                      ? 'rgba(255, 255, 255, 0.12)'
                      : '#E3EDE6',
                  },
                ]}
              >
                <TouchableOpacity
                  onPress={handleGoToLogin}
                  style={styles.segmentOption}
                  activeOpacity={0.8}
                >
                  <Text
                    style={[
                      styles.segmentTextInactive,
                      { color: isDark ? '#D2E5D8' : '#5F7061' },
                    ]}
                  >
                    Masuk Akun
                  </Text>
                </TouchableOpacity>

                <TouchableOpacity
                  style={styles.segmentOption}
                  activeOpacity={0.8}
                >
                  <LinearGradient
                    colors={['#40916C', '#285830']}
                    start={{ x: 0, y: 0 }}
                    end={{ x: 1, y: 1 }}
                    style={styles.segmentPillActive}
                  >
                    <View pointerEvents="none" style={styles.pillTopGloss} />
                    <Text style={styles.segmentTextActive}>Buka Toko Baru</Text>
                  </LinearGradient>
                </TouchableOpacity>
              </View>

              {/* FORM REGISTER */}
              <View style={styles.formContent}>
                <Input
                  label="Nama Pemilik Toko"
                  placeholder="Contoh: Fahda Febriya"
                  value={name}
                  onChangeText={setName}
                  leftIcon={<User size={18} color={themeColors.primary} />}
                  returnKeyType="next"
                  required
                />

                <Input
                  label="Nama Toko Pertanian"
                  placeholder="Contoh: Toko Tani Makmur Fahda"
                  value={storeName}
                  onChangeText={setStoreName}
                  leftIcon={<Store size={18} color={themeColors.primary} />}
                  returnKeyType="next"
                  required
                />

                <Input
                  label="Nomor WhatsApp Toko"
                  placeholder="0812-3456-7890"
                  value={phone}
                  onChangeText={setPhone}
                  leftIcon={<Phone size={18} color={themeColors.primary} />}
                  keyboardType="phone-pad"
                  returnKeyType="next"
                  required
                />

                <Input
                  label="Email Resmi Toko"
                  placeholder="seller@petanitech.id"
                  value={email}
                  onChangeText={setEmail}
                  leftIcon={<Mail size={18} color={themeColors.primary} />}
                  keyboardType="email-address"
                  autoCapitalize="none"
                  returnKeyType="next"
                  required
                />

                <Input
                  label="Alamat Gudang / Pengiriman"
                  placeholder="Contoh: Jl. Raya..., Kec..., Kab./Kota..., Provinsi"
                  value={storeAddress}
                  onChangeText={setStoreAddress}
                  leftIcon={<MapPin size={18} color={themeColors.primary} />}
                  returnKeyType="next"
                  required
                />

                <Input
                  label="Nomor NIK KTP Pemilik"
                  placeholder="16 digit NIK sesuai KTP"
                  value={ktpNumber}
                  onChangeText={setKtpNumber}
                  leftIcon={<CreditCard size={18} color={themeColors.primary} />}
                  keyboardType="number-pad"
                  returnKeyType="next"
                  required
                />

                <DocumentUploadField
                  label="Foto KTP Pemilik"
                  hint="Pastikan NIK dan nama pada KTP terlihat jelas untuk verifikasi Admin."
                  imageUriOrPath={ktpFile?.uri}
                  onSelectImage={setKtpFile}
                  required
                />

                <Input
                  label="Nomor NPWP Pemilik / Toko"
                  placeholder="Contoh: 09.254.294.3-407.000"
                  value={npwpNumber}
                  onChangeText={setNpwpNumber}
                  leftIcon={<FileBadge2 size={18} color={themeColors.primary} />}
                  returnKeyType="next"
                  required
                />

                <DocumentUploadField
                  label="Foto NPWP"
                  hint="Diperlukan untuk verifikasi legalitas toko oleh Admin Petani Tech."
                  imageUriOrPath={npwpFile?.uri}
                  onSelectImage={setNpwpFile}
                  required
                />

                <Input
                  label="Bank Pencairan (Opsional)"
                  placeholder="Contoh: BCA / BRI / Mandiri / BNI"
                  value={bankName}
                  onChangeText={setBankName}
                  leftIcon={<Building2 size={18} color={themeColors.primary} />}
                  returnKeyType="next"
                />

                <Input
                  label="Nomor Rekening Asli (Opsional)"
                  placeholder="Masukkan nomor rekening untuk pencairan saldo"
                  value={accountNumber}
                  onChangeText={(v) => setAccountNumber(v.replace(/[^0-9-\s]/g, ''))}
                  leftIcon={<CreditCard size={18} color={themeColors.primary} />}
                  keyboardType="number-pad"
                  returnKeyType="next"
                />

                <Input
                  label="Nama Pemilik Rekening (Opsional)"
                  placeholder="Sesuai buku tabungan"
                  value={accountHolder}
                  onChangeText={setAccountHolder}
                  leftIcon={<User size={18} color={themeColors.primary} />}
                  returnKeyType="next"
                />

                <Input
                  label="Kata Sandi Baru"
                  placeholder="Min. 8 karakter, ada angka & simbol"
                  hint="Minimal 8 karakter dengan kombinasi angka dan simbol (mis. @, #, !)"
                  error={password.length > 0 ? (validatePasswordStrength(password) ?? undefined) : undefined}
                  value={password}
                  onChangeText={setPassword}
                  leftIcon={<Lock size={18} color={themeColors.primary} />}
                  secureTextEntry
                  type="password"
                  returnKeyType="done"
                  onSubmitEditing={() => void handleRegister()}
                  required
                />

                {/* Primary CTA Button */}
                <TouchableOpacity
                  onPress={() => void handleRegister()}
                  disabled={isLoading}
                  activeOpacity={0.85}
                  style={styles.ctaButtonWrapper}
                >
                  <LinearGradient
                    colors={['#40916C', '#285830']}
                    start={{ x: 0, y: 0 }}
                    end={{ x: 1, y: 1 }}
                    style={styles.ctaButtonGradient}
                  >
                    <View pointerEvents="none" style={styles.btnTopSheen} />
                    <Text style={styles.ctaButtonText}>
                      {isLoading ? 'Mendaftarkan Toko...' : 'Daftar Toko Sekarang'}
                    </Text>
                    <ArrowRight size={18} color="#FFFFFF" />
                  </LinearGradient>
                </TouchableOpacity>

                {/* Switch to Login link */}
                <View style={styles.switchPromptRow}>
                  <Text
                    style={[
                      styles.switchPromptText,
                      { color: isDark ? '#D2E5D8' : '#5F7061' },
                    ]}
                  >
                    Sudah punya akun seller?
                  </Text>
                  <TouchableOpacity onPress={handleGoToLogin} activeOpacity={0.75}>
                    <Text
                      style={[
                        styles.switchPromptAction,
                        { color: isDark ? '#ECF39E' : '#40916C' },
                      ]}
                    >
                      Masuk Disini
                    </Text>
                  </TouchableOpacity>
                </View>
              </View>

              {/* Security Trust Footer */}
              <View
                style={[
                  styles.securityTrustRow,
                  { borderTopColor: isDark ? 'rgba(255, 255, 255, 0.08)' : '#F0F6F2' },
                ]}
              >
                <ShieldCheck size={14} color={isDark ? '#90A955' : '#5F7061'} />
                <Text
                  style={[
                    styles.securityTrustText,
                    { color: isDark ? '#D2E5D8' : '#5F7061' },
                  ]}
                >
                  Enkripsi Keamanan 256-bit Petani Tech Marketplace
                </Text>
              </View>
            </View>
          </ScrollView>
        </KeyboardAvoidingView>
      </SafeAreaView>
    </View>
  );
}

const styles = StyleSheet.create({
  container: {
    flex: 1,
    backgroundColor: '#07190D',
  },
  safeArea: {
    flex: 1,
    zIndex: 2,
  },
  keyboardView: {
    flex: 1,
  },
  scrollContent: {
    paddingHorizontal: 20,
    paddingTop: 12,
    paddingBottom: 36,
  },
  // Ambient Orbs
  bubbleTopRight: {
    position: 'absolute',
    top: -50,
    right: -50,
    width: width * 0.7,
    height: width * 0.7,
    borderRadius: (width * 0.7) / 2,
    overflow: 'hidden',
  },
  bubbleBottomLeft: {
    position: 'absolute',
    bottom: -60,
    left: -50,
    width: width * 0.65,
    height: width * 0.65,
    borderRadius: (width * 0.65) / 2,
    overflow: 'hidden',
  },
  orbFill: {
    flex: 1,
  },
  // Top Nav Row
  topNavRow: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    marginBottom: 20,
  },
  glassBackBtn: {
    width: 40,
    height: 40,
    borderRadius: 20,
    borderWidth: 1,
    justifyContent: 'center',
    alignItems: 'center',
  },
  miniLogoBadge: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 8,
    paddingHorizontal: 12,
    paddingVertical: 5,
    borderRadius: 9999,
    borderWidth: 1,
  },
  miniLogoImg: {
    width: 20,
    height: 20,
  },
  miniLogoText: {
    fontSize: 12.5,
    fontWeight: '700',
    fontFamily: typography.fontFamily.bold,
    letterSpacing: 0.2,
  },
  badgeOfficial: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 4,
    paddingHorizontal: 8,
    paddingVertical: 4,
    borderRadius: 9999,
    backgroundColor: 'rgba(236, 243, 158, 0.16)',
    borderWidth: 1,
    borderColor: 'rgba(236, 243, 158, 0.35)',
  },
  badgeOfficialText: {
    fontSize: 9.5,
    fontWeight: '800',
    fontFamily: typography.fontFamily.bold,
    color: '#ECF39E',
    letterSpacing: 0.6,
  },
  // Header Section
  headerTitleSection: {
    marginBottom: 20,
    paddingHorizontal: 4,
  },
  screenHeading: {
    fontSize: 25,
    fontWeight: '800',
    fontFamily: typography.fontFamily.bold,
    letterSpacing: -0.4,
    marginBottom: 6,
    textShadowOffset: { width: 0, height: 2 },
    textShadowRadius: 6,
  },
  screenSubheading: {
    fontSize: 13,
    fontFamily: typography.fontFamily.regular,
    lineHeight: 19,
    opacity: 0.9,
  },
  // Glass Auth Card
  glassAuthCard: {
    borderRadius: 26,
    borderWidth: 1.5,
    padding: 20,
    overflow: 'hidden',
    shadowColor: '#000000',
    shadowOffset: { width: 0, height: 12 },
    shadowOpacity: 0.28,
    shadowRadius: 22,
    elevation: 8,
  },
  cardTopSheen: {
    position: 'absolute',
    top: 0,
    left: 0,
    right: 0,
    height: 1.5,
    backgroundColor: 'rgba(255, 255, 255, 0.85)',
  },
  // Segmented Capsule
  segmentedCapsule: {
    flexDirection: 'row',
    height: 48,
    borderRadius: 24,
    borderWidth: 1,
    padding: 4,
    marginBottom: 20,
  },
  segmentOption: {
    flex: 1,
    justifyContent: 'center',
    alignItems: 'center',
  },
  segmentPillActive: {
    width: '100%',
    height: '100%',
    borderRadius: 20,
    justifyContent: 'center',
    alignItems: 'center',
    position: 'relative',
    overflow: 'hidden',
    shadowColor: '#40916C',
    shadowOffset: { width: 0, height: 3 },
    shadowOpacity: 0.35,
    shadowRadius: 6,
    elevation: 3,
  },
  pillTopGloss: {
    position: 'absolute',
    top: 0,
    left: 0,
    right: 0,
    height: '42%',
    backgroundColor: 'rgba(255, 255, 255, 0.22)',
  },
  segmentTextActive: {
    fontSize: 13,
    fontWeight: '700',
    fontFamily: typography.fontFamily.bold,
    color: '#FFFFFF',
    letterSpacing: 0.1,
  },
  segmentTextInactive: {
    fontSize: 13,
    fontWeight: '600',
    fontFamily: typography.fontFamily.semibold,
  },
  // Form Content
  formContent: {
    gap: 16,
  },
  // CTA Button
  ctaButtonWrapper: {
    borderRadius: 18,
    overflow: 'hidden',
    marginTop: 6,
    shadowColor: '#40916C',
    shadowOffset: { width: 0, height: 6 },
    shadowOpacity: 0.4,
    shadowRadius: 12,
    elevation: 5,
  },
  ctaButtonGradient: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    gap: 10,
    paddingVertical: 14,
    position: 'relative',
  },
  btnTopSheen: {
    position: 'absolute',
    top: 0,
    left: 0,
    right: 0,
    height: '42%',
    backgroundColor: 'rgba(255, 255, 255, 0.22)',
  },
  ctaButtonText: {
    fontSize: 15,
    fontWeight: '700',
    fontFamily: typography.fontFamily.bold,
    color: '#FFFFFF',
    letterSpacing: 0.2,
  },
  switchPromptRow: {
    flexDirection: 'row',
    justifyContent: 'center',
    alignItems: 'center',
    gap: 6,
    marginTop: 6,
  },
  switchPromptText: {
    fontSize: 12.5,
    fontFamily: typography.fontFamily.regular,
  },
  switchPromptAction: {
    fontSize: 12.5,
    fontWeight: '700',
    fontFamily: typography.fontFamily.bold,
  },
  // Trust Footer
  securityTrustRow: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    gap: 6,
    marginTop: 18,
    paddingTop: 14,
    borderTopWidth: 1,
  },
  securityTrustText: {
    fontSize: 11,
    fontFamily: typography.fontFamily.regular,
  },
});
