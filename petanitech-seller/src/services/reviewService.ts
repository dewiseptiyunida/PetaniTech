import { axiosInstance } from '@/services/api/client';

export interface ProductReviewItem {
  id: string;
  orderId: string;
  productId?: string;
  productName: string;
  variant?: string;
  userId?: string;
  userName: string;
  userAvatar?: string;
  rating: number;
  courierRating?: number;
  comment: string;
  photoPaths?: string[];
  createdAt: string;
}

class ReviewService {
  async getSellerReviews(params?: {
    sellerId?: string;
    storeName?: string;
  }): Promise<ProductReviewItem[]> {
    const res = await axiosInstance.get<{ data?: ProductReviewItem[] }>('/reviews', {
      params: {
        ...(params?.sellerId ? { seller_id: params.sellerId } : {}),
        ...(params?.storeName ? { store_name: params.storeName } : {}),
      },
    });
    return Array.isArray(res.data?.data) ? res.data.data : [];
  }
}

export const reviewService = new ReviewService();
export default reviewService;
