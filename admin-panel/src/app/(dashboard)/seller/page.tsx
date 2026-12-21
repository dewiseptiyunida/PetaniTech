'use client';
import { useEffect, useState, useMemo } from 'react';
import api, { resolveAssetUrl } from '@/lib/api';
import { useDialog } from '@/components/DialogProvider';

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
  ktpNumber?: string;
  ktpImage?: string;
  npwpNumber?: string;
  npwpImage?: string;
  verificationNote?: string;
  verifiedAt?: string;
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
  sellerId?: string;
  sellerName?: string;
  storeName?: string;
  storeAvatar?: string;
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
  const { showAlert, showConfirm } = useDialog();
  const [activeTab, setActiveTab] = useState<'stores' | 'products' | 'orders' | 'promotions' | 'reviews'>('stores');
  const [selectedSellerAccountId, setSelectedSellerAccountId] = useState<string>('all');
  const [stats, setStats] = useState<SellerStats>({ totalSellers: 0, totalProducts: 0, totalOrders: 0, totalRevenue: 0 });

  // ── Stores State ──────────────────────────────────────────────────────────
  const [sellers, setSellers] = useState<Seller[]>([]);
  const [isLoadingSellers, setIsLoadingSellers] = useState(true);
  const [searchSeller, setSearchSeller] = useState('');
  const [statusSellerFilter, setStatusSellerFilter] = useState('all');
  const [inspectingSeller, setInspectingSeller] = useState<Seller | null>(null);
  const [verificationNoteInput, setVerificationNoteInput] = useState('');
  const [isUpdatingSellerStatus, setIsUpdatingSellerStatus] = useState(false);
  const [zoomedDocUrl, setZoomedDocUrl] = useState<string | null>(null);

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
  const [sellerReviewFilter, setSellerReviewFilter] = useState('all');
  const [deletingReviewId, setDeletingReviewId] = useState<string | null>(null);

  const rejectNegativeAlert = (label: string, setErr?: (msg: string) => void) => {
    const msg = `${label} tidak boleh bernilai minus (minimal 0).`;
    if (setErr) setErr(msg);
    void showAlert(msg, { title: 'Input Tidak Valid', variant: 'warning' });
  };

  const handleNegativeKeyDown = (
    e: React.KeyboardEvent<HTMLInputElement>,
    label: string,
    setErr?: (msg: string) => void
  ) => {
    if (e.key === '-') {
      e.preventDefault();
      rejectNegativeAlert(label, setErr);
    }
  };

  const isNegativeNumericInput = (raw: string): boolean => {
    const trimmed = raw.trim();
    if (!trimmed) return false;
    if (trimmed.includes('-')) return true;
    const n = Number(trimmed);
    return !Number.isNaN(n) && n < 0;
  };

  const handleDeleteReview = async (rev: ProductReview) => {
    const ok = await showConfirm(
      `Hapus ulasan dari "${rev.userName || 'Pembeli'}" untuk produk "${rev.productName}"?`,
      { title: 'Hapus Ulasan', confirmText: 'Ya, Hapus', variant: 'danger' }
    );
    if (!ok) return;
    setDeletingReviewId(rev.id);
    try {
      await api.delete(`/admin/reviews/${rev.id}`);
      await Promise.all([fetchReviews(), fetchProducts(), fetchSellers()]);
    } catch (err: any) {
      void showAlert(err.response?.data?.message || err.response?.data?.error || 'Gagal menghapus ulasan.', {
        title: 'Gagal Menghapus',
        variant: 'danger',
      });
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

  const handleOpenInspectSeller = (seller: Seller) => {
    setInspectingSeller(seller);
    setVerificationNoteInput(seller.verificationNote || '');
  };

  const handleApplySellerStatus = async (
    sellerId: string,
    nextStatus: string,
    verificationNote?: string
  ) => {
    setIsUpdatingSellerStatus(true);
    try {
      await api.put(`/admin/sellers/${sellerId}/status`, {
        status: nextStatus,
        verificationNote: verificationNote?.trim() || '',
      });
      setInspectingSeller(null);
      await Promise.all([fetchSellers(), fetchStats()]);
    } catch (err: unknown) {
      const e = err as { response?: { data?: { error?: string } } };
      void showAlert(e?.response?.data?.error || 'Gagal mengubah status seller', {
        title: 'Gagal Memperbarui Status',
        variant: 'danger',
      });
    } finally {
      setIsUpdatingSellerStatus(false);
    }
  };

  const handleUpdateSellerStatus = async (sellerId: string, currentStatus: string) => {
    const nextStatus =
      currentStatus === 'Seller Terverifikasi'
        ? 'Akun Ditangguhkan'
        : 'Seller Terverifikasi';

    const ok = await showConfirm(`Ubah status toko seller ini menjadi "${nextStatus}"?`, {
      title: 'Konfirmasi Status Seller',
      confirmText: 'Ya, Ubah Status',
      variant: nextStatus === 'Akun Ditangguhkan' ? 'danger' : 'info',
    });
    if (!ok) return;
    await handleApplySellerStatus(sellerId, nextStatus);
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
    setProductSubmitError('');

    const priceNum = Number(productForm.price);
    const origPriceNum = productForm.original_price.trim()
      ? Number(productForm.original_price)
      : priceNum;
    const stockNum = Number(productForm.stock);

    if (
      isNegativeNumericInput(productForm.price) ||
      isNegativeNumericInput(productForm.original_price) ||
      isNegativeNumericInput(productForm.stock) ||
      priceNum < 0 ||
      origPriceNum < 0 ||
      stockNum < 0
    ) {
      rejectNegativeAlert('Harga jual, harga coret, dan stok', setProductSubmitError);
      return;
    }

    setIsProductSubmitting(true);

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
        price: priceNum || 0,
        original_price: origPriceNum || priceNum || 0,
        stock: stockNum || 0,
        min_stock_alert: Math.max(0, Number(productForm.min_stock_alert) || 10),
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
    const ok = await showConfirm(`Hapus produk "${name}" dari katalog?`, {
      title: 'Hapus Produk',
      confirmText: 'Ya, Hapus',
      variant: 'danger',
    });
    if (!ok) return;
    try {
      await api.delete(`/seller/products/${id}`);
      fetchProducts();
      fetchStats();
    } catch (err: any) {
      void showAlert(err.response?.data?.error || 'Gagal menghapus produk', {
        title: 'Gagal Menghapus',
        variant: 'danger',
      });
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
      void showAlert(err.response?.data?.message || 'Gagal memperbarui status pesanan', {
        title: 'Gagal Memperbarui',
        variant: 'danger',
      });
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
      void showAlert(
        `Nomor Pesanan: ${orderNumber}\nStatus Pembayaran: ${paymentStatus}\nStatus Pesanan: ${orderStatus}`,
        { title: 'Hasil Sinkronisasi Midtrans', variant: 'info' }
      );
      fetchOrders();
      fetchStats();
    } catch (err: any) {
      void showAlert('Gagal mengecek status Midtrans: ' + (err.response?.data?.message || err.message), {
        title: 'Gagal Sinkronisasi',
        variant: 'danger',
      });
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
    setPromoSubmitError('');

    const discountValNum = Number(promoForm.discountValue);
    const maxDiscNum = promoForm.maxDiscount.trim() ? Number(promoForm.maxDiscount) : 0;
    const minPurchNum = promoForm.minPurchase.trim() ? Number(promoForm.minPurchase) : 0;
    const quotaNum = Number(promoForm.totalQuota);

    if (
      isNegativeNumericInput(promoForm.discountValue) ||
      isNegativeNumericInput(promoForm.maxDiscount) ||
      isNegativeNumericInput(promoForm.minPurchase) ||
      isNegativeNumericInput(promoForm.totalQuota) ||
      discountValNum < 0 ||
      maxDiscNum < 0 ||
      minPurchNum < 0 ||
      quotaNum < 0
    ) {
      rejectNegativeAlert('Nilai diskon, min. belanja, maks. diskon, dan kuota', setPromoSubmitError);
      return;
    }

    setIsPromoSubmitting(true);
    try {
      const payload = {
        sellerId: promoForm.sellerId.trim(),
        storeName: promoForm.storeName.trim(),
        code: promoForm.code.trim().toUpperCase(),
        name: promoForm.name.trim(),
        type: promoForm.type,
        discountType: promoForm.discountType,
        discountValue: discountValNum || 0,
        maxDiscount: maxDiscNum || 0,
        minPurchase: minPurchNum || 0,
        targetCategory: promoForm.targetCategory,
        startDate: promoForm.startDate,
        endDate: promoForm.endDate,
        status: promoForm.status,
        totalQuota: quotaNum || 100,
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
      void showAlert(err.response?.data?.message || 'Gagal mengubah status promosi', {
        title: 'Gagal Memperbarui',
        variant: 'danger',
      });
    }
  };

  const handleDeletePromo = async (promo: Promotion) => {
    const ok = await showConfirm(`Hapus promosi "${promo.code} - ${promo.name}"?`, {
      title: 'Hapus Promosi',
      confirmText: 'Ya, Hapus',
      variant: 'danger',
    });
    if (!ok) return;
    try {
      await api.delete(`/promotions/${promo.id}`);
      fetchPromotions();
    } catch (err: any) {
      void showAlert(err.response?.data?.message || 'Gagal menghapus promosi', {
        title: 'Gagal Menghapus',
        variant: 'danger',
      });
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

  const selectedSellerAccount = useMemo(() => {
    if (selectedSellerAccountId === 'all') return null;
    return sellers.find((s) => s.id === selectedSellerAccountId || s.userId === selectedSellerAccountId || s.storeId === selectedSellerAccountId) || null;
  }, [sellers, selectedSellerAccountId]);

  const sellerMatchIds = useMemo(() => {
    if (!selectedSellerAccount) return new Set<string>();
    return new Set(
      [selectedSellerAccount.id, selectedSellerAccount.userId, selectedSellerAccount.storeId]
        .filter((v): v is string => Boolean(v && v.trim()))
        .map((v) => v.trim().toLowerCase())
    );
  }, [selectedSellerAccount]);

  const matchesSelectedSeller = useMemo(() => {
    return (item: { sellerId?: string; storeName?: string; sellerName?: string }) => {
      if (!selectedSellerAccount) return true;
      const itemId = (item.sellerId || '').trim().toLowerCase();
      if (itemId && sellerMatchIds.has(itemId)) return true;
      const targetStore = (selectedSellerAccount.storeName || '').trim().toLowerCase();
      const targetName = (selectedSellerAccount.name || '').trim().toLowerCase();
      const itemStore = (item.storeName || '').trim().toLowerCase();
      const itemSeller = (item.sellerName || '').trim().toLowerCase();
      if (targetStore && itemStore && itemStore === targetStore) return true;
      if (targetName && itemSeller && itemSeller === targetName) return true;
      return false;
    };
  }, [selectedSellerAccount, sellerMatchIds]);

  const sellerScopedProducts = useMemo(
    () =>
      products.filter((p) =>
        matchesSelectedSeller({ storeName: p.store_name, sellerName: p.seller_name })
      ),
    [products, matchesSelectedSeller]
  );

  const sellerScopedOrders = useMemo(
    () =>
      orders.filter((o) =>
        matchesSelectedSeller({ sellerId: o.sellerId, storeName: o.storeName })
      ),
    [orders, matchesSelectedSeller]
  );

  const sellerScopedPromotions = useMemo(
    () =>
      promotions.filter((p) =>
        matchesSelectedSeller({ sellerId: p.sellerId, storeName: p.storeName })
      ),
    [promotions, matchesSelectedSeller]
  );

  const sellerScopedReviews = useMemo(
    () =>
      reviews.filter((r) =>
        matchesSelectedSeller({
          sellerId: r.sellerId,
          storeName: r.storeName,
          sellerName: r.sellerName,
        })
      ),
    [reviews, matchesSelectedSeller]
  );

  const displayedStats = useMemo(() => {
    if (!selectedSellerAccount) {
      return {
        totalSellers: stats.totalSellers || sellers.length,
        totalProducts: stats.totalProducts || products.length,
        totalOrders: stats.totalOrders || orders.length,
        totalRevenue: stats.totalRevenue || 0,
      };
    }
    const revenue = sellerScopedOrders.reduce(
      (sum, o) => (isOrderPaid(o.paymentStatus) ? sum + (Number(o.totalAmount) || 0) : sum),
      0
    );
    return {
      totalSellers: 1,
      totalProducts: sellerScopedProducts.length,
      totalOrders: sellerScopedOrders.length,
      totalRevenue: revenue,
    };
  }, [selectedSellerAccount, stats, sellers.length, products.length, orders.length, sellerScopedOrders, sellerScopedProducts.length]);

  const filteredProducts = useMemo(() => {
    const q = searchProduct.toLowerCase();
    return sellerScopedProducts.filter((p) => {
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
  }, [sellerScopedProducts, searchProduct, categoryFilter, statusProductFilter]);

  const filteredOrders = useMemo(() => {
    const q = searchOrder.toLowerCase();
    return sellerScopedOrders.filter((o) => {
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
  }, [sellerScopedOrders, searchOrder, statusOrderFilter]);

  const filteredPromotions = useMemo(() => {
    return sellerScopedPromotions.filter((p) => {
      const q = searchPromo.toLowerCase();
      const matchSearch =
        (p.code || '').toLowerCase().includes(q) ||
        (p.name || '').toLowerCase().includes(q) ||
        (p.storeName || '').toLowerCase().includes(q) ||
        (p.targetCategory || '').toLowerCase().includes(q);
      const matchStatus = statusPromoFilter === 'all' || (p.status || '').toLowerCase() === statusPromoFilter.toLowerCase();
      return matchSearch && matchStatus;
    });
  }, [sellerScopedPromotions, searchPromo, statusPromoFilter]);

  const sellerReviewGroups = useMemo(() => {
    const map = new Map<
      string,
      {
        key: string;
        sellerId: string;
        storeName: string;
        sellerName: string;
        storeAvatar: string;
        count: number;
        avgRating: number;
        totalStars: number;
      }
    >();

    for (const s of sellers) {
      const key = s.id || s.storeName;
      if (!key) continue;
      map.set(key, {
        key,
        sellerId: s.id,
        storeName: s.storeName || s.name,
        sellerName: s.name,
        storeAvatar: s.avatar || '',
        count: 0,
        avgRating: 0,
        totalStars: 0,
      });
    }

    for (const r of reviews) {
      const key = r.sellerId || r.storeName || 'unknown';
      const existing = map.get(key) || {
        key,
        sellerId: r.sellerId || '',
        storeName: r.storeName || 'Toko Tidak Diketahui',
        sellerName: r.sellerName || '-',
        storeAvatar: r.storeAvatar || '',
        count: 0,
        avgRating: 0,
        totalStars: 0,
      };
      existing.count += 1;
      existing.totalStars += Number(r.rating) || 0;
      existing.avgRating = Number((existing.totalStars / existing.count).toFixed(1));
      if (!existing.storeAvatar && r.storeAvatar) existing.storeAvatar = r.storeAvatar;
      map.set(key, existing);
    }

    return Array.from(map.values());
  }, [sellers, reviews]);

  const filteredReviews = useMemo(() => {
    return sellerScopedReviews.filter((r) => {
      const q = searchReview.toLowerCase();
      const matchSearch =
        (r.productName || '').toLowerCase().includes(q) ||
        (r.userName || '').toLowerCase().includes(q) ||
        (r.storeName || '').toLowerCase().includes(q) ||
        (r.sellerName || '').toLowerCase().includes(q) ||
        (r.comment || '').toLowerCase().includes(q);
      const matchRating = ratingFilter === 'all' || Number(r.rating) === Number(ratingFilter);
      const revSellerKey = r.sellerId || r.storeName || 'unknown';
      const matchSeller = sellerReviewFilter === 'all' || revSellerKey === sellerReviewFilter;
      return matchSearch && matchRating && matchSeller;
    });
  }, [sellerScopedReviews, searchReview, ratingFilter, sellerReviewFilter]);

  return (
    <div className="space-y-6">
      {/* Header & Stats */}
      <div className="flex flex-col lg:flex-row lg:items-center lg:justify-between gap-4">
        <div>
          <h1 className="text-2xl font-bold text-[#183326] tracking-tight">Manajemen Seller Center</h1>
          <p className="text-xs text-[#64746A] mt-1">
            Pantau dan kelola toko mitra tani, katalog produk agrikultur, serta pergerakan pesanan secara real-time.
          </p>
        </div>

        <div className="flex flex-wrap items-center gap-2">
          <select
            value={selectedSellerAccountId}
            onChange={(e) => setSelectedSellerAccountId(e.target.value)}
            aria-label="Filter data berdasarkan akun seller"
            className="px-4 py-2.5 rounded-2xl border border-[#DDE8E0] bg-white text-xs sm:text-sm font-medium text-[#183326] shadow-[0_2px_10px_rgba(31,53,39,0.03)] focus:outline-none focus:ring-2 focus:ring-[#40916C]/30"
          >
            <option value="all">Semua Akun Seller ({sellers.length})</option>
            {sellers.map((s) => (
              <option key={s.id} value={s.id}>
                {s.storeName || s.name} - {s.name} ({s.email})
              </option>
            ))}
          </select>
          {selectedSellerAccount && (
            <button
              onClick={() => setSelectedSellerAccountId('all')}
              className="px-3.5 py-2.5 rounded-2xl text-xs font-semibold bg-[#F2FBF5] text-[#31572C] border border-[#DDE8E0] hover:bg-[#EAF4EE] transition-colors"
            >
              Reset Filter
            </button>
          )}
        </div>
      </div>

      {selectedSellerAccount && (
        <div className="bg-[#EAF4EE] border border-[#CFE2D5] rounded-2xl px-4 py-3 flex flex-col sm:flex-row sm:items-center sm:justify-between gap-2">
          <div className="text-xs text-[#183326]">
            Menampilkan data khusus akun seller{' '}
            <span className="font-bold">{selectedSellerAccount.storeName || selectedSellerAccount.name}</span>{' '}
            ({selectedSellerAccount.name} | {selectedSellerAccount.email})
          </div>
          <span className="text-[11px] font-semibold px-2.5 py-1 rounded-full bg-white text-[#31572C] w-fit">
            {selectedSellerAccount.status}
          </span>
        </div>
      )}

      {/* Unified KPI Summary Strip (replaces 4 detached cards) */}
      <div className="bg-white rounded-3xl border border-[#DDE8E0] shadow-[0_2px_14px_rgba(31,53,39,0.03)] grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 divide-y sm:divide-y-0 sm:divide-x divide-[#DDE8E0]">
        <div className="p-6 flex items-center gap-4">
          <div className="text-[#629D70] shrink-0">
            <svg className="w-6 h-6" fill="none" stroke="currentColor" viewBox="0 0 24 24">
              <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={1.6} d="M3 9l1.5-4.5h15L21 9m-18 0a2 2 0 002 2h14a2 2 0 002-2m-18 0v9a2 2 0 002 2h14a2 2 0 002-2V9m-9 4h4" />
            </svg>
          </div>
          <div>
            <p className="text-[11px] font-semibold text-[#64746A] uppercase tracking-wider">Mitra Toko Seller</p>
            <p className="text-2xl font-bold text-[#183326] mt-0.5">{displayedStats.totalSellers}</p>
          </div>
        </div>

        <div className="p-6 flex items-center gap-4">
          <div className="text-[#629D70] shrink-0">
            <svg className="w-6 h-6" fill="none" stroke="currentColor" viewBox="0 0 24 24">
              <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={1.6} d="M20 7l-8-4-8 4m16 0l-8 4m8-4v10l-8 4m0-10L4 7m8 4v10M4 7v10l8 4" />
            </svg>
          </div>
          <div>
            <p className="text-[11px] font-semibold text-[#64746A] uppercase tracking-wider">Produk Agrikultur</p>
            <p className="text-2xl font-bold text-[#183326] mt-0.5">{displayedStats.totalProducts}</p>
          </div>
        </div>

        <div className="p-6 flex items-center gap-4">
          <div className="text-[#B89B67] shrink-0">
            <svg className="w-6 h-6" fill="none" stroke="currentColor" viewBox="0 0 24 24">
              <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={1.6} d="M9 5H7a2 2 0 00-2 2v12a2 2 0 002 2h10a2 2 0 002-2V7a2 2 0 00-2-2h-2M9 5a2 2 0 002 2h2a2 2 0 002-2M9 5a2 2 0 012-2h2a2 2 0 012 2m-6 9l2 2 4-4" />
            </svg>
          </div>
          <div>
            <p className="text-[11px] font-semibold text-[#64746A] uppercase tracking-wider">Total Pesanan</p>
            <p className="text-2xl font-bold text-[#183326] mt-0.5">{displayedStats.totalOrders}</p>
          </div>
        </div>

        <div className="p-6 flex items-center gap-4">
          <div className="text-[#629D70] shrink-0">
            <svg className="w-6 h-6" fill="none" stroke="currentColor" viewBox="0 0 24 24">
              <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={1.6} d="M3 10h18M7 15h1m4 0h1m-7 4h12a3 3 0 003-3V8a3 3 0 00-3-3H6a3 3 0 00-3 3v8a3 3 0 003 3z" />
            </svg>
          </div>
          <div>
            <p className="text-[11px] font-semibold text-[#64746A] uppercase tracking-wider">Perputaran Omzet</p>
            <p className="text-xl font-bold text-[#183326] mt-0.5">
              Rp {(displayedStats.totalRevenue || 0).toLocaleString('id-ID')}
            </p>
          </div>
        </div>
      </div>

      {/* Tabs Navigation */}
      <div className="bg-white rounded-3xl border border-[#DDE8E0] shadow-[0_2px_14px_rgba(31,53,39,0.03)] overflow-hidden">
        <div className="flex flex-wrap lg:flex-nowrap border-b border-[#DDE8E0] bg-[#F2FBF5] p-2 gap-1.5">
          <button
            onClick={() => setActiveTab('stores')}
            className={`flex-1 min-w-[150px] py-2.5 px-3.5 rounded-xl font-semibold text-xs sm:text-sm transition-colors flex items-center justify-center gap-2 ${activeTab === 'stores'
                ? 'bg-white text-[#183326] shadow-2xs'
                : 'text-[#64746A] hover:text-[#183326]'
              }`}
          >
            <svg className="w-4 h-4 shrink-0 text-[#629D70]" fill="none" stroke="currentColor" viewBox="0 0 24 24">
              <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={1.6} d="M3 9l1.5-4.5h15L21 9m-18 0a2 2 0 002 2h14a2 2 0 002-2m-18 0v9a2 2 0 002 2h14a2 2 0 002-2V9m-9 4h4" />
            </svg>
            <span>Toko & Penjual</span>
            <span className="text-xs px-2 py-0.5 rounded-full bg-[#EAF4EE] text-[#31572C]">
              {sellers.length}
            </span>
          </button>

          <button
            onClick={() => setActiveTab('products')}
            className={`flex-1 min-w-[150px] py-2.5 px-3.5 rounded-xl font-semibold text-xs sm:text-sm transition-colors flex items-center justify-center gap-2 ${activeTab === 'products'
                ? 'bg-white text-[#183326] shadow-2xs'
                : 'text-[#64746A] hover:text-[#183326]'
              }`}
          >
            <svg className="w-4 h-4 shrink-0 text-[#629D70]" fill="none" stroke="currentColor" viewBox="0 0 24 24">
              <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={1.6} d="M20 7l-8-4-8 4m16 0l-8 4m8-4v10l-8 4m0-10L4 7m8 4v10M4 7v10l8 4" />
            </svg>
            <span>Katalog Produk</span>
            <span className="text-xs px-2 py-0.5 rounded-full bg-[#EAF4EE] text-[#31572C]">
              {sellerScopedProducts.length}
            </span>
          </button>

          <button
            onClick={() => setActiveTab('orders')}
            className={`flex-1 min-w-[150px] py-2.5 px-3.5 rounded-xl font-semibold text-xs sm:text-sm transition-colors flex items-center justify-center gap-2 ${activeTab === 'orders'
                ? 'bg-white text-[#183326] shadow-2xs'
                : 'text-[#64746A] hover:text-[#183326]'
              }`}
          >
            <svg className="w-4 h-4 shrink-0 text-[#629D70]" fill="none" stroke="currentColor" viewBox="0 0 24 24">
              <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={1.6} d="M9 17a2 2 0 11-4 0 2 2 0 014 0zM19 17a2 2 0 11-4 0 2 2 0 014 0zM13 16V6a1 1 0 00-1-1H4a1 1 0 00-1 1v10a1 1 0 001 1h1m8-1a1 1 0 01-1 1H9m4-1V8a1 1 0 011-1h2.586a1 1 0 01.707.293l3.414 3.414a1 1 0 01.293.707V16a1 1 0 01-1 1h-1m-6-1a1 1 0 001 1h1M5 17a2 2 0 104 0m-4 0a2 2 0 114 0m6 0a2 2 0 104 0m-4 0a2 2 0 114 0" />
            </svg>
            <span>Pesanan</span>
            <span className="text-xs px-2 py-0.5 rounded-full bg-[#FBF3E4] text-[#8D6529]">
              {sellerScopedOrders.length}
            </span>
          </button>

          <button
            onClick={() => setActiveTab('promotions')}
            className={`flex-1 min-w-[150px] py-2.5 px-3.5 rounded-xl font-semibold text-xs sm:text-sm transition-colors flex items-center justify-center gap-2 ${activeTab === 'promotions'
                ? 'bg-white text-[#183326] shadow-2xs'
                : 'text-[#64746A] hover:text-[#183326]'
              }`}
          >
            <svg className="w-4 h-4 shrink-0 text-[#629D70]" fill="none" stroke="currentColor" viewBox="0 0 24 24">
              <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={1.6} d="M7 7h.01M7 3h5c.512 0 1.024.195 1.414.586l7 7a2 2 0 010 2.828l-7 7a2 2 0 01-2.828 0l-7-7A1.994 1.994 0 013 12V7a4 4 0 014-4z" />
            </svg>
            <span>Promosi & Voucher</span>
            <span className="text-xs px-2 py-0.5 rounded-full bg-[#EAF4EE] text-[#31572C]">
              {sellerScopedPromotions.length}
            </span>
          </button>

          <button
            onClick={() => setActiveTab('reviews')}
            className={`flex-1 min-w-[150px] py-2.5 px-3.5 rounded-xl font-semibold text-xs sm:text-sm transition-colors flex items-center justify-center gap-2 ${activeTab === 'reviews'
                ? 'bg-white text-[#183326] shadow-2xs'
                : 'text-[#64746A] hover:text-[#183326]'
              }`}
          >
            <svg className="w-4 h-4 shrink-0 text-[#B89B67]" fill="none" stroke="currentColor" viewBox="0 0 24 24">
              <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={1.6} d="M11.049 2.927c.3-.921 1.603-.921 1.902 0l1.519 4.674a1 1 0 00.95.69h4.915c.969 0 1.371 1.24.588 1.81l-3.976 2.888a1 1 0 00-.363 1.118l1.518 4.674c.3.922-.755 1.688-1.538 1.118l-3.976-2.888a1 1 0 00-1.176 0l-3.976 2.888c-.783.57-1.838-.197-1.538-1.118l1.518-4.674a1 1 0 00-.363-1.118l-3.976-2.888c-.784-.57-.38-1.81.588-1.81h4.914a1 1 0 00.951-.69l1.519-4.674z" />
            </svg>
            <span>Ulasan Pembeli</span>
            <span className="text-xs px-2 py-0.5 rounded-full bg-[#FBF3E4] text-[#8D6529]">
              {sellerScopedReviews.length}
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
                className="w-full sm:w-72 px-4 py-2 border border-[#DDE8E0] bg-[#FAF9F6] focus:bg-white rounded-xl text-sm text-[#183326] placeholder-[#A3B4A5] focus:outline-none focus:ring-2 focus:ring-[#40916C]/20 focus:border-[#40916C]"
              />

              <div className="flex items-center gap-2 w-full sm:w-auto">
                <span className="text-xs font-medium text-[#64746A]">Status:</span>
                <select
                  value={statusSellerFilter}
                  onChange={(e) => setStatusSellerFilter(e.target.value)}
                  className="px-3 py-2 border border-[#DDE8E0] bg-[#FAF9F6] focus:bg-white rounded-xl text-sm text-[#183326] focus:outline-none focus:ring-2 focus:ring-[#40916C]/20 focus:border-[#40916C]"
                >
                  <option value="all">Semua Status</option>
                  <option value="Menunggu Verifikasi">Menunggu Verifikasi</option>
                  <option value="Seller Terverifikasi">Seller Terverifikasi</option>
                  <option value="Verifikasi Ditolak">Verifikasi Ditolak</option>
                  <option value="Seller Aktif">Seller Aktif</option>
                  <option value="Akun Ditangguhkan">Akun Ditangguhkan</option>
                </select>
              </div>
            </div>

            {isLoadingSellers ? (
              <div className="py-12 text-center text-[#7E9180] text-xs font-medium">Memuat data penjual...</div>
            ) : filteredSellers.length === 0 ? (
              <div className="py-12 text-center text-[#7E9180] text-xs font-medium">Tidak ada toko seller yang cocok.</div>
            ) : (
              <div className="overflow-x-auto">
                <table className="w-full min-w-[1060px] text-left text-sm text-[#64746A]">
                  <thead className="bg-[#F2FBF5] border-y border-[#DDE8E0] text-[#367B5C] uppercase text-xs font-semibold tracking-wider">
                    <tr>
                      <th className="px-4 py-3.5 min-w-[220px]">Toko / Penjual</th>
                      <th className="px-4 py-3.5 min-w-[240px]">Kontak & Alamat</th>
                      <th className="px-4 py-3.5 min-w-[190px]">Dokumen KTP & NPWP</th>
                      <th className="px-4 py-3.5 whitespace-nowrap">Rating / Ulasan</th>
                      <th className="px-4 py-3.5 whitespace-nowrap">Saldo Dompet</th>
                      <th className="px-4 py-3.5 whitespace-nowrap">Status</th>
                      <th className="px-4 py-3.5 text-right whitespace-nowrap">Aksi</th>
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-[#F2FBF5]">
                    {filteredSellers.map((s) => {
                      const sellerAvatarUrl = resolveAssetUrl(s.avatar);
                      const hasKtp = Boolean(s.ktpImage?.trim());
                      const hasNpwp = Boolean(s.npwpImage?.trim());
                      const docsComplete = hasKtp && hasNpwp;
                      return (
                      <tr key={s.id} className="hover:bg-[#F2FBF5] transition-colors align-top">
                        <td className="px-4 py-4">
                          <div className="flex items-start gap-3">
                            {sellerAvatarUrl ? (
                              <img
                                src={sellerAvatarUrl}
                                alt={s.storeName}
                                className="w-10 h-10 rounded-full object-cover border border-[#DDE8E0] shrink-0"
                                onError={(e) => {
                                  (e.target as HTMLImageElement).src = 'https://images.unsplash.com/photo-1534528741775-53994a69daeb?w=100';
                                }}
                              />
                            ) : (
                              <div className="w-10 h-10 rounded-full bg-[#EAF4EE] text-[#31572C] font-bold text-xs flex items-center justify-center border border-[#DDE8E0] shrink-0">
                                {(s.storeName || s.name || 'T').charAt(0).toUpperCase()}
                              </div>
                            )}
                            <div className="min-w-0">
                              <p className="font-semibold text-[#183326] leading-snug">{s.storeName}</p>
                              <p className="text-xs text-[#64746A] mt-0.5">{s.name}</p>
                              <p className="text-[11px] text-[#40916C] mt-1 whitespace-nowrap">
                                {typeof s.totalProducts === 'number' ? `${s.totalProducts} produk` : '0 produk'}
                                {' • '}
                                {typeof s.totalOrders === 'number' ? `${s.totalOrders} pesanan` : '0 pesanan'}
                              </p>
                            </div>
                          </div>
                        </td>
                        <td className="px-4 py-4">
                          <p className="text-xs font-semibold text-[#183326] whitespace-nowrap">{s.phone}</p>
                          <p className="text-[11px] text-[#40916C]">{s.email}</p>
                          <p className="text-xs text-[#7E9180] mt-1 leading-relaxed whitespace-normal">{s.storeAddress || '-'}</p>
                        </td>
                        <td className="px-4 py-4 text-xs">
                          <div className="space-y-1">
                            <span
                              className={`inline-block px-2 py-0.5 text-[11px] font-semibold rounded-full ${
                                docsComplete
                                  ? 'bg-[#EAF4EE] text-[#31572C]'
                                  : 'bg-[#FBF3E4] text-[#8D6529]'
                              }`}
                            >
                              {docsComplete ? 'KTP & NPWP Terunggah' : 'Dokumen Belum Lengkap'}
                            </span>
                            <p className="text-[11px] text-[#64746A] font-mono">
                              NIK: {s.ktpNumber || '-'}
                            </p>
                            <p className="text-[11px] text-[#64746A] font-mono">
                              NPWP: {s.npwpNumber || '-'}
                            </p>
                          </div>
                        </td>
                        <td className="px-4 py-4 whitespace-nowrap">
                          <div className="flex items-center gap-1.5 font-semibold text-[#A37B3B]">
                            <svg className="w-4 h-4 text-[#D9A74E] fill-[#F4D99B] shrink-0" viewBox="0 0 24 24">
                              <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={1.6} stroke="currentColor" d="M11.049 2.927c.3-.921 1.603-.921 1.902 0l1.519 4.674a1 1 0 00.95.69h4.915c.969 0 1.371 1.24.588 1.81l-3.976 2.888a1 1 0 00-.363 1.118l1.518 4.674c.3.922-.755 1.688-1.538 1.118l-3.976-2.888a1 1 0 00-1.176 0l-3.976 2.888c-.783.57-1.838-.197-1.538-1.118l1.518-4.674a1 1 0 00-.363-1.118l-3.976-2.888c-.784-.57-.38-1.81.588-1.81h4.914a1 1 0 00.951-.69l1.519-4.674z" />
                            </svg>
                            <span>{Number(s.rating || 0).toFixed(1)}</span>
                            <span className="text-xs text-[#7E9180] font-normal">({s.totalReview || 0})</span>
                          </div>
                        </td>
                        <td className="px-4 py-4 font-semibold text-[#183326] whitespace-nowrap">
                          Rp {(s.balance || 0).toLocaleString('id-ID')}
                        </td>
                        <td className="px-4 py-4 whitespace-nowrap">
                          <span
                            className={`inline-block px-3 py-1 text-xs font-semibold rounded-full whitespace-nowrap ${
                              s.status === 'Seller Terverifikasi'
                                ? 'bg-[#EAF4EE] text-[#31572C]'
                                : s.status === 'Menunggu Verifikasi'
                                  ? 'bg-[#FBF3E4] text-[#8D6529]'
                                  : s.status === 'Verifikasi Ditolak' || s.status === 'Akun Ditangguhkan'
                                    ? 'bg-[#FBF0F0] text-[#9E4747]'
                                    : 'bg-[#EEF4FA] text-[#385E82]'
                            }`}
                          >
                            {s.status}
                          </span>
                        </td>
                        <td className="px-4 py-4 text-right whitespace-nowrap space-x-1.5">
                          <button
                            onClick={() => {
                              setSelectedSellerAccountId(s.id);
                              setActiveTab('products');
                            }}
                            className="px-3 py-1.5 text-xs font-semibold text-[#183326] bg-[#EAF4EE] hover:bg-[#DDE8E0] rounded-lg transition-colors"
                          >
                            Lihat Data
                          </button>
                          <button
                            onClick={() => handleOpenInspectSeller(s)}
                            className="px-3 py-1.5 text-xs font-semibold text-white bg-[#40916C] hover:bg-[#367B5C] rounded-lg transition-colors"
                          >
                            Cek & Verifikasi
                          </button>
                          <button
                            onClick={() => handleUpdateSellerStatus(s.id, s.status)}
                            className="px-3 py-1.5 text-xs font-semibold text-[#31572C] bg-[#F2FBF5] hover:bg-[#DDE8E0] rounded-lg transition-colors"
                          >
                            {s.status === 'Seller Terverifikasi' ? 'Tangguhkan' : 'Verifikasi Cepat'}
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
                  className="px-4 py-2 border border-[#DDE8E0] bg-[#FAF9F6] focus:bg-white rounded-xl text-sm text-[#183326] placeholder-[#A3B4A5] focus:outline-none focus:ring-2 focus:ring-[#40916C]/20 focus:border-[#40916C]"
                />

                <select
                  value={categoryFilter}
                  onChange={(e) => setCategoryFilter(e.target.value)}
                  className="px-3 py-2 border border-[#DDE8E0] bg-[#FAF9F6] focus:bg-white rounded-xl text-sm text-[#183326] focus:outline-none focus:ring-2 focus:ring-[#40916C]/20 focus:border-[#40916C]"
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
                  className="px-3 py-2 border border-[#DDE8E0] bg-[#FAF9F6] focus:bg-white rounded-xl text-sm text-[#183326] focus:outline-none focus:ring-2 focus:ring-[#40916C]/20 focus:border-[#40916C]"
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
                className="pt-seller-btn w-full sm:w-auto px-4 py-2.5 text-xs font-semibold flex items-center justify-center gap-2"
              >
                <span>+ Tambah Produk Baru</span>
              </button>
            </div>

            {isLoadingProducts ? (
              <div className="py-12 text-center text-[#7E9180] text-xs font-medium">Memuat katalog produk seller...</div>
            ) : filteredProducts.length === 0 ? (
              <div className="py-12 text-center text-[#7E9180] text-xs font-medium">Tidak ada produk yang sesuai.</div>
            ) : (
              <div className="overflow-x-auto">
                <table className="w-full min-w-[920px] text-left text-sm text-[#64746A]">
                  <thead className="bg-[#F2FBF5] border-y border-[#DDE8E0] text-[#367B5C] uppercase text-xs font-semibold tracking-wider">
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
                  <tbody className="divide-y divide-[#F2FBF5]">
                    {filteredProducts.map((p) => (
                      <tr key={p.id} className="hover:bg-[#F2FBF5] transition-colors">
                        <td className="px-4 py-3">
                          <div className="flex items-center gap-3">
                            <div className="w-12 h-12 rounded-xl bg-[#F2FBF5] overflow-hidden flex-shrink-0 border border-[#DDE8E0]">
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
                              <p className="font-semibold text-[#183326]">{p.name}</p>
                              <div className="flex flex-wrap items-center gap-2 text-[11px] text-[#7E9180] mt-0.5">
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
                          <p className="font-semibold text-[#183326]">{p.store_name || '-'}</p>
                          <p className="text-[#7E9180]">{p.seller_name || '-'}</p>
                        </td>
                        <td className="px-4 py-3 whitespace-nowrap">
                          <span className="px-2.5 py-0.5 text-xs bg-[#F2FBF5] text-[#31572C] rounded-lg font-medium whitespace-nowrap">
                            {p.category}
                          </span>
                        </td>
                        <td className="px-4 py-3 font-semibold text-[#183326] whitespace-nowrap">
                          <p>Rp {(p.price || 0).toLocaleString('id-ID')}</p>
                          {p.original_price && p.original_price > p.price && (
                            <p className="text-[11px] text-[#7E9180] line-through font-normal">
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
                                  : 'text-[#183326]'
                              }`}
                          >
                            {p.stock} {p.unit}
                          </span>
                        </td>
                        <td className="px-4 py-3 whitespace-nowrap">
                          <span
                            className={`inline-block px-2.5 py-0.5 text-xs font-semibold rounded-full whitespace-nowrap ${p.status === 'Aktif'
                                ? 'bg-[#EAF4EE] text-[#31572C]'
                                : p.status === 'Stok Menipis'
                                  ? 'bg-[#FBF3E4] text-[#8D6529]'
                                  : p.status === 'Habis'
                                    ? 'bg-[#FBF0F0] text-[#9E4747]'
                                    : 'bg-[#F2FBF5] text-[#64746A]'
                              }`}
                          >
                            {p.status}
                          </span>
                        </td>
                        <td className="px-4 py-3 text-right space-x-2 whitespace-nowrap">
                          <button
                            onClick={() => handleOpenEditProduct(p)}
                            className="px-3 py-1 text-xs font-semibold bg-[#F2FBF5] text-[#31572C] hover:bg-[#DDE8E0] rounded-lg transition-colors"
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
                className="w-full sm:w-72 px-4 py-2 border border-[#DDE8E0] bg-[#FAF9F6] focus:bg-white rounded-xl text-sm text-[#183326] placeholder-[#A3B4A5] focus:outline-none focus:ring-2 focus:ring-[#40916C]/20 focus:border-[#40916C]"
              />

              <div className="flex items-center gap-2 w-full sm:w-auto">
                <span className="text-xs font-medium text-[#64746A]">Status Pesanan:</span>
                <select
                  value={statusOrderFilter}
                  onChange={(e) => setStatusOrderFilter(e.target.value)}
                  className="px-3 py-2 border border-[#DDE8E0] bg-[#FAF9F6] focus:bg-white rounded-xl text-sm text-[#183326] focus:outline-none focus:ring-2 focus:ring-[#40916C]/20 focus:border-[#40916C]"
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
              <div className="py-12 text-center text-[#7E9180] text-xs font-medium">Memuat transaksi pesanan seller...</div>
            ) : filteredOrders.length === 0 ? (
              <div className="py-12 text-center text-[#7E9180] text-xs font-medium">Tidak ada pesanan yang sesuai filter.</div>
            ) : (
              <div className="overflow-x-auto">
                <table className="w-full min-w-[1040px] text-left text-sm text-[#64746A]">
                  <thead className="bg-[#F2FBF5] border-y border-[#DDE8E0] text-[#367B5C] uppercase text-xs font-semibold tracking-wider">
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
                  <tbody className="divide-y divide-[#F2FBF5]">
                    {filteredOrders.map((o) => {
                      const buyerAvatarUrl = resolveAssetUrl(o.buyerAvatar);
                      const paid = isOrderPaid(o.paymentStatus);
                      return (
                      <tr key={o.id} className="hover:bg-[#F2FBF5] transition-colors align-top">
                        <td className="px-4 py-4 whitespace-nowrap">
                          <p className="font-mono font-bold text-[#183326]">{o.orderNumber}</p>
                          <p className="text-xs text-[#7E9180]">{o.createdAt || o.dateCreated}</p>
                          {o.paymentMethod && (
                            <p className="text-[11px] text-[#64746A] mt-0.5">{o.paymentMethod}</p>
                          )}
                        </td>
                        <td className="px-4 py-4 text-xs font-semibold text-[#183326]">
                          {o.storeName || '-'}
                        </td>
                        <td className="px-4 py-4">
                          <div className="flex items-start gap-2.5">
                            {buyerAvatarUrl ? (
                              <img
                                src={buyerAvatarUrl}
                                alt={o.buyerName}
                                className="w-8 h-8 rounded-full object-cover border border-[#DDE8E0] shrink-0"
                                onError={(e) => {
                                  (e.target as HTMLImageElement).style.display = 'none';
                                }}
                              />
                            ) : (
                              <div className="w-8 h-8 rounded-full bg-[#EAF4EE] text-[#31572C] font-semibold text-xs flex items-center justify-center border border-[#DDE8E0] shrink-0">
                                {(o.buyerName || 'P').charAt(0).toUpperCase()}
                              </div>
                            )}
                            <div className="min-w-0">
                              <p className="font-semibold text-[#183326]">{o.buyerName}</p>
                              <p className="text-xs text-[#7E9180] whitespace-nowrap">{o.buyerPhone}</p>
                              {o.buyerAddress && (
                                <p className="text-[11px] text-[#7E9180] mt-0.5 leading-relaxed whitespace-normal">
                                  {o.buyerAddress}
                                </p>
                              )}
                            </div>
                          </div>
                        </td>
                        <td className="px-4 py-4 text-xs space-y-1">
                          {o.items?.map((it, idx) => (
                            <p key={idx} className="text-[#183326]">
                              {it.productName} <span className="font-semibold text-[#367B5C]">x{it.quantity}</span>
                            </p>
                          ))}
                          {o.note && (
                            <p className="text-[11px] text-[#7E9180] italic">Catatan: {o.note}</p>
                          )}
                        </td>
                        <td className="px-4 py-4 text-xs">
                          <p className="font-semibold text-[#183326]">
                            {o.courier || '-'}
                            {o.shippingService ? ` (${o.shippingService})` : ''}
                          </p>
                          <p className="text-[11px] text-[#64746A]">
                            Ongkir Rp {(o.shippingFee || 0).toLocaleString('id-ID')}
                          </p>
                          {o.trackingNumber ? (
                            <p className="font-mono text-[#40916C] font-semibold mt-0.5">{o.trackingNumber}</p>
                          ) : (
                            <span className="text-[#7E9180] italic">Belum ada resi</span>
                          )}
                        </td>
                        <td className="px-4 py-4">
                          <p className="font-semibold text-[#183326]">
                            Rp {(o.totalAmount || 0).toLocaleString('id-ID')}
                          </p>
                          {o.promoCode && (
                            <p className="text-[11px] text-[#40916C] font-medium mt-0.5">
                              Voucher {o.promoCode} (-Rp {(o.discountAmount || 0).toLocaleString('id-ID')})
                            </p>
                          )}
                        </td>
                        <td className="px-4 py-4">
                          <div className="space-y-1">
                            <span
                              className={`inline-block px-2.5 py-1 text-xs font-semibold rounded-full ${o.status === 'Selesai'
                                  ? 'bg-[#EAF4EE] text-[#31572C]'
                                  : o.status === 'Dikirim'
                                    ? 'bg-[#EEF4FA] text-[#385E82]'
                                    : o.status === 'Diproses'
                                      ? 'bg-[#FBF3E4] text-[#8D6529]'
                                      : o.status === 'Dibatalkan'
                                        ? 'bg-[#FBF0F0] text-[#9E4747]'
                                        : 'bg-[#F2FBF5] text-[#64746A]'
                                }`}
                            >
                              {o.status}
                            </span>
                            {o.paymentStatus && (
                              <div>
                                <span
                                  className={`inline-block px-2 py-0.5 text-[10px] font-semibold rounded-full ${paid
                                      ? 'bg-[#EAF4EE] text-[#31572C]'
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
                                <span className="inline-block px-2 py-0.5 text-[10px] font-medium rounded-full bg-[#F2FBF5] text-[#40916C]">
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
                            className="px-2.5 py-1.5 text-xs font-semibold bg-[#F2FBF5] text-[#31572C] rounded-lg hover:bg-[#DDE8E0] transition-colors disabled:opacity-50"
                            title="Sinkronkan status transaksi langsung dari Midtrans Core API"
                          >
                            {syncingOrderId === o.orderNumber ? 'Mengecek...' : 'Cek Midtrans'}
                          </button>
                          <button
                            onClick={() => handleOpenUpdateOrder(o)}
                            className="px-3 py-1.5 text-xs font-semibold text-[#183326] bg-[#F2FBF5] hover:bg-[#EAF4EE] rounded-lg transition-colors"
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
                  className="px-4 py-2 border border-[#DDE8E0] bg-[#FAF9F6] focus:bg-white rounded-xl text-sm text-[#183326] placeholder-[#A3B4A5] focus:outline-none focus:ring-2 focus:ring-[#40916C]/20 focus:border-[#40916C]"
                />
                <select
                  value={statusPromoFilter}
                  onChange={(e) => setStatusPromoFilter(e.target.value)}
                  className="px-3 py-2 border border-[#DDE8E0] bg-[#FAF9F6] focus:bg-white rounded-xl text-sm text-[#183326] focus:outline-none focus:ring-2 focus:ring-[#40916C]/20 focus:border-[#40916C]"
                >
                  <option value="all">Semua Status</option>
                  <option value="Aktif">Aktif</option>
                  <option value="Nonaktif">Nonaktif</option>
                </select>
              </div>

              <button
                onClick={handleOpenAddPromo}
                className="pt-seller-btn w-full sm:w-auto px-4 py-2.5 text-xs font-semibold flex items-center justify-center gap-2"
              >
                <span>+ Buat Promosi / Voucher</span>
              </button>
            </div>

            {isLoadingPromotions ? (
              <div className="py-12 text-center text-[#7E9180] text-xs font-medium">Memuat data promosi & voucher...</div>
            ) : filteredPromotions.length === 0 ? (
              <div className="py-12 text-center text-[#7E9180] text-xs font-medium">Belum ada promosi atau voucher yang cocok.</div>
            ) : (
              <div className="overflow-x-auto">
                <table className="w-full text-left text-sm text-[#64746A]">
                  <thead className="bg-[#F2FBF5] border-y border-[#DDE8E0] text-[#367B5C] uppercase text-xs font-semibold tracking-wider">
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
                  <tbody className="divide-y divide-[#F2FBF5]">
                    {filteredPromotions.map((promo) => (
                      <tr key={promo.id} className="hover:bg-[#F2FBF5] transition-colors">
                        <td className="px-4 py-4">
                          <span className="inline-block font-mono font-bold text-xs px-2.5 py-0.5 rounded-lg bg-[#EAF4EE] text-[#31572C]">
                            {promo.code}
                          </span>
                          <p className="font-semibold text-[#183326] mt-1">{promo.name}</p>
                          <p className="text-[11px] text-[#7E9180]">{promo.type}</p>
                        </td>
                        <td className="px-4 py-4 text-xs">
                          <p className="font-semibold text-[#183326]">{promo.storeName || 'Semua Toko'}</p>
                          <p className="text-[#7E9180]">{promo.targetCategory || 'Semua Kategori'}</p>
                        </td>
                        <td className="px-4 py-4 text-xs">
                          <p className="font-semibold text-[#183326]">
                            {(promo.discountType || '').toLowerCase() === 'percentage' ||
                            (promo.discountType || '').toLowerCase() === 'persen'
                              ? `${promo.discountValue}%`
                              : `Rp ${(promo.discountValue || 0).toLocaleString('id-ID')}`}
                          </p>
                          <p className="text-[#7E9180]">
                            Min. Rp {(promo.minPurchase || 0).toLocaleString('id-ID')}
                            {promo.maxDiscount > 0 ? ` • Maks Rp ${promo.maxDiscount.toLocaleString('id-ID')}` : ''}
                          </p>
                        </td>
                        <td className="px-4 py-4 text-xs font-semibold text-[#183326]">
                          {promo.usedCount || 0} / {promo.totalQuota || 0}
                        </td>
                        <td className="px-4 py-4 text-xs text-[#64746A]">
                          <p>{promo.startDate ? promo.startDate.slice(0, 10) : '-'}</p>
                          <p className="text-[#7E9180]">s/d {promo.endDate ? promo.endDate.slice(0, 10) : '-'}</p>
                        </td>
                        <td className="px-4 py-4">
                          <button
                            onClick={() => handleTogglePromoStatus(promo)}
                            className={`inline-block px-2.5 py-1 text-xs font-semibold rounded-full transition-colors ${promo.status === 'Aktif'
                                ? 'bg-[#EAF4EE] text-[#31572C] hover:bg-[#EAF4EE]'
                                : 'bg-[#F2FBF5] text-[#64746A] hover:bg-[#DDE8E0]'
                              }`}
                            title="Klik untuk ubah status Aktif/Nonaktif"
                          >
                            {promo.status}
                          </button>
                        </td>
                        <td className="px-4 py-4 text-right space-x-2 whitespace-nowrap">
                          <button
                            onClick={() => handleOpenEditPromo(promo)}
                            className="px-3 py-1 text-xs font-semibold bg-[#F2FBF5] text-[#31572C] hover:bg-[#DDE8E0] rounded-lg transition-colors"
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
          <div className="p-6 space-y-5">
            {/* Ringkasan & Selector Akun Seller */}
            <div className="space-y-2.5">
              <div className="flex items-center justify-between">
                <p className="text-xs font-semibold uppercase tracking-wider text-[#367B5C]">
                  Pilih Akun Seller ({sellerReviewGroups.length})
                </p>
                {sellerReviewFilter !== 'all' && (
                  <button
                    onClick={() => setSellerReviewFilter('all')}
                    className="text-xs font-semibold text-[#40916C] hover:underline"
                  >
                    Tampilkan Semua Seller
                  </button>
                )}
              </div>
              <div className="flex flex-wrap gap-2.5">
                <button
                  onClick={() => setSellerReviewFilter('all')}
                  className={`px-3.5 py-2 rounded-2xl border text-xs font-semibold transition-all flex items-center gap-2 ${
                    sellerReviewFilter === 'all'
                      ? 'bg-[#40916C] text-white border-[#40916C] shadow-xs'
                      : 'bg-[#FAF9F6] text-[#31572C] border-[#DDE8E0] hover:bg-[#EAF4EE]'
                  }`}
                >
                  <span>Semua Akun Seller</span>
                  <span
                    className={`px-2 py-0.5 rounded-full text-[11px] ${
                      sellerReviewFilter === 'all'
                        ? 'bg-white/20 text-white'
                        : 'bg-[#EAF4EE] text-[#31572C]'
                    }`}
                  >
                    {reviews.length}
                  </span>
                </button>

                {sellerReviewGroups.map((sg) => {
                  const isSelected = sellerReviewFilter === sg.key;
                  const avatarSrc = resolveAssetUrl(sg.storeAvatar);
                  return (
                    <button
                      key={sg.key}
                      onClick={() => setSellerReviewFilter(sg.key)}
                      className={`px-3.5 py-2 rounded-2xl border text-xs font-semibold transition-all flex items-center gap-2.5 ${
                        isSelected
                          ? 'bg-[#40916C] text-white border-[#40916C] shadow-xs'
                          : 'bg-[#FAF9F6] text-[#183326] border-[#DDE8E0] hover:bg-[#EAF4EE]'
                      }`}
                    >
                      {avatarSrc ? (
                        <img
                          src={avatarSrc}
                          alt={sg.storeName}
                          className="w-6 h-6 rounded-full object-cover border border-white/50 shrink-0"
                        />
                      ) : (
                        <div
                          className={`w-6 h-6 rounded-full flex items-center justify-center text-[10px] font-bold shrink-0 ${
                            isSelected
                              ? 'bg-white/20 text-white'
                              : 'bg-[#EAF4EE] text-[#31572C]'
                          }`}
                        >
                          {(sg.storeName || 'S').charAt(0).toUpperCase()}
                        </div>
                      )}
                      <div className="text-left">
                        <div className="leading-tight">{sg.storeName}</div>
                        <div
                          className={`text-[10px] font-normal ${
                            isSelected ? 'text-white/80' : 'text-[#64746A]'
                          }`}
                        >
                          {sg.sellerName} • ★ {sg.avgRating > 0 ? sg.avgRating : '-'}
                        </div>
                      </div>
                      <span
                        className={`px-2 py-0.5 rounded-full text-[11px] ${
                          isSelected
                            ? 'bg-white/20 text-white'
                            : 'bg-[#FBF3E4] text-[#8D6529]'
                        }`}
                      >
                        {sg.count}
                      </span>
                    </button>
                  );
                })}
              </div>
            </div>

            <div className="flex flex-col sm:flex-row gap-3 items-center justify-between">
              <input
                type="text"
                placeholder="Cari ulasan berdasarkan produk, pembeli, toko/seller, komentar..."
                value={searchReview}
                onChange={(e) => setSearchReview(e.target.value)}
                className="w-full sm:w-80 px-4 py-2 border border-[#DDE8E0] bg-[#FAF9F6] focus:bg-white rounded-xl text-sm text-[#183326] placeholder-[#A3B4A5] focus:outline-none focus:ring-2 focus:ring-[#40916C]/20 focus:border-[#40916C]"
              />

              <div className="flex flex-wrap items-center gap-2 w-full sm:w-auto">
                <span className="text-xs font-medium text-[#64746A]">Seller:</span>
                <select
                  value={sellerReviewFilter}
                  onChange={(e) => setSellerReviewFilter(e.target.value)}
                  className="px-3 py-2 border border-[#DDE8E0] bg-[#FAF9F6] focus:bg-white rounded-xl text-sm text-[#183326] focus:outline-none focus:ring-2 focus:ring-[#40916C]/20 focus:border-[#40916C]"
                >
                  <option value="all">Semua Seller</option>
                  {sellerReviewGroups.map((sg) => (
                    <option key={sg.key} value={sg.key}>
                      {sg.storeName} ({sg.count})
                    </option>
                  ))}
                </select>

                <span className="text-xs font-medium text-[#64746A] ml-1">Rating:</span>
                <select
                  value={ratingFilter}
                  onChange={(e) => setRatingFilter(e.target.value)}
                  className="px-3 py-2 border border-[#DDE8E0] bg-[#FAF9F6] focus:bg-white rounded-xl text-sm text-[#183326] focus:outline-none focus:ring-2 focus:ring-[#40916C]/20 focus:border-[#40916C]"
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
              <div className="py-12 text-center text-[#7E9180] text-xs font-medium">Memuat ulasan pembeli...</div>
            ) : filteredReviews.length === 0 ? (
              <div className="py-12 text-center text-[#7E9180] text-xs font-medium">
                {sellerReviewFilter !== 'all'
                  ? 'Belum ada ulasan pembeli untuk akun seller ini.'
                  : 'Belum ada ulasan pembeli di database.'}
              </div>
            ) : (
              <div className="divide-y divide-[#F2FBF5]">
                {filteredReviews.map((rev) => {
                  const userAvatarUrl = resolveAssetUrl(rev.userAvatar);
                  const storeAvatarUrl = resolveAssetUrl(rev.storeAvatar);
                  return (
                    <div key={rev.id} className="py-5 flex flex-col sm:flex-row gap-4 justify-between">
                      <div className="flex items-start gap-3.5">
                        {userAvatarUrl ? (
                          <img
                            src={userAvatarUrl}
                            alt={rev.userName}
                            className="w-10 h-10 rounded-full object-cover border border-[#DDE8E0] shrink-0"
                            onError={(e) => {
                              (e.target as HTMLImageElement).style.display = 'none';
                            }}
                          />
                        ) : (
                          <div className="w-10 h-10 rounded-full bg-[#EAF4EE] text-[#31572C] font-bold text-xs flex items-center justify-center border border-[#DDE8E0] shrink-0">
                            {(rev.userName || 'U').charAt(0).toUpperCase()}
                          </div>
                        )}
                        <div className="space-y-1">
                          <div className="flex flex-wrap items-center gap-2">
                            <p className="font-semibold text-sm text-[#183326]">{rev.userName || 'Pembeli'}</p>
                            <span className="text-xs px-2 py-0.5 rounded-full bg-[#FBF3E4] text-[#8D6529] font-semibold">
                              ★ {rev.rating}/5
                            </span>
                            {rev.courierRating ? (
                              <span className="text-[11px] px-2 py-0.5 rounded-full bg-[#F2FBF5] text-[#64746A]">
                                Kurir ★ {rev.courierRating}/5
                              </span>
                            ) : null}
                            {(rev.storeName || rev.sellerName) && (
                              <span className="inline-flex items-center gap-1.5 text-[11px] px-2.5 py-0.5 rounded-full bg-[#EAF4EE] text-[#2F573D] font-semibold border border-[#DDE8E0]">
                                {storeAvatarUrl ? (
                                  <img
                                    src={storeAvatarUrl}
                                    alt={rev.storeName || rev.sellerName}
                                    className="w-3.5 h-3.5 rounded-full object-cover"
                                  />
                                ) : null}
                                <span>
                                  Toko: {rev.storeName || rev.sellerName}
                                  {rev.sellerName && rev.storeName && rev.sellerName !== rev.storeName
                                    ? ` (${rev.sellerName})`
                                    : ''}
                                </span>
                              </span>
                            )}
                          </div>
                          <p className="text-xs font-medium text-[#40916C]">
                            {rev.productName}
                            {rev.variant ? ` • Varian: ${rev.variant}` : ''}
                          </p>
                          <p className="text-sm text-[#31572C] leading-relaxed">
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
                                    className="w-14 h-14 rounded-xl object-cover border border-[#DDE8E0]"
                                  />
                                ) : null;
                              })}
                            </div>
                          )}
                        </div>
                      </div>
                      <div className="flex sm:flex-col items-center sm:items-end justify-between gap-2 shrink-0">
                        <p className="text-xs text-[#7E9180]">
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
        <div className="fixed inset-0 z-50 bg-[#183326]/35 backdrop-blur-xs flex items-center justify-center p-4 overflow-y-auto">
          <div className="bg-white rounded-3xl max-w-2xl w-full overflow-hidden border border-[#DDE8E0] shadow-xl my-8">
            <div className="px-6 py-5 bg-[#F2FBF5] border-b border-[#DDE8E0] flex justify-between items-center">
              <h3 className="text-base font-bold text-[#183326]">
                {editingProductId ? 'Edit Produk Seller' : 'Tambah Produk Seller Baru'}
              </h3>
              <button
                onClick={() => setIsProductModalOpen(false)}
                className="w-8 h-8 rounded-full bg-white hover:bg-[#EAF4EE] text-[#64746A] border border-[#DDE8E0] flex items-center justify-center text-sm font-bold transition-colors"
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
                    <label className="block text-xs font-semibold text-[#31572C] mb-1">Nama Produk *</label>
                    <input
                      type="text"
                      required
                      value={productForm.name}
                      onChange={(e) => setProductForm({ ...productForm, name: e.target.value })}
                      className="w-full px-3 py-2 border border-[#DDE8E0] bg-[#FAF9F6] focus:bg-white text-[#183326] rounded-xl focus:outline-none focus:ring-2 focus:ring-[#40916C]/20 focus:border-[#40916C]"
                    />
                  </div>

                  <div>
                    <label className="block text-xs font-semibold text-[#31572C] mb-1">SKU Produk</label>
                    <input
                      type="text"
                      placeholder="Contoh: PPK-001"
                      value={productForm.sku}
                      onChange={(e) => setProductForm({ ...productForm, sku: e.target.value })}
                      className="w-full px-3 py-2 border border-[#DDE8E0] bg-[#FAF9F6] focus:bg-white text-[#183326] rounded-xl focus:outline-none focus:ring-2 focus:ring-[#40916C]/20 focus:border-[#40916C]"
                    />
                  </div>
                </div>

                <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
                  <div>
                    <label className="block text-xs font-semibold text-[#31572C] mb-1">Kategori *</label>
                    <select
                      value={productForm.category}
                      onChange={(e) => setProductForm({ ...productForm, category: e.target.value })}
                      className="w-full px-3 py-2 border border-[#DDE8E0] bg-[#FAF9F6] focus:bg-white text-[#183326] rounded-xl focus:outline-none focus:ring-2 focus:ring-[#40916C]/20 focus:border-[#40916C]"
                    >
                      <option value="Pupuk">Pupuk</option>
                      <option value="Pestisida">Pestisida</option>
                      <option value="Benih">Benih</option>
                      <option value="Alat Pertanian">Alat Pertanian</option>
                    </select>
                  </div>

                  <div>
                    <label className="block text-xs font-semibold text-[#31572C] mb-1">Subkategori</label>
                    <input
                      type="text"
                      placeholder="Contoh: Pupuk Organik Cair"
                      value={productForm.subcategory}
                      onChange={(e) => setProductForm({ ...productForm, subcategory: e.target.value })}
                      className="w-full px-3 py-2 border border-[#DDE8E0] bg-[#FAF9F6] focus:bg-white text-[#183326] rounded-xl focus:outline-none focus:ring-2 focus:ring-[#40916C]/20 focus:border-[#40916C]"
                    />
                  </div>
                </div>

                <div className="grid grid-cols-1 sm:grid-cols-4 gap-4">
                  <div>
                    <label className="block text-xs font-semibold text-[#31572C] mb-1">Harga Jual (Rp) *</label>
                    <input
                      type="number"
                      min={0}
                      required
                      value={productForm.price}
                      onKeyDown={(e) => handleNegativeKeyDown(e, 'Harga jual', setProductSubmitError)}
                      onChange={(e) => {
                        const val = e.target.value;
                        if (isNegativeNumericInput(val)) {
                          rejectNegativeAlert('Harga jual', setProductSubmitError);
                          return;
                        }
                        setProductSubmitError('');
                        setProductForm({ ...productForm, price: val });
                      }}
                      className="w-full px-3 py-2 border border-[#DDE8E0] bg-[#FAF9F6] focus:bg-white text-[#183326] rounded-xl focus:outline-none focus:ring-2 focus:ring-[#40916C]/20 focus:border-[#40916C]"
                    />
                  </div>

                  <div>
                    <label className="block text-xs font-semibold text-[#31572C] mb-1">Harga Coret (Rp)</label>
                    <input
                      type="number"
                      min={0}
                      value={productForm.original_price}
                      onKeyDown={(e) => handleNegativeKeyDown(e, 'Harga coret', setProductSubmitError)}
                      onChange={(e) => {
                        const val = e.target.value;
                        if (isNegativeNumericInput(val)) {
                          rejectNegativeAlert('Harga coret', setProductSubmitError);
                          return;
                        }
                        setProductSubmitError('');
                        setProductForm({ ...productForm, original_price: val });
                      }}
                      className="w-full px-3 py-2 border border-[#DDE8E0] bg-[#FAF9F6] focus:bg-white text-[#183326] rounded-xl focus:outline-none focus:ring-2 focus:ring-[#40916C]/20 focus:border-[#40916C]"
                    />
                  </div>

                  <div>
                    <label className="block text-xs font-semibold text-[#31572C] mb-1">Stok Tersedia *</label>
                    <input
                      type="number"
                      min={0}
                      required
                      value={productForm.stock}
                      onKeyDown={(e) => handleNegativeKeyDown(e, 'Stok tersedia', setProductSubmitError)}
                      onChange={(e) => {
                        const val = e.target.value;
                        if (isNegativeNumericInput(val)) {
                          rejectNegativeAlert('Stok tersedia', setProductSubmitError);
                          return;
                        }
                        setProductSubmitError('');
                        setProductForm({ ...productForm, stock: val });
                      }}
                      className="w-full px-3 py-2 border border-[#DDE8E0] bg-[#FAF9F6] focus:bg-white text-[#183326] rounded-xl focus:outline-none focus:ring-2 focus:ring-[#40916C]/20 focus:border-[#40916C]"
                    />
                  </div>

                  <div>
                    <label className="block text-xs font-semibold text-[#31572C] mb-1">Satuan</label>
                    <input
                      type="text"
                      value={productForm.unit}
                      onChange={(e) => setProductForm({ ...productForm, unit: e.target.value })}
                      placeholder="Pcs, Botol (1L), Sak"
                      className="w-full px-3 py-2 border border-[#DDE8E0] bg-[#FAF9F6] focus:bg-white text-[#183326] rounded-xl focus:outline-none focus:ring-2 focus:ring-[#40916C]/20 focus:border-[#40916C]"
                    />
                  </div>
                </div>

                <div className="grid grid-cols-1 sm:grid-cols-3 gap-4">
                  <div>
                    <label className="block text-xs font-semibold text-[#31572C] mb-1">Nama Toko</label>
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
                        className="w-full px-3 py-2 border border-[#DDE8E0] bg-[#FAF9F6] focus:bg-white text-[#183326] rounded-xl focus:outline-none focus:ring-2 focus:ring-[#40916C]/20 focus:border-[#40916C]"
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
                        className="w-full px-3 py-2 border border-[#DDE8E0] bg-[#FAF9F6] focus:bg-white text-[#183326] rounded-xl focus:outline-none focus:ring-2 focus:ring-[#40916C]/20 focus:border-[#40916C]"
                      />
                    )}
                  </div>

                  <div>
                    <label className="block text-xs font-semibold text-[#31572C] mb-1">Lokasi Toko</label>
                    <input
                      type="text"
                      value={productForm.location}
                      onChange={(e) => setProductForm({ ...productForm, location: e.target.value })}
                      placeholder="Indramayu, Jawa Barat"
                      className="w-full px-3 py-2 border border-[#DDE8E0] bg-[#FAF9F6] focus:bg-white text-[#183326] rounded-xl focus:outline-none focus:ring-2 focus:ring-[#40916C]/20 focus:border-[#40916C]"
                    />
                  </div>

                  <div>
                    <label className="block text-xs font-semibold text-[#31572C] mb-1">Status Produk</label>
                    <select
                      value={productForm.status}
                      onChange={(e) => setProductForm({ ...productForm, status: e.target.value })}
                      className="w-full px-3 py-2 border border-[#DDE8E0] bg-[#FAF9F6] focus:bg-white text-[#183326] rounded-xl focus:outline-none focus:ring-2 focus:ring-[#40916C]/20 focus:border-[#40916C]"
                    >
                      <option value="Aktif">Aktif</option>
                      <option value="Stok Menipis">Stok Menipis</option>
                      <option value="Habis">Habis</option>
                      <option value="Sedang Diperiksa">Sedang Diperiksa</option>
                    </select>
                  </div>
                </div>

                <div>
                  <label className="block text-xs font-semibold text-[#31572C] mb-1">Gambar Produk (Unggah atau URL)</label>
                  <div className="flex flex-col sm:flex-row gap-3 items-start sm:items-center">
                    <div className="w-16 h-16 rounded-2xl bg-[#F2FBF5] border border-[#DDE8E0] overflow-hidden shrink-0 flex items-center justify-center">
                      {productForm.image ? (
                        <img
                          src={getProductImageUrl(productForm.image, productForm.category)}
                          alt="Preview"
                          className="w-full h-full object-cover"
                        />
                      ) : (
                        <span className="text-[11px] text-[#7E9180]">Preview</span>
                      )}
                    </div>
                    <div className="flex-1 w-full space-y-2">
                      <input
                        type="text"
                        value={productForm.image}
                        onChange={(e) => setProductForm({ ...productForm, image: e.target.value })}
                        placeholder="/assets/gambar.jpg atau https://..."
                        className="w-full px-3 py-2 border border-[#DDE8E0] bg-[#FAF9F6] focus:bg-white text-[#183326] rounded-xl focus:outline-none focus:ring-2 focus:ring-[#40916C]/20 focus:border-[#40916C]"
                      />
                      <label className="inline-flex items-center gap-2 px-3 py-1.5 rounded-xl bg-[#EAF4EE] hover:bg-[#EAF4EE] text-[#31572C] text-xs font-semibold cursor-pointer transition-colors">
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
                  <label className="block text-xs font-semibold text-[#31572C] mb-1">Deskripsi Produk</label>
                  <textarea
                    rows={3}
                    value={productForm.description}
                    onChange={(e) => setProductForm({ ...productForm, description: e.target.value })}
                    className="w-full px-3 py-2 border border-[#DDE8E0] bg-[#FAF9F6] focus:bg-white text-[#183326] rounded-xl focus:outline-none focus:ring-2 focus:ring-[#40916C]/20 focus:border-[#40916C]"
                  ></textarea>
                </div>

                <div className="flex justify-end gap-3 pt-4 border-t border-[#DDE8E0]">
                  <button
                    type="button"
                    onClick={() => setIsProductModalOpen(false)}
                    className="px-4 py-2 rounded-xl font-semibold text-[#64746A] bg-[#F2FBF5] hover:bg-[#EAF4EE] text-xs"
                  >
                    Batal
                  </button>
                  <button
                    type="submit"
                    disabled={isProductSubmitting}
                    className="px-5 py-2 bg-[#40916C] hover:bg-[#367B5C] text-white rounded-xl font-semibold text-xs disabled:opacity-50 transition-colors"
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
        <div className="fixed inset-0 z-50 bg-[#183326]/35 backdrop-blur-xs flex items-center justify-center p-4">
          <div className="bg-white rounded-3xl max-w-md w-full overflow-hidden border border-[#DDE8E0] shadow-xl">
            <div className="px-6 py-4 bg-[#F2FBF5] border-b border-[#DDE8E0]">
              <h3 className="text-base font-bold text-[#183326]">Update Status Pesanan</h3>
              <p className="text-xs text-[#64746A] mt-0.5 font-mono font-semibold">
                {selectedOrder.orderNumber} - Pembeli: {selectedOrder.buyerName}
              </p>
            </div>

            <div className="p-6 space-y-4 text-sm">
              <div>
                <label className="block text-xs font-semibold text-[#31572C] mb-1">Pilih Status Baru</label>
                <select
                  value={newOrderStatus}
                  onChange={(e) => setNewOrderStatus(e.target.value)}
                  className="w-full px-3 py-2 border border-[#DDE8E0] bg-[#FAF9F6] focus:bg-white text-[#183326] rounded-xl focus:outline-none focus:ring-2 focus:ring-[#40916C]/20 focus:border-[#40916C]"
                >
                  <option value="Menunggu Pembayaran">Menunggu Pembayaran</option>
                  <option value="Diproses">Diproses</option>
                  <option value="Dikirim">Dikirim</option>
                  <option value="Selesai">Selesai</option>
                  <option value="Dibatalkan">Dibatalkan</option>
                </select>
              </div>

              <div>
                <label className="block text-xs font-semibold text-[#31572C] mb-1">Nomor Resi Pengiriman</label>
                <input
                  type="text"
                  placeholder="Contoh: AGC-SBG-99210"
                  value={newTrackingNo}
                  onChange={(e) => setNewTrackingNo(e.target.value)}
                  className="w-full px-3 py-2 border border-[#DDE8E0] bg-[#FAF9F6] focus:bg-white text-[#183326] rounded-xl focus:outline-none focus:ring-2 focus:ring-[#40916C]/20 focus:border-[#40916C]"
                />
              </div>

                <div className="flex justify-end gap-3 pt-4 border-t border-[#DDE8E0]">
                  <button
                    type="button"
                    onClick={() => setSelectedOrder(null)}
                    className="px-4 py-2 rounded-xl font-semibold text-[#64746A] bg-[#F2FBF5] hover:bg-[#EAF4EE] text-xs"
                  >
                    Batal
                  </button>
                  <button
                    type="button"
                    onClick={handleSaveOrderStatus}
                    disabled={isUpdatingOrder}
                    className="px-5 py-2 bg-[#40916C] hover:bg-[#367B5C] text-white rounded-xl font-semibold text-xs disabled:opacity-50 transition-colors"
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
        <div className="fixed inset-0 z-50 bg-[#183326]/35 backdrop-blur-xs flex items-center justify-center p-4 overflow-y-auto">
          <div className="bg-white rounded-3xl max-w-xl w-full overflow-hidden border border-[#DDE8E0] shadow-xl my-8">
            <div className="px-6 py-5 bg-[#F2FBF5] border-b border-[#DDE8E0] flex justify-between items-center">
              <h3 className="text-base font-bold text-[#183326]">
                {editingPromoId ? 'Edit Promosi / Voucher' : 'Buat Promosi / Voucher Baru'}
              </h3>
              <button
                onClick={() => setIsPromoModalOpen(false)}
                className="w-8 h-8 rounded-full bg-white hover:bg-[#EAF4EE] text-[#64746A] border border-[#DDE8E0] flex items-center justify-center text-sm font-bold transition-colors"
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
                    <label className="block text-xs font-semibold text-[#31572C] mb-1">Kode Promo *</label>
                    <input
                      type="text"
                      required
                      placeholder="PANEN20"
                      value={promoForm.code}
                      onChange={(e) => setPromoForm({ ...promoForm, code: e.target.value.toUpperCase() })}
                      className="w-full px-3 py-2 border border-[#DDE8E0] bg-[#FAF9F6] focus:bg-white text-[#183326] font-mono rounded-xl focus:outline-none focus:ring-2 focus:ring-[#40916C]/20 focus:border-[#40916C]"
                    />
                  </div>
                  <div>
                    <label className="block text-xs font-semibold text-[#31572C] mb-1">Nama Promosi *</label>
                    <input
                      type="text"
                      required
                      placeholder="Diskon Musim Tanam"
                      value={promoForm.name}
                      onChange={(e) => setPromoForm({ ...promoForm, name: e.target.value })}
                      className="w-full px-3 py-2 border border-[#DDE8E0] bg-[#FAF9F6] focus:bg-white text-[#183326] rounded-xl focus:outline-none focus:ring-2 focus:ring-[#40916C]/20 focus:border-[#40916C]"
                    />
                  </div>
                </div>

                <div className="grid grid-cols-1 sm:grid-cols-3 gap-4">
                  <div>
                    <label className="block text-xs font-semibold text-[#31572C] mb-1">Tipe</label>
                    <select
                      value={promoForm.type}
                      onChange={(e) => setPromoForm({ ...promoForm, type: e.target.value })}
                      className="w-full px-3 py-2 border border-[#DDE8E0] bg-[#FAF9F6] focus:bg-white text-[#183326] rounded-xl focus:outline-none focus:ring-2 focus:ring-[#40916C]/20 focus:border-[#40916C]"
                    >
                      <option value="Voucher">Voucher</option>
                      <option value="Flash Sale">Flash Sale</option>
                      <option value="Gratis Ongkir">Gratis Ongkir</option>
                    </select>
                  </div>
                  <div>
                    <label className="block text-xs font-semibold text-[#31572C] mb-1">Jenis Potongan</label>
                    <select
                      value={promoForm.discountType}
                      onChange={(e) => setPromoForm({ ...promoForm, discountType: e.target.value })}
                      className="w-full px-3 py-2 border border-[#DDE8E0] bg-[#FAF9F6] focus:bg-white text-[#183326] rounded-xl focus:outline-none focus:ring-2 focus:ring-[#40916C]/20 focus:border-[#40916C]"
                    >
                      <option value="percentage">Persen (%)</option>
                      <option value="fixed">Nominal (Rp)</option>
                    </select>
                  </div>
                  <div>
                    <label className="block text-xs font-semibold text-[#31572C] mb-1">Nilai Diskon *</label>
                    <input
                      type="number"
                      min={0}
                      required
                      value={promoForm.discountValue}
                      onKeyDown={(e) => handleNegativeKeyDown(e, 'Nilai diskon', setPromoSubmitError)}
                      onChange={(e) => {
                        const val = e.target.value;
                        if (isNegativeNumericInput(val)) {
                          rejectNegativeAlert('Nilai diskon', setPromoSubmitError);
                          return;
                        }
                        setPromoSubmitError('');
                        setPromoForm({ ...promoForm, discountValue: val });
                      }}
                      className="w-full px-3 py-2 border border-[#DDE8E0] bg-[#FAF9F6] focus:bg-white text-[#183326] rounded-xl focus:outline-none focus:ring-2 focus:ring-[#40916C]/20 focus:border-[#40916C]"
                    />
                  </div>
                </div>

                <div className="grid grid-cols-1 sm:grid-cols-3 gap-4">
                  <div>
                    <label className="block text-xs font-semibold text-[#31572C] mb-1">Min. Belanja (Rp)</label>
                    <input
                      type="number"
                      min={0}
                      value={promoForm.minPurchase}
                      onKeyDown={(e) => handleNegativeKeyDown(e, 'Minimal belanja', setPromoSubmitError)}
                      onChange={(e) => {
                        const val = e.target.value;
                        if (isNegativeNumericInput(val)) {
                          rejectNegativeAlert('Minimal belanja', setPromoSubmitError);
                          return;
                        }
                        setPromoSubmitError('');
                        setPromoForm({ ...promoForm, minPurchase: val });
                      }}
                      className="w-full px-3 py-2 border border-[#DDE8E0] bg-[#FAF9F6] focus:bg-white text-[#183326] rounded-xl focus:outline-none focus:ring-2 focus:ring-[#40916C]/20 focus:border-[#40916C]"
                    />
                  </div>
                  <div>
                    <label className="block text-xs font-semibold text-[#31572C] mb-1">Maks. Diskon (Rp)</label>
                    <input
                      type="number"
                      min={0}
                      value={promoForm.maxDiscount}
                      onKeyDown={(e) => handleNegativeKeyDown(e, 'Maksimal diskon', setPromoSubmitError)}
                      onChange={(e) => {
                        const val = e.target.value;
                        if (isNegativeNumericInput(val)) {
                          rejectNegativeAlert('Maksimal diskon', setPromoSubmitError);
                          return;
                        }
                        setPromoSubmitError('');
                        setPromoForm({ ...promoForm, maxDiscount: val });
                      }}
                      className="w-full px-3 py-2 border border-[#DDE8E0] bg-[#FAF9F6] focus:bg-white text-[#183326] rounded-xl focus:outline-none focus:ring-2 focus:ring-[#40916C]/20 focus:border-[#40916C]"
                    />
                  </div>
                  <div>
                    <label className="block text-xs font-semibold text-[#31572C] mb-1">Total Kuota *</label>
                    <input
                      type="number"
                      min={0}
                      required
                      value={promoForm.totalQuota}
                      onKeyDown={(e) => handleNegativeKeyDown(e, 'Total kuota', setPromoSubmitError)}
                      onChange={(e) => {
                        const val = e.target.value;
                        if (isNegativeNumericInput(val)) {
                          rejectNegativeAlert('Total kuota', setPromoSubmitError);
                          return;
                        }
                        setPromoSubmitError('');
                        setPromoForm({ ...promoForm, totalQuota: val });
                      }}
                      className="w-full px-3 py-2 border border-[#DDE8E0] bg-[#FAF9F6] focus:bg-white text-[#183326] rounded-xl focus:outline-none focus:ring-2 focus:ring-[#40916C]/20 focus:border-[#40916C]"
                    />
                  </div>
                </div>

                <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
                  <div>
                    <label className="block text-xs font-semibold text-[#31572C] mb-1">Toko Penjual</label>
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
                        className="w-full px-3 py-2 border border-[#DDE8E0] bg-[#FAF9F6] focus:bg-white text-[#183326] rounded-xl focus:outline-none focus:ring-2 focus:ring-[#40916C]/20 focus:border-[#40916C]"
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
                        className="w-full px-3 py-2 border border-[#DDE8E0] bg-[#FAF9F6] focus:bg-white text-[#183326] rounded-xl focus:outline-none focus:ring-2 focus:ring-[#40916C]/20 focus:border-[#40916C]"
                      />
                    )}
                  </div>

                  <div>
                    <label className="block text-xs font-semibold text-[#31572C] mb-1">Target Kategori</label>
                    <select
                      value={promoForm.targetCategory}
                      onChange={(e) => setPromoForm({ ...promoForm, targetCategory: e.target.value })}
                      className="w-full px-3 py-2 border border-[#DDE8E0] bg-[#FAF9F6] focus:bg-white text-[#183326] rounded-xl focus:outline-none focus:ring-2 focus:ring-[#40916C]/20 focus:border-[#40916C]"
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
                    <label className="block text-xs font-semibold text-[#31572C] mb-1">Tanggal Mulai *</label>
                    <input
                      type="date"
                      required
                      value={promoForm.startDate}
                      onChange={(e) => setPromoForm({ ...promoForm, startDate: e.target.value })}
                      className="w-full px-3 py-2 border border-[#DDE8E0] bg-[#FAF9F6] focus:bg-white text-[#183326] rounded-xl focus:outline-none focus:ring-2 focus:ring-[#40916C]/20 focus:border-[#40916C]"
                    />
                  </div>
                  <div>
                    <label className="block text-xs font-semibold text-[#31572C] mb-1">Tanggal Berakhir *</label>
                    <input
                      type="date"
                      required
                      value={promoForm.endDate}
                      onChange={(e) => setPromoForm({ ...promoForm, endDate: e.target.value })}
                      className="w-full px-3 py-2 border border-[#DDE8E0] bg-[#FAF9F6] focus:bg-white text-[#183326] rounded-xl focus:outline-none focus:ring-2 focus:ring-[#40916C]/20 focus:border-[#40916C]"
                    />
                  </div>
                  <div>
                    <label className="block text-xs font-semibold text-[#31572C] mb-1">Status</label>
                    <select
                      value={promoForm.status}
                      onChange={(e) => setPromoForm({ ...promoForm, status: e.target.value })}
                      className="w-full px-3 py-2 border border-[#DDE8E0] bg-[#FAF9F6] focus:bg-white text-[#183326] rounded-xl focus:outline-none focus:ring-2 focus:ring-[#40916C]/20 focus:border-[#40916C]"
                    >
                      <option value="Aktif">Aktif</option>
                      <option value="Nonaktif">Nonaktif</option>
                    </select>
                  </div>
                </div>

                <div className="flex justify-end gap-3 pt-4 border-t border-[#DDE8E0]">
                  <button
                    type="button"
                    onClick={() => setIsPromoModalOpen(false)}
                    className="px-4 py-2 rounded-xl font-semibold text-[#64746A] bg-[#F2FBF5] hover:bg-[#EAF4EE] text-xs"
                  >
                    Batal
                  </button>
                  <button
                    type="submit"
                    disabled={isPromoSubmitting}
                    className="px-5 py-2 bg-[#40916C] hover:bg-[#367B5C] text-white rounded-xl font-semibold text-xs disabled:opacity-50 transition-colors"
                  >
                    {isPromoSubmitting ? 'Menyimpan...' : 'Simpan Promosi'}
                  </button>
                </div>
              </form>
            </div>
          </div>
        </div>
      )}
      {/* ── MODAL: INSPECT KTP & NPWP + VERIFY SELLER ─────────────────────── */}
      {inspectingSeller && (
        <div className="fixed inset-0 z-50 bg-[#183326]/40 backdrop-blur-xs flex items-center justify-center p-4 overflow-y-auto">
          <div className="bg-white rounded-3xl max-w-3xl w-full overflow-hidden border border-[#DDE8E0] shadow-xl my-8">
            <div className="px-6 py-5 bg-[#F2FBF5] border-b border-[#DDE8E0] flex justify-between items-center">
              <div>
                <h3 className="text-base font-bold text-[#183326]">
                  Pemeriksaan Dokumen KTP & NPWP Seller
                </h3>
                <p className="text-xs text-[#64746A] mt-0.5">
                  {inspectingSeller.storeName} • Pemilik: {inspectingSeller.name} ({inspectingSeller.storeId})
                </p>
              </div>
              <button
                onClick={() => setInspectingSeller(null)}
                disabled={isUpdatingSellerStatus}
                className="w-8 h-8 rounded-full bg-white hover:bg-[#EAF4EE] text-[#64746A] border border-[#DDE8E0] flex items-center justify-center text-sm font-bold transition-colors"
              >
                ✕
              </button>
            </div>

            <div className="p-6 space-y-5 text-sm">
              {/* Seller Summary */}
              <div className="grid grid-cols-1 sm:grid-cols-3 gap-3 p-4 rounded-2xl bg-[#FAF9F6] border border-[#DDE8E0]">
                <div>
                  <p className="text-[11px] font-semibold text-[#64746A] uppercase">Kontak & Email</p>
                  <p className="text-xs font-semibold text-[#183326] mt-0.5">{inspectingSeller.phone}</p>
                  <p className="text-xs text-[#40916C]">{inspectingSeller.email}</p>
                </div>
                <div>
                  <p className="text-[11px] font-semibold text-[#64746A] uppercase">Alamat Toko</p>
                  <p className="text-xs text-[#183326] mt-0.5">{inspectingSeller.storeAddress || '-'}</p>
                </div>
                <div>
                  <p className="text-[11px] font-semibold text-[#64746A] uppercase">Status Saat Ini</p>
                  <span
                    className={`inline-block mt-1 px-2.5 py-0.5 text-xs font-semibold rounded-full ${
                      inspectingSeller.status === 'Seller Terverifikasi'
                        ? 'bg-[#EAF4EE] text-[#31572C]'
                        : inspectingSeller.status === 'Menunggu Verifikasi'
                          ? 'bg-[#FBF3E4] text-[#8D6529]'
                          : inspectingSeller.status === 'Verifikasi Ditolak' || inspectingSeller.status === 'Akun Ditangguhkan'
                            ? 'bg-[#FBF0F0] text-[#9E4747]'
                            : 'bg-[#EEF4FA] text-[#385E82]'
                    }`}
                  >
                    {inspectingSeller.status}
                  </span>
                </div>
              </div>

              {/* KTP & NPWP Cards */}
              <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
                {/* KTP Card */}
                <div className="rounded-2xl border border-[#DDE8E0] bg-white p-4 space-y-3">
                  <div className="flex items-center justify-between">
                    <div>
                      <p className="text-xs font-bold text-[#183326]">Kartu Tanda Penduduk (KTP)</p>
                      <p className="text-xs text-[#64746A] font-mono mt-0.5">
                        NIK: {inspectingSeller.ktpNumber || 'Belum diisi'}
                      </p>
                    </div>
                    <span
                      className={`px-2 py-0.5 text-[11px] font-semibold rounded-full ${
                        inspectingSeller.ktpImage
                          ? 'bg-[#EAF4EE] text-[#31572C]'
                          : 'bg-[#FBF0F0] text-[#9E4747]'
                      }`}
                    >
                      {inspectingSeller.ktpImage ? 'Terunggah' : 'Belum Ada'}
                    </span>
                  </div>

                  {inspectingSeller.ktpImage ? (
                    <div className="space-y-2">
                      <button
                        type="button"
                        onClick={() => setZoomedDocUrl(resolveAssetUrl(inspectingSeller.ktpImage))}
                        className="block w-full rounded-xl overflow-hidden border border-[#DDE8E0] bg-[#F2FBF5] hover:opacity-95 transition-opacity"
                        title="Klik untuk memperbesar foto KTP"
                      >
                        <img
                          src={resolveAssetUrl(inspectingSeller.ktpImage)}
                          alt="Foto KTP Seller"
                          className="w-full h-48 object-contain"
                        />
                      </button>
                      <div className="flex justify-between items-center text-[11px]">
                        <span className="text-[#7E9180]">Klik gambar untuk perbesar</span>
                        <a
                          href={resolveAssetUrl(inspectingSeller.ktpImage)}
                          target="_blank"
                          rel="noreferrer"
                          className="font-semibold text-[#40916C] hover:underline"
                        >
                          Buka Tab Baru ↗
                        </a>
                      </div>
                    </div>
                  ) : (
                    <div className="h-48 rounded-xl border border-dashed border-[#DDE8E0] bg-[#FAF9F6] flex items-center justify-center text-xs text-[#7E9180]">
                      Seller belum mengunggah foto KTP
                    </div>
                  )}
                </div>

                {/* NPWP Card */}
                <div className="rounded-2xl border border-[#DDE8E0] bg-white p-4 space-y-3">
                  <div className="flex items-center justify-between">
                    <div>
                      <p className="text-xs font-bold text-[#183326]">NPWP Pemilik / Badan Usaha</p>
                      <p className="text-xs text-[#64746A] font-mono mt-0.5">
                        NPWP: {inspectingSeller.npwpNumber || 'Belum diisi'}
                      </p>
                    </div>
                    <span
                      className={`px-2 py-0.5 text-[11px] font-semibold rounded-full ${
                        inspectingSeller.npwpImage
                          ? 'bg-[#EAF4EE] text-[#31572C]'
                          : 'bg-[#FBF0F0] text-[#9E4747]'
                      }`}
                    >
                      {inspectingSeller.npwpImage ? 'Terunggah' : 'Belum Ada'}
                    </span>
                  </div>

                  {inspectingSeller.npwpImage ? (
                    <div className="space-y-2">
                      <button
                        type="button"
                        onClick={() => setZoomedDocUrl(resolveAssetUrl(inspectingSeller.npwpImage))}
                        className="block w-full rounded-xl overflow-hidden border border-[#DDE8E0] bg-[#F2FBF5] hover:opacity-95 transition-opacity"
                        title="Klik untuk memperbesar foto NPWP"
                      >
                        <img
                          src={resolveAssetUrl(inspectingSeller.npwpImage)}
                          alt="Foto NPWP Seller"
                          className="w-full h-48 object-contain"
                        />
                      </button>
                      <div className="flex justify-between items-center text-[11px]">
                        <span className="text-[#7E9180]">Klik gambar untuk perbesar</span>
                        <a
                          href={resolveAssetUrl(inspectingSeller.npwpImage)}
                          target="_blank"
                          rel="noreferrer"
                          className="font-semibold text-[#40916C] hover:underline"
                        >
                          Buka Tab Baru ↗
                        </a>
                      </div>
                    </div>
                  ) : (
                    <div className="h-48 rounded-xl border border-dashed border-[#DDE8E0] bg-[#FAF9F6] flex items-center justify-center text-xs text-[#7E9180]">
                      Seller belum mengunggah foto NPWP
                    </div>
                  )}
                </div>
              </div>

              {/* Admin Note */}
              <div>
                <label className="block text-xs font-semibold text-[#31572C] mb-1">
                  Catatan Pemeriksaan Admin (Opsional saat verifikasi, disarankan saat menolak)
                </label>
                <textarea
                  rows={2}
                  value={verificationNoteInput}
                  onChange={(e) => setVerificationNoteInput(e.target.value)}
                  placeholder="Contoh: KTP & NPWP valid dan sesuai data toko, atau alasan penolakan jika buram..."
                  className="w-full px-3 py-2 border border-[#DDE8E0] bg-[#FAF9F6] focus:bg-white text-[#183326] rounded-xl focus:outline-none focus:ring-2 focus:ring-[#40916C]/20 focus:border-[#40916C] text-xs"
                />
              </div>

              {/* Modal Actions */}
              <div className="flex flex-wrap justify-between items-center gap-3 pt-4 border-t border-[#DDE8E0]">
                <button
                  type="button"
                  onClick={() => setInspectingSeller(null)}
                  disabled={isUpdatingSellerStatus}
                  className="px-4 py-2 rounded-xl font-semibold text-[#64746A] bg-[#F2FBF5] hover:bg-[#EAF4EE] text-xs"
                >
                  Tutup
                </button>

                <div className="flex flex-wrap items-center gap-2">
                  <button
                    type="button"
                    disabled={isUpdatingSellerStatus}
                    onClick={() =>
                      handleApplySellerStatus(
                        inspectingSeller.id,
                        'Akun Ditangguhkan',
                        verificationNoteInput
                      )
                    }
                    className="px-4 py-2 rounded-xl font-semibold text-[#9E4747] bg-[#FBF0F0] hover:bg-[#F7E2E2] text-xs disabled:opacity-50"
                  >
                    Tangguhkan Akun
                  </button>
                  <button
                    type="button"
                    disabled={isUpdatingSellerStatus}
                    onClick={() =>
                      handleApplySellerStatus(
                        inspectingSeller.id,
                        'Verifikasi Ditolak',
                        verificationNoteInput
                      )
                    }
                    className="px-4 py-2 rounded-xl font-semibold text-[#8D6529] bg-[#FBF3E4] hover:bg-[#F5E7CC] text-xs disabled:opacity-50"
                  >
                    Tolak Dokumen
                  </button>
                  <button
                    type="button"
                    disabled={isUpdatingSellerStatus}
                    onClick={() =>
                      handleApplySellerStatus(
                        inspectingSeller.id,
                        'Seller Terverifikasi',
                        verificationNoteInput
                      )
                    }
                    className="px-5 py-2 rounded-xl font-semibold text-white bg-[#40916C] hover:bg-[#367B5C] text-xs disabled:opacity-50"
                  >
                    {isUpdatingSellerStatus ? 'Memproses...' : '✓ Verifikasi Akun Seller'}
                  </button>
                </div>
              </div>
            </div>
          </div>
        </div>
      )}

      {/* ── MODAL: ZOOM DOCUMENT IMAGE ────────────────────────────────────── */}
      {zoomedDocUrl && (
        <div
          onClick={() => setZoomedDocUrl(null)}
          className="fixed inset-0 z-[60] bg-black/80 flex items-center justify-center p-4"
        >
          <div
            onClick={(e) => e.stopPropagation()}
            className="relative max-w-4xl w-full bg-white rounded-2xl p-3 shadow-2xl"
          >
            <button
              type="button"
              onClick={() => setZoomedDocUrl(null)}
              className="absolute top-3 right-3 w-8 h-8 rounded-full bg-black/70 text-white text-sm font-bold flex items-center justify-center hover:bg-black"
            >
              ✕
            </button>
            <img
              src={zoomedDocUrl}
              alt="Preview Dokumen Legal Seller"
              className="w-full max-h-[82vh] object-contain rounded-xl bg-[#F2FBF5]"
            />
          </div>
        </div>
      )}
    </div>
  );
}
