'use client';
import { useEffect, useRef, useState } from 'react';
import api, { resolveAssetUrl } from '@/lib/api';
import { useDialog } from '@/components/DialogProvider';

const TEXT_COLORS = [
  { label: 'Hitam', hex: '#183326' },
  { label: 'Hijau PetaniTech', hex: '#2D6A4F' },
  { label: 'Merah', hex: '#DC2626' },
  { label: 'Oranye', hex: '#D97706' },
  { label: 'Biru', hex: '#2563EB' },
  { label: 'Ungu', hex: '#7C3AED' },
];

const ICON_CATEGORIES = [
  {
    name: 'Pertanian & Tanaman',
    icons: ['🌱', '🌿', '🌾', '🌽', '🍅', '🥕', '🥬', '🌶️', '🧄', '🧅', '🥔', '🍉', '🍌', '🌳', '🌻', '🪴'],
  },
  {
    name: 'Cuaca, Air & Hama',
    icons: ['☀️', '🌤️', '⛅', '🌧️', '⛈️', '💨', '💧', '🌊', '🌡️', '🐛', '🦗', '🐜', '🪲', '🦟', '🐝', '🕸️'],
  },
  {
    name: 'Alat, Pupuk & Aksi',
    icons: ['🚜', '🧑‍🌾', '🧪', '🧴', '🧰', '🪣', '📦', '🚚', '💰', '📈', '📊', '🛒', '📱', '📍', '🕒', '📅'],
  },
  {
    name: 'Status & Simbol',
    icons: ['✅', '❌', '⚠️', 'ℹ️', '🔥', '⭐', '💡', '📌', '🔔', '👍', '👏', '🙏', '➡️', '✔️', '❓', '❗'],
  },
];

function stripHtml(html: string): string {
  return html.replace(/<[^>]*>/g, ' ').replace(/&nbsp;/g, ' ').replace(/\s+/g, ' ').trim();
}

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
  const [isIconPickerOpen, setIsIconPickerOpen] = useState(false);
  const [customIconInput, setCustomIconInput] = useState('');
  const [submitError, setSubmitError] = useState('');
  const [editingId, setEditingId] = useState<string | null>(null);

  const defaultForm = {
    title: '',
    content: '',
    status: 'published',
    sort: 0,
    image_url: '',
  };
  const editorRef = useRef<HTMLDivElement | null>(null);
  const [formData, setFormData] = useState(defaultForm);

  useEffect(() => {
    if (isModalOpen && editorRef.current) {
      editorRef.current.innerHTML = formData.content || '';
    }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [isModalOpen, editingId]);

  const syncEditorContent = () => {
    if (editorRef.current) {
      setFormData((prev) => ({ ...prev, content: editorRef.current?.innerHTML || '' }));
    }
  };

  const applyFormat = (cmd: string, value?: string) => {
    editorRef.current?.focus();
    document.execCommand(cmd, false, value);
    syncEditorContent();
  };

  const insertArticleIcon = (icon: string) => {
    editorRef.current?.focus();
    document.execCommand('insertText', false, `${icon} `);
    syncEditorContent();
  };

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

    if (!stripHtml(formData.content)) {
      const msg = 'Isi konten artikel wajib diisi.';
      setSubmitError(msg);
      void showAlert(msg, { title: 'Input Tidak Valid', variant: 'warning' });
      return;
    }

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
    return resolveAssetUrl(post.image_url || post.image?.id) || '';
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

              {/* Gambar Banner Artikel (Upload dari Perangkat - Icon Only) */}
              <div>
                <label className="block text-xs font-semibold text-[#31572C] mb-1.5 uppercase tracking-wide">
                  Gambar Banner Artikel
                </label>
                <div className="flex items-center gap-3">
                  <label
                    title="Unggah gambar dari perangkat"
                    className={`w-14 h-14 rounded-2xl border-2 border-dashed border-[#40916C] flex items-center justify-center cursor-pointer transition shrink-0 ${
                      isUploadingImage
                        ? 'bg-[#EAF4EE] text-[#64746A] cursor-wait'
                        : 'bg-[#F2FBF5] hover:bg-[#EAF4EE] text-[#2D6A4F]'
                    }`}
                  >
                    <input
                      type="file"
                      accept="image/*"
                      className="hidden"
                      onChange={handleUploadPostImage}
                      disabled={isUploadingImage}
                    />
                    {isUploadingImage ? (
                      <div className="w-5 h-5 border-2 border-[#40916C] border-t-transparent rounded-full animate-spin" />
                    ) : (
                      <svg className="w-6 h-6" fill="none" viewBox="0 0 24 24" stroke="currentColor" strokeWidth={1.8}>
                        <path strokeLinecap="round" strokeLinejoin="round" d="M3 16.5v2.25A2.25 2.25 0 0 0 5.25 21h13.5A2.25 2.25 0 0 0 21 18.75V16.5m-13.5-9L12 3m0 0 4.5 4.5M12 3v13.5" />
                      </svg>
                    )}
                  </label>

                  {formData.image_url && (
                    <div className="relative w-24 h-14 rounded-xl overflow-hidden border border-[#DDE8E0] bg-[#F2FBF5]">
                      <img
                        src={resolveAssetUrl(formData.image_url) || formData.image_url}
                        alt="Preview"
                        className="w-full h-full object-cover"
                      />
                      <button
                        type="button"
                        title="Hapus gambar"
                        onClick={() => setFormData({ ...formData, image_url: '' })}
                        className="absolute top-1 right-1 w-5 h-5 rounded-full bg-black/60 text-white flex items-center justify-center hover:bg-black/80 transition"
                      >
                        <svg className="w-3 h-3" fill="none" viewBox="0 0 24 24" stroke="currentColor" strokeWidth={2.5}>
                          <path strokeLinecap="round" strokeLinejoin="round" d="M6 18 18 6M6 6l12 12" />
                        </svg>
                      </button>
                    </div>
                  )}
                </div>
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

              {/* Konten Artikel (Rich Text: Bold, Warna, Variasi Ikon) */}
              <div>
                <label className="block text-xs font-semibold text-[#31572C] mb-1.5 uppercase tracking-wide">
                  Isi Konten Artikel <span className="text-[#B85C5C]">*</span>
                </label>

                <div className="rounded-xl border border-[#DDE8E0] bg-[#FAF9F6] overflow-hidden focus-within:ring-2 focus-within:ring-[#40916C]/20 focus-within:border-[#40916C] transition">
                  {/* Toolbar Formatting */}
                  <div className="flex flex-wrap items-center gap-1.5 px-3 py-2 bg-[#F2FBF5] border-b border-[#DDE8E0]">
                    <button
                      type="button"
                      title="Tebal (Bold)"
                      onMouseDown={(e) => { e.preventDefault(); applyFormat('bold'); }}
                      className="w-7 h-7 rounded-lg bg-white border border-[#DDE8E0] text-[#183326] font-bold text-xs hover:bg-[#EAF4EE] transition"
                    >
                      B
                    </button>
                    <button
                      type="button"
                      title="Miring (Italic)"
                      onMouseDown={(e) => { e.preventDefault(); applyFormat('italic'); }}
                      className="w-7 h-7 rounded-lg bg-white border border-[#DDE8E0] text-[#183326] italic font-serif text-xs hover:bg-[#EAF4EE] transition"
                    >
                      I
                    </button>
                    <button
                      type="button"
                      title="Garis Bawah (Underline)"
                      onMouseDown={(e) => { e.preventDefault(); applyFormat('underline'); }}
                      className="w-7 h-7 rounded-lg bg-white border border-[#DDE8E0] text-[#183326] underline text-xs hover:bg-[#EAF4EE] transition"
                    >
                      U
                    </button>
                    <button
                      type="button"
                      title="Daftar Poin (Bullet List)"
                      onMouseDown={(e) => { e.preventDefault(); applyFormat('insertUnorderedList'); }}
                      className="w-7 h-7 rounded-lg bg-white border border-[#DDE8E0] text-[#183326] text-xs hover:bg-[#EAF4EE] transition"
                    >
                      •
                    </button>

                    <span className="h-5 w-px bg-[#DDE8E0] mx-1" />

                    {/* Pilihan Warna Teks */}
                    <div className="flex items-center gap-1" title="Warna Teks">
                      {TEXT_COLORS.map((c) => (
                        <button
                          key={c.hex}
                          type="button"
                          title={`Warna ${c.label}`}
                          onMouseDown={(e) => { e.preventDefault(); applyFormat('foreColor', c.hex); }}
                          className="w-5 h-5 rounded-full border border-white shadow-xs ring-1 ring-[#CBD5E1] hover:scale-110 transition"
                          style={{ backgroundColor: c.hex }}
                        />
                      ))}
                    </div>

                    <span className="h-5 w-px bg-[#DDE8E0] mx-1" />

                    {/* Pemilih Ikon Bebas (Banyak Pilihan + Input Custom) */}
                    <div className="relative">
                      <button
                        type="button"
                        title="Sisipkan Ikon / Emoji"
                        onClick={() => setIsIconPickerOpen((v) => !v)}
                        className="h-7 px-2 rounded-lg bg-white border border-[#DDE8E0] text-xs font-medium text-[#31572C] hover:bg-[#EAF4EE] transition flex items-center gap-1"
                      >
                        <span>😀</span>
                        <span className="text-[11px]">Ikon</span>
                      </button>

                      {isIconPickerOpen && (
                        <div className="absolute left-0 top-9 z-30 w-72 sm:w-80 rounded-2xl bg-white border border-[#DDE8E0] shadow-xl p-3 space-y-2.5">
                          <div className="flex items-center gap-1.5">
                            <input
                              type="text"
                              value={customIconInput}
                              onChange={(e) => setCustomIconInput(e.target.value)}
                              placeholder="Ketik / paste ikon bebas (Win + .)"
                              className="flex-1 px-2.5 py-1.5 rounded-lg border border-[#DDE8E0] bg-[#FAF9F6] text-xs text-[#183326] outline-none focus:border-[#40916C]"
                            />
                            <button
                              type="button"
                              onClick={() => {
                                const val = customIconInput.trim();
                                if (val) {
                                  insertArticleIcon(val);
                                  setCustomIconInput('');
                                  setIsIconPickerOpen(false);
                                }
                              }}
                              className="px-2.5 py-1.5 rounded-lg bg-[#2D6A4F] text-white text-[11px] font-semibold hover:bg-[#23533D] transition"
                            >
                              Sisip
                            </button>
                          </div>

                          <div className="max-h-48 overflow-y-auto space-y-2 pr-1">
                            {ICON_CATEGORIES.map((cat) => (
                              <div key={cat.name}>
                                <div className="text-[10px] font-semibold uppercase tracking-wide text-[#7E9180] mb-1">
                                  {cat.name}
                                </div>
                                <div className="flex flex-wrap gap-1">
                                  {cat.icons.map((ic) => (
                                    <button
                                      key={ic}
                                      type="button"
                                      onMouseDown={(e) => {
                                        e.preventDefault();
                                        insertArticleIcon(ic);
                                        setIsIconPickerOpen(false);
                                      }}
                                      className="w-7 h-7 rounded-lg hover:bg-[#EAF4EE] text-base flex items-center justify-center transition"
                                    >
                                      {ic}
                                    </button>
                                  ))}
                                </div>
                              </div>
                            ))}
                          </div>
                        </div>
                      )}
                    </div>
                  </div>

                  {/* Area Editor Rich Text */}
                  <div
                    ref={editorRef}
                    contentEditable
                    suppressContentEditableWarning
                    onInput={syncEditorContent}
                    className="min-h-[150px] max-h-[280px] overflow-y-auto px-4 py-3 bg-white text-sm text-[#183326] leading-relaxed outline-none [&_ul]:list-disc [&_ul]:pl-5"
                    data-placeholder="Tuliskan isi artikel dan tips pertanian di sini..."
                  />
                </div>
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
                  <div className="relative h-44 w-full overflow-hidden bg-[#F2FBF5] border-b border-[#DDE8E0] flex items-center justify-center">
                    {getThumbnailSrc(post) ? (
                      <img
                        src={getThumbnailSrc(post)}
                        alt={post.title}
                        className="w-full h-full object-cover group-hover:scale-105 transition-transform duration-300"
                      />
                    ) : (
                      <svg className="w-10 h-10 text-[#94B89F]" fill="none" viewBox="0 0 24 24" stroke="currentColor" strokeWidth={1.5}>
                        <path strokeLinecap="round" strokeLinejoin="round" d="m2.25 15.75 5.159-5.159a2.25 2.25 0 0 1 3.182 0l5.159 5.159m-1.5-1.5 1.409-1.409a2.25 2.25 0 0 1 3.182 0l2.909 2.909m-18 3.75h16.5a1.5 1.5 0 0 0 1.5-1.5V6a1.5 1.5 0 0 0-1.5-1.5H3.75A1.5 1.5 0 0 0 2.25 6v12a1.5 1.5 0 0 0 1.5 1.5Zm10.5-11.25h.008v.008h-.008V8.25Zm.375 0a.375.375 0 1 1-.75 0 .375.375 0 0 1 .75 0Z" />
                      </svg>
                    )}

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
                      {stripHtml(post.content || '')}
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
                        {getThumbnailSrc(post) ? (
                          <img
                            src={getThumbnailSrc(post)}
                            alt={post.title}
                            className="w-12 h-12 rounded-xl object-cover border border-[#DDE8E0] mx-auto"
                          />
                        ) : (
                          <div className="w-12 h-12 rounded-xl border border-[#DDE8E0] bg-[#F2FBF5] flex items-center justify-center mx-auto text-[#94B89F]">
                            <svg className="w-5 h-5" fill="none" viewBox="0 0 24 24" stroke="currentColor" strokeWidth={1.5}>
                              <path strokeLinecap="round" strokeLinejoin="round" d="m2.25 15.75 5.159-5.159a2.25 2.25 0 0 1 3.182 0l5.159 5.159m-1.5-1.5 1.409-1.409a2.25 2.25 0 0 1 3.182 0l2.909 2.909m-18 3.75h16.5a1.5 1.5 0 0 0 1.5-1.5V6a1.5 1.5 0 0 0-1.5-1.5H3.75A1.5 1.5 0 0 0 2.25 6v12a1.5 1.5 0 0 0 1.5 1.5Z" />
                            </svg>
                          </div>
                        )}
                      </td>

                      {/* Judul & Cuplikan Konten */}
                      <td className="p-4 max-w-xs md:max-w-md">
                        <div className="font-semibold text-[#183326] line-clamp-1">{post.title}</div>
                        <div className="text-xs text-[#64746A] line-clamp-1 mt-0.5">{stripHtml(post.content || '')}</div>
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
