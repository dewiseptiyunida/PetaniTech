import { ChatMessage, ChatRoom, SendMessagePayload } from '@/types/chat';
import { axiosInstance } from '@/services/api/client';

class ChatService {
  private sanitizeRooms(rooms: ChatRoom[]): ChatRoom[] {
    return rooms.map((r) => ({
      ...r,
      buyerAvatar: r.buyerAvatar || '',
    }));
  }

  async getRooms(params?: { search?: string; storeName?: string }): Promise<ChatRoom[]> {
    try {
      const response = await axiosInstance.get('/seller/chats', { params });
      const raw = response.data;
      const list = Array.isArray(raw)
        ? raw
        : Array.isArray(raw?.data)
        ? raw.data
        : null;
      if (list !== null) {
        return this.sanitizeRooms(list);
      }
    } catch (err) {
      console.warn('API getRooms error:', err);
    }
    return [];
  }

  async getRoomById(id: string): Promise<ChatRoom | undefined> {
    try {
      const response = await axiosInstance.get(`/chats/${id}`);
      const data = response.data?.data || response.data;
      if (data && data.id) return data;
    } catch (err) {
      console.warn(`API getRoomById(${id}) error:`, err);
    }
    return undefined;
  }

  async getMessages(roomId: string): Promise<ChatMessage[]> {
    try {
      const response = await axiosInstance.get(`/chats/${roomId}/messages`);
      const raw = response.data;
      const list = Array.isArray(raw)
        ? raw
        : Array.isArray(raw?.data)
        ? raw.data
        : null;
      if (list !== null) {
        return list;
      }
    } catch (err) {
      console.warn(`API getMessages(${roomId}) error:`, err);
    }
    return [];
  }

  async sendMessage(payload: SendMessagePayload): Promise<ChatMessage> {
    const response = await axiosInstance.post('/chats/messages', payload);
    const raw = response.data;
    const resData =
      raw?.message && typeof raw.message === 'object'
        ? raw.message
        : raw?.data && typeof raw.data === 'object'
        ? raw.data
        : raw;
    if (!resData || !resData.id) {
      throw new Error('Gagal mengirim pesan ke server');
    }
    return resData;
  }

  async markAsRead(roomId: string, role = 'seller'): Promise<void> {
    try {
      await axiosInstance.put(`/chats/${roomId}/read?reader=${role}`);
    } catch (err) {
      console.warn(`API markAsRead(${roomId}) error:`, err);
    }
  }
}

export const chatService = new ChatService();
export default chatService;
