import { Platform } from 'react-native';
import { Product, CreateProductInput, ProductStatus } from '@/types';
import { axiosInstance } from '@/services/api/client';
import { authService } from '@/services/authService';

async function uploadProductImageIfNeeded(image?: string): Promise<string | undefined> {
  const trimmed = (image || '').trim();
  if (!trimmed) return undefined;
  const lower = trimmed.toLowerCase();
  const isLocal =
    lower.startsWith('blob:') ||
    lower.startsWith('data:') ||
    lower.startsWith('file:') ||
    lower.startsWith('content:');
  if (!isLocal) {
    return trimmed;
  }

  const formData = new FormData();
  const safeName = `product_${Date.now()}.jpg`;
  if (Platform.OS === 'web' || lower.startsWith('blob:') || lower.startsWith('data:')) {
    const res = await fetch(trimmed);
    const blob = await res.blob();
    formData.append('file', blob, safeName);
  } else {
    formData.append('file', {
      uri: trimmed,
      name: safeName,
      type: 'image/jpeg',
    } as unknown as Blob);
  }

  const response = await axiosInstance.post('/upload', formData, {
    headers: { 'Content-Type': 'multipart/form-data' },
  });
  const data = response.data?.data || response.data;
  const uploaded = data?.filename || data?.url;
  if (typeof uploaded === 'string' && uploaded.trim()) {
    return uploaded.trim();
  }
  return trimmed;
}

function normalizeProduct(raw: any): Product {
  return {
    id: String(raw.id || ''),
    name: raw.name || '',
    category: raw.category || 'Pupuk',
    subcategory: raw.subcategory,
    price: Number(raw.price || 0),
    originalPrice: Number(raw.originalPrice ?? raw.original_price ?? raw.price ?? 0),
    purchasePrice: Number(raw.purchasePrice ?? raw.purchase_price ?? raw.price ?? 0),
    stock: Number(raw.stock ?? 0),
    minStockAlert: Number(raw.minStockAlert ?? raw.min_stock_alert ?? 10),
    status: (raw.status || 'Aktif') as ProductStatus,
    image: raw.image || '',
    description: raw.description || '',
    unit: raw.unit || 'Pcs',
    soldCount: Number(raw.soldCount ?? raw.sold_count ?? 0),
    rating: Number(raw.rating ?? 0),
    createdAt: (raw.createdAt || raw.date_created || new Date().toISOString()).split('T')[0],
    sku: raw.sku || '',
    sellerName: raw.sellerName || raw.seller_name || '',
    storeName: raw.storeName || raw.store_name || '',
    sellerContact: raw.sellerContact || raw.seller_contact || '',
    location: raw.location || '',
  };
}

class ProductService {
  async getProducts(params?: {
    category?: string;
    status?: string;
    search?: string;
  }): Promise<Product[]> {
    try {
      const response = await axiosInstance.get('/seller/products', { params });
      const raw = response.data;
      const list = Array.isArray(raw)
        ? raw
        : Array.isArray(raw?.data)
        ? raw.data
        : null;

      return list ? list.map(normalizeProduct) : [];
    } catch (err) {
      console.warn('API getProducts error:', err);
      return [];
    }
  }

  async getProductById(id: string): Promise<Product | undefined> {
    try {
      const response = await axiosInstance.get(`/seller/products/${id}`);
      const data = response.data?.data || response.data;
      if (data) return normalizeProduct(data);
    } catch (err) {
      console.warn(`API getProductById(${id}) error:`, err);
    }
    return undefined;
  }

  async createProduct(input: CreateProductInput): Promise<Product> {
    const currentUser = await authService.getCurrentUser().catch(() => null);
    const uploadedImage = await uploadProductImageIfNeeded(input.image);

    const payload = {
      name: input.name,
      category: input.category,
      subcategory: input.subcategory,
      price: Number(input.price),
      original_price: Number(input.price),
      stock: Number(input.stock),
      min_stock_alert: input.minStockAlert || 10,
      description: input.description,
      image: uploadedImage,
      unit: input.unit || 'Pcs',
      seller_name: input.sellerName || currentUser?.name || '',
      store_name: input.storeName || currentUser?.storeName || '',
      seller_contact: input.sellerContact || currentUser?.phone || '',
      location: input.location || currentUser?.storeAddress || '',
    };

    const response = await axiosInstance.post('/seller/products', payload);
    return normalizeProduct(response.data?.data || response.data);
  }

  async updateProduct(id: string, updates: Partial<Product>): Promise<Product> {
    const payload: Record<string, any> = { ...updates };
    if (updates.image !== undefined) {
      payload.image = await uploadProductImageIfNeeded(updates.image);
    }
    if (updates.minStockAlert !== undefined) payload.min_stock_alert = updates.minStockAlert;
    if (updates.originalPrice !== undefined) payload.original_price = updates.originalPrice;
    if (updates.sellerName !== undefined) payload.seller_name = updates.sellerName;
    if (updates.storeName !== undefined) payload.store_name = updates.storeName;
    if (updates.sellerContact !== undefined) payload.seller_contact = updates.sellerContact;

    const response = await axiosInstance.put(`/seller/products/${id}`, payload);
    return normalizeProduct(response.data?.data || response.data);
  }

  async updateStock(id: string, newStock: number): Promise<Product> {
    return this.updateProduct(id, { stock: newStock });
  }

  async deleteProduct(id: string): Promise<boolean> {
    await axiosInstance.delete(`/seller/products/${id}`);
    return true;
  }
}

export const productService = new ProductService();
export default productService;
