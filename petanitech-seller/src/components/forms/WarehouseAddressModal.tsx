import React, { useCallback, useEffect, useMemo, useState } from 'react';
import {
  ActivityIndicator,
  KeyboardAvoidingView,
  Modal,
  Platform,
  ScrollView,
  StyleSheet,
  Text,
  TouchableOpacity,
  View,
} from 'react-native';
import { MapPin, Navigation, Search, X } from 'lucide-react-native';
import { axiosInstance } from '@/services/api/client';
import { useAuthStore } from '@/store/useAuthStore';
import { useTheme } from '@/theme/ThemeContext';
import { typography } from '@/theme/typography';
import { Button } from '@/components/common/Button';
import { Input } from '@/components/forms/Input';
import { showSellerAlert } from '@/utils/validation';

interface RegionOption {
  id: string;
  name: string;
}

interface ParsedAddressParts {
  street: string;
  district: string;
  cityName: string;
  provinceName: string;
  postalCode: string;
}

function parseExistingAddress(rawAddress?: string): ParsedAddressParts {
  const cleaned = (rawAddress || '').trim();
  if (!cleaned) {
    return {
      street: '',
      district: '',
      cityName: '',
      provinceName: '',
      postalCode: '',
    };
  }

  let working = cleaned;
  let postalCode = '';
  const zipMatch = working.match(/\b(\d{5})\s*$/);
  if (zipMatch) {
    postalCode = zipMatch[1];
    working = working.slice(0, zipMatch.index).trim().replace(/,\s*$/, '');
  }

  const segments = working
    .split(',')
    .map((s) => s.trim())
    .filter(Boolean);

  if (segments.length >= 4) {
    return {
      street: segments.slice(0, segments.length - 3).join(', '),
      district: segments[segments.length - 3].replace(/^Kec\.?\s*/i, '').trim(),
      cityName: segments[segments.length - 2],
      provinceName: segments[segments.length - 1],
      postalCode,
    };
  }
  if (segments.length === 3) {
    return {
      street: segments[0],
      district: '',
      cityName: segments[1],
      provinceName: segments[2],
      postalCode,
    };
  }
  if (segments.length === 2) {
    return {
      street: '',
      district: '',
      cityName: segments[0],
      provinceName: segments[1],
      postalCode,
    };
  }
  return {
    street: working,
    district: '',
    cityName: '',
    provinceName: '',
    postalCode,
  };
}

function formatComposedAddress(parts: ParsedAddressParts): string {
  const tokens: string[] = [];
  if (parts.street.trim()) tokens.push(parts.street.trim());
  if (parts.district.trim()) {
    const cleanDist = parts.district.trim().replace(/^Kec\.?\s*/i, '');
    tokens.push(`Kec. ${cleanDist}`);
  }
  if (parts.cityName.trim()) tokens.push(parts.cityName.trim());
  if (parts.provinceName.trim()) {
    const provPart = parts.postalCode.trim()
      ? `${parts.provinceName.trim()} ${parts.postalCode.trim()}`
      : parts.provinceName.trim();
    tokens.push(provPart);
  } else if (parts.postalCode.trim()) {
    tokens.push(parts.postalCode.trim());
  }
  return tokens.join(', ');
}

export interface WarehouseAddressModalProps {
  visible: boolean;
  onClose: () => void;
}

export const WarehouseAddressModal: React.FC<WarehouseAddressModalProps> = ({
  visible,
  onClose,
}) => {
  const { user, updateProfile } = useAuthStore();
  const { colors: themeColors, isDark } = useTheme();

  const parsed = useMemo(
    () => parseExistingAddress(user?.storeAddress),
    [user?.storeAddress]
  );

  const [provinces, setProvinces] = useState<RegionOption[]>([]);
  const [cities, setCities] = useState<RegionOption[]>([]);
  const [loadingProvinces, setLoadingProvinces] = useState(false);
  const [loadingCities, setLoadingCities] = useState(false);
  const [regionApiError, setRegionApiError] = useState<string | null>(null);

  const [provinceSearch, setProvinceSearch] = useState('');
  const [citySearch, setCitySearch] = useState('');
  const [selectedProvince, setSelectedProvince] = useState<RegionOption | null>(null);
  const [selectedCityDraft, setSelectedCityDraft] = useState<RegionOption | null | undefined>(undefined);

  const [streetDraft, setStreetDraft] = useState<string | null>(null);
  const [districtDraft, setDistrictDraft] = useState<string | null>(null);
  const [manualCityDraft, setManualCityDraft] = useState<string | null>(null);
  const [manualProvinceDraft, setManualProvinceDraft] = useState<string | null>(null);
  const [postalCodeDraft, setPostalCodeDraft] = useState<string | null>(null);
  const [isSaving, setIsSaving] = useState(false);

  const street = streetDraft ?? parsed.street;
  const district = districtDraft ?? parsed.district;
  const manualCity = manualCityDraft ?? parsed.cityName;
  const manualProvince = manualProvinceDraft ?? parsed.provinceName;
  const postalCode = postalCodeDraft ?? parsed.postalCode;
  const selectedCity =
    selectedCityDraft !== undefined
      ? selectedCityDraft
      : user?.originCityId && parsed.cityName
      ? { id: user.originCityId, name: parsed.cityName }
      : null;

  const resetDrafts = () => {
    setProvinceSearch('');
    setCitySearch('');
    setSelectedProvince(null);
    setSelectedCityDraft(undefined);
    setStreetDraft(null);
    setDistrictDraft(null);
    setManualCityDraft(null);
    setManualProvinceDraft(null);
    setPostalCodeDraft(null);
  };

  const loadCities = useCallback(async (provinceId: string, preferredCityName?: string) => {
    setLoadingCities(true);
    try {
      const res = await axiosInstance.get<{ data?: Array<{ id?: string; city_id?: string; name?: string; city_name?: string }> }>(
        '/shipping/cities',
        { params: { province_id: provinceId } }
      );
      const raw = Array.isArray(res.data?.data) ? res.data.data : [];
      const mapped: RegionOption[] = raw
        .map((c) => ({
          id: String(c.city_id ?? c.id ?? '').trim(),
          name: String(c.city_name ?? c.name ?? '').trim(),
        }))
        .filter((c) => c.id && c.name);
      setCities(mapped);
      if (preferredCityName) {
        const lower = preferredCityName.toLowerCase();
        const match = mapped.find((c) => c.name.toLowerCase().includes(lower) || lower.includes(c.name.toLowerCase()));
        if (match) {
          setSelectedCityDraft(match);
          setManualCityDraft(match.name);
        }
      }
    } catch {
      setCities([]);
    } finally {
      setLoadingCities(false);
    }
  }, []);

  useEffect(() => {
    if (!visible || provinces.length > 0) return;

    let active = true;
    void Promise.resolve().then(async () => {
      if (!active) return;
      setLoadingProvinces(true);
      setRegionApiError(null);
      try {
        const res = await axiosInstance.get<{ data?: Array<{ id?: string; province_id?: string; name?: string; province?: string }> }>(
          '/shipping/provinces'
        );
        if (!active) return;
        const raw = Array.isArray(res.data?.data) ? res.data.data : [];
        const mapped: RegionOption[] = raw
          .map((p) => ({
            id: String(p.province_id ?? p.id ?? '').trim(),
            name: String(p.province ?? p.name ?? '').trim(),
          }))
          .filter((p) => p.id && p.name);
        setProvinces(mapped);

        if (parsed.provinceName) {
          const lower = parsed.provinceName.toLowerCase();
          const matchedProv = mapped.find(
            (p) => p.name.toLowerCase() === lower || p.name.toLowerCase().includes(lower)
          );
          if (matchedProv) {
            setSelectedProvince(matchedProv);
            setManualProvinceDraft(matchedProv.name);
            void loadCities(matchedProv.id, parsed.cityName);
          }
        }
      } catch {
        if (active) {
          setRegionApiError('Daftar wilayah RajaOngkir tidak tersedia saat ini. Isi provinsi & kota secara manual.');
        }
      } finally {
        if (active) setLoadingProvinces(false);
      }
    });

    return () => {
      active = false;
    };
  }, [visible, provinces.length, parsed.provinceName, parsed.cityName, loadCities]);

  const filteredProvinces = useMemo(() => {
    const q = provinceSearch.trim().toLowerCase();
    const list = q
      ? provinces.filter((p) => p.name.toLowerCase().includes(q))
      : provinces;
    return list.slice(0, 12);
  }, [provinces, provinceSearch]);

  const filteredCities = useMemo(() => {
    const q = citySearch.trim().toLowerCase();
    const list = q
      ? cities.filter((c) => c.name.toLowerCase().includes(q))
      : cities;
    return list.slice(0, 14);
  }, [cities, citySearch]);

  const effectiveProvince = selectedProvince?.name || manualProvince;
  const effectiveCity = selectedCity?.name || manualCity;

  const previewAddress = useMemo(
    () =>
      formatComposedAddress({
        street,
        district,
        cityName: effectiveCity,
        provinceName: effectiveProvince,
        postalCode,
      }),
    [street, district, effectiveCity, effectiveProvince, postalCode]
  );

  const handleSelectProvince = (prov: RegionOption) => {
    setSelectedProvince(prov);
    setManualProvinceDraft(prov.name);
    setSelectedCityDraft(null);
    setManualCityDraft('');
    setCitySearch('');
    void loadCities(prov.id);
  };

  const handleSelectCity = (city: RegionOption) => {
    setSelectedCityDraft(city);
    setManualCityDraft(city.name);
  };

  const handleClose = () => {
    if (isSaving) return;
    resetDrafts();
    onClose();
  };

  const handleSave = async () => {
    if (!street.trim()) {
      showSellerAlert('Alamat Jalan Belum Diisi', 'Masukkan nama jalan, nomor rumah/gudang, atau patokan lokasi.', 'error');
      return;
    }
    if (!district.trim()) {
      showSellerAlert('Kecamatan Diperlukan', 'Masukkan nama kecamatan lokasi gudang.', 'error');
      return;
    }
    if (!effectiveCity.trim() || !effectiveProvince.trim()) {
      showSellerAlert('Kota & Provinsi Diperlukan', 'Pilih atau isi kota/kabupaten dan provinsi gudang asal pengiriman.', 'error');
      return;
    }

    const composed = previewAddress.trim();
    if (!composed) {
      showSellerAlert('Alamat Tidak Valid', 'Lengkapi alamat gudang asal pengiriman terlebih dahulu.', 'error');
      return;
    }

    setIsSaving(true);
    try {
      await updateProfile({
        storeAddress: composed,
        originCityId: selectedCity?.id || user?.originCityId || '',
      });
      resetDrafts();
      onClose();
      showSellerAlert(
        'Alamat Gudang Tersimpan',
        `Alamat pengiriman diperbarui menjadi: ${composed}`,
        'success'
      );
    } catch (err) {
      showSellerAlert(
        'Gagal Menyimpan Alamat',
        err instanceof Error ? err.message : 'Terjadi kesalahan saat memperbarui alamat gudang.',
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
                Atur Alamat Gudang Pengiriman
              </Text>
              <Text style={[styles.subtitle, { color: isDark ? '#A7C4B5' : '#64746A' }]}>
                Lokasi asal pengiriman riil toko Anda untuk kurir & nota transaksi
              </Text>
            </View>

            <TouchableOpacity
              onPress={handleClose}
              disabled={isSaving}
              style={[
                styles.closeBtn,
                { backgroundColor: isDark ? 'rgba(255, 255, 255, 0.10)' : '#F2FBF5' },
              ]}
              accessibilityLabel="Tutup modal alamat gudang"
            >
              <X size={18} color={isDark ? '#D1F5E8' : '#64746A'} />
            </TouchableOpacity>
          </View>

          <ScrollView
            style={{ maxHeight: 460 }}
            contentContainerStyle={styles.body}
            keyboardShouldPersistTaps="handled"
            showsVerticalScrollIndicator={false}
          >
            {regionApiError ? (
              <View
                style={[
                  styles.noticeBox,
                  {
                    backgroundColor: isDark ? 'rgba(245, 158, 11, 0.14)' : '#FFFBEB',
                    borderColor: isDark ? 'rgba(245, 158, 11, 0.3)' : '#FDE68A',
                  },
                ]}
              >
                <Text style={[styles.noticeText, { color: isDark ? '#FDE68A' : '#92400E' }]}>
                  {regionApiError}
                </Text>
              </View>
            ) : null}

            {/* Provinsi selector */}
            <View style={styles.sectionBlock}>
              <Text style={[styles.sectionLabel, { color: isDark ? '#D1F5E8' : '#31572C' }]}>
                Provinsi *
              </Text>
              {provinces.length > 0 ? (
                <>
                  <Input
                    placeholder="Cari provinsi (mis. Jawa Barat)..."
                    value={provinceSearch}
                    onChangeText={setProvinceSearch}
                    leftIcon={<Search size={16} color={isDark ? '#8BA899' : '#7E9180'} />}
                  />
                  <View style={styles.chipWrap}>
                    {filteredProvinces.map((prov) => {
                      const active = selectedProvince?.id === prov.id;
                      return (
                        <TouchableOpacity
                          key={prov.id}
                          onPress={() => handleSelectProvince(prov)}
                          activeOpacity={0.8}
                          style={[
                            styles.regionChip,
                            {
                              backgroundColor: active
                                ? isDark
                                  ? 'rgba(64, 145, 108, 0.38)'
                                  : '#EAF5EE'
                                : isDark
                                ? 'rgba(255, 255, 255, 0.06)'
                                : '#F8FAF8',
                              borderColor: active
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
                              styles.regionChipText,
                              {
                                color: active
                                  ? isDark
                                    ? '#FFFFFF'
                                    : '#183D2A'
                                  : isDark
                                  ? '#D1F5E8'
                                  : '#526359',
                              },
                            ]}
                          >
                            {prov.name}
                          </Text>
                        </TouchableOpacity>
                      );
                    })}
                  </View>
                </>
              ) : loadingProvinces ? (
                <View style={styles.loadingRow}>
                  <ActivityIndicator size="small" color={themeColors.primary} />
                  <Text style={{ fontSize: 12, color: isDark ? '#A7C4B5' : '#64746A' }}>
                    Memuat daftar provinsi resmi...
                  </Text>
                </View>
              ) : (
                <Input
                  placeholder="Contoh: Jawa Barat"
                  value={manualProvince}
                  onChangeText={(val) => {
                    setManualProvinceDraft(val);
                    setSelectedProvince(null);
                  }}
                  leftIcon={<Navigation size={16} color={isDark ? themeColors.mint : themeColors.primary} />}
                  required
                />
              )}
            </View>

            {/* Kota / Kabupaten selector */}
            <View style={styles.sectionBlock}>
              <Text style={[styles.sectionLabel, { color: isDark ? '#D1F5E8' : '#31572C' }]}>
                Kota / Kabupaten *
              </Text>
              {selectedProvince && cities.length > 0 ? (
                <>
                  <Input
                    placeholder="Cari kota/kabupaten..."
                    value={citySearch}
                    onChangeText={setCitySearch}
                    leftIcon={<Search size={16} color={isDark ? '#8BA899' : '#7E9180'} />}
                  />
                  <View style={styles.chipWrap}>
                    {filteredCities.map((city) => {
                      const active = selectedCity?.id === city.id;
                      return (
                        <TouchableOpacity
                          key={city.id}
                          onPress={() => handleSelectCity(city)}
                          activeOpacity={0.8}
                          style={[
                            styles.regionChip,
                            {
                              backgroundColor: active
                                ? isDark
                                  ? 'rgba(64, 145, 108, 0.38)'
                                  : '#EAF5EE'
                                : isDark
                                ? 'rgba(255, 255, 255, 0.06)'
                                : '#F8FAF8',
                              borderColor: active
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
                              styles.regionChipText,
                              {
                                color: active
                                  ? isDark
                                    ? '#FFFFFF'
                                    : '#183D2A'
                                  : isDark
                                  ? '#D1F5E8'
                                  : '#526359',
                              },
                            ]}
                          >
                            {city.name}
                          </Text>
                        </TouchableOpacity>
                      );
                    })}
                  </View>
                </>
              ) : loadingCities ? (
                <View style={styles.loadingRow}>
                  <ActivityIndicator size="small" color={themeColors.primary} />
                  <Text style={{ fontSize: 12, color: isDark ? '#A7C4B5' : '#64746A' }}>
                    Memuat daftar kota/kabupaten...
                  </Text>
                </View>
              ) : (
                <Input
                  placeholder={selectedProvince ? 'Ketik kota/kabupaten' : 'Pilih provinsi dulu atau ketik manual'}
                  value={manualCity}
                  onChangeText={(val) => {
                    setManualCityDraft(val);
                    setSelectedCityDraft(null);
                  }}
                  leftIcon={<MapPin size={16} color={isDark ? themeColors.mint : themeColors.primary} />}
                  required
                />
              )}
            </View>

            <Input
              label="Kecamatan"
              placeholder="Contoh: Kec. Coblong"
              value={district}
              onChangeText={setDistrictDraft}
              required
            />

            <Input
              label="Alamat Lengkap (Jalan / No. Gudang / RT-RW)"
              placeholder="Contoh: Jl. Raya Pertanian No. 12, Desa Makmur"
              value={street}
              onChangeText={setStreetDraft}
              multiline
              required
            />

            <Input
              label="Kode Pos (Opsional)"
              placeholder="5 digit kode pos"
              value={postalCode}
              onChangeText={(val) => setPostalCodeDraft(val.replace(/\D/g, '').slice(0, 5))}
              keyboardType="number-pad"
            />

            {previewAddress ? (
              <View
                style={[
                  styles.previewBox,
                  {
                    backgroundColor: isDark ? 'rgba(11, 32, 20, 0.65)' : '#F5FBF7',
                    borderColor: isDark ? 'rgba(209, 245, 232, 0.16)' : '#D7EAE0',
                  },
                ]}
              >
                <Text style={[styles.previewLabel, { color: isDark ? '#8BA899' : '#64746A' }]}>
                  Pratinjau Alamat Pengiriman:
                </Text>
                <Text style={[styles.previewValue, { color: isDark ? '#FFFFFF' : '#183326' }]}>
                  {previewAddress}
                </Text>
              </View>
            ) : null}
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
              Simpan Alamat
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
    maxWidth: 480,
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
  sectionBlock: {
    gap: 8,
  },
  sectionLabel: {
    fontSize: 12.5,
    fontFamily: typography.fontFamily.semibold,
  },
  chipWrap: {
    flexDirection: 'row',
    flexWrap: 'wrap',
    gap: 6,
  },
  regionChip: {
    paddingHorizontal: 10,
    paddingVertical: 6,
    borderRadius: 999,
    borderWidth: 1,
  },
  regionChipText: {
    fontSize: 11.5,
    fontFamily: typography.fontFamily.semibold,
  },
  loadingRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 8,
    paddingVertical: 6,
  },
  noticeBox: {
    padding: 10,
    borderRadius: 12,
    borderWidth: 1,
  },
  noticeText: {
    fontSize: 11.5,
    fontFamily: typography.fontFamily.regular,
  },
  previewBox: {
    padding: 12,
    borderRadius: 14,
    borderWidth: 1,
    gap: 4,
  },
  previewLabel: {
    fontSize: 11,
    fontFamily: typography.fontFamily.semibold,
  },
  previewValue: {
    fontSize: 12.5,
    lineHeight: 18,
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
