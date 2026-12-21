'use client';
import { useEffect, useState } from 'react';
import api, { resolveAssetUrl } from '@/lib/api';
import { useDialog } from '@/components/DialogProvider';

interface User {
  id?: string;
  first_name?: string;
  last_name?: string;
  email?: string;
  avatar?: string;
}

interface ImageModel {
  id: string;
  storage: string;
  title: string;
  type: string;
}

interface Post {
  id: string;
  title: string;
  content: string;
  status: string;
  sort: number;
  image_url?: string;
  image?: ImageModel;
  date_created: string;
  date_updated?: string;
  user_created?: User;
  user_updated?: User;
}

// Preset gambar bertema pertanian untuk kemudahan admin
const IMAGE_PRESETS = [
  {
    label: '🌾 Padi & Sawah',
    url: 'https://images.unsplash.com/photo-1500937386664-56d1dfef3854?auto=format&fit=crop&w=800&q=80',
  },
  {
    label: '🥬 Sayuran Segar',
    url: 'https://images.unsplash.com/photo-1540420773420-3366772f4999?auto=format&fit=crop&w=800&q=80',
  },
  {
    label: '🌽 Kebun Jagung',
    url: 'https://images.unsplash.com/photo-1551754655-cd27e38d2076?auto=format&fit=crop&w=800&q=80',
  },
  {
    label: '🚜 Modern Farming',
    url: 'https://images.unsplash.com/photo-1586771107445-d3ca888129ff?auto=format&fit=crop&w=800&q=80',
  },
];

export default function PostsPage() {
  const { showAlert, showConfirm } = useDialog();
  const [posts, setPosts] = useState<Post[]>([]);
  const [isLoading, setIsLoading] = useState(true);
  const [error, setError] = useState('');
  const [searchQuery, setSearchQuery] = useState('');
  const [statusFilter, setStatusFilter] = useState<'all' | 'published' | 'draft'>('all');
  const [viewMode, setViewMode] = useState<'cards' | 'table'>('cards');

  // Modal & Form states
  const [isModalOpen, setIsModalOpen] = useState(false);
  const [isSubmitting, setIsSubmitting] = useState(false);
  const [isUploadingImage, setIsUploadingImage] = useState(false);
  const [submitError, setSubmitError] = useState('');
  const [editingId, setEditingId] = useState<string | null>(null);

  const defaultForm = {
    title: '',
    content: '',
    status: 'published',
    sort: 0,
    image_url: '',
  };
  const [formData, setFormData] = useState(defaultForm);

  const fetchPosts = async () => {
    setIsLoading(true);
    try {
      const response = await api.get('/posts/');
      const data = Array.isArray(response.data)
        ? response.data
        : response.data?.data || [];
      setPosts(data);
    } catch (err: any) {
      setError(
        err.response?.data?.error ||
        'Gagal mengambil data artikel. Pastikan Anda sudah login dan backend aktif.'
      );
    } finally {
      setIsLoading(false);
    }
  };

  useEffect(() => {
    fetchPosts();
  }, []);

  const handleOpenAdd = () => {
    setEditingId(null);
    setFormData(defaultForm);
    setSubmitError('');
    setIsModalOpen(true);
  };

  const handleOpenEdit = (post: Post) => {
    setEditingId(post.id);
    const existingImage = post.image_url || post.image?.id || '';
    setFormData({
      title: post.title || '',
      content: post.content || '',
      status: post.status || 'published',
      sort: post.sort ?? 0,
      image_url: existingImage,
    });
    setSubmitError('');
    setIsModalOpen(true);
  };

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setSubmitError('');

    if (Number(formData.sort) < 0) {
      const msg = 'Urutan prioritas (Sort) tidak boleh bernilai minus (minimal 0).';
      setSubmitError(msg);
      void showAlert(msg, { title: 'Input Tidak Valid', variant: 'warning' });
      return;
    }

    setIsSubmitting(true);

    try {
      const payload = {
        title: formData.title.trim(),
        content: formData.content.trim(),
        status: formData.status,
        sort: Number(formData.sort) || 0,
        image_url: formData.image_url.trim(),
      };

      if (editingId) {
        await api.put(`/posts/${editingId}`, payload);
      } else {
        await api.post('/posts/', payload);
      }

      setIsModalOpen(false);
      setFormData(defaultForm);
      setEditingId(null);
      fetchPosts();
    } catch (err: any) {
      setSubmitError(
        err.response?.data?.error ||
        err.response?.data?.message ||
        'Gagal menyimpan artikel. Silakan cek data kembali.'
      );
    } finally {
      setIsSubmitting(false);
    }
  };

  const handleUploadPostImage = async (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file) return;
    setIsUploadingImage(true);
    setSubmitError('');
    try {
      const fd = new FormData();
      fd.append('file', file);
      const res = await api.post('/upload', fd, {
        headers: { 'Content-Type': 'multipart/form-data' },
      });
      const uploadedUrl = res.data?.data?.url || res.data?.url || res.data?.data?.filename;
      if (uploadedUrl) {
        setFormData((prev) => ({ ...prev, image_url: uploadedUrl }));
      }
    } catch (err: any) {
      setSubmitError(err.response?.data?.message || err.response?.data?.error || 'Gagal mengunggah gambar artikel');
    } finally {
      setIsUploadingImage(false);
      e.target.value = '';
    }
  };

  const handleDelete = async (id: string, title: string) => {
    const ok = await showConfirm(`Yakin ingin menghapus artikel "${title}"?`, {
      title: 'Hapus Artikel',
      confirmText: 'Ya, Hapus',
      variant: 'danger',
    });
    if (ok) {
      try {
        await api.delete(`/posts/${id}`);
        fetchPosts();
      } catch (err: any) {
        void showAlert(
          'Gagal menghapus artikel: ' +
          (err.response?.data?.error || 'Terjadi kesalahan sistem'),
          { title: 'Gagal Menghapus', variant: 'danger' }
        );
      }
    }
  };

  const getThumbnailSrc = (post: Post) => {
    return resolveAssetUrl(post.image_url || post.image?.id)
      || 'https://images.unsplash.com/photo-1500937386664-56d1dfef3854?auto=format&fit=crop&w=600&q=80';
  };

  const filteredPosts = posts.filter((p) => {
    const matchSearch =
      p.title?.toLowerCase().includes(searchQuery.toLowerCase()) ||
      p.content?.toLowerCase().includes(searchQuery.toLowerCase());
    const matchStatus =
      statusFilter === 'all' || p.status?.toLowerCase() === statusFilter;
    return matchSearch && matchStatus;
  });

  return (
    <div className="space-y-6">
      {/* HEADER & ACTION BUTTON */}
      <div className="flex flex-col sm:flex-row sm:items-center sm:justify-between gap-4">
        <div>
          <h1 className="text-2xl font-bold text-[#183326] tracking-tight">
            Komunitas & Post Artikel
          </h1>
          <p className="text-xs text-[#64746A] mt-1">
            Kelola konten artikel dan tips budidaya pertanian
          </p>
        </div>

        <div className="flex items-center gap-3">
          {/* View Toggle (Kartu & Tabel seperti Lahan Pertanian) */}
          <div className="flex items-center bg-[#F2FBF5] p-1 rounded-xl">
            <button
              onClick={() => setViewMode('cards')}
              className={`flex items-center gap-1.5 px-3 py-1.5 rounded-lg text-xs font-semibold transition-colors ${viewMode === 'cards'
                  ? 'bg-white text-[#183326] shadow-2xs'
                  : 'text-[#64746A] hover:text-[#183326]'
                }`}
              title="Tampilan Kartu"
            >
              <svg className="w-4 h-4" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={1.65} d="M4 6a2 2 0 012-2h2a2 2 0 012 2v2a2 2 0 01-2 2H6a2 2 0 01-2-2V6zM14 6a2 2 0 012-2h2a2 2 0 012 2v2a2 2 0 01-2 2h-2a2 2 0 01-2-2V6zM4 16a2 2 0 012-2h2a2 2 0 012 2v2a2 2 0 01-2 2H6a2 2 0 01-2-2v-2zM14 16a2 2 0 012-2h2a2 2 0 012 2v2a2 2 0 01-2 2h-2a2 2 0 01-2-2v-2z" />
              </svg>
              <span>Kartu</span>
            </button>
            <button
              onClick={() => setViewMode('table')}
              className={`flex items-center gap-1.5 px-3 py-1.5 rounded-lg text-xs font-semibold transition-colors ${viewMode === 'table'
                  ? 'bg-white text-[#183326] shadow-2xs'
                  : 'text-[#64746A] hover:text-[#183326]'
                }`}
              title="Tampilan Tabel Data"
            >
              <svg className="w-4 h-4" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={1.65} d="M4 6h16M4 10h16M4 14h16M4 18h16" />
              </svg>
              <span>Tabel</span>
            </button>
          </div>

          <button
            onClick={handleOpenAdd}
            className="pt-seller-btn inline-flex items-center justify-center gap-2 px-4 py-2.5 font-semibold text-xs shrink-0"
          >
            <svg className="w-4 h-4" fill="none" stroke="currentColor" viewBox="0 0 24 24">
              <path strokeLinecap="round" strokeLinejoin="round" strokeWidth="1.75" d="M12 4v16m8-8H4" />
            </svg>
            <span>Tambah Artikel</span>
          </button>
        </div>
      </div>

      {error && (
        <div className="p-4 bg-[#FBF0F0] text-[#9E4747] rounded-2xl border border-[#F3D8D8] text-sm font-medium flex items-center justify-between">
          <div className="flex items-center gap-2.5">
            <svg className="w-5 h-5 text-[#B85C5C] shrink-0" fill="none" stroke="currentColor" viewBox="0 0 24 24">
              <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={1.65} d="M12 8v4m0 4h.01M21 12a9 9 0 11-18 0 9 9 0 0118 0z" />
            </svg>
            <span>{error}</span>
          </div>
          <button onClick={() => setError('')} className="text-[#9E4747]/70 hover:text-[#9E4747] text-lg">&times;</button>
        </div>
      )}

      {/* FILTER & SEARCH BAR */}
      <div className="bg-white px-4 py-3 rounded-2xl border border-[#DDE8E0] shadow-[0_2px_10px_rgba(31,53,39,0.03)] flex flex-col md:flex-row gap-3 items-center justify-between">
        {/* Search Input */}
        <div className="relative w-full md:w-96">
          <svg
            className="w-4 h-4 text-[#629D70] absolute left-3.5 top-1/2 -translate-y-1/2 pointer-events-none"
            fill="none"
            stroke="currentColor"
            viewBox="0 0 24 24"
          >
            <path strokeLinecap="round" strokeLinejoin="round" strokeWidth="1.65" d="M21 21l-6-6m2-5a7 7 0 11-14 0 7 7 0 0114 0z" />
          </svg>
          <input
            type="text"
            placeholder="Cari artikel berdasarkan judul atau konten..."
            value={searchQuery}
            onChange={(e) => setSearchQuery(e.target.value)}
            className="w-full pl-10 pr-4 py-2 rounded-xl border border-[#DDE8E0] bg-[#FAF9F6] focus:bg-white focus:border-[#40916C] focus:ring-2 focus:ring-[#40916C]/20 outline-none text-xs text-[#183326] placeholder-[#A3B4A5] transition"
          />
        </div>

        {/* Status Filter Tabs */}
        <div className="flex gap-1.5 bg-[#F2FBF5] p-1 rounded-xl w-full md:w-auto">
          {(['all', 'published', 'draft'] as const).map((tab) => {
            const isActive = statusFilter === tab;
            return (
              <button
                key={tab}
                onClick={() => setStatusFilter(tab)}
                className={`px-3.5 py-1.5 rounded-lg text-xs font-semibold uppercase tracking-wider transition-colors ${isActive
                    ? 'bg-white text-[#183326] shadow-2xs'
                    : 'text-[#64746A] hover:text-[#183326]'
                  }`}
              >
                {tab === 'all' ? 'Semua' : tab === 'published' ? 'Published' : 'Draft'}
              </button>
            );
          })}
        </div>
      </div>

      {/* MODAL FORM TAMBAH / EDIT */}
      {isModalOpen && (
        <div className="fixed inset-0 bg-[#183326]/35 backdrop-blur-xs flex items-center justify-center z-50 p-4 overflow-y-auto">
          <div className="bg-white rounded-3xl shadow-xl w-full max-w-2xl overflow-hidden border border-[#DDE8E0] my-8 animate-in fade-in zoom-in duration-200">
            <div className="px-6 py-5 bg-[#F2FBF5] border-b border-[#DDE8E0] flex justify-between items-center">
              <div className="flex items-center gap-3">
                <div className="w-9 h-9 rounded-xl bg-[#EAF4EE] text-[#367B5C] flex items-center justify-center">
                  <svg className="w-5 h-5" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                    <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={1.6} d="M19 20H5a2 2 0 01-2-2V6a2 2 0 012-2h10a2 2 0 012 2v1m2 13a2 2 0 01-2-2V7m2 13a2 2 0 002-2V9a2 2 0 00-2-2h-2m-4-3H9M7 16h6M7 8h6v4H7V8z" />
                  </svg>
                </div>
                <div>
                  <h2 className="text-base font-bold text-[#183326]">
                    {editingId ? 'Edit Artikel Pertanian' : 'Tambah Artikel Baru'}
                  </h2>
                  <p className="text-[11px] text-[#64746A]">
                    Konten disinkronkan langsung ke aplikasi mobile PetaniTech
                  </p>
                </div>
              </div>
              <button
                onClick={() => setIsModalOpen(false)}
                className="w-8 h-8 rounded-full bg-white hover:bg-[#EAF4EE] text-[#64746A] border border-[#DDE8E0] flex items-center justify-center text-base leading-none transition-colors"
              >
                &times;
              </button>
            </div>

            <form onSubmit={handleSubmit} className="p-6 sm:p-7 space-y-5">
              {submitError && (
                <div className="p-3 bg-[#FBF0F0] text-[#9E4747] text-xs rounded-xl border border-[#F3D8D8] font-medium">
                  {submitError}
                </div>
              )}

              {/* Judul Artikel */}
              <div>
                <label className="block text-xs font-semibold text-[#31572C] mb-1.5 uppercase tracking-wide">
                  Judul Artikel <span className="text-[#B85C5C]">*</span>
                </label>
                <input
                  type="text"
                  required
                  value={formData.title}
                  onChange={(e) => setFormData({ ...formData, title: e.target.value })}
                  className="w-full px-4 py-2.5 rounded-xl border border-[#DDE8E0] bg-[#FAF9F6] focus:bg-white focus:ring-2 focus:ring-[#40916C]/20 focus:border-[#40916C] outline-none text-[#183326] text-sm placeholder-[#A3B4A5] transition"
                  placeholder="Contoh: Tips Menghadapi Hama Wereng pada Musim Hujan"
                />
              </div>

              {/* URL Gambar Artikel + Upload Lokal, Preset & Live Preview */}
              <div>
                <label className="block text-xs font-semibold text-[#31572C] mb-1.5 uppercase tracking-wide">
                  Gambar Banner Artikel
                </label>
                <div className="flex flex-col sm:flex-row gap-2">
                  <input
                    type="text"
                    value={formData.image_url}
                    onChange={(e) => setFormData({ ...formData, image_url: e.target.value })}
                    className="flex-1 px-4 py-2.5 rounded-xl border border-[#DDE8E0] bg-[#FAF9F6] focus:bg-white focus:ring-2 focus:ring-[#40916C]/20 focus:border-[#40916C] outline-none text-[#183326] text-sm placeholder-[#A3B4A5] transition"
                    placeholder="https://images.unsplash.com/... atau unggah dari perangkat"
                  />
                  <label className={`px-4 py-2.5 rounded-xl border border-[#40916C] text-xs font-semibold flex items-center justify-center gap-2 cursor-pointer transition shrink-0 ${isUploadingImage ? 'bg-[#EAF4EE] text-[#64746A] cursor-wait' : 'bg-[#F2FBF5] hover:bg-[#EAF4EE] text-[#2D6A4F]'}`}>
                    <input
                      type="file"
                      accept="image/*"
                      className="hidden"
                      onChange={handleUploadPostImage}
                      disabled={isUploadingImage}
                    />
                    <span>{isUploadingImage ? 'Mengunggah...' : 'Unggah dari Perangkat'}</span>
                  </label>
                </div>

                {/* Preset Cepat */}
                <div className="mt-2.5 flex flex-wrap gap-2 items-center">
                  <span className="text-[11px] text-[#64746A] font-semibold">Preset Cepat:</span>
                  {IMAGE_PRESETS.map((preset) => (
                    <button
                      type="button"
                      key={preset.label}
                      onClick={() => setFormData({ ...formData, image_url: preset.url })}
                      className="px-2.5 py-1 text-[11px] font-medium bg-[#F2FBF5] hover:bg-[#EAF4EE] text-[#31572C] rounded-lg border border-[#DDE8E0] transition"
                    >
                      {preset.label}
                    </button>
                  ))}
                </div>

                {/* Live Preview Gambar */}
                {formData.image_url && (
                  <div className="mt-3 p-3 bg-[#F2FBF5] rounded-xl border border-[#DDE8E0] flex items-center gap-3">
                    <img
                      src={resolveAssetUrl(formData.image_url) || formData.image_url}
                      alt="Preview"
                      className="w-20 h-14 object-cover rounded-lg border border-[#DDE8E0]"
                      onError={(e) => {
                        (e.target as HTMLImageElement).src =
                          'https://images.unsplash.com/photo-1500937386664-56d1dfef3854?auto=format&fit=crop&w=150&q=80';
                      }}
                    />
                    <div className="text-xs text-[#64746A]">
                      <span className="font-semibold text-[#31572C] block">Preview Banner Aktif</span>
                      Gambar ini akan tampil sebagai banner artikel di Mobile App PetaniTech.
                    </div>
                  </div>
                )}
              </div>

              {/* Baris Status & Urutan */}
              <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
                <div>
                  <label className="block text-xs font-semibold text-[#31572C] mb-1.5 uppercase tracking-wide">
                    Status Publikasi
                  </label>
                  <select
                    value={formData.status}
                    onChange={(e) => setFormData({ ...formData, status: e.target.value })}
                    className="w-full px-4 py-2.5 rounded-xl border border-[#DDE8E0] bg-[#FAF9F6] focus:bg-white focus:ring-2 focus:ring-[#40916C]/20 focus:border-[#40916C] outline-none text-[#183326] text-sm transition"
                  >
                    <option value="published">Published (Tampil di Mobile App)</option>
                    <option value="draft">Draft (Simpan Sementara)</option>
                  </select>
                </div>

                <div>
                  <label className="block text-xs font-semibold text-[#31572C] mb-1.5 uppercase tracking-wide">
                    Urutan Prioritas (Sort)
                  </label>
                  <input
                    type="number"
                    min={0}
                    value={formData.sort}
                    onKeyDown={(e) => {
                      if (e.key === '-') {
                        e.preventDefault();
                        const msg = 'Urutan prioritas (Sort) tidak boleh bernilai minus (minimal 0).';
                        setSubmitError(msg);
                        void showAlert(msg, { title: 'Input Tidak Valid', variant: 'warning' });
                      }
                    }}
                    onChange={(e) => {
                      const raw = e.target.value;
                      const parsed = parseInt(raw, 10);
                      if (raw.includes('-') || (!Number.isNaN(parsed) && parsed < 0)) {
                        const msg = 'Urutan prioritas (Sort) tidak boleh bernilai minus (minimal 0).';
                        setSubmitError(msg);
                        void showAlert(msg, { title: 'Input Tidak Valid', variant: 'warning' });
                        return;
                      }
                      setSubmitError('');
                      setFormData({ ...formData, sort: Number.isNaN(parsed) ? 0 : parsed });
                    }}
                    className="w-full px-4 py-2.5 rounded-xl border border-[#DDE8E0] bg-[#FAF9F6] focus:bg-white focus:ring-2 focus:ring-[#40916C]/20 focus:border-[#40916C] outline-none text-[#183326] text-sm transition"
                    placeholder="0"
                  />
                  <span className="text-[11px] text-[#7E9180] mt-1 block">
                    Nilai lebih kecil tampil lebih awal (default: 0).
                  </span>
                </div>
              </div>

              {/* Konten Artikel */}
              <div>
                <label className="block text-xs font-semibold text-[#31572C] mb-1.5 uppercase tracking-wide">
                  Isi Konten Artikel <span className="text-[#B85C5C]">*</span>
                </label>
                <textarea
                  required
                  rows={6}
                  value={formData.content}
                  onChange={(e) => setFormData({ ...formData, content: e.target.value })}
                  className="w-full px-4 py-3 rounded-xl border border-[#DDE8E0] bg-[#FAF9F6] focus:bg-white focus:ring-2 focus:ring-[#40916C]/20 focus:border-[#40916C] outline-none text-[#183326] text-sm resize-y leading-relaxed transition"
                  placeholder="Tuliskan isi artikel dan tips pertanian secara lengkap di sini..."
                />
              </div>

              {/* Action Buttons */}
              <div className="pt-4 border-t border-[#DDE8E0] flex gap-3 justify-end items-center">
                <button
                  type="button"
                  onClick={() => setIsModalOpen(false)}
                  className="px-5 py-2.5 text-xs font-semibold text-[#64746A] bg-[#F2FBF5] hover:bg-[#EAF4EE] rounded-xl transition"
                >
                  Batal
                </button>
                <button
                  type="submit"
                  disabled={isSubmitting}
                  className={`px-6 py-2.5 text-xs text-white rounded-xl font-semibold transition-colors flex items-center justify-center min-w-[150px] ${isSubmitting
                      ? 'bg-[#94B89F] cursor-not-allowed'
                      : 'bg-[#40916C] hover:bg-[#367B5C]'
                    }`}
                >
                  {isSubmitting ? (
                    <div className="flex items-center gap-2">
                      <div className="w-3.5 h-3.5 border-2 border-white border-t-transparent rounded-full animate-spin"></div>
                      <span>Menyimpan...</span>
                    </div>
                  ) : editingId ? (
                    'Simpan Perubahan'
                  ) : (
                    'Posting Artikel'
                  )}
                </button>
              </div>
            </form>
          </div>
        </div>
      )}

      {/* Loading State */}
      {isLoading ? (
        <div className="bg-white rounded-3xl p-16 text-center border border-[#DDE8E0]">
          <div className="flex flex-col items-center justify-center gap-3">
            <div className="w-7 h-7 border-2 border-[#40916C] border-t-transparent rounded-full animate-spin"></div>
            <span className="text-xs font-medium text-[#64746A]">Memuat data artikel PetaniTech...</span>
          </div>
        </div>
      ) : filteredPosts.length === 0 ? (
        <div className="bg-white rounded-3xl p-16 text-center border border-[#DDE8E0]">
          <div className="flex flex-col items-center justify-center gap-2">
            <p className="font-semibold text-sm text-[#183326]">Belum ada artikel yang cocok.</p>
            <p className="text-xs text-[#7E9180]">Klik &quot;Tambah Artikel&quot; untuk membuat postingan baru.</p>
          </div>
        </div>
      ) : viewMode === 'cards' ? (
        /* ── TAMPILAN KARTU POST / ARTIKEL ── */
        <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-6">
          {filteredPosts.map((post) => {
            const isPublished = post.status === 'published' || post.status === 'aktif';

            return (
              <div
                key={post.id}
                className="bg-white rounded-3xl border border-[#DDE8E0] shadow-[0_2px_14px_rgba(31,53,39,0.03)] hover:shadow-[0_8px_24px_rgba(31,53,39,0.06)] transition-shadow overflow-hidden flex flex-col justify-between group"
              >
                <div>
                  {/* Thumbnail Banner Image */}
                  <div className="relative h-44 w-full overflow-hidden bg-[#F2FBF5] border-b border-[#DDE8E0]">
                    <img
                      src={getThumbnailSrc(post)}
                      alt={post.title}
                      className="w-full h-full object-cover group-hover:scale-105 transition-transform duration-300"
                      onError={(e) => {
                        (e.target as HTMLImageElement).src =
                          'https://images.unsplash.com/photo-1500937386664-56d1dfef3854?auto=format&fit=crop&w=600&q=80';
                      }}
                    />

                    {/* Floating Status Badge */}
                    <div className="absolute top-3.5 left-3.5">
                      <span
                        className={`inline-flex items-center px-2.5 py-1 rounded-full text-[11px] font-semibold backdrop-blur-md ${isPublished
                            ? 'bg-[#EAF4EE]/95 text-[#31572C]'
                            : 'bg-[#FBF3E4]/95 text-[#8D6529]'
                          }`}
                      >
                        {post.status === 'published' ? 'Published' : 'Draft'}
                      </span>
                    </div>

                    {/* Floating Sort Badge */}
                    <div className="absolute top-3.5 right-3.5">
                      <span className="px-2.5 py-0.5 rounded-lg bg-[#183326]/60 backdrop-blur-md text-white font-mono text-[10px] font-medium">
                        Sort: {post.sort ?? 0}
                      </span>
                    </div>
                  </div>

                  {/* Post Content */}
                  <div className="p-5 space-y-2">
                    <h3
                      className="font-bold text-base text-[#183326] line-clamp-2 leading-snug group-hover:text-[#40916C] transition-colors"
                      title={post.title}
                    >
                      {post.title}
                    </h3>
                    <p className="text-xs text-[#64746A] line-clamp-3 leading-relaxed">
                      {post.content}
                    </p>
                  </div>
                </div>

                <div>
                  {/* Author & Date Bar */}
                  <div className="px-5 py-3 bg-[#F9FCFA] border-t border-[#DDE8E0] flex items-center justify-between text-xs text-[#64746A]">
                    <div className="flex items-center gap-2">
                      <div className="w-6 h-6 rounded-md bg-[#EAF4EE] text-[#31572C] flex items-center justify-center font-semibold text-[10px] uppercase">
                        {(post.user_created?.first_name || post.user_created?.email || 'A')[0]}
                      </div>
                      <span className="text-[11px] font-medium text-[#183326] truncate max-w-[130px]">
                        {post.user_created?.first_name
                          ? `${post.user_created.first_name} ${post.user_created.last_name || ''}`.trim()
                          : post.user_created?.email || 'Admin'}
                      </span>
                    </div>
                    <span className="text-[10px] text-[#7E9180]">
                      {post.date_created
                        ? new Date(post.date_created).toLocaleDateString('id-ID', {
                          day: 'numeric',
                          month: 'short',
                          year: 'numeric',
                        })
                        : '-'}
                    </span>
                  </div>

                  {/* Action Buttons (Edit & Hapus) */}
                  <div className="p-3.5 bg-white border-t border-[#DDE8E0] flex items-center justify-end gap-2">
                    <button
                      onClick={() => handleOpenEdit(post)}
                      className="px-3 py-1.5 bg-[#F2FBF5] text-[#31572C] hover:bg-[#DDE8E0] rounded-lg text-xs font-semibold transition-colors"
                    >
                      Edit
                    </button>
                    <button
                      onClick={() => handleDelete(post.id, post.title)}
                      className="px-3 py-1.5 bg-[#FBF0F0] text-[#9E4747] hover:bg-[#F7E2E2] rounded-lg text-xs font-semibold transition-colors"
                    >
                      Hapus
                    </button>
                  </div>
                </div>
              </div>
            );
          })}
        </div>
      ) : (
        /* ── TAMPILAN TABEL POST / ARTIKEL ── */
        <div className="bg-white rounded-3xl shadow-[0_2px_14px_rgba(31,53,39,0.03)] border border-[#DDE8E0] overflow-hidden">
          <div className="overflow-x-auto">
            <table className="w-full text-left border-collapse">
              <thead>
                <tr className="bg-[#F2FBF5] border-b border-[#DDE8E0] text-[#367B5C] text-xs uppercase tracking-wider font-semibold">
                  <th className="p-4 w-16 text-center">Banner</th>
                  <th className="p-4">Judul & Konten</th>
                  <th className="p-4">Penulis</th>
                  <th className="p-4 text-center">Status</th>
                  <th className="p-4 text-center">Sort</th>
                  <th className="p-4">Tanggal</th>
                  <th className="p-4 text-center w-36">Aksi</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-[#F2FBF5] text-sm">
                {filteredPosts.map((post) => {
                  const isPublished = post.status === 'published' || post.status === 'aktif';

                  return (
                    <tr key={post.id} className="hover:bg-[#F2FBF5] transition-colors">
                      {/* Thumbnail */}
                      <td className="p-4 text-center">
                        <img
                          src={getThumbnailSrc(post)}
                          alt={post.title}
                          className="w-12 h-12 rounded-xl object-cover border border-[#DDE8E0] mx-auto"
                          onError={(e) => {
                            (e.target as HTMLImageElement).src =
                              'https://images.unsplash.com/photo-1500937386664-56d1dfef3854?auto=format&fit=crop&w=150&q=80';
                          }}
                        />
                      </td>

                      {/* Judul & Cuplikan Konten */}
                      <td className="p-4 max-w-xs md:max-w-md">
                        <div className="font-semibold text-[#183326] line-clamp-1">{post.title}</div>
                        <div className="text-xs text-[#64746A] line-clamp-1 mt-0.5">{post.content}</div>
                      </td>

                      {/* Penulis */}
                      <td className="p-4 text-[#64746A] whitespace-nowrap">
                        <div className="flex items-center gap-2">
                          <div className="w-7 h-7 rounded-lg bg-[#EAF4EE] text-[#31572C] flex items-center justify-center font-semibold text-xs uppercase">
                            {(post.user_created?.first_name || post.user_created?.email || 'A')[0]}
                          </div>
                          <span className="text-xs font-medium text-[#183326]">
                            {post.user_created?.first_name
                              ? `${post.user_created.first_name} ${post.user_created.last_name || ''}`.trim()
                              : post.user_created?.email || 'Admin'}
                          </span>
                        </div>
                      </td>

                      {/* Status */}
                      <td className="p-4 text-center whitespace-nowrap">
                        <span
                          className={`inline-flex items-center px-3 py-1 rounded-full text-xs font-semibold ${isPublished
                              ? 'bg-[#EAF4EE] text-[#31572C]'
                              : 'bg-[#FBF3E4] text-[#8D6529]'
                            }`}
                        >
                          {post.status === 'published' ? 'Published' : 'Draft'}
                        </span>
                      </td>

                      {/* Urutan (Sort) */}
                      <td className="p-4 text-center">
                        <span className="px-2.5 py-0.5 bg-[#F2FBF5] text-[#31572C] rounded-md text-xs font-mono font-medium">
                          {post.sort ?? 0}
                        </span>
                      </td>

                      {/* Tanggal */}
                      <td className="p-4 text-[#64746A] text-xs whitespace-nowrap">
                        {post.date_created
                          ? new Date(post.date_created).toLocaleDateString('id-ID', {
                            day: 'numeric',
                            month: 'short',
                            year: 'numeric',
                          })
                          : '-'}
                      </td>

                      {/* Tombol Aksi */}
                      <td className="p-4 text-center whitespace-nowrap">
                        <div className="flex items-center justify-center gap-2">
                          <button
                            onClick={() => handleOpenEdit(post)}
                            className="px-3 py-1.5 bg-[#F2FBF5] text-[#31572C] hover:bg-[#DDE8E0] rounded-lg text-xs font-semibold transition-colors"
                          >
                            Edit
                          </button>
                          <button
                            onClick={() => handleDelete(post.id, post.title)}
                            className="px-3 py-1.5 bg-[#FBF0F0] text-[#9E4747] hover:bg-[#F7E2E2] rounded-lg text-xs font-semibold transition-colors"
                          >
                            Hapus
                          </button>
                        </div>
                      </td>
                    </tr>
                  );
                })}
              </tbody>
            </table>
          </div>
        </div>
      )}
    </div>
  );
}
