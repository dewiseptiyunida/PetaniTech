'use client';
import { useEffect, useState, useMemo } from 'react';
import api, { resolveAssetUrl } from '@/lib/api';

// ── Types ───────────────────────────────────────────────────────────────────

interface Seller {
  id: string;
  userId?: string;
  name: string;
  email: string;
  phone: string;
  role: string;
  storeName: string;
  storeId: string;
  status: string;
  avatar: string;
  storeAddress: string;
  joinedDate: string;
  rating: number;
  totalReview: number;
  balance: number;
  totalProducts?: number;
  totalOrders?: number;
}

interface SellerProduct {
  id: string;
  name: string;
  seller_name?: string;
  store_name?: string;
  seller_contact?: string;
  location?: string;
  category: string;
  subcategory?: string;
  price: number;
  original_price?: number;
  stock: number;
  min_stock_alert: number;
  unit: string;
  status: string;
  image?: string;
  description?: string;
  sku?: string;
  sold_count?: number;
  rating?: number;
  review_count?: number;
  store_photo?: string;
  seller_avatar?: string;
  date_created?: string;
}

interface OrderItem {
  productId: string;
  productName: string;
  category: string;
  quantity: number;
  unitPrice: number;
  subtotal: number;
  productImage: string;
  unit: string;
}

interface SellerOrder {
  id: string;
  orderNumber: string;
  sellerId?: string;
  storeName?: string;
  buyerName: string;
  buyerPhone: string;
  buyerAvatar?: string;
  buyerAddress: string;
  status: string;
  totalAmount: number;
  discountAmount?: number;
  promoId?: string;
  promoCode?: string;
  shippingFee: number;
  courier: string;
  shippingService?: string;
  destinationCityId?: string;
  trackingNumber?: string;
  paymentMethod: string;
  paymentStatus?: string;
  note?: string;
  reviewed?: boolean;
  items: OrderItem[];
  createdAt: string;
  dateCreated?: string;
}

interface Promotion {
  id: string;
  sellerId: string;
  storeName: string;
  code: string;
  name: string;
  type: string;
  discountType: string;
  discountValue: number;
  maxDiscount: number;
  minPurchase: number;
  targetCategory: string;
  startDate: string;
  endDate: string;
  status: string;
  usedCount: number;
  totalQuota: number;
  createdAt?: string;
}

interface ProductReview {
  id: string;
  orderId: string;
  productId: string;
  productName: string;
  variant?: string;
  userId: string;
  userName: string;
  userAvatar?: string;
  rating: number;
  courierRating?: number;
  comment: string;
  photoPaths?: string[];
  createdAt: string;
}

interface SellerStats {
  totalSellers: number;
  totalProducts: number;
  totalOrders: number;
  totalRevenue: number;
}

const DEFAULT_FALLBACK_IMAGE =
  'https://images.unsplash.com/photo-1585314062340-f1a5a7c9328d?w=500&auto=format&fit=crop&q=80';

function getProductImageUrl(image?: string, category?: string): string {
  const resolved = resolveAssetUrl(image);
  if (resolved) return resolved;

  if (category === 'Pupuk') {
    return 'https://images.unsplash.com/photo-1585314062340-f1a5a7c9328d?w=500&auto=format&fit=crop&q=80';
  } else if (category === 'Pestisida') {
    return 'https://images.unsplash.com/photo-1592417817098-8f3d6910985c?w=500&auto=format&fit=crop&q=80';
  } else if (category === 'Benih') {
    return 'https://images.unsplash.com/photo-1500937386664-56d1dfef3854?w=500&auto=format&fit=crop&q=80';
  }

  return 'https://images.unsplash.com/photo-1530595467537-0b5996c41f2d?w=500&auto=format&fit=crop&q=80';
}

function isOrderPaid(paymentStatus?: string): boolean {
  const s = (paymentStatus || '').toLowerCase();
  return s === 'lunas' || s === 'settlement' || s === 'capture' || s === 'paid';
}

export default function SellerPage() {
  const [activeTab, setActiveTab] = useState<'stores' | 'products' | 'orders' | 'promotions' | 'reviews'>('stores');
  const [stats, setStats] = useState<SellerStats>({ totalSellers: 0, totalProducts: 0, totalOrders: 0, totalRevenue: 0 });

  // ── Stores State ──────────────────────────────────────────────────────────
  const [sellers, setSellers] = useState<Seller[]>([]);
  const [isLoadingSellers, setIsLoadingSellers] = useState(true);
  const [searchSeller, setSearchSeller] = useState('');
  const [statusSellerFilter, setStatusSellerFilter] = useState('all');

  // ── Products State ────────────────────────────────────────────────────────
  const [products, setProducts] = useState<SellerProduct[]>([]);
  const [isLoadingProducts, setIsLoadingProducts] = useState(true);
  const [searchProduct, setSearchProduct] = useState('');
  const [categoryFilter, setCategoryFilter] = useState('Semua');
  const [statusProductFilter, setStatusProductFilter] = useState('all');

  // Product Modal State
  const [isProductModalOpen, setIsProductModalOpen] = useState(false);
  const [isProductSubmitting, setIsProductSubmitting] = useState(false);
  const [isUploadingImage, setIsUploadingImage] = useState(false);
  const [productSubmitError, setProductSubmitError] = useState('');
  const [editingProductId, setEditingProductId] = useState<string | null>(null);

  const defaultProductForm = {
    name: '',
    sku: '',
    seller_name: '',
    store_name: '',
    seller_contact: '',
    location: '',
    category: 'Pupuk',
    subcategory: 'Pupuk Organik',
    price: '',
    original_price: '',
    stock: '',
    min_stock_alert: '10',
    unit: 'Botol (1 Liter)',
    status: 'Aktif',
    image: '',
    description: '',
  };
  const [productForm, setProductForm] = useState(defaultProductForm);

  // ── Orders State ──────────────────────────────────────────────────────────
  const [orders, setOrders] = useState<SellerOrder[]>([]);
  const [isLoadingOrders, setIsLoadingOrders] = useState(true);
  const [searchOrder, setSearchOrder] = useState('');
  const [statusOrderFilter, setStatusOrderFilter] = useState('all');

  // Order Status Modal
  const [selectedOrder, setSelectedOrder] = useState<SellerOrder | null>(null);
  const [newOrderStatus, setNewOrderStatus] = useState('');
  const [newTrackingNo, setNewTrackingNo] = useState('');
  const [isUpdatingOrder, setIsUpdatingOrder] = useState(false);
  const [syncingOrderId, setSyncingOrderId] = useState<string | null>(null);

  // ── Promotions State ──────────────────────────────────────────────────────
  const [promotions, setPromotions] = useState<Promotion[]>([]);
  const [isLoadingPromotions, setIsLoadingPromotions] = useState(true);
  const [searchPromo, setSearchPromo] = useState('');
  const [statusPromoFilter, setStatusPromoFilter] = useState('all');
  const [isPromoModalOpen, setIsPromoModalOpen] = useState(false);
  const [isPromoSubmitting, setIsPromoSubmitting] = useState(false);
  const [promoSubmitError, setPromoSubmitError] = useState('');
  const [editingPromoId, setEditingPromoId] = useState<string | null>(null);
  const defaultPromoForm = {
    sellerId: '',
    storeName: '',
    code: '',
    name: '',
    type: 'Voucher',
    discountType: 'percentage',
    discountValue: '',
    maxDiscount: '',
    minPurchase: '',
    targetCategory: 'Semua Kategori',
    startDate: '',
    endDate: '',
    status: 'Aktif',
    totalQuota: '50',
  };
  const [promoForm, setPromoForm] = useState(defaultPromoForm);

  // ── Reviews State ─────────────────────────────────────────────────────────
  const [reviews, setReviews] = useState<ProductReview[]>([]);
  const [isLoadingReviews, setIsLoadingReviews] = useState(true);
  const [searchReview, setSearchReview] = useState('');
  const [ratingFilter, setRatingFilter] = useState('all');
  const [deletingReviewId, setDeletingReviewId] = useState<string | null>(null);

  const handleDeleteReview = async (rev: ProductReview) => {
    if (!confirm(`Hapus ulasan dari "${rev.userName || 'Pembeli'}" untuk produk "${rev.productName}"?`)) return;
    setDeletingReviewId(rev.id);
    try {
      await api.delete(`/admin/reviews/${rev.id}`);
      await Promise.all([fetchReviews(), fetchProducts(), fetchSellers()]);
    } catch (err: any) {
      alert(err.response?.data?.message || err.response?.data?.error || 'Gagal menghapus ulasan.');
    } finally {
      setDeletingReviewId(null);
    }
  };

  // ── Fetch Functions ───────────────────────────────────────────────────────

  const fetchStats = async () => {
    try {
      const res = await api.get('/admin/seller-stats');
      setStats(res.data);
    } catch {
      // ignore
    }
  };

  const fetchSellers = async () => {
    setIsLoadingSellers(true);
    try {
      const res = await api.get('/admin/sellers');
      const list = res.data?.data || res.data || [];
      setSellers(Array.isArray(list) ? list : []);
    } catch (err) {
      console.warn('Gagal memuat sellers:', err);
    } finally {
      setIsLoadingSellers(false);
    }
  };

  const fetchProducts = async () => {
    setIsLoadingProducts(true);
    try {
      const res = await api.get('/seller/products');
      const raw = res.data;
      const list = Array.isArray(raw) ? raw : Array.isArray(raw?.data) ? raw.data : [];
      setProducts(list);
    } catch (err) {
      console.warn('Gagal memuat products:', err);
    } finally {
      setIsLoadingProducts(false);
    }
  };

  const fetchOrders = async () => {
    setIsLoadingOrders(true);
    try {
      const res = await api.get('/admin/seller-orders');
      const list = Array.isArray(res.data) ? res.data : res.data?.data || [];
      setOrders(list);
    } catch (err) {
      console.warn('Gagal memuat orders:', err);
    } finally {
      setIsLoadingOrders(false);
    }
  };

  const fetchPromotions = async () => {
    setIsLoadingPromotions(true);
    try {
      const res = await api.get('/promotions');
      const list = Array.isArray(res.data) ? res.data : res.data?.data || [];
      setPromotions(list);
    } catch (err) {
      console.warn('Gagal memuat promotions:', err);
    } finally {
      setIsLoadingPromotions(false);
    }
  };

  const fetchReviews = async () => {
    setIsLoadingReviews(true);
    try {
      const res = await api.get('/reviews');
      const list = Array.isArray(res.data) ? res.data : res.data?.data || [];
      setReviews(list);
    } catch (err) {
      console.warn('Gagal memuat reviews:', err);
    } finally {
      setIsLoadingReviews(false);
    }
  };

  useEffect(() => {
    fetchStats();
    fetchSellers();
    fetchProducts();
    fetchOrders();
    fetchPromotions();
    fetchReviews();
  }, []);

  // ── Seller Actions ────────────────────────────────────────────────────────

  const handleUpdateSellerStatus = async (sellerId: string, currentStatus: string) => {
    const nextStatus =
      currentStatus === 'Seller Terverifikasi'
        ? 'Akun Ditangguhkan'
        : 'Seller Terverifikasi';

    if (!confirm(`Ubah status toko seller ini menjadi "${nextStatus}"?`)) return;

    try {
      await api.put(`/admin/sellers/${sellerId}/status`, { status: nextStatus });
      fetchSellers();
      fetchStats();
    } catch (err: any) {
      alert(err.response?.data?.error || 'Gagal mengubah status seller');
    }
  };

  // ── Product Actions ───────────────────────────────────────────────────────

  const handleOpenAddProduct = () => {
    const primarySeller = sellers[0];
    setEditingProductId(null);
    setProductForm({
      ...defaultProductForm,
      seller_name: primarySeller?.name || '',
      store_name: primarySeller?.storeName || '',
      seller_contact: primarySeller?.phone || '',
      location: primarySeller?.storeAddress || '',
    });
    setProductSubmitError('');
    setIsProductModalOpen(true);
  };

  const handleOpenEditProduct = (p: SellerProduct) => {
    setEditingProductId(p.id);
    setProductForm({
      name: p.name || '',
      sku: p.sku || '',
      seller_name: p.seller_name || '',
      store_name: p.store_name || '',
      seller_contact: p.seller_contact || '',
      location: p.location || '',
      category: p.category || 'Pupuk',
      subcategory: p.subcategory || '',
      price: String(p.price || ''),
      original_price: String(p.original_price || p.price || ''),
      stock: String(p.stock ?? ''),
      min_stock_alert: String(p.min_stock_alert ?? 10),
      unit: p.unit || 'Pcs',
      status: p.status || 'Aktif',
      image: p.image || '',
      description: p.description || '',
    });
    setProductSubmitError('');
    setIsProductModalOpen(true);
  };

  const handleUploadProductImage = async (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file) return;
    setIsUploadingImage(true);
    setProductSubmitError('');
    try {
      const formData = new FormData();
      formData.append('file', file);
      const res = await api.post('/upload', formData, {
        headers: { 'Content-Type': 'multipart/form-data' },
      });
      const uploadedUrl = res.data?.data?.url || res.data?.url || res.data?.data?.filename;
      if (uploadedUrl) {
        setProductForm((prev) => ({ ...prev, image: uploadedUrl }));
      }
    } catch (err: any) {
      setProductSubmitError(err.response?.data?.message || err.message || 'Gagal mengunggah gambar produk');
    } finally {
      setIsUploadingImage(false);
    }
  };

  const handleProductSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setIsProductSubmitting(true);
    setProductSubmitError('');

    try {
      const payload = {
        name: productForm.name.trim(),
        sku: productForm.sku.trim(),
        seller_name: productForm.seller_name.trim(),
        store_name: productForm.store_name.trim(),
        seller_contact: productForm.seller_contact.trim(),
        location: productForm.location.trim(),
        category: productForm.category,
        subcategory: productForm.subcategory.trim(),
        price: Number(productForm.price) || 0,
        original_price: Number(productForm.original_price) || Number(productForm.price) || 0,
        stock: Number(productForm.stock) || 0,
        min_stock_alert: Number(productForm.min_stock_alert) || 10,
        unit: productForm.unit,
        status: productForm.status,
        image: productForm.image.trim(),
        description: productForm.description.trim(),
      };

      if (editingProductId) {
        await api.put(`/seller/products/${editingProductId}`, payload);
      } else {
        await api.post('/seller/products', payload);
      }

      setIsProductModalOpen(false);
      fetchProducts();
      fetchStats();
    } catch (err: any) {
      setProductSubmitError(err.response?.data?.error || err.message || 'Gagal menyimpan produk');
    } finally {
      setIsProductSubmitting(false);
    }
  };

  const handleDeleteProduct = async (id: string, name: string) => {
    if (!confirm(`Hapus produk "${name}" dari katalog?`)) return;
    try {
      await api.delete(`/seller/products/${id}`);
      fetchProducts();
      fetchStats();
    } catch (err: any) {
      alert(err.response?.data?.error || 'Gagal menghapus produk');
    }
  };

  // ── Order Actions ─────────────────────────────────────────────────────────

  const handleOpenUpdateOrder = (order: SellerOrder) => {
    setSelectedOrder(order);
    setNewOrderStatus(order.status);
    setNewTrackingNo(order.trackingNumber || '');
  };

  const handleSaveOrderStatus = async () => {
    if (!selectedOrder) return;
    setIsUpdatingOrder(true);
    try {
      await api.put(`/admin/seller-orders/${selectedOrder.id}/status`, {
        status: newOrderStatus,
        trackingNumber: newTrackingNo,
      });
      setSelectedOrder(null);
      fetchOrders();
      fetchStats();
    } catch (err: any) {
      alert(err.response?.data?.message || 'Gagal memperbarui status pesanan');
    } finally {
      setIsUpdatingOrder(false);
    }
  };

  const handleSyncMidtransStatus = async (orderNumber: string) => {
    setSyncingOrderId(orderNumber);
    try {
      const res = await api.get(`/payments/midtrans/status/${orderNumber}`);
      const data = res.data?.data || res.data || {};
      const paymentStatus = data.paymentStatus || data.payment_status || data.transaction_status || '-';
      const orderStatus = data.status || data.order_status || '-';
      alert(`[Midtrans Sync API]\nNomor Pesanan: ${orderNumber}\nStatus Pembayaran: ${paymentStatus}\nStatus Pesanan: ${orderStatus}`);
      fetchOrders();
      fetchStats();
    } catch (err: any) {
      alert('Gagal mengecek status Midtrans: ' + (err.response?.data?.message || err.message));
    } finally {
      setSyncingOrderId(null);
    }
  };

  // ── Promotion Actions ─────────────────────────────────────────────────────

  const handleOpenAddPromo = () => {
    const today = new Date().toISOString().slice(0, 10);
    const nextMonth = new Date(Date.now() + 30 * 86400000).toISOString().slice(0, 10);
    const primarySeller = sellers[0];
    setEditingPromoId(null);
    setPromoForm({
      ...defaultPromoForm,
      sellerId: primarySeller?.storeId || primarySeller?.id || '',
      storeName: primarySeller?.storeName || '',
      startDate: today,
      endDate: nextMonth,
    });
    setPromoSubmitError('');
    setIsPromoModalOpen(true);
  };

  const handleOpenEditPromo = (promo: Promotion) => {
    setEditingPromoId(promo.id);
    setPromoForm({
      sellerId: promo.sellerId || '',
      storeName: promo.storeName || '',
      code: promo.code || '',
      name: promo.name || '',
      type: promo.type || 'Voucher',
      discountType:
        (promo.discountType || '').toLowerCase() === 'fixed' ||
        (promo.discountType || '').toLowerCase() === 'nominal'
          ? 'fixed'
          : 'percentage',
      discountValue: String(promo.discountValue ?? ''),
      maxDiscount: String(promo.maxDiscount ?? ''),
      minPurchase: String(promo.minPurchase ?? ''),
      targetCategory: promo.targetCategory || 'Semua Kategori',
      startDate: promo.startDate ? promo.startDate.slice(0, 10) : '',
      endDate: promo.endDate ? promo.endDate.slice(0, 10) : '',
      status: promo.status || 'Aktif',
      totalQuota: String(promo.totalQuota ?? 50),
    });
    setPromoSubmitError('');
    setIsPromoModalOpen(true);
  };

  const handlePromoSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setIsPromoSubmitting(true);
    setPromoSubmitError('');
    try {
      const payload = {
        sellerId: promoForm.sellerId.trim(),
        storeName: promoForm.storeName.trim(),
        code: promoForm.code.trim().toUpperCase(),
        name: promoForm.name.trim(),
        type: promoForm.type,
        discountType: promoForm.discountType,
        discountValue: Number(promoForm.discountValue) || 0,
        maxDiscount: Number(promoForm.maxDiscount) || 0,
        minPurchase: Number(promoForm.minPurchase) || 0,
        targetCategory: promoForm.targetCategory,
        startDate: promoForm.startDate,
        endDate: promoForm.endDate,
        status: promoForm.status,
        totalQuota: Number(promoForm.totalQuota) || 100,
      };
      if (editingPromoId) {
        await api.put(`/promotions/${editingPromoId}`, payload);
      } else {
        await api.post('/promotions', payload);
      }
      setIsPromoModalOpen(false);
      fetchPromotions();
    } catch (err: any) {
      setPromoSubmitError(err.response?.data?.message || err.response?.data?.error || 'Gagal menyimpan promosi');
    } finally {
      setIsPromoSubmitting(false);
    }
  };

  const handleTogglePromoStatus = async (promo: Promotion) => {
    const nextStatus = promo.status === 'Aktif' ? 'Nonaktif' : 'Aktif';
    try {
      await api.patch(`/promotions/${promo.id}`, { status: nextStatus });
      fetchPromotions();
    } catch (err: any) {
      alert(err.response?.data?.message || 'Gagal mengubah status promosi');
    }
  };

  const handleDeletePromo = async (promo: Promotion) => {
    if (!confirm(`Hapus promosi "${promo.code} - ${promo.name}"?`)) return;
    try {
      await api.delete(`/promotions/${promo.id}`);
      fetchPromotions();
    } catch (err: any) {
      alert(err.response?.data?.message || 'Gagal menghapus promosi');
    }
  };

  // ── Filters ───────────────────────────────────────────────────────────────

  const filteredSellers = useMemo(() => {
    const q = searchSeller.toLowerCase();
    return sellers.filter((s) => {
      const matchSearch =
        (s.name || '').toLowerCase().includes(q) ||
        (s.storeName || '').toLowerCase().includes(q) ||
        (s.storeId || '').toLowerCase().includes(q) ||
        (s.email || '').toLowerCase().includes(q);
      const matchStatus =
        statusSellerFilter === 'all' ||
        (s.status || '').toLowerCase() === statusSellerFilter.toLowerCase();
      return matchSearch && matchStatus;
    });
  }, [sellers, searchSeller, statusSellerFilter]);

  const filteredProducts = useMemo(() => {
    const q = searchProduct.toLowerCase();
    return products.filter((p) => {
      const matchSearch =
        (p.name || '').toLowerCase().includes(q) ||
        (p.seller_name || '').toLowerCase().includes(q) ||
        (p.store_name || '').toLowerCase().includes(q) ||
        (p.sku || '').toLowerCase().includes(q);
      const matchCategory = categoryFilter === 'Semua' || p.category === categoryFilter;
      let matchStatus = true;
      if (statusProductFilter === 'active') matchStatus = p.status === 'Aktif';
      else if (statusProductFilter === 'low_stock') matchStatus = p.stock > 0 && p.stock <= p.min_stock_alert;
      else if (statusProductFilter === 'out_of_stock') matchStatus = p.stock === 0 || p.status === 'Habis';
      else if (statusProductFilter === 'review') matchStatus = p.status === 'Sedang Diperiksa';
      return matchSearch && matchCategory && matchStatus;
    });
  }, [products, searchProduct, categoryFilter, statusProductFilter]);

  const filteredOrders = useMemo(() => {
    const q = searchOrder.toLowerCase();
    return orders.filter((o) => {
      const matchSearch =
        (o.orderNumber || '').toLowerCase().includes(q) ||
        (o.buyerName || '').toLowerCase().includes(q) ||
        (o.storeName || '').toLowerCase().includes(q) ||
        (o.courier || '').toLowerCase().includes(q) ||
        (o.promoCode || '').toLowerCase().includes(q);
      const matchStatus =
        statusOrderFilter === 'all' ||
        (o.status || '').toLowerCase() === statusOrderFilter.toLowerCase();
      return matchSearch && matchStatus;
    });
  }, [orders, searchOrder, statusOrderFilter]);

  const filteredPromotions = useMemo(() => {
    return promotions.filter((p) => {
      const q = searchPromo.toLowerCase();
      const matchSearch =
        (p.code || '').toLowerCase().includes(q) ||
        (p.name || '').toLowerCase().includes(q) ||
        (p.storeName || '').toLowerCase().includes(q) ||
        (p.targetCategory || '').toLowerCase().includes(q);
      const matchStatus = statusPromoFilter === 'all' || (p.status || '').toLowerCase() === statusPromoFilter.toLowerCase();
      return matchSearch && matchStatus;
    });
  }, [promotions, searchPromo, statusPromoFilter]);

  const filteredReviews = useMemo(() => {
    return reviews.filter((r) => {
      const q = searchReview.toLowerCase();
      const matchSearch =
        (r.productName || '').toLowerCase().includes(q) ||
        (r.userName || '').toLowerCase().includes(q) ||
        (r.comment || '').toLowerCase().includes(q);
      const matchRating = ratingFilter === 'all' || Number(r.rating) === Number(ratingFilter);
      return matchSearch && matchRating;
    });
  }, [reviews, searchReview, ratingFilter]);

  return (
    <div className="space-y-6">
      {/* Header & Stats */}
      <div className="flex flex-col sm:flex-row sm:items-center sm:justify-between gap-4">
        <div>
          <h1 className="text-2xl font-bold text-[#1F3527] tracking-tight">Manajemen Seller Center</h1>
          <p className="text-xs text-[#687A6E] mt-1">
            Pantau dan kelola toko mitra tani, katalog produk agrikultur, serta pergerakan pesanan secara real-time.
          </p>
        </div>
      </div>

      {/* Unified KPI Summary Strip (replaces 4 detached cards) */}
      <div className="bg-white rounded-3xl border border-[#E4EDE7] shadow-[0_2px_14px_rgba(31,53,39,0.03)] grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 divide-y sm:divide-y-0 sm:divide-x divide-[#EBF2ED]">
        <div className="p-6 flex items-center gap-4">
          <div className="text-[#78A385] shrink-0">
            <svg className="w-6 h-6" fill="none" stroke="currentColor" viewBox="0 0 24 24">
              <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={1.6} d="M3 9l1.5-4.5h15L21 9m-18 0a2 2 0 002 2h14a2 2 0 002-2m-18 0v9a2 2 0 002 2h14a2 2 0 002-2V9m-9 4h4" />
            </svg>
          </div>
          <div>
            <p className="text-[11px] font-semibold text-[#687A6E] uppercase tracking-wider">Mitra Toko Seller</p>
            <p className="text-2xl font-bold text-[#1F3527] mt-0.5">{stats.totalSellers || sellers.length}</p>
          </div>
        </div>

        <div className="p-6 flex items-center gap-4">
          <div className="text-[#78A385] shrink-0">
            <svg className="w-6 h-6" fill="none" stroke="currentColor" viewBox="0 0 24 24">
              <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={1.6} d="M20 7l-8-4-8 4m16 0l-8 4m8-4v10l-8 4m0-10L4 7m8 4v10M4 7v10l8 4" />
            </svg>
          </div>
          <div>
            <p className="text-[11px] font-semibold text-[#687A6E] uppercase tracking-wider">Produk Agrikultur</p>
            <p className="text-2xl font-bold text-[#1F3527] mt-0.5">{stats.totalProducts || products.length}</p>
          </div>
        </div>

        <div className="p-6 flex items-center gap-4">
          <div className="text-[#B89B67] shrink-0">
            <svg className="w-6 h-6" fill="none" stroke="currentColor" viewBox="0 0 24 24">
              <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={1.6} d="M9 5H7a2 2 0 00-2 2v12a2 2 0 002 2h10a2 2 0 002-2V7a2 2 0 00-2-2h-2M9 5a2 2 0 002 2h2a2 2 0 002-2M9 5a2 2 0 012-2h2a2 2 0 012 2m-6 9l2 2 4-4" />
            </svg>
          </div>
          <div>
            <p className="text-[11px] font-semibold text-[#687A6E] uppercase tracking-wider">Total Pesanan</p>
            <p className="text-2xl font-bold text-[#1F3527] mt-0.5">{stats.totalOrders || orders.length}</p>
          </div>
        </div>

        <div className="p-6 flex items-center gap-4">
          <div className="text-[#78A385] shrink-0">
            <svg className="w-6 h-6" fill="none" stroke="currentColor" viewBox="0 0 24 24">
              <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={1.6} d="M3 10h18M7 15h1m4 0h1m-7 4h12a3 3 0 003-3V8a3 3 0 00-3-3H6a3 3 0 00-3 3v8a3 3 0 003 3z" />
            </svg>
          </div>
          <div>
            <p className="text-[11px] font-semibold text-[#687A6E] uppercase tracking-wider">Perputaran Omzet</p>
            <p className="text-xl font-bold text-[#1F3527] mt-0.5">
              Rp {(stats.totalRevenue || 0).toLocaleString('id-ID')}
            </p>
          </div>
        </div>
      </div>

      {/* Tabs Navigation */}
      <div className="bg-white rounded-3xl border border-[#E4EDE7] shadow-[0_2px_14px_rgba(31,53,39,0.03)] overflow-hidden">
        <div className="flex flex-wrap lg:flex-nowrap border-b border-[#EBF2ED] bg-[#F4F8F5] p-2 gap-1.5">
          <button
            onClick={() => setActiveTab('stores')}
            className={`flex-1 min-w-[150px] py-2.5 px-3.5 rounded-xl font-semibold text-xs sm:text-sm transition-colors flex items-center justify-center gap-2 ${activeTab === 'stores'
                ? 'bg-white text-[#1F3527] shadow-2xs'
                : 'text-[#687A6E] hover:text-[#1F3527]'
              }`}
          >
            <svg className="w-4 h-4 shrink-0 text-[#699677]" fill="none" stroke="currentColor" viewBox="0 0 24 24">
              <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={1.6} d="M3 9l1.5-4.5h15L21 9m-18 0a2 2 0 002 2h14a2 2 0 002-2m-18 0v9a2 2 0 002 2h14a2 2 0 002-2V9m-9 4h4" />
            </svg>
            <span>Toko & Penjual</span>
            <span className="text-xs px-2 py-0.5 rounded-full bg-[#EAF2EC] text-[#355840]">
              {sellers.length}
            </span>
          </button>

          <button
            onClick={() => setActiveTab('products')}
            className={`flex-1 min-w-[150px] py-2.5 px-3.5 rounded-xl font-semibold text-xs sm:text-sm transition-colors flex items-center justify-center gap-2 ${activeTab === 'products'
                ? 'bg-white text-[#1F3527] shadow-2xs'
                : 'text-[#687A6E] hover:text-[#1F3527]'
              }`}
          >
            <svg className="w-4 h-4 shrink-0 text-[#699677]" fill="none" stroke="currentColor" viewBox="0 0 24 24">
              <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={1.6} d="M20 7l-8-4-8 4m16 0l-8 4m8-4v10l-8 4m0-10L4 7m8 4v10M4 7v10l8 4" />
            </svg>
            <span>Katalog Produk</span>
            <span className="text-xs px-2 py-0.5 rounded-full bg-[#EAF2EC] text-[#355840]">
              {products.length}
            </span>
          </button>

          <button
            onClick={() => setActiveTab('orders')}
            className={`flex-1 min-w-[150px] py-2.5 px-3.5 rounded-xl font-semibold text-xs sm:text-sm transition-colors flex items-center justify-center gap-2 ${activeTab === 'orders'
                ? 'bg-white text-[#1F3527] shadow-2xs'
                : 'text-[#687A6E] hover:text-[#1F3527]'
              }`}
          >
            <svg className="w-4 h-4 shrink-0 text-[#699677]" fill="none" stroke="currentColor" viewBox="0 0 24 24">
              <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={1.6} d="M9 17a2 2 0 11-4 0 2 2 0 014 0zM19 17a2 2 0 11-4 0 2 2 0 014 0zM13 16V6a1 1 0 00-1-1H4a1 1 0 00-1 1v10a1 1 0 001 1h1m8-1a1 1 0 01-1 1H9m4-1V8a1 1 0 011-1h2.586a1 1 0 01.707.293l3.414 3.414a1 1 0 01.293.707V16a1 1 0 01-1 1h-1m-6-1a1 1 0 001 1h1M5 17a2 2 0 104 0m-4 0a2 2 0 114 0m6 0a2 2 0 104 0m-4 0a2 2 0 114 0" />
            </svg>
            <span>Pesanan</span>
            <span className="text-xs px-2 py-0.5 rounded-full bg-[#FBF3E4] text-[#8D6529]">
              {orders.length}
            </span>
          </button>

          <button
            onClick={() => setActiveTab('promotions')}
            className={`flex-1 min-w-[150px] py-2.5 px-3.5 rounded-xl font-semibold text-xs sm:text-sm transition-colors flex items-center justify-center gap-2 ${activeTab === 'promotions'
                ? 'bg-white text-[#1F3527] shadow-2xs'
                : 'text-[#687A6E] hover:text-[#1F3527]'
              }`}
          >
            <svg className="w-4 h-4 shrink-0 text-[#699677]" fill="none" stroke="currentColor" viewBox="0 0 24 24">
              <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={1.6} d="M7 7h.01M7 3h5c.512 0 1.024.195 1.414.586l7 7a2 2 0 010 2.828l-7 7a2 2 0 01-2.828 0l-7-7A1.994 1.994 0 013 12V7a4 4 0 014-4z" />
            </svg>
            <span>Promosi & Voucher</span>
            <span className="text-xs px-2 py-0.5 rounded-full bg-[#EAF2EC] text-[#355840]">
              {promotions.length}
            </span>
          </button>

          <button
            onClick={() => setActiveTab('reviews')}
            className={`flex-1 min-w-[150px] py-2.5 px-3.5 rounded-xl font-semibold text-xs sm:text-sm transition-colors flex items-center justify-center gap-2 ${activeTab === 'reviews'
                ? 'bg-white text-[#1F3527] shadow-2xs'
                : 'text-[#687A6E] hover:text-[#1F3527]'
              }`}
          >
            <svg className="w-4 h-4 shrink-0 text-[#B89B67]" fill="none" stroke="currentColor" viewBox="0 0 24 24">
              <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={1.6} d="M11.049 2.927c.3-.921 1.603-.921 1.902 0l1.519 4.674a1 1 0 00.95.69h4.915c.969 0 1.371 1.24.588 1.81l-3.976 2.888a1 1 0 00-.363 1.118l1.518 4.674c.3.922-.755 1.688-1.538 1.118l-3.976-2.888a1 1 0 00-1.176 0l-3.976 2.888c-.783.57-1.838-.197-1.538-1.118l1.518-4.674a1 1 0 00-.363-1.118l-3.976-2.888c-.784-.57-.38-1.81.588-1.81h4.914a1 1 0 00.951-.69l1.519-4.674z" />
            </svg>
            <span>Ulasan Pembeli</span>
            <span className="text-xs px-2 py-0.5 rounded-full bg-[#FBF3E4] text-[#8D6529]">
              {reviews.length}
            </span>
          </button>
        </div>

        {/* ── TAB 1: STORES ─────────────────────────────────────────────────── */}
        {activeTab === 'stores' && (
          <div className="p-6 space-y-4">
            <div className="flex flex-col sm:flex-row gap-3 items-center justify-between">
              <input
                type="text"
                placeholder="Cari toko atau nama seller..."
                value={searchSeller}
                onChange={(e) => setSearchSeller(e.target.value)}
                className="w-full sm:w-72 px-4 py-2 border border-[#DCE6DF] bg-[#F8FBF9] focus:bg-white rounded-xl text-sm text-[#1F3527] placeholder-[#98AA9E] focus:outline-none focus:ring-2 focus:ring-[#5A8C69]/20 focus:border-[#5A8C69]"
              />

              <div className="flex items-center gap-2 w-full sm:w-auto">
                <span className="text-xs font-medium text-[#687A6E]">Status:</span>
                <select
                  value={statusSellerFilter}
                  onChange={(e) => setStatusSellerFilter(e.target.value)}
                  className="px-3 py-2 border border-[#DCE6DF] bg-[#F8FBF9] focus:bg-white rounded-xl text-sm text-[#1F3527] focus:outline-none focus:ring-2 focus:ring-[#5A8C69]/20 focus:border-[#5A8C69]"
                >
                  <option value="all">Semua Status</option>
                  <option value="Seller Terverifikasi">Seller Terverifikasi</option>
                  <option value="Seller Aktif">Seller Aktif</option>
                  <option value="Akun Ditangguhkan">Akun Ditangguhkan</option>
                </select>
              </div>
            </div>

            {isLoadingSellers ? (
              <div className="py-12 text-center text-[#7D8F83] text-xs font-medium">Memuat data penjual...</div>
            ) : filteredSellers.length === 0 ? (
              <div className="py-12 text-center text-[#7D8F83] text-xs font-medium">Tidak ada toko seller yang cocok.</div>
            ) : (
              <div className="overflow-x-auto">
                <table className="w-full min-w-[920px] text-left text-sm text-[#687A6E]">
                  <thead className="bg-[#F4F8F5] border-y border-[#E4EDE7] text-[#4B7A59] uppercase text-xs font-semibold tracking-wider">
                    <tr>
                      <th className="px-4 py-3.5 min-w-[230px]">Toko / Penjual</th>
                      <th className="px-4 py-3.5 min-w-[260px]">Kontak & Alamat</th>
                      <th className="px-4 py-3.5 whitespace-nowrap">Rating / Ulasan</th>
                      <th className="px-4 py-3.5 whitespace-nowrap">Saldo Dompet</th>
                      <th className="px-4 py-3.5 whitespace-nowrap">Status</th>
                      <th className="px-4 py-3.5 text-right whitespace-nowrap">Aksi</th>
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-[#EFF5F1]">
                    {filteredSellers.map((s) => {
                      const sellerAvatarUrl = resolveAssetUrl(s.avatar);
                      return (
                      <tr key={s.id} className="hover:bg-[#F7FAF8] transition-colors align-top">
                        <td className="px-4 py-4">
                          <div className="flex items-start gap-3">
                            {sellerAvatarUrl ? (
                              <img
                                src={sellerAvatarUrl}
                                alt={s.storeName}
                                className="w-10 h-10 rounded-full object-cover border border-[#E4EDE7] shrink-0"
                                onError={(e) => {
                                  (e.target as HTMLImageElement).src = 'https://images.unsplash.com/photo-1534528741775-53994a69daeb?w=100';
                                }}
                              />
                            ) : (
                              <div className="w-10 h-10 rounded-full bg-[#EAF2EC] text-[#355840] font-bold text-xs flex items-center justify-center border border-[#E4EDE7] shrink-0">
                                {(s.storeName || s.name || 'T').charAt(0).toUpperCase()}
                              </div>
                            )}
                            <div className="min-w-0">
                              <p className="font-semibold text-[#1F3527] leading-snug">{s.storeName}</p>
                              <p className="text-xs text-[#687A6E] mt-0.5">{s.name}</p>
                              <p className="text-[11px] text-[#5A8C69] mt-1 whitespace-nowrap">
                                {typeof s.totalProducts === 'number' ? `${s.totalProducts} produk` : '0 produk'}
                                {' • '}
                                {typeof s.totalOrders === 'number' ? `${s.totalOrders} pesanan` : '0 pesanan'}
                              </p>
                            </div>
                          </div>
                        </td>
                        <td className="px-4 py-4">
                          <p className="text-xs font-semibold text-[#1F3527] whitespace-nowrap">{s.phone}</p>
                          <p className="text-xs text-[#7D8F83] mt-1 leading-relaxed whitespace-normal">{s.storeAddress || '-'}</p>
                        </td>
                        <td className="px-4 py-4 whitespace-nowrap">
                          <div className="flex items-center gap-1.5 font-semibold text-[#A37B3B]">
                            <svg className="w-4 h-4 text-[#D9A74E] fill-[#F4D99B] shrink-0" viewBox="0 0 24 24">
                              <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={1.6} stroke="currentColor" d="M11.049 2.927c.3-.921 1.603-.921 1.902 0l1.519 4.674a1 1 0 00.95.69h4.915c.969 0 1.371 1.24.588 1.81l-3.976 2.888a1 1 0 00-.363 1.118l1.518 4.674c.3.922-.755 1.688-1.538 1.118l-3.976-2.888a1 1 0 00-1.176 0l-3.976 2.888c-.783.57-1.838-.197-1.538-1.118l1.518-4.674a1 1 0 00-.363-1.118l-3.976-2.888c-.784-.57-.38-1.81.588-1.81h4.914a1 1 0 00.951-.69l1.519-4.674z" />
                            </svg>
                            <span>{Number(s.rating || 0).toFixed(1)}</span>
                            <span className="text-xs text-[#7D8F83] font-normal">({s.totalReview || 0})</span>
                          </div>
                        </td>
                        <td className="px-4 py-4 font-semibold text-[#1F3527] whitespace-nowrap">
                          Rp {(s.balance || 0).toLocaleString('id-ID')}
                        </td>
                        <td className="px-4 py-4 whitespace-nowrap">
                          <span
                            className={`inline-block px-3 py-1 text-xs font-semibold rounded-full whitespace-nowrap ${s.status === 'Seller Terverifikasi'
                                ? 'bg-[#EAF2EC] text-[#355840]'
                                : s.status === 'Akun Ditangguhkan'
                                  ? 'bg-[#FBF0F0] text-[#9E4747]'
                                  : 'bg-[#EEF4FA] text-[#385E82]'
                              }`}
                          >
                            {s.status}
                          </span>
                        </td>
                        <td className="px-4 py-4 text-right whitespace-nowrap">
                          <button
                            onClick={() => handleUpdateSellerStatus(s.id, s.status)}
                            className="px-3 py-1.5 text-xs font-semibold text-[#355840] bg-[#EFF5F1] hover:bg-[#E2EDE6] rounded-lg transition-colors"
                          >
                            {s.status === 'Seller Terverifikasi' ? 'Tangguhkan' : 'Verifikasi'}
                          </button>
                        </td>
                      </tr>
                      );
                    })}
                  </tbody>
                </table>
              </div>
            )}
          </div>
        )}

        {/* ── TAB 2: PRODUCTS ───────────────────────────────────────────────── */}
        {activeTab === 'products' && (
          <div className="p-6 space-y-4">
            <div className="flex flex-col sm:flex-row gap-3 items-center justify-between">
              <div className="flex flex-wrap items-center gap-2 w-full sm:w-auto">
                <input
                  type="text"
                  placeholder="Cari produk atau kategori..."
                  value={searchProduct}
                  onChange={(e) => setSearchProduct(e.target.value)}
                  className="px-4 py-2 border border-[#DCE6DF] bg-[#F8FBF9] focus:bg-white rounded-xl text-sm text-[#1F3527] placeholder-[#98AA9E] focus:outline-none focus:ring-2 focus:ring-[#5A8C69]/20 focus:border-[#5A8C69]"
                />

                <select
                  value={categoryFilter}
                  onChange={(e) => setCategoryFilter(e.target.value)}
                  className="px-3 py-2 border border-[#DCE6DF] bg-[#F8FBF9] focus:bg-white rounded-xl text-sm text-[#1F3527] focus:outline-none focus:ring-2 focus:ring-[#5A8C69]/20 focus:border-[#5A8C69]"
                >
                  <option value="Semua">Semua Kategori</option>
                  <option value="Pupuk">Pupuk</option>
                  <option value="Pestisida">Pestisida</option>
                  <option value="Benih">Benih</option>
                  <option value="Alat Pertanian">Alat Pertanian</option>
                </select>

                <select
                  value={statusProductFilter}
                  onChange={(e) => setStatusProductFilter(e.target.value)}
                  className="px-3 py-2 border border-[#DCE6DF] bg-[#F8FBF9] focus:bg-white rounded-xl text-sm text-[#1F3527] focus:outline-none focus:ring-2 focus:ring-[#5A8C69]/20 focus:border-[#5A8C69]"
                >
                  <option value="all">Semua Status</option>
                  <option value="active">Aktif</option>
                  <option value="low_stock">Stok Menipis</option>
                  <option value="out_of_stock">Habis</option>
                  <option value="review">Sedang Diperiksa</option>
                </select>
              </div>

              <button
                onClick={handleOpenAddProduct}
                className="w-full sm:w-auto px-4 py-2.5 bg-[#5A8C69] hover:bg-[#4B7A59] text-white rounded-xl text-xs font-semibold transition-colors flex items-center justify-center gap-2"
              >
                <span>+ Tambah Produk Baru</span>
              </button>
            </div>

            {isLoadingProducts ? (
              <div className="py-12 text-center text-[#7D8F83] text-xs font-medium">Memuat katalog produk seller...</div>
            ) : filteredProducts.length === 0 ? (
              <div className="py-12 text-center text-[#7D8F83] text-xs font-medium">Tidak ada produk yang sesuai.</div>
            ) : (
              <div className="overflow-x-auto">
                <table className="w-full min-w-[920px] text-left text-sm text-[#687A6E]">
                  <thead className="bg-[#F4F8F5] border-y border-[#E4EDE7] text-[#4B7A59] uppercase text-xs font-semibold tracking-wider">
                    <tr>
                      <th className="px-4 py-3 min-w-[230px]">Produk</th>
                      <th className="px-4 py-3 min-w-[180px]">Toko / Seller</th>
                      <th className="px-4 py-3 whitespace-nowrap">Kategori</th>
                      <th className="px-4 py-3 whitespace-nowrap">Harga</th>
                      <th className="px-4 py-3 whitespace-nowrap">Stok</th>
                      <th className="px-4 py-3 whitespace-nowrap">Status</th>
                      <th className="px-4 py-3 text-right whitespace-nowrap">Aksi</th>
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-[#EFF5F1]">
                    {filteredProducts.map((p) => (
                      <tr key={p.id} className="hover:bg-[#F7FAF8] transition-colors">
                        <td className="px-4 py-3">
                          <div className="flex items-center gap-3">
                            <div className="w-12 h-12 rounded-xl bg-[#F4F8F5] overflow-hidden flex-shrink-0 border border-[#E4EDE7]">
                              <img
                                src={getProductImageUrl(p.image, p.category)}
                                alt={p.name}
                                className="w-full h-full object-cover"
                                onError={(e) => {
                                  (e.target as HTMLImageElement).src = DEFAULT_FALLBACK_IMAGE;
                                }}
                              />
                            </div>
                            <div>
                              <p className="font-semibold text-[#1F3527]">{p.name}</p>
                              <div className="flex flex-wrap items-center gap-2 text-[11px] text-[#7D8F83] mt-0.5">
                                {p.sku && <span className="font-mono">SKU: {p.sku}</span>}
                                <span>Terjual: {p.sold_count || 0}</span>
                                <span>
                                  • ★ {Number(p.rating || 0).toFixed(1)} ({p.review_count || 0})
                                </span>
                              </div>
                            </div>
                          </div>
                        </td>
                        <td className="px-4 py-3 text-xs">
                          <p className="font-semibold text-[#1F3527]">{p.store_name || '-'}</p>
                          <p className="text-[#7D8F83]">{p.seller_name || '-'}</p>
                        </td>
                        <td className="px-4 py-3 whitespace-nowrap">
                          <span className="px-2.5 py-0.5 text-xs bg-[#F4F8F5] text-[#355840] rounded-lg font-medium whitespace-nowrap">
                            {p.category}
                          </span>
                        </td>
                        <td className="px-4 py-3 font-semibold text-[#1F3527] whitespace-nowrap">
                          <p>Rp {(p.price || 0).toLocaleString('id-ID')}</p>
                          {p.original_price && p.original_price > p.price && (
                            <p className="text-[11px] text-[#7D8F83] line-through font-normal">
                              Rp {p.original_price.toLocaleString('id-ID')}
                            </p>
                          )}
                        </td>
                        <td className="px-4 py-3 whitespace-nowrap">
                          <span
                            className={`font-semibold whitespace-nowrap ${p.stock === 0
                                ? 'text-[#9E4747]'
                                : p.stock <= p.min_stock_alert
                                  ? 'text-[#8D6529]'
                                  : 'text-[#1F3527]'
                              }`}
                          >
                            {p.stock} {p.unit}
                          </span>
                        </td>
                        <td className="px-4 py-3 whitespace-nowrap">
                          <span
                            className={`inline-block px-2.5 py-0.5 text-xs font-semibold rounded-full whitespace-nowrap ${p.status === 'Aktif'
                                ? 'bg-[#EAF2EC] text-[#355840]'
                                : p.status === 'Stok Menipis'
                                  ? 'bg-[#FBF3E4] text-[#8D6529]'
                                  : p.status === 'Habis'
                                    ? 'bg-[#FBF0F0] text-[#9E4747]'
                                    : 'bg-[#F4F8F5] text-[#687A6E]'
                              }`}
                          >
                            {p.status}
                          </span>
                        </td>
                        <td className="px-4 py-3 text-right space-x-2 whitespace-nowrap">
                          <button
                            onClick={() => handleOpenEditProduct(p)}
                            className="px-3 py-1 text-xs font-semibold bg-[#EFF5F1] text-[#355840] hover:bg-[#E2EDE6] rounded-lg transition-colors"
                          >
                            Edit
                          </button>
                          <button
                            onClick={() => handleDeleteProduct(p.id, p.name)}
                            className="px-3 py-1 text-xs font-semibold bg-[#FBF0F0] text-[#9E4747] hover:bg-[#F7E2E2] rounded-lg transition-colors"
                          >
                            Hapus
                          </button>
                        </td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
            )}
          </div>
        )}

        {/* ── TAB 3: ORDERS ─────────────────────────────────────────────────── */}
        {activeTab === 'orders' && (
          <div className="p-6 space-y-4">
            <div className="flex flex-col sm:flex-row gap-3 items-center justify-between">
              <input
                type="text"
                placeholder="Cari nomor pesanan, pembeli, kurir..."
                value={searchOrder}
                onChange={(e) => setSearchOrder(e.target.value)}
                className="w-full sm:w-72 px-4 py-2 border border-[#DCE6DF] bg-[#F8FBF9] focus:bg-white rounded-xl text-sm text-[#1F3527] placeholder-[#98AA9E] focus:outline-none focus:ring-2 focus:ring-[#5A8C69]/20 focus:border-[#5A8C69]"
              />

              <div className="flex items-center gap-2 w-full sm:w-auto">
                <span className="text-xs font-medium text-[#687A6E]">Status Pesanan:</span>
                <select
                  value={statusOrderFilter}
                  onChange={(e) => setStatusOrderFilter(e.target.value)}
                  className="px-3 py-2 border border-[#DCE6DF] bg-[#F8FBF9] focus:bg-white rounded-xl text-sm text-[#1F3527] focus:outline-none focus:ring-2 focus:ring-[#5A8C69]/20 focus:border-[#5A8C69]"
                >
                  <option value="all">Semua Status</option>
                  <option value="Diproses">Diproses</option>
                  <option value="Dikirim">Dikirim</option>
                  <option value="Selesai">Selesai</option>
                  <option value="Menunggu Pembayaran">Menunggu Pembayaran</option>
                  <option value="Dibatalkan">Dibatalkan</option>
                </select>
              </div>
            </div>

            {isLoadingOrders ? (
              <div className="py-12 text-center text-[#7D8F83] text-xs font-medium">Memuat transaksi pesanan seller...</div>
            ) : filteredOrders.length === 0 ? (
              <div className="py-12 text-center text-[#7D8F83] text-xs font-medium">Tidak ada pesanan yang sesuai filter.</div>
            ) : (
              <div className="overflow-x-auto">
                <table className="w-full min-w-[1040px] text-left text-sm text-[#687A6E]">
                  <thead className="bg-[#F4F8F5] border-y border-[#E4EDE7] text-[#4B7A59] uppercase text-xs font-semibold tracking-wider">
                    <tr>
                      <th className="px-4 py-3 whitespace-nowrap">No. Pesanan & Tanggal</th>
                      <th className="px-4 py-3 min-w-[150px]">Toko Penjual</th>
                      <th className="px-4 py-3 min-w-[240px]">Pembeli & Alamat</th>
                      <th className="px-4 py-3 min-w-[160px]">Item Dipesan</th>
                      <th className="px-4 py-3 min-w-[160px]">Kurir & Resi</th>
                      <th className="px-4 py-3 whitespace-nowrap">Total Transaksi</th>
                      <th className="px-4 py-3 whitespace-nowrap">Status</th>
                      <th className="px-4 py-3 text-right whitespace-nowrap">Aksi</th>
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-[#EFF5F1]">
                    {filteredOrders.map((o) => {
                      const buyerAvatarUrl = resolveAssetUrl(o.buyerAvatar);
                      const paid = isOrderPaid(o.paymentStatus);
                      return (
                      <tr key={o.id} className="hover:bg-[#F7FAF8] transition-colors align-top">
                        <td className="px-4 py-4 whitespace-nowrap">
                          <p className="font-mono font-bold text-[#1F3527]">{o.orderNumber}</p>
                          <p className="text-xs text-[#7D8F83]">{o.createdAt || o.dateCreated}</p>
                          {o.paymentMethod && (
                            <p className="text-[11px] text-[#687A6E] mt-0.5">{o.paymentMethod}</p>
                          )}
                        </td>
                        <td className="px-4 py-4 text-xs font-semibold text-[#1F3527]">
                          {o.storeName || '-'}
                        </td>
                        <td className="px-4 py-4">
                          <div className="flex items-start gap-2.5">
                            {buyerAvatarUrl ? (
                              <img
                                src={buyerAvatarUrl}
                                alt={o.buyerName}
                                className="w-8 h-8 rounded-full object-cover border border-[#E4EDE7] shrink-0"
                                onError={(e) => {
                                  (e.target as HTMLImageElement).style.display = 'none';
                                }}
                              />
                            ) : (
                              <div className="w-8 h-8 rounded-full bg-[#EAF2EC] text-[#355840] font-semibold text-xs flex items-center justify-center border border-[#E4EDE7] shrink-0">
                                {(o.buyerName || 'P').charAt(0).toUpperCase()}
                              </div>
                            )}
                            <div className="min-w-0">
                              <p className="font-semibold text-[#1F3527]">{o.buyerName}</p>
                              <p className="text-xs text-[#7D8F83] whitespace-nowrap">{o.buyerPhone}</p>
                              {o.buyerAddress && (
                                <p className="text-[11px] text-[#7D8F83] mt-0.5 leading-relaxed whitespace-normal">
                                  {o.buyerAddress}
                                </p>
                              )}
                            </div>
                          </div>
                        </td>
                        <td className="px-4 py-4 text-xs space-y-1">
                          {o.items?.map((it, idx) => (
                            <p key={idx} className="text-[#1F3527]">
                              {it.productName} <span className="font-semibold text-[#4B7A59]">x{it.quantity}</span>
                            </p>
                          ))}
                          {o.note && (
                            <p className="text-[11px] text-[#7D8F83] italic">Catatan: {o.note}</p>
                          )}
                        </td>
                        <td className="px-4 py-4 text-xs">
                          <p className="font-semibold text-[#1F3527]">
                            {o.courier || '-'}
                            {o.shippingService ? ` (${o.shippingService})` : ''}
                          </p>
                          <p className="text-[11px] text-[#687A6E]">
                            Ongkir Rp {(o.shippingFee || 0).toLocaleString('id-ID')}
                          </p>
                          {o.trackingNumber ? (
                            <p className="font-mono text-[#5A8C69] font-semibold mt-0.5">{o.trackingNumber}</p>
                          ) : (
                            <span className="text-[#7D8F83] italic">Belum ada resi</span>
                          )}
                        </td>
                        <td className="px-4 py-4">
                          <p className="font-semibold text-[#1F3527]">
                            Rp {(o.totalAmount || 0).toLocaleString('id-ID')}
                          </p>
                          {o.promoCode && (
                            <p className="text-[11px] text-[#5A8C69] font-medium mt-0.5">
                              Voucher {o.promoCode} (-Rp {(o.discountAmount || 0).toLocaleString('id-ID')})
                            </p>
                          )}
                        </td>
                        <td className="px-4 py-4">
                          <div className="space-y-1">
                            <span
                              className={`inline-block px-2.5 py-1 text-xs font-semibold rounded-full ${o.status === 'Selesai'
                                  ? 'bg-[#EAF2EC] text-[#355840]'
                                  : o.status === 'Dikirim'
                                    ? 'bg-[#EEF4FA] text-[#385E82]'
                                    : o.status === 'Diproses'
                                      ? 'bg-[#FBF3E4] text-[#8D6529]'
                                      : o.status === 'Dibatalkan'
                                        ? 'bg-[#FBF0F0] text-[#9E4747]'
                                        : 'bg-[#F4F8F5] text-[#687A6E]'
                                }`}
                            >
                              {o.status}
                            </span>
                            {o.paymentStatus && (
                              <div>
                                <span
                                  className={`inline-block px-2 py-0.5 text-[10px] font-semibold rounded-full ${paid
                                      ? 'bg-[#EAF2EC] text-[#355840]'
                                      : o.paymentStatus.toLowerCase().includes('batal') || o.paymentStatus.toLowerCase().includes('expire')
                                        ? 'bg-[#FBF0F0] text-[#9E4747]'
                                        : 'bg-[#FBF3E4] text-[#8D6529]'
                                    }`}
                                >
                                  {o.paymentStatus}
                                </span>
                              </div>
                            )}
                            {o.reviewed && (
                              <div>
                                <span className="inline-block px-2 py-0.5 text-[10px] font-medium rounded-full bg-[#F4F8F5] text-[#5A8C69]">
                                  Sudah Diulas
                                </span>
                              </div>
                            )}
                          </div>
                        </td>
                        <td className="px-4 py-4 text-right space-x-1.5 whitespace-nowrap">
                          <button
                            onClick={() => handleSyncMidtransStatus(o.orderNumber)}
                            disabled={syncingOrderId === o.orderNumber}
                            className="px-2.5 py-1.5 text-xs font-semibold bg-[#EFF5F1] text-[#355840] rounded-lg hover:bg-[#E2EDE6] transition-colors disabled:opacity-50"
                            title="Sinkronkan status transaksi langsung dari Midtrans Core API"
                          >
                            {syncingOrderId === o.orderNumber ? 'Mengecek...' : 'Cek Midtrans'}
                          </button>
                          <button
                            onClick={() => handleOpenUpdateOrder(o)}
                            className="px-3 py-1.5 text-xs font-semibold text-[#1F3527] bg-[#F4F8F5] hover:bg-[#EAF2EC] rounded-lg transition-colors"
                          >
                            Ubah Status
                          </button>
                        </td>
                      </tr>
                      );
                    })}
                  </tbody>
                </table>
              </div>
            )}
          </div>
        )}

        {/* ── TAB 4: PROMOTIONS ─────────────────────────────────────────────── */}
        {activeTab === 'promotions' && (
          <div className="p-6 space-y-4">
            <div className="flex flex-col sm:flex-row gap-3 items-center justify-between">
              <div className="flex flex-wrap items-center gap-2 w-full sm:w-auto">
                <input
                  type="text"
                  placeholder="Cari kode promo, nama, atau toko..."
                  value={searchPromo}
                  onChange={(e) => setSearchPromo(e.target.value)}
                  className="px-4 py-2 border border-[#DCE6DF] bg-[#F8FBF9] focus:bg-white rounded-xl text-sm text-[#1F3527] placeholder-[#98AA9E] focus:outline-none focus:ring-2 focus:ring-[#5A8C69]/20 focus:border-[#5A8C69]"
                />
                <select
                  value={statusPromoFilter}
                  onChange={(e) => setStatusPromoFilter(e.target.value)}
                  className="px-3 py-2 border border-[#DCE6DF] bg-[#F8FBF9] focus:bg-white rounded-xl text-sm text-[#1F3527] focus:outline-none focus:ring-2 focus:ring-[#5A8C69]/20 focus:border-[#5A8C69]"
                >
                  <option value="all">Semua Status</option>
                  <option value="Aktif">Aktif</option>
                  <option value="Nonaktif">Nonaktif</option>
                </select>
              </div>

              <button
                onClick={handleOpenAddPromo}
                className="w-full sm:w-auto px-4 py-2.5 bg-[#5A8C69] hover:bg-[#4B7A59] text-white rounded-xl text-xs font-semibold transition-colors flex items-center justify-center gap-2"
              >
                <span>+ Buat Promosi / Voucher</span>
              </button>
            </div>

            {isLoadingPromotions ? (
              <div className="py-12 text-center text-[#7D8F83] text-xs font-medium">Memuat data promosi & voucher...</div>
            ) : filteredPromotions.length === 0 ? (
              <div className="py-12 text-center text-[#7D8F83] text-xs font-medium">Belum ada promosi atau voucher yang cocok.</div>
            ) : (
              <div className="overflow-x-auto">
                <table className="w-full text-left text-sm text-[#687A6E]">
                  <thead className="bg-[#F4F8F5] border-y border-[#E4EDE7] text-[#4B7A59] uppercase text-xs font-semibold tracking-wider">
                    <tr>
                      <th className="px-4 py-3">Kode & Nama Promo</th>
                      <th className="px-4 py-3">Toko & Kategori</th>
                      <th className="px-4 py-3">Besaran Diskon</th>
                      <th className="px-4 py-3">Kuota</th>
                      <th className="px-4 py-3">Periode Berlaku</th>
                      <th className="px-4 py-3">Status</th>
                      <th className="px-4 py-3 text-right">Aksi</th>
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-[#EFF5F1]">
                    {filteredPromotions.map((promo) => (
                      <tr key={promo.id} className="hover:bg-[#F7FAF8] transition-colors">
                        <td className="px-4 py-4">
                          <span className="inline-block font-mono font-bold text-xs px-2.5 py-0.5 rounded-lg bg-[#EAF2EC] text-[#355840]">
                            {promo.code}
                          </span>
                          <p className="font-semibold text-[#1F3527] mt-1">{promo.name}</p>
                          <p className="text-[11px] text-[#7D8F83]">{promo.type}</p>
                        </td>
                        <td className="px-4 py-4 text-xs">
                          <p className="font-semibold text-[#1F3527]">{promo.storeName || 'Semua Toko'}</p>
                          <p className="text-[#7D8F83]">{promo.targetCategory || 'Semua Kategori'}</p>
                        </td>
                        <td className="px-4 py-4 text-xs">
                          <p className="font-semibold text-[#1F3527]">
                            {(promo.discountType || '').toLowerCase() === 'percentage' ||
                            (promo.discountType || '').toLowerCase() === 'persen'
                              ? `${promo.discountValue}%`
                              : `Rp ${(promo.discountValue || 0).toLocaleString('id-ID')}`}
                          </p>
                          <p className="text-[#7D8F83]">
                            Min. Rp {(promo.minPurchase || 0).toLocaleString('id-ID')}
                            {promo.maxDiscount > 0 ? ` • Maks Rp ${promo.maxDiscount.toLocaleString('id-ID')}` : ''}
                          </p>
                        </td>
                        <td className="px-4 py-4 text-xs font-semibold text-[#1F3527]">
                          {promo.usedCount || 0} / {promo.totalQuota || 0}
                        </td>
                        <td className="px-4 py-4 text-xs text-[#687A6E]">
                          <p>{promo.startDate ? promo.startDate.slice(0, 10) : '-'}</p>
                          <p className="text-[#7D8F83]">s/d {promo.endDate ? promo.endDate.slice(0, 10) : '-'}</p>
                        </td>
                        <td className="px-4 py-4">
                          <button
                            onClick={() => handleTogglePromoStatus(promo)}
                            className={`inline-block px-2.5 py-1 text-xs font-semibold rounded-full transition-colors ${promo.status === 'Aktif'
                                ? 'bg-[#EAF2EC] text-[#355840] hover:bg-[#DDECE1]'
                                : 'bg-[#F4F8F5] text-[#687A6E] hover:bg-[#E4EDE7]'
                              }`}
                            title="Klik untuk ubah status Aktif/Nonaktif"
                          >
                            {promo.status}
                          </button>
                        </td>
                        <td className="px-4 py-4 text-right space-x-2 whitespace-nowrap">
                          <button
                            onClick={() => handleOpenEditPromo(promo)}
                            className="px-3 py-1 text-xs font-semibold bg-[#EFF5F1] text-[#355840] hover:bg-[#E2EDE6] rounded-lg transition-colors"
                          >
                            Edit
                          </button>
                          <button
                            onClick={() => handleDeletePromo(promo)}
                            className="px-3 py-1 text-xs font-semibold bg-[#FBF0F0] text-[#9E4747] hover:bg-[#F7E2E2] rounded-lg transition-colors"
                          >
                            Hapus
                          </button>
                        </td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
            )}
          </div>
        )}

        {/* ── TAB 5: REVIEWS ────────────────────────────────────────────────── */}
        {activeTab === 'reviews' && (
          <div className="p-6 space-y-4">
            <div className="flex flex-col sm:flex-row gap-3 items-center justify-between">
              <input
                type="text"
                placeholder="Cari ulasan berdasarkan produk, pembeli, komentar..."
                value={searchReview}
                onChange={(e) => setSearchReview(e.target.value)}
                className="w-full sm:w-80 px-4 py-2 border border-[#DCE6DF] bg-[#F8FBF9] focus:bg-white rounded-xl text-sm text-[#1F3527] placeholder-[#98AA9E] focus:outline-none focus:ring-2 focus:ring-[#5A8C69]/20 focus:border-[#5A8C69]"
              />

              <div className="flex items-center gap-2 w-full sm:w-auto">
                <span className="text-xs font-medium text-[#687A6E]">Filter Rating:</span>
                <select
                  value={ratingFilter}
                  onChange={(e) => setRatingFilter(e.target.value)}
                  className="px-3 py-2 border border-[#DCE6DF] bg-[#F8FBF9] focus:bg-white rounded-xl text-sm text-[#1F3527] focus:outline-none focus:ring-2 focus:ring-[#5A8C69]/20 focus:border-[#5A8C69]"
                >
                  <option value="all">Semua Rating</option>
                  <option value="5">5 Bintang</option>
                  <option value="4">4 Bintang</option>
                  <option value="3">3 Bintang</option>
                  <option value="2">2 Bintang</option>
                  <option value="1">1 Bintang</option>
                </select>
              </div>
            </div>

            {isLoadingReviews ? (
              <div className="py-12 text-center text-[#7D8F83] text-xs font-medium">Memuat ulasan pembeli...</div>
            ) : filteredReviews.length === 0 ? (
              <div className="py-12 text-center text-[#7D8F83] text-xs font-medium">Belum ada ulasan pembeli di database.</div>
            ) : (
              <div className="divide-y divide-[#EFF5F1]">
                {filteredReviews.map((rev) => {
                  const userAvatarUrl = resolveAssetUrl(rev.userAvatar);
                  return (
                    <div key={rev.id} className="py-5 flex flex-col sm:flex-row gap-4 justify-between">
                      <div className="flex items-start gap-3.5">
                        {userAvatarUrl ? (
                          <img
                            src={userAvatarUrl}
                            alt={rev.userName}
                            className="w-10 h-10 rounded-full object-cover border border-[#E4EDE7] shrink-0"
                            onError={(e) => {
                              (e.target as HTMLImageElement).style.display = 'none';
                            }}
                          />
                        ) : (
                          <div className="w-10 h-10 rounded-full bg-[#EAF2EC] text-[#355840] font-bold text-xs flex items-center justify-center border border-[#E4EDE7] shrink-0">
                            {(rev.userName || 'U').charAt(0).toUpperCase()}
                          </div>
                        )}
                        <div className="space-y-1">
                          <div className="flex flex-wrap items-center gap-2">
                            <p className="font-semibold text-sm text-[#1F3527]">{rev.userName || 'Pembeli'}</p>
                            <span className="text-xs px-2 py-0.5 rounded-full bg-[#FBF3E4] text-[#8D6529] font-semibold">
                              ★ {rev.rating}/5
                            </span>
                            {rev.courierRating ? (
                              <span className="text-[11px] px-2 py-0.5 rounded-full bg-[#F4F8F5] text-[#687A6E]">
                                Kurir ★ {rev.courierRating}/5
                              </span>
                            ) : null}
                          </div>
                          <p className="text-xs font-medium text-[#5A8C69]">
                            {rev.productName}
                            {rev.variant ? ` • Varian: ${rev.variant}` : ''}
                          </p>
                          <p className="text-sm text-[#355840] leading-relaxed">
                            {rev.comment || 'Tidak ada komentar tertulis.'}
                          </p>
                          {Array.isArray(rev.photoPaths) && rev.photoPaths.length > 0 && (
                            <div className="flex flex-wrap gap-2 pt-2">
                              {rev.photoPaths.map((photo, idx) => {
                                const imgUrl = resolveAssetUrl(photo);
                                return imgUrl ? (
                                  <img
                                    key={idx}
                                    src={imgUrl}
                                    alt={`Foto ulasan ${idx + 1}`}
                                    className="w-14 h-14 rounded-xl object-cover border border-[#E4EDE7]"
                                  />
                                ) : null;
                              })}
                            </div>
                          )}
                        </div>
                      </div>
                      <div className="flex sm:flex-col items-center sm:items-end justify-between gap-2 shrink-0">
                        <p className="text-xs text-[#7D8F83]">
                          {rev.createdAt
                            ? new Date(rev.createdAt).toLocaleDateString('id-ID', {
                                day: '2-digit',
                                month: 'short',
                                year: 'numeric',
                              })
                            : '-'}
                        </p>
                        <button
                          onClick={() => handleDeleteReview(rev)}
                          disabled={deletingReviewId === rev.id}
                          className="px-3 py-1.5 text-xs font-semibold bg-[#FBF0F0] text-[#9E4747] hover:bg-[#F7E2E2] rounded-lg transition-colors disabled:opacity-50"
                        >
                          {deletingReviewId === rev.id ? 'Menghapus...' : 'Hapus Ulasan'}
                        </button>
                      </div>
                    </div>
                  );
                })}
              </div>
            )}
          </div>
        )}
      </div>

      {/* ── MODAL: ADD / EDIT PRODUCT ─────────────────────────────────────── */}
      {isProductModalOpen && (
        <div className="fixed inset-0 z-50 bg-[#1F3527]/35 backdrop-blur-xs flex items-center justify-center p-4 overflow-y-auto">
          <div className="bg-white rounded-3xl max-w-2xl w-full overflow-hidden border border-[#E4EDE7] shadow-xl my-8">
            <div className="px-6 py-5 bg-[#F4F8F5] border-b border-[#EBF2ED] flex justify-between items-center">
              <h3 className="text-base font-bold text-[#1F3527]">
                {editingProductId ? 'Edit Produk Seller' : 'Tambah Produk Seller Baru'}
              </h3>
              <button
                onClick={() => setIsProductModalOpen(false)}
                className="w-8 h-8 rounded-full bg-white hover:bg-[#EAF2EC] text-[#687A6E] border border-[#E4EDE7] flex items-center justify-center text-sm font-bold transition-colors"
              >
                ✕
              </button>
            </div>

            <div className="p-6">
              {productSubmitError && (
                <div className="mb-4 p-3 bg-[#FBF0F0] text-[#9E4747] text-xs rounded-xl border border-[#F3D8D8]">
                  {productSubmitError}
                </div>
              )}

              <form onSubmit={handleProductSubmit} className="space-y-4 text-sm">
                <div className="grid grid-cols-1 sm:grid-cols-3 gap-4">
                  <div className="sm:col-span-2">
                    <label className="block text-xs font-semibold text-[#355840] mb-1">Nama Produk *</label>
                    <input
                      type="text"
                      required
                      value={productForm.name}
                      onChange={(e) => setProductForm({ ...productForm, name: e.target.value })}
                      className="w-full px-3 py-2 border border-[#DCE6DF] bg-[#F8FBF9] focus:bg-white text-[#1F3527] rounded-xl focus:outline-none focus:ring-2 focus:ring-[#5A8C69]/20 focus:border-[#5A8C69]"
                    />
                  </div>

                  <div>
                    <label className="block text-xs font-semibold text-[#355840] mb-1">SKU Produk</label>
                    <input
                      type="text"
                      placeholder="Contoh: PPK-001"
                      value={productForm.sku}
                      onChange={(e) => setProductForm({ ...productForm, sku: e.target.value })}
                      className="w-full px-3 py-2 border border-[#DCE6DF] bg-[#F8FBF9] focus:bg-white text-[#1F3527] rounded-xl focus:outline-none focus:ring-2 focus:ring-[#5A8C69]/20 focus:border-[#5A8C69]"
                    />
                  </div>
                </div>

                <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
                  <div>
                    <label className="block text-xs font-semibold text-[#355840] mb-1">Kategori *</label>
                    <select
                      value={productForm.category}
                      onChange={(e) => setProductForm({ ...productForm, category: e.target.value })}
                      className="w-full px-3 py-2 border border-[#DCE6DF] bg-[#F8FBF9] focus:bg-white text-[#1F3527] rounded-xl focus:outline-none focus:ring-2 focus:ring-[#5A8C69]/20 focus:border-[#5A8C69]"
                    >
                      <option value="Pupuk">Pupuk</option>
                      <option value="Pestisida">Pestisida</option>
                      <option value="Benih">Benih</option>
                      <option value="Alat Pertanian">Alat Pertanian</option>
                    </select>
                  </div>

                  <div>
                    <label className="block text-xs font-semibold text-[#355840] mb-1">Subkategori</label>
                    <input
                      type="text"
                      placeholder="Contoh: Pupuk Organik Cair"
                      value={productForm.subcategory}
                      onChange={(e) => setProductForm({ ...productForm, subcategory: e.target.value })}
                      className="w-full px-3 py-2 border border-[#DCE6DF] bg-[#F8FBF9] focus:bg-white text-[#1F3527] rounded-xl focus:outline-none focus:ring-2 focus:ring-[#5A8C69]/20 focus:border-[#5A8C69]"
                    />
                  </div>
                </div>

                <div className="grid grid-cols-1 sm:grid-cols-4 gap-4">
                  <div>
                    <label className="block text-xs font-semibold text-[#355840] mb-1">Harga Jual (Rp) *</label>
                    <input
                      type="number"
                      required
                      value={productForm.price}
                      onChange={(e) => setProductForm({ ...productForm, price: e.target.value })}
                      className="w-full px-3 py-2 border border-[#DCE6DF] bg-[#F8FBF9] focus:bg-white text-[#1F3527] rounded-xl focus:outline-none focus:ring-2 focus:ring-[#5A8C69]/20 focus:border-[#5A8C69]"
                    />
                  </div>

                  <div>
                    <label className="block text-xs font-semibold text-[#355840] mb-1">Harga Coret (Rp)</label>
                    <input
                      type="number"
                      value={productForm.original_price}
                      onChange={(e) => setProductForm({ ...productForm, original_price: e.target.value })}
                      className="w-full px-3 py-2 border border-[#DCE6DF] bg-[#F8FBF9] focus:bg-white text-[#1F3527] rounded-xl focus:outline-none focus:ring-2 focus:ring-[#5A8C69]/20 focus:border-[#5A8C69]"
                    />
                  </div>

                  <div>
                    <label className="block text-xs font-semibold text-[#355840] mb-1">Stok Tersedia *</label>
                    <input
                      type="number"
                      required
                      value={productForm.stock}
                      onChange={(e) => setProductForm({ ...productForm, stock: e.target.value })}
                      className="w-full px-3 py-2 border border-[#DCE6DF] bg-[#F8FBF9] focus:bg-white text-[#1F3527] rounded-xl focus:outline-none focus:ring-2 focus:ring-[#5A8C69]/20 focus:border-[#5A8C69]"
                    />
                  </div>

                  <div>
                    <label className="block text-xs font-semibold text-[#355840] mb-1">Satuan</label>
                    <input
                      type="text"
                      value={productForm.unit}
                      onChange={(e) => setProductForm({ ...productForm, unit: e.target.value })}
                      placeholder="Pcs, Botol (1L), Sak"
                      className="w-full px-3 py-2 border border-[#DCE6DF] bg-[#F8FBF9] focus:bg-white text-[#1F3527] rounded-xl focus:outline-none focus:ring-2 focus:ring-[#5A8C69]/20 focus:border-[#5A8C69]"
                    />
                  </div>
                </div>

                <div className="grid grid-cols-1 sm:grid-cols-3 gap-4">
                  <div>
                    <label className="block text-xs font-semibold text-[#355840] mb-1">Nama Toko</label>
                    {sellers.length > 0 ? (
                      <select
                        value={productForm.store_name}
                        onChange={(e) => {
                          const found = sellers.find((s) => s.storeName === e.target.value);
                          setProductForm({
                            ...productForm,
                            store_name: e.target.value,
                            seller_name: found?.name || productForm.seller_name,
                            seller_contact: found?.phone || productForm.seller_contact,
                            location: found?.storeAddress || productForm.location,
                          });
                        }}
                        className="w-full px-3 py-2 border border-[#DCE6DF] bg-[#F8FBF9] focus:bg-white text-[#1F3527] rounded-xl focus:outline-none focus:ring-2 focus:ring-[#5A8C69]/20 focus:border-[#5A8C69]"
                      >
                        {!sellers.some((s) => s.storeName === productForm.store_name) && productForm.store_name && (
                          <option value={productForm.store_name}>{productForm.store_name}</option>
                        )}
                        {sellers.map((s) => (
                          <option key={s.id} value={s.storeName}>
                            {s.storeName}
                          </option>
                        ))}
                      </select>
                    ) : (
                      <input
                        type="text"
                        value={productForm.store_name}
                        onChange={(e) => setProductForm({ ...productForm, store_name: e.target.value })}
                        className="w-full px-3 py-2 border border-[#DCE6DF] bg-[#F8FBF9] focus:bg-white text-[#1F3527] rounded-xl focus:outline-none focus:ring-2 focus:ring-[#5A8C69]/20 focus:border-[#5A8C69]"
                      />
                    )}
                  </div>

                  <div>
                    <label className="block text-xs font-semibold text-[#355840] mb-1">Lokasi Toko</label>
                    <input
                      type="text"
                      value={productForm.location}
                      onChange={(e) => setProductForm({ ...productForm, location: e.target.value })}
                      placeholder="Indramayu, Jawa Barat"
                      className="w-full px-3 py-2 border border-[#DCE6DF] bg-[#F8FBF9] focus:bg-white text-[#1F3527] rounded-xl focus:outline-none focus:ring-2 focus:ring-[#5A8C69]/20 focus:border-[#5A8C69]"
                    />
                  </div>

                  <div>
                    <label className="block text-xs font-semibold text-[#355840] mb-1">Status Produk</label>
                    <select
                      value={productForm.status}
                      onChange={(e) => setProductForm({ ...productForm, status: e.target.value })}
                      className="w-full px-3 py-2 border border-[#DCE6DF] bg-[#F8FBF9] focus:bg-white text-[#1F3527] rounded-xl focus:outline-none focus:ring-2 focus:ring-[#5A8C69]/20 focus:border-[#5A8C69]"
                    >
                      <option value="Aktif">Aktif</option>
                      <option value="Stok Menipis">Stok Menipis</option>
                      <option value="Habis">Habis</option>
                      <option value="Sedang Diperiksa">Sedang Diperiksa</option>
                    </select>
                  </div>
                </div>

                <div>
                  <label className="block text-xs font-semibold text-[#355840] mb-1">Gambar Produk (Unggah atau URL)</label>
                  <div className="flex flex-col sm:flex-row gap-3 items-start sm:items-center">
                    <div className="w-16 h-16 rounded-2xl bg-[#F4F8F5] border border-[#DCE6DF] overflow-hidden shrink-0 flex items-center justify-center">
                      {productForm.image ? (
                        <img
                          src={getProductImageUrl(productForm.image, productForm.category)}
                          alt="Preview"
                          className="w-full h-full object-cover"
                        />
                      ) : (
                        <span className="text-[11px] text-[#7D8F83]">Preview</span>
                      )}
                    </div>
                    <div className="flex-1 w-full space-y-2">
                      <input
                        type="text"
                        value={productForm.image}
                        onChange={(e) => setProductForm({ ...productForm, image: e.target.value })}
                        placeholder="/assets/gambar.jpg atau https://..."
                        className="w-full px-3 py-2 border border-[#DCE6DF] bg-[#F8FBF9] focus:bg-white text-[#1F3527] rounded-xl focus:outline-none focus:ring-2 focus:ring-[#5A8C69]/20 focus:border-[#5A8C69]"
                      />
                      <label className="inline-flex items-center gap-2 px-3 py-1.5 rounded-xl bg-[#EAF2EC] hover:bg-[#DDECE1] text-[#355840] text-xs font-semibold cursor-pointer transition-colors">
                        <input
                          type="file"
                          accept="image/*"
                          onChange={handleUploadProductImage}
                          disabled={isUploadingImage}
                          className="hidden"
                        />
                        <span>{isUploadingImage ? 'Mengunggah gambar...' : 'Unggah Gambar dari Perangkat'}</span>
                      </label>
                    </div>
                  </div>
                </div>

                <div>
                  <label className="block text-xs font-semibold text-[#355840] mb-1">Deskripsi Produk</label>
                  <textarea
                    rows={3}
                    value={productForm.description}
                    onChange={(e) => setProductForm({ ...productForm, description: e.target.value })}
                    className="w-full px-3 py-2 border border-[#DCE6DF] bg-[#F8FBF9] focus:bg-white text-[#1F3527] rounded-xl focus:outline-none focus:ring-2 focus:ring-[#5A8C69]/20 focus:border-[#5A8C69]"
                  ></textarea>
                </div>

                <div className="flex justify-end gap-3 pt-4 border-t border-[#EBF2ED]">
                  <button
                    type="button"
                    onClick={() => setIsProductModalOpen(false)}
                    className="px-4 py-2 rounded-xl font-semibold text-[#687A6E] bg-[#F4F8F5] hover:bg-[#EAF2EC] text-xs"
                  >
                    Batal
                  </button>
                  <button
                    type="submit"
                    disabled={isProductSubmitting}
                    className="px-5 py-2 bg-[#5A8C69] hover:bg-[#4B7A59] text-white rounded-xl font-semibold text-xs disabled:opacity-50 transition-colors"
                  >
                    {isProductSubmitting ? 'Menyimpan...' : 'Simpan Produk'}
                  </button>
                </div>
              </form>
            </div>
          </div>
        </div>
      )}

      {/* ── MODAL: UPDATE ORDER STATUS ────────────────────────────────────── */}
      {selectedOrder && (
        <div className="fixed inset-0 z-50 bg-[#1F3527]/35 backdrop-blur-xs flex items-center justify-center p-4">
          <div className="bg-white rounded-3xl max-w-md w-full overflow-hidden border border-[#E4EDE7] shadow-xl">
            <div className="px-6 py-4 bg-[#F4F8F5] border-b border-[#EBF2ED]">
              <h3 className="text-base font-bold text-[#1F3527]">Update Status Pesanan</h3>
              <p className="text-xs text-[#687A6E] mt-0.5 font-mono font-semibold">
                {selectedOrder.orderNumber} - Pembeli: {selectedOrder.buyerName}
              </p>
            </div>

            <div className="p-6 space-y-4 text-sm">
              <div>
                <label className="block text-xs font-semibold text-[#355840] mb-1">Pilih Status Baru</label>
                <select
                  value={newOrderStatus}
                  onChange={(e) => setNewOrderStatus(e.target.value)}
                  className="w-full px-3 py-2 border border-[#DCE6DF] bg-[#F8FBF9] focus:bg-white text-[#1F3527] rounded-xl focus:outline-none focus:ring-2 focus:ring-[#5A8C69]/20 focus:border-[#5A8C69]"
                >
                  <option value="Menunggu Pembayaran">Menunggu Pembayaran</option>
                  <option value="Diproses">Diproses</option>
                  <option value="Dikirim">Dikirim</option>
                  <option value="Selesai">Selesai</option>
                  <option value="Dibatalkan">Dibatalkan</option>
                </select>
              </div>

              <div>
                <label className="block text-xs font-semibold text-[#355840] mb-1">Nomor Resi Pengiriman</label>
                <input
                  type="text"
                  placeholder="Contoh: AGC-SBG-99210"
                  value={newTrackingNo}
                  onChange={(e) => setNewTrackingNo(e.target.value)}
                  className="w-full px-3 py-2 border border-[#DCE6DF] bg-[#F8FBF9] focus:bg-white text-[#1F3527] rounded-xl focus:outline-none focus:ring-2 focus:ring-[#5A8C69]/20 focus:border-[#5A8C69]"
                />
              </div>

                <div className="flex justify-end gap-3 pt-4 border-t border-[#EBF2ED]">
                  <button
                    type="button"
                    onClick={() => setSelectedOrder(null)}
                    className="px-4 py-2 rounded-xl font-semibold text-[#687A6E] bg-[#F4F8F5] hover:bg-[#EAF2EC] text-xs"
                  >
                    Batal
                  </button>
                  <button
                    type="button"
                    onClick={handleSaveOrderStatus}
                    disabled={isUpdatingOrder}
                    className="px-5 py-2 bg-[#5A8C69] hover:bg-[#4B7A59] text-white rounded-xl font-semibold text-xs disabled:opacity-50 transition-colors"
                  >
                    {isUpdatingOrder ? 'Menyimpan...' : 'Simpan Perubahan'}
                  </button>
                </div>
            </div>
          </div>
        </div>
      )}

      {/* ── MODAL: ADD / EDIT PROMOTION ───────────────────────────────────── */}
      {isPromoModalOpen && (
        <div className="fixed inset-0 z-50 bg-[#1F3527]/35 backdrop-blur-xs flex items-center justify-center p-4 overflow-y-auto">
          <div className="bg-white rounded-3xl max-w-xl w-full overflow-hidden border border-[#E4EDE7] shadow-xl my-8">
            <div className="px-6 py-5 bg-[#F4F8F5] border-b border-[#EBF2ED] flex justify-between items-center">
              <h3 className="text-base font-bold text-[#1F3527]">
                {editingPromoId ? 'Edit Promosi / Voucher' : 'Buat Promosi / Voucher Baru'}
              </h3>
              <button
                onClick={() => setIsPromoModalOpen(false)}
                className="w-8 h-8 rounded-full bg-white hover:bg-[#EAF2EC] text-[#687A6E] border border-[#E4EDE7] flex items-center justify-center text-sm font-bold transition-colors"
              >
                ✕
              </button>
            </div>

            <div className="p-6">
              {promoSubmitError && (
                <div className="mb-4 p-3 bg-[#FBF0F0] text-[#9E4747] text-xs rounded-xl border border-[#F3D8D8]">
                  {promoSubmitError}
                </div>
              )}

              <form onSubmit={handlePromoSubmit} className="space-y-4 text-sm">
                <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
                  <div>
                    <label className="block text-xs font-semibold text-[#355840] mb-1">Kode Promo *</label>
                    <input
                      type="text"
                      required
                      placeholder="PANEN20"
                      value={promoForm.code}
                      onChange={(e) => setPromoForm({ ...promoForm, code: e.target.value.toUpperCase() })}
                      className="w-full px-3 py-2 border border-[#DCE6DF] bg-[#F8FBF9] focus:bg-white text-[#1F3527] font-mono rounded-xl focus:outline-none focus:ring-2 focus:ring-[#5A8C69]/20 focus:border-[#5A8C69]"
                    />
                  </div>
                  <div>
                    <label className="block text-xs font-semibold text-[#355840] mb-1">Nama Promosi *</label>
                    <input
                      type="text"
                      required
                      placeholder="Diskon Musim Tanam"
                      value={promoForm.name}
                      onChange={(e) => setPromoForm({ ...promoForm, name: e.target.value })}
                      className="w-full px-3 py-2 border border-[#DCE6DF] bg-[#F8FBF9] focus:bg-white text-[#1F3527] rounded-xl focus:outline-none focus:ring-2 focus:ring-[#5A8C69]/20 focus:border-[#5A8C69]"
                    />
                  </div>
                </div>

                <div className="grid grid-cols-1 sm:grid-cols-3 gap-4">
                  <div>
                    <label className="block text-xs font-semibold text-[#355840] mb-1">Tipe</label>
                    <select
                      value={promoForm.type}
                      onChange={(e) => setPromoForm({ ...promoForm, type: e.target.value })}
                      className="w-full px-3 py-2 border border-[#DCE6DF] bg-[#F8FBF9] focus:bg-white text-[#1F3527] rounded-xl focus:outline-none focus:ring-2 focus:ring-[#5A8C69]/20 focus:border-[#5A8C69]"
                    >
                      <option value="Voucher">Voucher</option>
                      <option value="Flash Sale">Flash Sale</option>
                      <option value="Gratis Ongkir">Gratis Ongkir</option>
                    </select>
                  </div>
                  <div>
                    <label className="block text-xs font-semibold text-[#355840] mb-1">Jenis Potongan</label>
                    <select
                      value={promoForm.discountType}
                      onChange={(e) => setPromoForm({ ...promoForm, discountType: e.target.value })}
                      className="w-full px-3 py-2 border border-[#DCE6DF] bg-[#F8FBF9] focus:bg-white text-[#1F3527] rounded-xl focus:outline-none focus:ring-2 focus:ring-[#5A8C69]/20 focus:border-[#5A8C69]"
                    >
                      <option value="percentage">Persen (%)</option>
                      <option value="fixed">Nominal (Rp)</option>
                    </select>
                  </div>
                  <div>
                    <label className="block text-xs font-semibold text-[#355840] mb-1">Nilai Diskon *</label>
                    <input
                      type="number"
                      required
                      value={promoForm.discountValue}
                      onChange={(e) => setPromoForm({ ...promoForm, discountValue: e.target.value })}
                      className="w-full px-3 py-2 border border-[#DCE6DF] bg-[#F8FBF9] focus:bg-white text-[#1F3527] rounded-xl focus:outline-none focus:ring-2 focus:ring-[#5A8C69]/20 focus:border-[#5A8C69]"
                    />
                  </div>
                </div>

                <div className="grid grid-cols-1 sm:grid-cols-3 gap-4">
                  <div>
                    <label className="block text-xs font-semibold text-[#355840] mb-1">Min. Belanja (Rp)</label>
                    <input
                      type="number"
                      value={promoForm.minPurchase}
                      onChange={(e) => setPromoForm({ ...promoForm, minPurchase: e.target.value })}
                      className="w-full px-3 py-2 border border-[#DCE6DF] bg-[#F8FBF9] focus:bg-white text-[#1F3527] rounded-xl focus:outline-none focus:ring-2 focus:ring-[#5A8C69]/20 focus:border-[#5A8C69]"
                    />
                  </div>
                  <div>
                    <label className="block text-xs font-semibold text-[#355840] mb-1">Maks. Diskon (Rp)</label>
                    <input
                      type="number"
                      value={promoForm.maxDiscount}
                      onChange={(e) => setPromoForm({ ...promoForm, maxDiscount: e.target.value })}
                      className="w-full px-3 py-2 border border-[#DCE6DF] bg-[#F8FBF9] focus:bg-white text-[#1F3527] rounded-xl focus:outline-none focus:ring-2 focus:ring-[#5A8C69]/20 focus:border-[#5A8C69]"
                    />
                  </div>
                  <div>
                    <label className="block text-xs font-semibold text-[#355840] mb-1">Total Kuota *</label>
                    <input
                      type="number"
                      required
                      value={promoForm.totalQuota}
                      onChange={(e) => setPromoForm({ ...promoForm, totalQuota: e.target.value })}
                      className="w-full px-3 py-2 border border-[#DCE6DF] bg-[#F8FBF9] focus:bg-white text-[#1F3527] rounded-xl focus:outline-none focus:ring-2 focus:ring-[#5A8C69]/20 focus:border-[#5A8C69]"
                    />
                  </div>
                </div>

                <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
                  <div>
                    <label className="block text-xs font-semibold text-[#355840] mb-1">Toko Penjual</label>
                    {sellers.length > 0 ? (
                      <select
                        value={promoForm.storeName}
                        onChange={(e) => {
                          const storeName = e.target.value;
                          const found = sellers.find((s) => s.storeName === storeName);
                          setPromoForm({
                            ...promoForm,
                            storeName,
                            sellerId: storeName ? (found?.storeId || found?.id || '') : '',
                          });
                        }}
                        className="w-full px-3 py-2 border border-[#DCE6DF] bg-[#F8FBF9] focus:bg-white text-[#1F3527] rounded-xl focus:outline-none focus:ring-2 focus:ring-[#5A8C69]/20 focus:border-[#5A8C69]"
                      >
                        <option value="">Semua Toko</option>
                        {sellers.map((s) => (
                          <option key={s.id} value={s.storeName}>
                            {s.storeName}
                          </option>
                        ))}
                      </select>
                    ) : (
                      <input
                        type="text"
                        value={promoForm.storeName}
                        onChange={(e) => setPromoForm({ ...promoForm, storeName: e.target.value })}
                        className="w-full px-3 py-2 border border-[#DCE6DF] bg-[#F8FBF9] focus:bg-white text-[#1F3527] rounded-xl focus:outline-none focus:ring-2 focus:ring-[#5A8C69]/20 focus:border-[#5A8C69]"
                      />
                    )}
                  </div>

                  <div>
                    <label className="block text-xs font-semibold text-[#355840] mb-1">Target Kategori</label>
                    <select
                      value={promoForm.targetCategory}
                      onChange={(e) => setPromoForm({ ...promoForm, targetCategory: e.target.value })}
                      className="w-full px-3 py-2 border border-[#DCE6DF] bg-[#F8FBF9] focus:bg-white text-[#1F3527] rounded-xl focus:outline-none focus:ring-2 focus:ring-[#5A8C69]/20 focus:border-[#5A8C69]"
                    >
                      <option value="Semua Kategori">Semua Kategori</option>
                      <option value="Pupuk">Pupuk</option>
                      <option value="Pestisida">Pestisida</option>
                      <option value="Benih">Benih</option>
                      <option value="Alat Pertanian">Alat Pertanian</option>
                    </select>
                  </div>
                </div>

                <div className="grid grid-cols-1 sm:grid-cols-3 gap-4">
                  <div>
                    <label className="block text-xs font-semibold text-[#355840] mb-1">Tanggal Mulai *</label>
                    <input
                      type="date"
                      required
                      value={promoForm.startDate}
                      onChange={(e) => setPromoForm({ ...promoForm, startDate: e.target.value })}
                      className="w-full px-3 py-2 border border-[#DCE6DF] bg-[#F8FBF9] focus:bg-white text-[#1F3527] rounded-xl focus:outline-none focus:ring-2 focus:ring-[#5A8C69]/20 focus:border-[#5A8C69]"
                    />
                  </div>
                  <div>
                    <label className="block text-xs font-semibold text-[#355840] mb-1">Tanggal Berakhir *</label>
                    <input
                      type="date"
                      required
                      value={promoForm.endDate}
                      onChange={(e) => setPromoForm({ ...promoForm, endDate: e.target.value })}
                      className="w-full px-3 py-2 border border-[#DCE6DF] bg-[#F8FBF9] focus:bg-white text-[#1F3527] rounded-xl focus:outline-none focus:ring-2 focus:ring-[#5A8C69]/20 focus:border-[#5A8C69]"
                    />
                  </div>
                  <div>
                    <label className="block text-xs font-semibold text-[#355840] mb-1">Status</label>
                    <select
                      value={promoForm.status}
                      onChange={(e) => setPromoForm({ ...promoForm, status: e.target.value })}
                      className="w-full px-3 py-2 border border-[#DCE6DF] bg-[#F8FBF9] focus:bg-white text-[#1F3527] rounded-xl focus:outline-none focus:ring-2 focus:ring-[#5A8C69]/20 focus:border-[#5A8C69]"
                    >
                      <option value="Aktif">Aktif</option>
                      <option value="Nonaktif">Nonaktif</option>
                    </select>
                  </div>
                </div>

                <div className="flex justify-end gap-3 pt-4 border-t border-[#EBF2ED]">
                  <button
                    type="button"
                    onClick={() => setIsPromoModalOpen(false)}
                    className="px-4 py-2 rounded-xl font-semibold text-[#687A6E] bg-[#F4F8F5] hover:bg-[#EAF2EC] text-xs"
                  >
                    Batal
                  </button>
                  <button
                    type="submit"
                    disabled={isPromoSubmitting}
                    className="px-5 py-2 bg-[#5A8C69] hover:bg-[#4B7A59] text-white rounded-xl font-semibold text-xs disabled:opacity-50 transition-colors"
                  >
                    {isPromoSubmitting ? 'Menyimpan...' : 'Simpan Promosi'}
                  </button>
                </div>
              </form>
            </div>
          </div>
        </div>
      )}
    </div>
  );
}
