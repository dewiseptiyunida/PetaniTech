export interface InvoiceItem {
  productId: string;
  productName: string;
  category?: string;
  unit: string;
  quantity: number;
  unitPrice: number;
  subtotal: number;
}

export interface InvoiceSellerSnapshot {
  storeName: string;
  storeAddress: string;
  storePhone?: string;
  storeEmail?: string;
  storeId?: string;
  sellerName?: string;
}

export interface InvoiceBuyerSnapshot {
  buyerName: string;
  buyerPhone: string;
  buyerAddress: string;
}

export interface Invoice {
  id: string; // e.g. INV-PT20261001
  invoiceNumber: string; // e.g. NOTA/PT/20261007/1001
  orderId: string; // e.g. PT20261001
  orderNumber: string; // e.g. #PT20261001
  transactionDate: string; // order date e.g. 2026-10-07 14:20
  issuedAt: string; // invoice generation date
  paymentStatus: 'Lunas' | 'Menunggu Pembayaran';
  paymentMethod: string;
  courier: string;
  shippingService?: string;
  destinationCityId?: string;
  trackingNumber?: string;
  note?: string;

  // Snapshots to ensure historical integrity
  seller: InvoiceSellerSnapshot;
  buyer: InvoiceBuyerSnapshot;
  items: InvoiceItem[];

  // Financial breakdown
  subtotal: number;
  discount: number;
  shippingFee: number;
  additionalFee: number;
  totalAmount: number;

  thankYouNote: string;
}

export type InvoicePaperSize = '58mm' | '80mm' | 'a4';

export type InvoiceFilterPeriod = 'all' | 'today' | 'this_week' | 'this_month';
