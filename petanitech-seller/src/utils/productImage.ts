import { ImageSourcePropType, Platform } from 'react-native';
import { assets } from '@/assets';

function resolveBackendAssetUri(path: string): string {
  const clean = path.trim();
  if (
    clean.startsWith('http://') ||
    clean.startsWith('https://') ||
    clean.startsWith('file://') ||
    clean.startsWith('content://') ||
    clean.startsWith('data:') ||
    clean.startsWith('blob:')
  ) {
    return clean;
  }

  let baseUrl = process.env.EXPO_PUBLIC_API_URL || 'http://localhost:8080/api/v1';
  if (Platform.OS === 'android' && baseUrl.includes('localhost')) {
    baseUrl = baseUrl.replace('localhost', '10.0.2.2');
  }
  const origin = baseUrl.replace(/\/api\/v1\/?$/, '');

  let rel = clean.startsWith('/') ? clean : `/${clean}`;
  if (rel.startsWith('/uploads/')) {
    rel = `/assets/${rel.slice('/uploads/'.length)}`;
  } else if (!rel.startsWith('/assets/') && !rel.startsWith('/api/')) {
    rel = `/assets${rel}`;
  }
  return `${origin}${rel}`;
}

export function resolveProductImage(image?: string, name?: string): ImageSourcePropType {
  const imgTrim = (image || '').trim();
  const imgLower = imgTrim.toLowerCase();

  // Prioritaskan URL upload / file lokal / link HTTP asli
  if (
    imgTrim &&
    !imgLower.startsWith('asset:') &&
    (imgLower.startsWith('http://') ||
      imgLower.startsWith('https://') ||
      imgLower.startsWith('file://') ||
      imgLower.startsWith('content://') ||
      imgLower.startsWith('data:') ||
      imgLower.startsWith('blob:') ||
      imgLower.startsWith('uploads/') ||
      imgLower.startsWith('/uploads/') ||
      imgLower.startsWith('/assets/') ||
      imgLower.startsWith('/api/v1/assets/'))
  ) {
    return { uri: resolveBackendAssetUri(imgTrim) };
  }

  // Dukungan aset lokal hanya untuk data produk lama yang memakai key asset:*
  if (imgLower.startsWith('asset:')) {
    const key = imgLower;
    if (key.includes('bionava')) return assets.products.bionava;
    if (key.includes('cangkul2')) return assets.products.cangkul2;
    if (key.includes('cangkul')) return assets.products.cangkul;
    if (key.includes('grao') || key.includes('verde')) return assets.products.graoVerde;
    if (key.includes('pintinhos')) return assets.products.pintinhos;
    if (key.includes('prosil')) return assets.products.prosil;
    if (key.includes('npk')) return assets.products.pupukNpk;
    if (key.includes('skop')) return assets.products.skop;
    if (key.includes('sprayer')) return assets.products.sprayer;
  }

  const nameLower = (name || '').toLowerCase();
  if (!imgTrim) {
    return assets.logo;
  }

  if (nameLower.includes('bionava')) return assets.products.bionava;
  return { uri: resolveBackendAssetUri(imgTrim) };
}
