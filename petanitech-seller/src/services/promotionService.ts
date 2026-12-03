import { Promotion } from '@/types';
import { axiosInstance } from '@/services/api/client';

export interface CreatePromotionPayload {
  code?: string;
  name: string;
  type: Promotion['type'];
  discountType: 'percentage' | 'fixed';
  discountValue: number;
  maxDiscount?: number;
  minPurchase?: number;
  startDate?: string;
  endDate?: string;
  status?: Promotion['status'];
  targetCategory?: string;
  totalQuota: number;
}

class PromotionService {
  async getPromotions(): Promise<Promotion[]> {
    const res = await axiosInstance.get<{ data?: Promotion[] }>('/seller/promotions');
    return Array.isArray(res.data?.data) ? res.data.data : [];
  }

  async createPromotion(promo: CreatePromotionPayload): Promise<Promotion> {
    const res = await axiosInstance.post<{ data?: Promotion }>('/seller/promotions', promo);
    if (!res.data?.data) {
      throw new Error('Server tidak mengembalikan data promosi');
    }
    return res.data.data;
  }

  async updatePromotion(id: string, updates: Partial<CreatePromotionPayload>): Promise<Promotion> {
    const res = await axiosInstance.put<{ data?: Promotion }>(`/seller/promotions/${encodeURIComponent(id)}`, updates);
    if (!res.data?.data) {
      throw new Error('Gagal memperbarui promosi');
    }
    return res.data.data;
  }

  async deletePromotion(id: string): Promise<void> {
    await axiosInstance.delete(`/seller/promotions/${encodeURIComponent(id)}`);
  }
}

export const promotionService = new PromotionService();
export default promotionService;
