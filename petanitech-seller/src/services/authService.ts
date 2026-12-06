import { Platform } from 'react-native';
import { UserProfile } from '@/types';
import { axiosInstance } from '@/services/api/client';
import { storage } from '@/services/storage';

const STORAGE_KEY_USER = 'petani_tech_user';
const STORAGE_KEY_TOKEN = 'petani_tech_token';

export interface RegisterSellerData {
  name: string;
  email: string;
  phone: string;
  storeName: string;
  storeAddress: string;
  password?: string;
}

class AuthService {
  async getCaptcha(): Promise<{ id: string; question: string; url: string }> {
    const response = await axiosInstance.get<{ id: string; question: string; url: string }>('/auth/captcha');
    return { ...response.data, url: new URL(response.data.url, axiosInstance.defaults.baseURL).toString() };
  }

  async login(identifier: string, pass: string, captchaId: string, captchaAnswer: string): Promise<UserProfile> {
    const response = await axiosInstance.post<{ token: string; user: UserProfile }>(
      '/auth/seller/login',
      { identifier, password: pass, captcha_id: captchaId, captcha_answer: captchaAnswer }
    );
    await storage.setItem(STORAGE_KEY_TOKEN, response.data.token);
    await storage.setItem(STORAGE_KEY_USER, JSON.stringify(response.data.user));
    return response.data.user;
  }

  async register(data: RegisterSellerData): Promise<UserProfile> {
    const response = await axiosInstance.post<{ token: string; user: UserProfile }>(
      '/auth/seller/register',
      data
    );
    await storage.setItem(STORAGE_KEY_TOKEN, response.data.token);
    await storage.setItem(STORAGE_KEY_USER, JSON.stringify(response.data.user));
    return response.data.user;
  }

  async getCurrentUser(): Promise<UserProfile> {
    const response = await axiosInstance.get<UserProfile>('/auth/seller/me');
    await storage.setItem(STORAGE_KEY_USER, JSON.stringify(response.data));
    return response.data;
  }

  async uploadAvatar(uri: string, fileName?: string): Promise<string> {
    const formData = new FormData();
    const safeName = fileName && fileName.trim() ? fileName.trim() : `seller_avatar_${Date.now()}.jpg`;

    if (Platform.OS === 'web' || uri.startsWith('blob:') || uri.startsWith('data:')) {
      const res = await fetch(uri);
      const blob = await res.blob();
      formData.append('file', blob, safeName);
    } else {
      const ext = safeName.split('.').pop()?.toLowerCase() || 'jpg';
      const mimeType = ext === 'png' ? 'image/png' : ext === 'webp' ? 'image/webp' : 'image/jpeg';
      formData.append('file', {
        uri,
        name: safeName,
        type: mimeType,
      } as unknown as Blob);
    }

    const response = await axiosInstance.post('/upload', formData, {
      headers: { 'Content-Type': 'multipart/form-data' },
    });

    const data = response.data?.data || response.data;
    const uploaded = data?.filename || data?.url;
    if (!uploaded || typeof uploaded !== 'string') {
      throw new Error('Server tidak mengembalikan URL foto yang valid');
    }
    return uploaded;
  }

  async updateProfile(updates: Partial<UserProfile>): Promise<UserProfile> {
    const response = await axiosInstance.patch<UserProfile>('/auth/seller/profile', updates);
    await storage.setItem(STORAGE_KEY_USER, JSON.stringify(response.data));
    return response.data;
  }

  async logout(): Promise<void> {
    await storage.removeItem(STORAGE_KEY_TOKEN);
    await storage.removeItem(STORAGE_KEY_USER);
  }

  async isAuthenticated(): Promise<boolean> {
    return !!(await storage.getItem(STORAGE_KEY_TOKEN));
  }
}

export const authService = new AuthService();
export default authService;
