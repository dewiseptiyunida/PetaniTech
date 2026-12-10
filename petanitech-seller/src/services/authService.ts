import { Platform } from 'react-native';
import { UserProfile } from '@/types';
import { axiosInstance } from '@/services/api/client';
import { storage } from '@/services/storage';

const STORAGE_KEY_USER = 'petani_tech_user';
const STORAGE_KEY_TOKEN = 'petani_tech_token';

export interface SelectedImageFile {
  uri: string;
  fileName?: string;
}

export interface RegisterSellerData {
  name: string;
  email: string;
  phone: string;
  storeName: string;
  storeAddress: string;
  originCityId?: string;
  password?: string;
  ktpNumber: string;
  npwpNumber: string;
  ktpFile?: SelectedImageFile;
  npwpFile?: SelectedImageFile;
  ktpImage?: string;
  npwpImage?: string;
  bankName?: string;
  accountNumber?: string;
  accountHolder?: string;
}

async function appendImageToFormData(
  formData: FormData,
  fieldName: string,
  uri: string,
  fileName?: string,
  fallbackPrefix = 'upload'
): Promise<void> {
  const safeName =
    fileName && fileName.trim() ? fileName.trim() : `${fallbackPrefix}_${Date.now()}.jpg`;

  if (Platform.OS === 'web' || uri.startsWith('blob:') || uri.startsWith('data:')) {
    const res = await fetch(uri);
    const blob = await res.blob();
    formData.append(fieldName, blob, safeName);
  } else {
    const ext = safeName.split('.').pop()?.toLowerCase() || 'jpg';
    const mimeType =
      ext === 'png' ? 'image/png' : ext === 'webp' ? 'image/webp' : 'image/jpeg';
    formData.append(fieldName, {
      uri,
      name: safeName,
      type: mimeType,
    } as unknown as Blob);
  }
}

class AuthService {
  async login(identifier: string, pass: string): Promise<UserProfile> {
    const response = await axiosInstance.post<{ token: string; user: UserProfile }>(
      '/auth/seller/login',
      { identifier, password: pass }
    );
    await storage.setItem(STORAGE_KEY_TOKEN, response.data.token);
    await storage.setItem(STORAGE_KEY_USER, JSON.stringify(response.data.user));
    return response.data.user;
  }

  async register(data: RegisterSellerData): Promise<UserProfile> {
    let response;
    if (data.ktpFile || data.npwpFile) {
      const formData = new FormData();
      formData.append('name', data.name);
      formData.append('email', data.email);
      formData.append('phone', data.phone);
      formData.append('storeName', data.storeName);
      formData.append('storeAddress', data.storeAddress);
      if (data.originCityId) formData.append('originCityId', data.originCityId);
      if (data.password) formData.append('password', data.password);
      formData.append('ktpNumber', data.ktpNumber);
      formData.append('npwpNumber', data.npwpNumber);
      if (data.ktpImage) formData.append('ktpImage', data.ktpImage);
      if (data.npwpImage) formData.append('npwpImage', data.npwpImage);
      if (data.bankName) formData.append('bankName', data.bankName);
      if (data.accountNumber) formData.append('accountNumber', data.accountNumber);
      if (data.accountHolder) formData.append('accountHolder', data.accountHolder);

      if (data.ktpFile) {
        await appendImageToFormData(
          formData,
          'ktpFile',
          data.ktpFile.uri,
          data.ktpFile.fileName,
          'ktp'
        );
      }
      if (data.npwpFile) {
        await appendImageToFormData(
          formData,
          'npwpFile',
          data.npwpFile.uri,
          data.npwpFile.fileName,
          'npwp'
        );
      }

      response = await axiosInstance.post<{ token: string; user: UserProfile }>(
        '/auth/seller/register',
        formData,
        {
          headers: { 'Content-Type': 'multipart/form-data' },
          timeout: 30000,
        }
      );
    } else {
      response = await axiosInstance.post<{ token: string; user: UserProfile }>(
        '/auth/seller/register',
        data
      );
    }
    await storage.setItem(STORAGE_KEY_TOKEN, response.data.token);
    await storage.setItem(STORAGE_KEY_USER, JSON.stringify(response.data.user));
    return response.data.user;
  }

  async getCurrentUser(): Promise<UserProfile> {
    const response = await axiosInstance.get<UserProfile>('/auth/seller/me');
    await storage.setItem(STORAGE_KEY_USER, JSON.stringify(response.data));
    return response.data;
  }

  async uploadImageFile(
    uri: string,
    fileName?: string,
    prefix = 'seller_upload'
  ): Promise<string> {
    const formData = new FormData();
    await appendImageToFormData(formData, 'file', uri, fileName, prefix);

    const response = await axiosInstance.post('/upload', formData, {
      headers: { 'Content-Type': 'multipart/form-data' },
      timeout: 20000,
    });

    const data = response.data?.data || response.data;
    const uploaded = data?.filename || data?.url;
    if (!uploaded || typeof uploaded !== 'string') {
      throw new Error('Server tidak mengembalikan URL foto yang valid');
    }
    return uploaded;
  }

  async uploadAvatar(uri: string, fileName?: string): Promise<string> {
    return this.uploadImageFile(uri, fileName, 'seller_avatar');
  }

  async uploadDocument(uri: string, fileName?: string, prefix = 'doc'): Promise<string> {
    return this.uploadImageFile(uri, fileName, prefix);
  }

  async updateProfile(updates: Partial<UserProfile>): Promise<UserProfile> {
    const response = await axiosInstance.patch<UserProfile>('/auth/seller/profile', updates);
    await storage.setItem(STORAGE_KEY_USER, JSON.stringify(response.data));
    return response.data;
  }

  async logout(): Promise<void> {
    await storage.removeItem(STORAGE_KEY_TOKEN);
    await storage.removeItem(STORAGE_KEY_USER);
    await storage.removeItem('petani_tech_invoices');
    await storage.removeItem('petani_tech_inventory_movements_v2');
  }

  async isAuthenticated(): Promise<boolean> {
    return !!(await storage.getItem(STORAGE_KEY_TOKEN));
  }
}

export const authService = new AuthService();
export default authService;
