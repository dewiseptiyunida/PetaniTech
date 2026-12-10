import { Order, OrderStatus } from '@/types';
import { axiosInstance } from '@/services/api/client';

export interface MidtransSyncResult {
  order?: Order;
  orderStatus: string;
  paymentStatus: string;
  transactionStatus: string;
  message: string;
  sync: boolean;
}

function normalizeOrderItem(raw: any): Order['items'][number] {
  const quantity = Number(raw?.quantity ?? 1) || 1;
  const unitPrice = Number(raw?.unitPrice ?? raw?.unit_price ?? raw?.price ?? 0) || 0;
  const rawSub = Number(raw?.subtotal ?? 0) || 0;
  return {
    productId: String(raw?.productId ?? raw?.product_id ?? ''),
    productName: String(raw?.productName ?? raw?.product_name ?? 'Produk'),
    category: String(raw?.category ?? ''),
    quantity,
    unitPrice,
    subtotal: rawSub > 0 ? rawSub : unitPrice * quantity,
    productImage: String(raw?.productImage ?? raw?.product_image ?? raw?.image ?? ''),
    unit: String(raw?.unit ?? 'Pcs') || 'Pcs',
  };
}

export function normalizeOrder(raw: any): Order {
  const items = Array.isArray(raw?.items) ? raw.items.map(normalizeOrderItem) : [];
  const shippingFee = Number(raw?.shippingFee ?? raw?.shipping_cost ?? raw?.shippingCost ?? 0) || 0;
  const shippingService = raw?.shippingService ?? raw?.shipping_service ?? '';
  const destinationCityId = raw?.destinationCityId ?? raw?.destination_city_id ?? '';
  const courierRaw = String(raw?.courier ?? '').trim();

  return {
    id: String(raw?.id ?? raw?.orderNumber ?? ''),
    orderNumber: String(raw?.orderNumber ?? raw?.order_number ?? raw?.id ?? ''),
    sellerId: raw?.sellerId ?? raw?.seller_id,
    storeName: raw?.storeName ?? raw?.store_name,
    buyerName: String(raw?.buyerName ?? raw?.buyer_name ?? raw?.receiver ?? 'Pembeli'),
    buyerPhone: String(raw?.buyerPhone ?? raw?.buyer_phone ?? raw?.phone ?? ''),
    buyerAvatar: raw?.buyerAvatar ?? raw?.buyer_avatar ?? undefined,
    buyerAddress: String(raw?.buyerAddress ?? raw?.buyer_address ?? raw?.shippingAddress ?? ''),
    status: (raw?.status ?? 'Menunggu Pembayaran') as OrderStatus,
    items,
    totalAmount: Number(raw?.totalAmount ?? raw?.total_amount ?? 0) || 0,
    discountAmount: Number(raw?.discountAmount ?? raw?.discount_amount ?? 0) || 0,
    promoCode: raw?.promoCode ?? raw?.promo_code ?? undefined,
    shippingFee,
    courier: courierRaw || 'Ekspedisi Reguler',
    shippingService: shippingService ? String(shippingService) : undefined,
    destinationCityId: destinationCityId ? String(destinationCityId) : undefined,
    trackingNumber: raw?.trackingNumber ?? raw?.tracking_number,
    createdAt: String(raw?.createdAt ?? raw?.created_at ?? ''),
    dateCreated: raw?.dateCreated ?? raw?.date_created,
    paymentMethod: String(raw?.paymentMethod ?? raw?.payment_method ?? 'Transfer Bank'),
    paymentStatus: raw?.paymentStatus ?? raw?.payment_status,
    paymentVaNumber: raw?.paymentVaNumber ?? raw?.payment_va_number,
    paymentQrUrl: raw?.paymentQrUrl ?? raw?.payment_qr_url,
    paymentBillKey: raw?.paymentBillKey ?? raw?.payment_bill_key,
    paymentBillerCode: raw?.paymentBillerCode ?? raw?.payment_biller_code,
    note: raw?.note,
  };
}

class OrderService {
  async getOrders(params?: { status?: string; search?: string }): Promise<Order[]> {
    try {
      const response = await axiosInstance.get('/seller/orders', { params });
      const raw = response.data;
      const list = Array.isArray(raw)
        ? raw
        : Array.isArray(raw?.data)
        ? raw.data
        : null;
      return list ? list.map(normalizeOrder) : [];
    } catch (err) {
      console.warn('API getOrders error:', err);
      return [];
    }
  }

  async getOrderById(id: string): Promise<Order | undefined> {
    try {
      const response = await axiosInstance.get(`/seller/orders/${id}`);
      const data = response.data?.data || response.data;
      if (data) return normalizeOrder(data);
    } catch (err) {
      console.warn(`API getOrderById(${id}) error:`, err);
    }
    return undefined;
  }

  async updateOrderStatus(
    id: string,
    status: OrderStatus,
    extra?: { trackingNumber?: string; note?: string }
  ): Promise<Order> {
    const payload = {
      status,
      trackingNumber: extra?.trackingNumber,
      note: extra?.note,
    };
    const response = await axiosInstance.put(`/seller/orders/${id}/status`, payload);
    return normalizeOrder(response.data?.data || response.data);
  }

  async shipOrder(id: string, trackingNumber: string): Promise<Order> {
    return this.updateOrderStatus(id, 'Dikirim', { trackingNumber });
  }

  async completeOrder(id: string): Promise<Order> {
    return this.updateOrderStatus(id, 'Selesai');
  }

  async cancelOrder(id: string, reason?: string): Promise<Order> {
    const response = await axiosInstance.put(`/seller/orders/${id}/cancel`, {
      reason,
      note: reason,
    });
    return normalizeOrder(response.data?.data || response.data);
  }

  async syncMidtransStatus(orderNumber: string): Promise<MidtransSyncResult> {
    const encodedId = encodeURIComponent(orderNumber.trim());
    const response = await axiosInstance.get(`/payments/midtrans/status/${encodedId}`, {
      timeout: 25000,
    });
    const raw = response.data || {};
    const orderRaw = raw?.data;
    const normalizedOrder = orderRaw ? normalizeOrder(orderRaw) : undefined;
    return {
      order: normalizedOrder,
      orderStatus:
        normalizedOrder?.status ||
        String(raw?.orderStatus || raw?.order_status || 'Dicek'),
      paymentStatus:
        normalizedOrder?.paymentStatus ||
        String(raw?.paymentStatus || raw?.payment_status || 'Menunggu Pembayaran'),
      transactionStatus: String(
        raw?.transactionStatus || raw?.transaction_status || raw?.midtrans?.transaction_status || ''
      ),
      message: String(raw?.message || 'Status pembayaran berhasil diperiksa'),
      sync: Boolean(raw?.sync),
    };
  }
}

export const orderService = new OrderService();
export default orderService;
