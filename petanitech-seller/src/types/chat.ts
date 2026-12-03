export interface ChatMessage {
  id: string;
  roomId: string;
  senderType: 'buyer' | 'seller';
  senderName: string;
  message: string;
  productName?: string;
  isRead: boolean;
  createdAt: string;
}

export interface ChatRoom {
  id: string;
  storeName: string;
  storeId?: string;
  storeAvatar?: string;
  buyerName: string;
  buyerId?: string;
  buyerAvatar?: string;
  lastMessage: string;
  lastMessageAt: string;
  buyerUnread: number;
  sellerUnread: number;
  createdAt: string;
  updatedAt?: string;
}

export interface SendMessagePayload {
  roomId?: string;
  storeName?: string;
  storeId?: string;
  buyerName?: string;
  buyerId?: string;
  buyerAvatar?: string;
  senderType: 'buyer' | 'seller';
  senderName: string;
  message: string;
  productName?: string;
}
