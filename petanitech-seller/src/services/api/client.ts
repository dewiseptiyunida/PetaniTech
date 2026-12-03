import axios, { AxiosError, AxiosInstance } from 'axios';
import { Platform } from 'react-native';
import { storage } from '@/services/storage';

const getBaseUrl = () => {
  let url = process.env.EXPO_PUBLIC_API_URL || 'http://localhost:8080/api/v1';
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
