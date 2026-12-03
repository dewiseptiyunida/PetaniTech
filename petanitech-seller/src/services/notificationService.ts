import { axiosInstance } from '@/services/api/client';

export interface SellerNotification {
  id: string;
  type: 'order' | 'chat' | 'stock' | 'review' | 'info' | string;
  title: string;
  message: string;
  isRead: boolean;
  createdAt: string;
  refId?: string;
  extra?: Record<string, any>;
}

class NotificationService {
  async getNotifications(): Promise<{ data: SellerNotification[]; unreadCount: number }> {
    const res = await axiosInstance.get<{
      data?: SellerNotification[];
      unreadCount?: number;
    }>('/seller/notifications');
    const data = Array.isArray(res.data?.data) ? res.data.data : [];
    const unreadCount = Number(
      res.data?.unreadCount ?? data.filter((n) => !n.isRead).length
    );
    return { data, unreadCount };
  }

  async markRead(id: string): Promise<void> {
    await axiosInstance.put(`/seller/notifications/${encodeURIComponent(id)}/read`);
  }

  async markAllRead(ids: string[]): Promise<void> {
    await axiosInstance.put('/seller/notifications/read-all', { ids });
  }
}

export const notificationService = new NotificationService();
export default notificationService;
