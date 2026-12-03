export type PromotionType = 'Diskon Produk' | 'Voucher' | 'Campaign';

export type PromotionStatus = 'Aktif' | 'Akan Datang' | 'Berakhir' | 'Nonaktif';

export interface Promotion {
  id: string;
  sellerId?: string;
  storeName?: string;
  code: string;
  name: string;
  type: PromotionType;
  discountType: 'percentage' | 'fixed';
  discountValue: number;
  maxDiscount?: number;
  minPurchase?: number;
  startDate: string;
  endDate: string;
  status: PromotionStatus;
  targetCategory?: string;
  usedCount: number;
  totalQuota: number;
}
