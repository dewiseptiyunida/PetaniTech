import { Platform } from 'react-native';

/**
 * Resolves buyer or seller avatar URL to a full URI for React Native Image component.
 * If URL is relative (e.g. /api/v1/assets/..., /assets/..., or filename), it prepends the backend origin.
 */
export function resolveAvatarUrl(url?: string): string | undefined {
  if (!url || typeof url !== 'string' || !url.trim()) {
    return undefined;
  }
  const clean = url.trim();

  if (
    clean.startsWith('http://') ||
    clean.startsWith('https://') ||
    clean.startsWith('data:') ||
    clean.startsWith('blob:') ||
    clean.startsWith('file://') ||
    clean.startsWith('content://')
  ) {
    return clean;
  }

  let baseUrl = process.env.EXPO_PUBLIC_API_URL || 'http://localhost:8080/api/v1';
  if (
    Platform.OS === 'web' &&
    typeof window !== 'undefined' &&
    window.location?.hostname &&
    (baseUrl.includes('localhost') || baseUrl.includes('127.0.0.1'))
  ) {
    baseUrl = baseUrl.replace(/^(https?:\/\/)([^/:?#]+)(.*)/i, `$1${window.location.hostname}$3`);
  }
  if (Platform.OS === 'android' && baseUrl.includes('localhost')) {
    baseUrl = baseUrl.replace('localhost', '10.0.2.2');
  }
  const origin = baseUrl.replace(/\/api\/v1\/?$/, '');

  let path = clean.startsWith('/') ? clean : `/${clean}`;
  if (path.startsWith('/uploads/')) {
    path = `/assets/${path.slice('/uploads/'.length)}`;
  } else if (!path.startsWith('/assets/') && !path.startsWith('/api/')) {
    path = `/assets${path}`;
  }
  return `${origin}${path}`;
}
