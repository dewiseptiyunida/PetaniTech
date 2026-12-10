import { InventoryItem, InventoryMovement, InventorySummary, Product, Supplier } from '@/types';
import { productService } from '@/services/productService';
import { authService } from '@/services/authService';
import { storage } from '@/services/storage';

const STORAGE_KEY_MOVEMENTS = 'petani_tech_inventory_movements_v2';

async function getScopedMovementsKey(): Promise<string> {
  try {
    const rawUser = await storage.getItem('petani_tech_user');
    if (rawUser) {
      const parsed = JSON.parse(rawUser) as { id?: string };
      if (parsed?.id) {
        return `${STORAGE_KEY_MOVEMENTS}_${parsed.id}`;
      }
    }
  } catch {
    // fallback to base key
  }
  return STORAGE_KEY_MOVEMENTS;
}

function mapProductToInventoryItem(p: Product): InventoryItem & { image?: string } {
  const status: InventoryItem['status'] =
    p.stock <= 0 ? 'Habis' : p.stock <= p.minStockAlert ? 'Menipis' : 'Aman';

  return {
    id: p.id,
    productId: p.id,
    productName: p.name,
    sku: p.sku || p.id.toUpperCase(),
    category: p.category,
    currentStock: p.stock,
    minimumStock: p.minStockAlert,
    unit: p.unit || 'Pcs',
    purchasePrice: p.purchasePrice ?? p.price,
    sellingPrice: p.price,
    supplierId: '',
    supplierName: p.storeName || '',
    warehouseLocation: p.location || '',
    lastRestockDate: p.createdAt,
    lastRestockQty: 0,
    status,
    image: p.image,
  };
}

class InventoryService {
  private async getStoredMovements(): Promise<InventoryMovement[]> {
    const key = await getScopedMovementsKey();
    const raw = await storage.getItem(key);
    if (!raw) return [];
    try {
      const parsed = JSON.parse(raw);
      return Array.isArray(parsed) ? (parsed as InventoryMovement[]) : [];
    } catch {
      return [];
    }
  }

  private async saveStoredMovements(movements: InventoryMovement[]): Promise<void> {
    try {
      const key = await getScopedMovementsKey();
      await storage.setItem(key, JSON.stringify(movements));
    } catch (err) {
      console.warn('saveStoredMovements warning:', err);
    }
  }

  async getInventory(params?: { search?: string; status?: string; category?: string }): Promise<(InventoryItem & { image?: string })[]> {
    const products = await productService.getProducts();
    let items = products.map(mapProductToInventoryItem);

    if (params?.search) {
      const q = params.search.toLowerCase();
      items = items.filter(
        (i) =>
          i.productName.toLowerCase().includes(q) ||
          i.sku.toLowerCase().includes(q) ||
          i.category.toLowerCase().includes(q)
      );
    }
    if (params?.status && params.status !== 'all') {
      items = items.filter((i) => i.status === params.status);
    }
    if (params?.category && params.category !== 'Semua') {
      items = items.filter((i) => i.category === params.category);
    }
    return items;
  }

  async getSummary(): Promise<InventorySummary> {
    const items = await this.getInventory();
    const totalStockValue = items.reduce(
      (acc, i) => acc + i.currentStock * (i.sellingPrice || i.purchasePrice || 0),
      0
    );
    return {
      totalItems: items.length,
      safeItems: items.filter((i) => i.status === 'Aman').length,
      lowItems: items.filter((i) => i.status === 'Menipis').length,
      emptyItems: items.filter((i) => i.status === 'Habis').length,
      totalStockValue,
    };
  }

  async addStock(
    inventoryId: string,
    quantity: number,
    reason: string
  ): Promise<InventoryItem> {
    if (quantity <= 0 || Number.isNaN(quantity)) {
      throw new Error('Jumlah penambahan stok harus lebih dari 0');
    }
    const prod = await productService.getProductById(inventoryId);
    if (!prod) throw new Error('Produk inventori tidak ditemukan');
    const before = prod.stock;
    const after = before + quantity;
    const updatedProd = await productService.updateProduct(inventoryId, { stock: after });
    const currentUser = await authService.getCurrentUser().catch(() => null);

    const movement: InventoryMovement = {
      id: `mov-${Date.now()}`,
      inventoryId,
      productName: updatedProd.name,
      type: 'masuk',
      quantity,
      reason,
      date: new Date().toLocaleString('id-ID'),
      performedBy: currentUser?.name || updatedProd.sellerName || 'Penjual',
      balanceBefore: before,
      balanceAfter: after,
    };
    const movements = await this.getStoredMovements();
    movements.unshift(movement);
    await this.saveStoredMovements(movements);

    return mapProductToInventoryItem(updatedProd);
  }

  async removeStock(
    inventoryId: string,
    quantity: number,
    reason: string
  ): Promise<InventoryItem> {
    if (quantity <= 0 || Number.isNaN(quantity)) {
      throw new Error('Jumlah pengurangan stok harus lebih dari 0');
    }
    const prod = await productService.getProductById(inventoryId);
    if (!prod) throw new Error('Produk inventori tidak ditemukan');
    const before = prod.stock;
    if (quantity > before) throw new Error('Jumlah pengurangan melebihi stok yang tersedia');
    const after = before - quantity;
    const updatedProd = await productService.updateProduct(inventoryId, { stock: after });
    const currentUser = await authService.getCurrentUser().catch(() => null);

    const movement: InventoryMovement = {
      id: `mov-${Date.now()}`,
      inventoryId,
      productName: updatedProd.name,
      type: 'keluar',
      quantity,
      reason,
      date: new Date().toLocaleString('id-ID'),
      performedBy: currentUser?.name || updatedProd.sellerName || 'Penjual',
      balanceBefore: before,
      balanceAfter: after,
    };
    const movements = await this.getStoredMovements();
    movements.unshift(movement);
    await this.saveStoredMovements(movements);

    return mapProductToInventoryItem(updatedProd);
  }

  async updateMinimumStock(inventoryId: string, minStock: number): Promise<InventoryItem> {
    const updatedProd = await productService.updateProduct(inventoryId, { minStockAlert: minStock });
    return mapProductToInventoryItem(updatedProd);
  }

  async getMovements(inventoryId?: string): Promise<InventoryMovement[]> {
    const movements = await this.getStoredMovements();
    if (inventoryId) return movements.filter((m) => m.inventoryId === inventoryId);
    return movements;
  }

  async getSuppliers(): Promise<Supplier[]> {
    return [];
  }
}

export const inventoryService = new InventoryService();
export default inventoryService;
