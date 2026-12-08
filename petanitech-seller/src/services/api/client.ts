import axios, { AxiosError, AxiosInstance } from 'axios';
import { Platform } from 'react-native';
import { storage } from '@/services/storage';

const isPrivateOrLocalHost = (host: string): boolean => {
  return (
    host === 'localhost' ||
    host === '127.0.0.1' ||
    host === '10.0.2.2' ||
    /^10\.\d+\.\d+\.\d+$/.test(host) ||
    /^192\.168\.\d+\.\d+$/.test(host) ||
    /^172\.(1[6-9]|2\d|3[0-1])\.\d+\.\d+$/.test(host)
  );
};

const replaceUrlHost = (rawUrl: string, nextHost: string): string => {
  return rawUrl.replace(/^(https?:\/\/)([^/:?#]+)(.*)/i, `$1${nextHost}$3`);
};

const getBaseUrl = () => {
  let url = process.env.EXPO_PUBLIC_API_URL || 'http://localhost:8080/api/v1';

  const hostMatch = url.match(/^https?:\/\/([^/:?#]+)/i);
  const configuredHost = hostMatch?.[1];

  // On Web (browser), align local/LAN API host with the page host so localhost:8081
  // reaches localhost:8080 even when the laptop switches Wi-Fi subnets.
  if (
    Platform.OS === 'web' &&
    typeof window !== 'undefined' &&
    window.location?.hostname &&
    (!configuredHost || isPrivateOrLocalHost(configuredHost))
  ) {
    return replaceUrlHost(url, window.location.hostname);
  }

  // On Expo Go / native dev builds, infer the active Metro host IP when available
  // so LAN IP changes do not leave native clients hitting a stale .env address.
  if (Platform.OS !== 'web' && (!configuredHost || isPrivateOrLocalHost(configuredHost))) {
    try {
      const rn = require('react-native') as { NativeModules?: { SourceCode?: { scriptURL?: string } } };
      const scriptUrl = rn?.NativeModules?.SourceCode?.scriptURL;
      const scriptHost = scriptUrl?.match(/^https?:\/\/([^/:?#]+)/i)?.[1];
      if (scriptHost && isPrivateOrLocalHost(scriptHost) && scriptHost !== 'localhost' && scriptHost !== '127.0.0.1') {
        return replaceUrlHost(url, scriptHost);
      }
    } catch {
      // Fall back cleanly to env URL below
    }
  }

  if (Platform.OS === 'android' && url.includes('localhost')) {
    url = url.replace('localhost', '10.0.2.2');
  }
  return url;
};

const API_BASE_URL = getBaseUrl();
const API_TIMEOUT = Number(process.env.EXPO_PUBLIC_API_TIMEOUT) || 10000;

const axiosInstance: AxiosInstance = axios.create({
  baseURL: API_BASE_URL,
  timeout: API_TIMEOUT,
  headers: {
    'Content-Type': 'application/json',
    Accept: 'application/json',
  },
});

axiosInstance.interceptors.request.use(
  async (config) => {
    const token = await storage.getItem('petani_tech_token');
    if (token) {
      config.headers.Authorization = `Bearer ${token}`;
    }
    return config;
  },
  (error) => Promise.reject(error)
);

let unauthorizedHandler: (() => void) | null = null;

export const setUnauthorizedHandler = (handler: (() => void) | null) => {
  unauthorizedHandler = handler;
};

axiosInstance.interceptors.response.use(
  (response) => response,
  async (error: AxiosError<{ message?: string; error?: string }>) => {
    const reqUrl = error.config?.url || '';
    const isAuthAttempt = reqUrl.includes('/login') || reqUrl.includes('/register');
    if (error.response?.status === 401 && !isAuthAttempt) {
      await storage.removeItem('petani_tech_token');
      await storage.removeItem('petani_tech_user');
      unauthorizedHandler?.();
    }
    const message =
      error.response?.data?.message ||
      error.response?.data?.error ||
      error.message ||
      'Terjadi kesalahan jaringan. Periksa koneksi internet Anda.';
    return Promise.reject(new Error(message));
  }
);

export { axiosInstance };

export interface ApiResponse<T> {
  success: boolean;
  data: T;
  message?: string;
  pagination?: {
    currentPage: number;
    totalPages: number;
    totalItems: number;
  };
}

export const API_BASE_URL_EXPORT = API_BASE_URL;
