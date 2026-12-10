import { create } from 'zustand';
import {
  notificationService,
  SellerNotification,
} from '@/services/notificationService';

interface NotificationState {
  notifications: SellerNotification[];
  unreadCount: number;
  isLoading: boolean;
  fetchNotifications: () => Promise<void>;
  markAsRead: (id: string) => Promise<void>;
  markAllAsRead: () => Promise<void>;
  reset: () => void;
}

export const useNotificationStore = create<NotificationState>((set, get) => ({
  notifications: [],
  unreadCount: 0,
  isLoading: false,

  fetchNotifications: async () => {
    set({ isLoading: true });
    try {
      const { data, unreadCount } = await notificationService.getNotifications();
      set({ notifications: data, unreadCount, isLoading: false });
    } catch {
      set({ isLoading: false });
    }
  },

  markAsRead: async (id) => {
    const prev = get().notifications;
    const updated = prev.map((n) => (n.id === id ? { ...n, isRead: true } : n));
    set({
      notifications: updated,
      unreadCount: updated.filter((n) => !n.isRead).length,
    });
    try {
      await notificationService.markRead(id);
    } catch {
      // ignore offline error
    }
  },

  markAllAsRead: async () => {
    const prev = get().notifications;
    const ids = prev.filter((n) => !n.isRead).map((n) => n.id);
    const updated = prev.map((n) => ({ ...n, isRead: true }));
    set({ notifications: updated, unreadCount: 0 });
    if (ids.length === 0) return;
    try {
      await notificationService.markAllRead(ids);
    } catch {
      // ignore offline error
    }
  },

  reset: () => {
    set({
      notifications: [],
      unreadCount: 0,
      isLoading: false,
    });
  },
}));
