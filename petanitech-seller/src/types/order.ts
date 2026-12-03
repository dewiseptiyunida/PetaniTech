export type OrderStatus =
  | 'Menunggu Pembayaran'
  | 'Diproses'
  | 'Dikirim'
  | 'Selesai'
  | 'Dibatalkan';

export interface OrderItem {
  productId: string;
  productName: string;
  category: string;
  quantity: number;
  unitPrice: number;
  subtotal: number;
  productImage: string;
  unit: string;
}

export interface Order {
  id: string; // e.g., #PT20261001
  orderNumber: string;
  sellerId?: string;
  storeName?: string;
  buyerName: string;
  buyerPhone: string;
  buyerAvatar?: string;
  buyerAddress: string;
  status: OrderStatus;
  items: OrderItem[];
  totalAmount: number;
  discountAmount?: number;
  promoCode?: string;
  shippingFee: number;
  courier: string;
  shippingService?: string;
  destinationCityId?: string;
  trackingNumber?: string;
  createdAt: string;
  dateCreated?: string;
  paymentMethod: string;
  paymentStatus?: string;
  paymentVaNumber?: string;
  paymentQrUrl?: string;
  paymentBillKey?: string;
  paymentBillerCode?: string;
  note?: string;
}

export type OrderFilterTab = 'all' | 'unpaid' | 'processing' | 'shipped' | 'completed' | 'cancelled';
