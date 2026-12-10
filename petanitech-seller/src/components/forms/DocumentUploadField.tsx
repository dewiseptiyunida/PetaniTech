import React from 'react';
import {
  ActivityIndicator,
  Alert,
  Image,
  Platform,
  StyleSheet,
  Text,
  TouchableOpacity,
  View,
} from 'react-native';
import * as ImagePicker from 'expo-image-picker';
import { Camera, CheckCircle2, FileImage, RefreshCw } from 'lucide-react-native';
import { useTheme } from '@/theme/ThemeContext';
import { typography } from '@/theme/typography';
import { resolveAvatarUrl } from '@/utils/avatar';
import { SelectedImageFile } from '@/services/authService';

export interface DocumentUploadFieldProps {
  label: string;
  hint?: string;
  imageUriOrPath?: string;
  required?: boolean;
  isUploading?: boolean;
  onSelectImage: (file: SelectedImageFile) => void | Promise<void>;
}

/**
 * Reusable legal document image picker (KTP / NPWP) for seller registration and profile verification.
 */
export const DocumentUploadField: React.FC<DocumentUploadFieldProps> = ({
  label,
  hint,
  imageUriOrPath,
  required = false,
  isUploading = false,
  onSelectImage,
}) => {
  const { colors: themeColors, isDark } = useTheme();
  const previewUrl = resolveAvatarUrl(imageUriOrPath);

  const pickFromLibrary = async () => {
    try {
      if (Platform.OS !== 'web') {
        const { status } = await ImagePicker.requestMediaLibraryPermissionsAsync();
        if (status !== 'granted') {
          Alert.alert('Izin Galeri Ditolak', 'Aplikasi membutuhkan izin galeri untuk memilih foto dokumen.');
          return;
        }
      }
      const result = await ImagePicker.launchImageLibraryAsync({
        mediaTypes: ['images'],
        allowsEditing: false,
        quality: 0.75,
      });
      if (!result.canceled && result.assets && result.assets.length > 0 && result.assets[0].uri) {
        const asset = result.assets[0];
        await onSelectImage({
          uri: asset.uri,
          fileName: asset.fileName ?? undefined,
        });
      }
    } catch (err) {
      if (Platform.OS !== 'web') {
        Alert.alert(
          'Gagal Memilih Gambar',
          err instanceof Error ? err.message : 'Terjadi kendala saat memilih foto dokumen.'
        );
      }
    }
  };

  const pickFromCamera = async () => {
    try {
      const { status } = await ImagePicker.requestCameraPermissionsAsync();
      if (status !== 'granted') {
        Alert.alert('Izin Kamera Ditolak', 'Aplikasi membutuhkan izin kamera untuk memfoto dokumen.');
        return;
      }
      const result = await ImagePicker.launchCameraAsync({
        allowsEditing: false,
        quality: 0.75,
      });
      if (!result.canceled && result.assets && result.assets.length > 0 && result.assets[0].uri) {
        const asset = result.assets[0];
        await onSelectImage({
          uri: asset.uri,
          fileName: asset.fileName ?? undefined,
        });
      }
    } catch (err) {
      if (Platform.OS !== 'web') {
        Alert.alert(
          'Gagal Mengambil Foto',
          err instanceof Error ? err.message : 'Terjadi kendala saat mengambil foto.'
        );
      }
    }
  };

  const handlePress = () => {
    if (isUploading) return;
    if (Platform.OS === 'web') {
      void pickFromLibrary();
      return;
    }
    Alert.alert(label, 'Pilih metode unggah foto dokumen:', [
      { text: 'Batal', style: 'cancel' },
      { text: 'Pilih dari Galeri', onPress: () => void pickFromLibrary() },
      { text: 'Ambil Foto Kamera', onPress: () => void pickFromCamera() },
    ]);
  };

  return (
    <View style={styles.wrapper}>
      <Text style={[styles.label, { color: isDark ? '#D1F5E8' : '#31572C' }]}>
        {label}
        {required ? <Text style={styles.requiredMark}> *</Text> : null}
      </Text>
      {hint ? (
        <Text style={[styles.hint, { color: isDark ? '#8BA899' : '#64746A' }]}>{hint}</Text>
      ) : null}

      <TouchableOpacity
        onPress={handlePress}
        disabled={isUploading}
        activeOpacity={0.8}
        style={[
          styles.uploadBox,
          {
            backgroundColor: isDark ? 'rgba(6, 31, 22, 0.55)' : '#F6FAF7',
            borderColor: previewUrl
              ? isDark
                ? 'rgba(110, 231, 183, 0.45)'
                : '#40916C'
              : isDark
              ? 'rgba(209, 245, 232, 0.22)'
              : '#CBE0D2',
          },
        ]}
      >
        {isUploading ? (
          <View style={styles.placeholderContent}>
            <ActivityIndicator size="small" color={isDark ? themeColors.mint : themeColors.primary} />
            <Text style={[styles.placeholderTitle, { color: isDark ? '#D1F5E8' : '#2D6A4F' }]}>
              Mengunggah dokumen...
            </Text>
          </View>
        ) : previewUrl ? (
          <View style={styles.previewRow}>
            <Image source={{ uri: previewUrl }} style={styles.previewThumb} resizeMode="cover" />
            <View style={styles.previewInfo}>
              <View style={styles.uploadedBadgeRow}>
                <CheckCircle2 size={14} color={isDark ? '#6EE7B7' : '#059669'} />
                <Text style={[styles.uploadedText, { color: isDark ? '#6EE7B7' : '#059669' }]}>
                  Foto dokumen terpilih
                </Text>
              </View>
              <Text style={[styles.changePrompt, { color: isDark ? '#A7C4B5' : '#526359' }]}>
                Ketuk untuk mengganti foto
              </Text>
            </View>
            <View
              style={[
                styles.changeIconBtn,
                { backgroundColor: isDark ? 'rgba(64, 145, 108, 0.25)' : '#E8F5EE' },
              ]}
            >
              <RefreshCw size={15} color={isDark ? '#D1F5E8' : '#2D6A4F'} />
            </View>
          </View>
        ) : (
          <View style={styles.placeholderContent}>
            <View
              style={[
                styles.iconCircle,
                { backgroundColor: isDark ? 'rgba(64, 145, 108, 0.25)' : '#E8F5EE' },
              ]}
            >
              {Platform.OS === 'web' ? (
                <FileImage size={20} color={isDark ? '#D1F5E8' : '#2D6A4F'} />
              ) : (
                <Camera size={20} color={isDark ? '#D1F5E8' : '#2D6A4F'} />
              )}
            </View>
            <Text style={[styles.placeholderTitle, { color: isDark ? '#FFFFFF' : '#183326' }]}>
              Unggah Foto {label}
            </Text>
            <Text style={[styles.placeholderSub, { color: isDark ? '#8BA899' : '#64746A' }]}>
              Format JPG / PNG / WebP • Maksimal 5 MB
            </Text>
          </View>
        )}
      </TouchableOpacity>
    </View>
  );
};

const styles = StyleSheet.create({
  wrapper: {
    gap: 5,
  },
  label: {
    fontSize: 12.5,
    fontFamily: typography.fontFamily.semibold,
  },
  requiredMark: {
    color: '#EF4444',
  },
  hint: {
    fontSize: 11,
    fontFamily: typography.fontFamily.regular,
    lineHeight: 15,
  },
  uploadBox: {
    borderWidth: 1.4,
    borderStyle: 'dashed',
    borderRadius: 14,
    padding: 12,
  },
  placeholderContent: {
    alignItems: 'center',
    justifyContent: 'center',
    paddingVertical: 8,
    gap: 5,
  },
  iconCircle: {
    width: 38,
    height: 38,
    borderRadius: 19,
    alignItems: 'center',
    justifyContent: 'center',
  },
  placeholderTitle: {
    fontSize: 12.5,
    fontFamily: typography.fontFamily.semibold,
  },
  placeholderSub: {
    fontSize: 10.5,
    fontFamily: typography.fontFamily.regular,
  },
  previewRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 12,
  },
  previewThumb: {
    width: 64,
    height: 44,
    borderRadius: 8,
    backgroundColor: '#E2E8F0',
  },
  previewInfo: {
    flex: 1,
    gap: 2,
  },
  uploadedBadgeRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 5,
  },
  uploadedText: {
    fontSize: 12,
    fontFamily: typography.fontFamily.semibold,
  },
  changePrompt: {
    fontSize: 11,
    fontFamily: typography.fontFamily.regular,
  },
  changeIconBtn: {
    width: 32,
    height: 32,
    borderRadius: 10,
    alignItems: 'center',
    justifyContent: 'center',
  },
});
