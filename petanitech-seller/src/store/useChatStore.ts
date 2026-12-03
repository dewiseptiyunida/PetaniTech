import { create } from 'zustand';
import { ChatMessage, ChatRoom } from '@/types/chat';
import { chatService } from '@/services/chatService';
import { authService } from '@/services/authService';

interface ChatState {
  rooms: ChatRoom[];
  activeRoom: ChatRoom | null;
  messages: Record<string, ChatMessage[]>;
  isLoading: boolean;
  isSending: boolean;
  error: string | null;
  unreadTotal: number;

  fetchRooms: (search?: string) => Promise<void>;
  selectRoom: (room: ChatRoom | null) => void;
  openRoomWithBuyer: (buyerName: string, storeName?: string) => Promise<ChatRoom>;
  fetchMessages: (roomId: string) => Promise<void>;
  sendMessage: (payload: {
    roomId?: string;
    buyerName?: string;
    message: string;
    productName?: string;
  }) => Promise<ChatMessage | null>;
  markAsRead: (roomId: string) => Promise<void>;
}

export const useChatStore = create<ChatState>((set, get) => ({
  rooms: [],
  activeRoom: null,
  messages: {},
  isLoading: false,
  isSending: false,
  error: null,
  unreadTotal: 0,

  fetchRooms: async (search?: string) => {
    set({ isLoading: true, error: null });
    try {
      const data = await chatService.getRooms({ search });
      const unreadTotal = data.reduce((acc, r) => acc + (r.sellerUnread || 0), 0);
      set({ rooms: data, unreadTotal, isLoading: false });
    } catch (err: unknown) {
      set({
        isLoading: false,
        error: err instanceof Error ? err.message : 'Gagal memuat pesan',
      });
    }
  },

  selectRoom: (room) => {
    set({ activeRoom: room });
    if (room) {
      get().fetchMessages(room.id);
      get().markAsRead(room.id);
    }
  },

  openRoomWithBuyer: async (buyerName: string, storeName?: string) => {
    const { rooms } = get();
    let room = rooms.find(
      (r) => r.buyerName.toLowerCase().trim() === buyerName.toLowerCase().trim()
    );

    if (!room) {
      const currentUser = await authService.getCurrentUser().catch(() => null);
      const sName = storeName || currentUser?.storeName || 'Toko Penjual';
      const sId = currentUser?.storeId || '';
      const nowIso = new Date().toISOString();

      room = {
        id: '',
        storeName: sName,
        storeId: sId,
        buyerName,
        lastMessage: '',
        lastMessageAt: nowIso,
        buyerUnread: 0,
        sellerUnread: 0,
        createdAt: nowIso,
      };
    }

    set({ activeRoom: room });
    if (room.id) {
      get().fetchMessages(room.id);
    }
    return room;
  },

  fetchMessages: async (roomId: string) => {
    try {
      const list = await chatService.getMessages(roomId);
      set((state) => ({
        messages: {
          ...state.messages,
          [roomId]: list,
        },
      }));
    } catch {
      // Keep existing cached messages
    }
  },

  sendMessage: async ({ roomId, buyerName, message, productName }) => {
    if (!message.trim()) return null;

    set({ isSending: true });
    try {
      const currentUser = await authService.getCurrentUser().catch(() => null);
      const active = get().activeRoom;

      const targetRoomId = roomId || active?.id;
      const targetStoreName = active?.storeName || currentUser?.storeName || 'Toko Tani Makmur Fahda';
      const targetStoreId = active?.storeId || currentUser?.storeId || 'usr-seller-fahda';
      const targetBuyerName = buyerName || active?.buyerName || 'Pembeli';

      const sent = await chatService.sendMessage({
        roomId: targetRoomId,
        storeName: targetStoreName,
        storeId: targetStoreId,
        buyerName: targetBuyerName,
        buyerAvatar: active?.buyerAvatar,
        senderType: 'seller',
        senderName: currentUser?.name || 'Penjual',
        message: message.trim(),
        productName,
      });

      // Optimistic update messages map
      const rid = sent.roomId || targetRoomId;
      if (rid) {
        set((state) => {
          const currentList = state.messages[rid] || (targetRoomId ? state.messages[targetRoomId] : []) || [];
          const updatedList = currentList.some((m) => m.id === sent.id)
            ? currentList
            : [...currentList, sent];
          const updatedMessages: Record<string, ChatMessage[]> = {
            ...state.messages,
            [rid]: updatedList,
          };
          if (targetRoomId && targetRoomId !== rid) {
            updatedMessages[targetRoomId] = updatedList;
          }
          return {
            messages: updatedMessages,
            activeRoom: state.activeRoom ? { ...state.activeRoom, id: rid } : state.activeRoom,
          };
        });
      }

      // Refresh rooms list in background
      void get().fetchRooms();

      return sent;
    } catch (err: unknown) {
      set({
        error: err instanceof Error ? err.message : 'Gagal mengirim pesan',
      });
      return null;
    } finally {
      set({ isSending: false });
    }
  },

  markAsRead: async (roomId: string) => {
    try {
      await chatService.markAsRead(roomId, 'seller');
      set((state) => {
        const updatedRooms = state.rooms.map((r) =>
          r.id === roomId ? { ...r, sellerUnread: 0 } : r
        );
        const unreadTotal = updatedRooms.reduce(
          (acc, r) => acc + (r.sellerUnread || 0),
          0
        );
        return { rooms: updatedRooms, unreadTotal };
      });
    } catch {
      // Ignore
    }
  },
}));
