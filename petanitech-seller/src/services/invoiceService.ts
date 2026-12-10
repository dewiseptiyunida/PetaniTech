import { Invoice, InvoiceFilterPeriod } from '@/types/invoice';
import { Order } from '@/types/order';
import { storage } from '@/services/storage';
import { authService } from '@/services/authService';
import orderService from '@/services/orderService';

const STORAGE_KEY_INVOICES = 'petani_tech_invoices';

async function getScopedInvoicesKey(): Promise<string> {
  try {
    const rawUser = await storage.getItem('petani_tech_user');
    if (rawUser) {
      const parsed = JSON.parse(rawUser) as { id?: string };
      if (parsed?.id) {
        return `${STORAGE_KEY_INVOICES}_${parsed.id}`;
      }
    }
  } catch {
    // fallback to base key
  }
  return STORAGE_KEY_INVOICES;
}

/**
 * Validates whether an order qualifies for a final sales invoice.
 *
 * Rules:
 * 1. Unpaid ('Menunggu Pembayaran') and Cancelled ('Dibatalkan') NEVER produce a final invoice.
 * 2. COD / 'Bayar di Tempat': payment is collected upon handover, so only 'Selesai' qualifies.
 * 3. Electronic / Pre-paid (Transfer, VA, Saldo, QRIS): 'Diproses', 'Dikirim', and 'Selesai' qualify
 *    because buyer payment has already settled.
 */
export function isOrderEligibleForInvoice(order: Order): boolean {
  if (order.status === 'Menunggu Pembayaran' || order.status === 'Dibatalkan') {
    return false;
  }

  const paymentLower = (order.paymentMethod || '').toLowerCase();
  const isCOD = paymentLower.includes('cod') || paymentLower.includes('bayar di tempat');

  if (isCOD) {
    return order.status === 'Selesai';
  }

  return ['Diproses', 'Dikirim', 'Selesai'].includes(order.status);
}

/**
 * Formats a consistent, unique invoice number based on order date and ID
 * Example: NOTA/PT/20261007/1001
 */
export function formatInvoiceNumber(order: Order): string {
  // Extract digits for sequence from order.id or orderNumber
  const cleanedId = (order.id || order.orderNumber).replace(/\D/g, '');
  const seq = cleanedId ? cleanedId.slice(-4) : '0001';

  // Extract or parse date YYYYMMDD
  let datePart = '20261007';
  if (order.createdAt) {
    const rawClean = order.createdAt.replace(/\D/g, '');
    if (rawClean.length >= 8) {
      datePart = rawClean.slice(0, 8);
    }
  }

  return `NOTA/PT/${datePart}/${seq}`;
}

class InvoiceService {
  /**
   * Retrieves raw invoices stored in local persistence
   */
  private async getLocalInvoices(): Promise<Invoice[]> {
    const key = await getScopedInvoicesKey();
    const raw = await storage.getItem(key);
    if (!raw) {
      return [];
    }
    try {
      return JSON.parse(raw) as Invoice[];
    } catch {
      return [];
    }
  }

  /**
   * Persists invoices list to local storage
   */
  private async saveLocalInvoices(invoices: Invoice[]): Promise<void> {
    const key = await getScopedInvoicesKey();
    await storage.setItem(key, JSON.stringify(invoices));
  }

  /**
   * Builds an immutable snapshot invoice from an order and current seller profile
   */
  private async buildInvoiceSnapshot(order: Order): Promise<Invoice> {
    const currentUser = await authService.getCurrentUser().catch(() => null);

    const shippingFee = order.shippingFee || 0;
    const rawSubtotal = order.items.reduce(
      (acc, it) => acc + (it.subtotal || it.unitPrice * it.quantity),
      0
    );
    const subtotal =
      rawSubtotal > 0
        ? rawSubtotal
        : Math.max(0, (order.totalAmount || 0) - shippingFee);
    const additionalFee =
      rawSubtotal > 0
        ? Math.max(0, (order.totalAmount || 0) - rawSubtotal - shippingFee)
        : 0;

    const invoiceNumber = formatInvoiceNumber(order);
    const cleanId = order.id.replace(/[^a-zA-Z0-9]/g, '');

    // Format current timestamp for issuance
    const now = new Date();
    const issuedAt = `${now.getFullYear()}-${String(now.getMonth() + 1).padStart(2, '0')}-${String(
      now.getDate()
    ).padStart(2, '0')} ${String(now.getHours()).padStart(2, '0')}:${String(now.getMinutes()).padStart(2, '0')}`;

    const courierDisplay =
      order.shippingService &&
      !order.courier.toLowerCase().includes(order.shippingService.toLowerCase())
        ? `${order.courier} (${order.shippingService})`
        : order.courier;

    return {
      id: `INV-${cleanId}`,
      invoiceNumber,
      orderId: order.id,
      orderNumber: order.orderNumber,
      transactionDate: order.createdAt,
      issuedAt,
      paymentStatus:
        order.paymentStatus === 'Lunas' ? 'Lunas' : 'Menunggu Pembayaran',
      paymentMethod: order.paymentMethod,
      courier: courierDisplay,
      shippingService: order.shippingService,
      destinationCityId: order.destinationCityId,
      trackingNumber: order.trackingNumber,
      note: order.note,

      seller: {
        storeName: order.storeName || currentUser?.storeName || 'Toko Penjual',
        storeAddress: currentUser?.storeAddress?.trim() || '-',
        storePhone: currentUser?.phone?.trim() || '-',
        storeEmail: currentUser?.email?.trim() || '-',
        storeId: currentUser?.storeId?.trim() || '-',
        sellerName: currentUser?.name?.trim() || '-',
      },

      buyer: {
        buyerName: order.buyerName,
        buyerPhone: order.buyerPhone,
        buyerAddress: order.buyerAddress || 'Alamat belum tersedia',
      },

      items: order.items.map((it) => ({
        productId: it.productId,
        productName: it.productName,
        category: it.category,
        unit: it.unit || 'Pcs',
        quantity: it.quantity,
        unitPrice: it.unitPrice,
        subtotal: it.subtotal || it.unitPrice * it.quantity,
      })),

      subtotal,
      discount: order.discountAmount || 0,
      shippingFee,
      additionalFee,
      totalAmount: order.totalAmount,
      thankYouNote: `Terima kasih telah berbelanja kebutuhan pertanian di ${
        order.storeName || currentUser?.storeName || 'Toko Penjual'
      } - Petani Tech!`,
    };
  }

  /**
   * Synchronizes invoices with orders list:
   * - Automatically creates an invoice for qualifying orders that don't have one yet.
   * - Updates mutable logistics/payment fields (trackingNumber, paymentStatus, shippingService).
   * - Removes stale/cancelled invoices no longer present or eligible in live PostgreSQL orders.
   */
  async syncInvoicesWithOrders(orders?: Order[]): Promise<Invoice[]> {
    const orderList = orders || (await orderService.getOrders());
    const existingInvoices = await this.getLocalInvoices();
    const existingMap = new Map<string, Invoice>();

    for (const inv of existingInvoices) {
      existingMap.set(inv.orderId, inv);
    }

    let hasChanges = false;
    const syncedMap = new Map<string, Invoice>();

    for (const order of orderList) {
      const eligible = isOrderEligibleForInvoice(order);
      if (!eligible) {
        if (existingMap.has(order.id)) {
          hasChanges = true;
        }
        continue;
      }

      const existing = existingMap.get(order.id);
      if (!existing) {
        const newInvoice = await this.buildInvoiceSnapshot(order);
        syncedMap.set(order.id, newInvoice);
        hasChanges = true;
      } else {
        const nextTracking = order.trackingNumber || existing.trackingNumber;
        const nextPaymentStatus: Invoice['paymentStatus'] =
          order.paymentStatus === 'Lunas' ? 'Lunas' : 'Menunggu Pembayaran';
        if (
          nextTracking !== existing.trackingNumber ||
          nextPaymentStatus !== existing.paymentStatus ||
          order.shippingService !== existing.shippingService ||
          order.destinationCityId !== existing.destinationCityId
        ) {
          syncedMap.set(order.id, {
            ...existing,
            trackingNumber: nextTracking,
            paymentStatus: nextPaymentStatus,
            shippingService: order.shippingService ?? existing.shippingService,
            destinationCityId: order.destinationCityId ?? existing.destinationCityId,
          });
          hasChanges = true;
        } else {
          syncedMap.set(order.id, existing);
        }
      }
    }

    const updatedInvoices = Array.from(syncedMap.values());
    if (updatedInvoices.length !== existingInvoices.length) {
      hasChanges = true;
    }

    if (hasChanges) {
      // Sort invoices by transactionDate descending
      updatedInvoices.sort((a, b) => (b.transactionDate > a.transactionDate ? 1 : -1));
      await this.saveLocalInvoices(updatedInvoices);
    }

    return updatedInvoices;
  }

  /**
   * Retrieves list of invoices with optional search & period filter
   */
  async getInvoices(params?: {
    search?: string;
    period?: InvoiceFilterPeriod;
  }): Promise<Invoice[]> {
    // Sync to ensure any recently processed orders have invoices
    let items = await this.syncInvoicesWithOrders();

    if (params?.search) {
      const q = params.search.toLowerCase().trim();
      items = items.filter(
        (inv) =>
          inv.invoiceNumber.toLowerCase().includes(q) ||
          inv.orderNumber.toLowerCase().includes(q) ||
          inv.buyer.buyerName.toLowerCase().includes(q) ||
          inv.items.some((i) => i.productName.toLowerCase().includes(q))
      );
    }

    if (params?.period && params.period !== 'all') {
      const now = new Date();
      items = items.filter((inv) => {
        try {
          const invDate = new Date(inv.transactionDate);
          if (isNaN(invDate.getTime())) return true;

          if (params.period === 'today') {
            return (
              invDate.getDate() === now.getDate() &&
              invDate.getMonth() === now.getMonth() &&
              invDate.getFullYear() === now.getFullYear()
            );
          }
          if (params.period === 'this_week') {
            const diffDays = (now.getTime() - invDate.getTime()) / (1000 * 3600 * 24);
            return diffDays >= 0 && diffDays <= 7;
          }
          if (params.period === 'this_month') {
            return (
              invDate.getMonth() === now.getMonth() &&
              invDate.getFullYear() === now.getFullYear()
            );
          }
        } catch {
          return true;
        }
        return true;
      });
    }

    return items;
  }

  /**
   * Retrieves an invoice by its unique invoice ID or invoiceNumber
   */
  async getInvoiceById(id: string): Promise<Invoice | undefined> {
    const invoices = await this.getLocalInvoices();
    return invoices.find((inv) => inv.id === id || inv.invoiceNumber === id);
  }

  /**
   * Retrieves an invoice associated with a specific order ID
   */
  async getInvoiceByOrderId(orderId: string): Promise<Invoice | undefined> {
    const invoices = await this.getLocalInvoices();
    return invoices.find((inv) => inv.orderId === orderId);
  }

  /**
   * Returns an existing invoice for an order or builds a snapshot on-demand
   * so Rincian Pesanan can always display & print the nota.
   */
  async getOrCreateInvoiceForOrder(order: Order): Promise<Invoice> {
    const invoices = await this.getLocalInvoices();
    const existing = invoices.find(
      (inv) => inv.orderId === order.id || inv.orderNumber === order.orderNumber
    );
    const nextPaymentStatus: Invoice['paymentStatus'] =
      order.paymentStatus === 'Lunas' ? 'Lunas' : 'Menunggu Pembayaran';

    if (existing) {
      return {
        ...existing,
        trackingNumber: order.trackingNumber || existing.trackingNumber,
        paymentStatus: nextPaymentStatus,
        shippingService: order.shippingService ?? existing.shippingService,
        destinationCityId: order.destinationCityId ?? existing.destinationCityId,
      };
    }

    const snapshot = await this.buildInvoiceSnapshot(order);
    if (isOrderEligibleForInvoice(order)) {
      const updated = [snapshot, ...invoices];
      await this.saveLocalInvoices(updated);
    }
    return snapshot;
  }
}

export const invoiceService = new InvoiceService();
export default invoiceService;
