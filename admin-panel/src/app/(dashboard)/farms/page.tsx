'use client';
import { useEffect, useState } from 'react';
import api from '@/lib/api';
import { useDialog } from '@/components/DialogProvider';

interface Farm {
  id: string;
  name: string;
  area_size: string;
  area_unit: string;
  ownership_type: string;
  address?: string;
  status?: string;
  date_created: string;
}

// Preset visual polygon & koordinat untuk plot lahan dengan background polos
const FARM_POLYGONS = [
  {
    coords: '-6.4629°, 108.2861°',
    label: 'Indramayu',
    polygon: 'M 18,25 L 82,18 L 88,72 L 25,82 Z',
  },
  {
    coords: '-6.5542°, 107.7583°',
    label: 'Subang',
    polygon: 'M 22,20 L 78,22 L 75,78 L 19,70 Z',
  },
  {
    coords: '-6.8834°, 108.2127°',
    label: 'Majalengka',
    polygon: 'M 30,15 L 85,30 L 70,85 L 20,65 Z',
  },
  {
    coords: '-6.7320°, 108.5523°',
    label: 'Cirebon',
    polygon: 'M 15,30 L 80,18 L 85,80 L 30,75 Z',
  },
];

export default function FarmsPage() {
  const { showAlert, showConfirm } = useDialog();
  const [farms, setFarms] = useState<Farm[]>([]);
  const [searchQuery, setSearchQuery] = useState('');
  const [isLoading, setIsLoading] = useState(true);
  const [error, setError] = useState('');
  const [viewMode, setViewMode] = useState<'cards' | 'table'>('cards');

  // Modal & Form states
  const [isModalOpen, setIsModalOpen] = useState(false);
  const [isSubmitting, setIsSubmitting] = useState(false);
  const [submitError, setSubmitError] = useState('');
  const [editingId, setEditingId] = useState<string | null>(null);

  const defaultForm = {
    name: '',
    area_size: '',
    area_unit: 'Hektar',
    ownership_type: 'pribadi',
    address: '',
  };
  const [formData, setFormData] = useState(defaultForm);

  const fetchFarms = async () => {
    setIsLoading(true);
    try {
      const response = await api.get('/farms/');
      const raw = response.data;
      const list = Array.isArray(raw)
        ? raw
        : Array.isArray(raw?.data)
          ? raw.data
          : [];
      setFarms(list);
    } catch (err: any) {
      setError(err.response?.data?.error || 'Gagal mengambil data lahan. Pastikan Anda sudah login.');
    } finally {
      setIsLoading(false);
    }
  };

  useEffect(() => {
    fetchFarms();
  }, []);

  const handleOpenAdd = () => {
    setEditingId(null);
    setFormData(defaultForm);
    setSubmitError('');
    setIsModalOpen(true);
  };

  const handleOpenEdit = (farm: Farm) => {
    setEditingId(farm.id);
    setFormData({
      name: farm.name || '',
      area_size: farm.area_size || '',
      area_unit: farm.area_unit || 'Hektar',
      ownership_type: farm.ownership_type || 'pribadi',
      address: farm.address || '',
    });
    setSubmitError('');
    setIsModalOpen(true);
  };

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setSubmitError('');

    const rawArea = formData.area_size.trim();
    const areaNum = Number(rawArea.replace(',', '.'));
    if (rawArea.includes('-') || Number.isNaN(areaNum) || areaNum < 0) {
      const msg = 'Luas lahan tidak boleh bernilai minus (minimal 0).';
      setSubmitError(msg);
      void showAlert(msg, { title: 'Input Tidak Valid', variant: 'warning' });
      return;
    }

    setIsSubmitting(true);

    try {
      const payload = {
        ...formData,
        soil_type: 1,
        status: 'published', // Sinkron dengan mobile-app agar langsung tampil di peta mobile
      };

      if (editingId) {
        await api.put(`/farms/${editingId}`, payload);
      } else {
        await api.post('/farms/', payload);
      }

      setIsModalOpen(false);
      setFormData(defaultForm);
      setEditingId(null);
      fetchFarms();
    } catch (err: any) {
      setSubmitError(err.response?.data?.error || 'Gagal menyimpan data lahan.');
    } finally {
      setIsSubmitting(false);
    }
  };

  const handleDelete = async (id: string, name: string) => {
    const ok = await showConfirm(`Yakin ingin menghapus data lahan "${name}" dari sistem PetaniTech?`, {
      title: 'Hapus Data Lahan',
      confirmText: 'Ya, Hapus',
      variant: 'danger',
    });
    if (ok) {
      try {
        await api.delete(`/farms/${id}`);
        fetchFarms();
      } catch (err: any) {
        void showAlert('Gagal menghapus data: ' + (err.response?.data?.error || 'Unknown error'), {
          title: 'Gagal Menghapus',
          variant: 'danger',
        });
      }
    }
  };

  const filteredFarms = farms.filter((f) =>
    (f.name || '').toLowerCase().includes(searchQuery.toLowerCase()) ||
    (f.address || '').toLowerCase().includes(searchQuery.toLowerCase())
  );

  return (
    <div className="space-y-6">
      {/* Page Header */}
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4">
        <div className="min-w-0">
          <h1 className="text-xl sm:text-2xl font-bold text-[#183326] tracking-tight">Lahan Pertanian</h1>
          <p className="text-xs text-[#64746A] mt-1">
            Monitoring polygon dan lokasi lahan pertanian
          </p>
        </div>
        <div className="flex flex-wrap items-center gap-2.5 sm:gap-3">
          {/* View Toggle */}
          <div className="flex items-center bg-[#F2FBF5] border border-[#DDE8E0] p-1 rounded-full">
            <button
              onClick={() => setViewMode('cards')}
              className={`flex items-center gap-1.5 px-3 py-1.5 rounded-full text-xs font-semibold transition-all ${viewMode === 'cards'
                ? 'bg-white text-[#183326] shadow-2xs'
                : 'text-[#64746A] hover:text-[#183326]'
                }`}
              title="Tampilan Kartu Polos (Sesuai Mobile App)"
            >
              <svg className="w-4 h-4" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={1.65} d="M4 6a2 2 0 012-2h2a2 2 0 012 2v2a2 2 0 01-2 2H6a2 2 0 01-2-2V6zM14 6a2 2 0 012-2h2a2 2 0 012 2v2a2 2 0 01-2 2h-2a2 2 0 01-2-2V6zM4 16a2 2 0 012-2h2a2 2 0 012 2v2a2 2 0 01-2 2H6a2 2 0 01-2-2v-2zM14 16a2 2 0 012-2h2a2 2 0 012 2v2a2 2 0 01-2 2h-2a2 2 0 01-2-2v-2z" />
              </svg>
              <span>Kartu</span>
            </button>
            <button
              onClick={() => setViewMode('table')}
              className={`flex items-center gap-1.5 px-3 py-1.5 rounded-full text-xs font-semibold transition-all ${viewMode === 'table'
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
            className="pt-seller-btn inline-flex items-center gap-2 px-4 py-2.5 font-semibold text-xs shrink-0"
          >
            <svg className="w-4 h-4" fill="none" stroke="currentColor" viewBox="0 0 24 24">
              <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={1.75} d="M12 4v16m8-8H4" />
            </svg>
            <span>Tambah Lahan</span>
          </button>
        </div>
      </div>

      {error && (
        <div className="p-4 bg-[#FBF0F0] text-[#9E4747] rounded-2xl border border-[#F3D8D8] text-sm font-medium flex items-center gap-3">
          <svg className="w-5 h-5 text-[#B85C5C] shrink-0" fill="none" stroke="currentColor" viewBox="0 0 24 24">
            <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={1.65} d="M12 8v4m0 4h.01M21 12a9 9 0 11-18 0 9 9 0 0118 0z" />
          </svg>
          <span>{error}</span>
        </div>
      )}

      {/* Search Bar */}
      <div className="bg-white px-4 py-3 rounded-2xl border border-[#DDE8E0] shadow-[0_2px_10px_rgba(31,53,39,0.03)] flex items-center gap-3">
        <div className="text-[#629D70]">
          <svg className="w-4 h-4" fill="none" stroke="currentColor" viewBox="0 0 24 24">
            <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={1.65} d="M21 21l-6-6m2-5a7 7 0 11-14 0 7 7 0 0114 0z" />
          </svg>
        </div>
        <input
          type="text"
          value={searchQuery}
          onChange={(e) => setSearchQuery(e.target.value)}
          placeholder="Cari lahan berdasarkan nama atau alamat wilayah..."
          className="w-full text-sm text-[#183326] bg-transparent outline-none placeholder-[#A3B4A5]"
        />
        {searchQuery && (
          <button
            onClick={() => setSearchQuery('')}
            className="text-xs text-[#367B5C] hover:text-[#183326] px-2.5 py-1 rounded-lg bg-[#F2F7F3] font-medium"
          >
            Reset
          </button>
        )}
      </div>

      {/* MODAL FORM TAMBAH / EDIT LAHAN */}
      {isModalOpen && (
        <div className="fixed inset-0 bg-[#183326]/35 backdrop-blur-xs flex items-center justify-center z-50 p-4">
          <div className="bg-white rounded-3xl shadow-xl w-full max-w-md overflow-hidden border border-[#DDE8E0]">
            <div className="px-6 py-5 bg-[#F2FBF5] border-b border-[#DDE8E0] flex justify-between items-center">
              <div className="flex items-center gap-3">
                <div className="w-9 h-9 rounded-xl bg-[#EAF4EE] text-[#367B5C] flex items-center justify-center">
                  <svg className="w-5 h-5" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                    <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={1.6} d="M5 3v4M3 5h4M6 17v4m-2-2h4m5-16l2.286 6.857L21 12l-5.714 2.143L13 21l-2.286-6.857L5 12l5.714-2.143L13 3z" />
                  </svg>
                </div>
                <div>
                  <h2 className="text-base font-bold text-[#183326]">
                    {editingId ? 'Edit Data Lahan' : 'Tambah Lahan Pertanian'}
                  </h2>
                  <p className="text-[11px] text-[#64746A]">Ekosistem Pemantauan Lahan PetaniTech</p>
                </div>
              </div>
              <button
                onClick={() => setIsModalOpen(false)}
                className="w-8 h-8 rounded-full bg-white hover:bg-[#EAF4EE] text-[#64746A] border border-[#DDE8E0] flex items-center justify-center text-base leading-none transition-colors"
              >
                &times;
              </button>
            </div>

            <form onSubmit={handleSubmit} className="p-6">
              {submitError && (
                <div className="mb-4 p-3 bg-[#FBF0F0] text-[#9E4747] text-xs rounded-xl border border-[#F3D8D8] font-medium">
                  {submitError}
                </div>
              )}

              <div className="space-y-4">
                <div>
                  <label className="block text-xs font-semibold text-[#31572C] mb-1.5 uppercase tracking-wide">
                    Nama Lahan *
                  </label>
                  <input
                    type="text"
                    required
                    value={formData.name}
                    onChange={(e) => setFormData({ ...formData, name: e.target.value })}
                    className="w-full px-3.5 py-2.5 rounded-xl border border-[#DDE8E0] bg-[#FAF9F6] text-sm text-[#183326] placeholder-[#A3B4A5] focus:bg-white focus:outline-none focus:ring-2 focus:ring-[#40916C]/20 focus:border-[#40916C] transition-all"
                    placeholder="Contoh: Lahan Kongsijaya / Sawah Blok A"
                  />
                </div>

                <div className="grid grid-cols-2 gap-3">
                  <div>
                    <label className="block text-xs font-semibold text-[#31572C] mb-1.5 uppercase tracking-wide">
                      Luas Lahan *
                    </label>
                    <input
                      type="number"
                      min={0}
                      step="0.01"
                      required
                      value={formData.area_size}
                      onKeyDown={(e) => {
                        if (e.key === '-') {
                          e.preventDefault();
                          const msg = 'Luas lahan tidak boleh bernilai minus (minimal 0).';
                          setSubmitError(msg);
                          void showAlert(msg, { title: 'Input Tidak Valid', variant: 'warning' });
                        }
                      }}
                      onChange={(e) => {
                        const val = e.target.value;
                        if (val.includes('-') || Number(val) < 0) {
                          const msg = 'Luas lahan tidak boleh bernilai minus (minimal 0).';
                          setSubmitError(msg);
                          void showAlert(msg, { title: 'Input Tidak Valid', variant: 'warning' });
                          return;
                        }
                        setSubmitError('');
                        setFormData({ ...formData, area_size: val });
                      }}
                      className="w-full px-3.5 py-2.5 rounded-xl border border-[#DDE8E0] bg-[#FAF9F6] text-sm text-[#183326] placeholder-[#A3B4A5] focus:bg-white focus:outline-none focus:ring-2 focus:ring-[#40916C]/20 focus:border-[#40916C] transition-all"
                      placeholder="Contoh: 1.75"
                    />
                  </div>
                  <div>
                    <label className="block text-xs font-semibold text-[#31572C] mb-1.5 uppercase tracking-wide">
                      Satuan
                    </label>
                    <select
                      value={formData.area_unit}
                      onChange={(e) => setFormData({ ...formData, area_unit: e.target.value })}
                      className="w-full px-3.5 py-2.5 rounded-xl border border-[#DDE8E0] bg-[#FAF9F6] text-sm text-[#183326] focus:bg-white focus:outline-none focus:ring-2 focus:ring-[#40916C]/20 focus:border-[#40916C] transition-all"
                    >
                      <option value="Hektar">Hektar</option>
                      <option value="m2">m² (Meter Persegi)</option>
                    </select>
                  </div>
                </div>

                <div>
                  <label className="block text-xs font-semibold text-[#31572C] mb-1.5 uppercase tracking-wide">
                    Alamat / Lokasi Lahan
                  </label>
                  <input
                    type="text"
                    value={formData.address}
                    onChange={(e) => setFormData({ ...formData, address: e.target.value })}
                    className="w-full px-3.5 py-2.5 rounded-xl border border-[#DDE8E0] bg-[#FAF9F6] text-sm text-[#183326] placeholder-[#A3B4A5] focus:bg-white focus:outline-none focus:ring-2 focus:ring-[#40916C]/20 focus:border-[#40916C] transition-all"
                    placeholder="Contoh: Desa Kongsijaya, Kec. Jatibarang, Indramayu"
                  />
                </div>

                <div>
                  <label className="block text-xs font-semibold text-[#31572C] mb-1.5 uppercase tracking-wide">
                    Tipe Kepemilikan Lahan
                  </label>
                  <select
                    required
                    value={formData.ownership_type}
                    onChange={(e) => setFormData({ ...formData, ownership_type: e.target.value })}
                    className="w-full px-3.5 py-2.5 rounded-xl border border-[#DDE8E0] bg-[#FAF9F6] text-sm text-[#183326] focus:bg-white focus:outline-none focus:ring-2 focus:ring-[#40916C]/20 focus:border-[#40916C] transition-all"
                  >
                    <option value="pribadi">Milik Pribadi</option>
                    <option value="sewa">Sewa Lahan</option>
                    <option value="bagi_hasil">Bagi Hasil (Kerjasama)</option>
                  </select>
                </div>
              </div>

              <div className="mt-7 flex gap-3 justify-end pt-4 border-t border-[#DDE8E0]">
                <button
                  type="button"
                  onClick={() => setIsModalOpen(false)}
                  className="px-4 py-2.5 text-xs font-semibold text-[#64746A] bg-[#F2FBF5] hover:bg-[#EAF4EE] rounded-xl transition-colors"
                >
                  Batal
                </button>
                <button
                  type="submit"
                  disabled={isSubmitting}
                  className={`px-5 py-2.5 text-xs text-white rounded-xl font-semibold transition-colors flex items-center justify-center min-w-[140px] ${isSubmitting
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
                    'Tambahkan Lahan'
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
          <div className="flex flex-col items-center justify-center space-y-3">
            <div className="w-7 h-7 border-2 border-[#40916C] border-t-transparent rounded-full animate-spin"></div>
            <span className="text-xs font-medium text-[#64746A]">Memuat data lahan pertanian...</span>
          </div>
        </div>
      ) : filteredFarms.length === 0 ? (
        <div className="bg-white rounded-3xl p-16 text-center border border-[#DDE8E0]">
          <div className="w-14 h-14 rounded-2xl bg-[#F2FBF5] text-[#689A78] flex items-center justify-center mx-auto mb-3">
            <svg className="w-6 h-6" fill="none" stroke="currentColor" viewBox="0 0 24 24">
              <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={1.6} d="M5 3v4M3 5h4M6 17v4m-2-2h4m5-16l2.286 6.857L21 12l-5.714 2.143L13 21l-2.286-6.857L5 12l5.714-2.143L13 3z" />
            </svg>
          </div>
          <p className="text-sm font-semibold text-[#183326]">Belum ada data lahan yang terdaftar.</p>
          <p className="text-xs text-[#7E9180] mt-1">Klik tombol &quot;Tambah Lahan&quot; di atas untuk menambahkan data baru.</p>
        </div>
      ) : viewMode === 'cards' ? (
        /* ── TAMPILAN KARTU LAHAN DENGAN BACKGROUND POLOS (SESUAI PERMINTAAN) ── */
        <div className="grid grid-cols-1 sm:grid-cols-2 md:grid-cols-3 lg:grid-cols-4 gap-6">
          {filteredFarms.map((farm, index) => {
            const preset = FARM_POLYGONS[index % FARM_POLYGONS.length];
            const ownership = (farm.ownership_type || '').toLowerCase();
            const isPribadi = ownership === 'pribadi';
            const isSewa = ownership === 'sewa';
            const unit = farm.area_unit === 'm2' ? 'm²' : farm.area_unit || 'Hektar';

            return (
              <div
                key={farm.id}
                className="bg-white rounded-3xl border border-[#DDE8E0] shadow-[0_2px_14px_rgba(31,53,39,0.03)] hover:shadow-[0_8px_24px_rgba(31,53,39,0.06)] transition-shadow overflow-hidden flex flex-col justify-between"
              >
                <div>
                  {/* CONTAINER PLOT DENGAN BACKGROUND POLOS BERSIH */}
                  <div className="p-2.5 pb-0">
                    <div className="relative h-44 w-full rounded-2xl overflow-hidden bg-[#F2FBF5] border border-[#DDE8E0] flex items-center justify-center">
                      {/* Grid Garis Kadastral Minimalis Halus */}
                      <div className="absolute inset-0 bg-[linear-gradient(to_right,#DDE8E0_1px,transparent_1px),linear-gradient(to_bottom,#DDE8E0_1px,transparent_1px)] bg-[size:20px_20px] opacity-65 pointer-events-none" />

                      {/* Layer Poligon Lahan Tanpa Foto Background */}
                      <svg
                        className="absolute inset-0 w-full h-full p-5 pointer-events-none"
                        viewBox="0 0 100 100"
                        preserveAspectRatio="none"
                      >
                        <path
                          d={preset.polygon}
                          fill="rgba(90, 140, 105, 0.12)"
                          stroke="#629D70"
                          strokeWidth="2"
                          strokeLinecap="round"
                          strokeLinejoin="round"
                        />
                      </svg>

                      {/* Badge Status Plot */}
                      <div className="absolute top-3 left-3 flex items-center gap-1.5">
                        <span className="px-2.5 py-0.5 rounded-full bg-white/95 text-[10px] font-semibold text-[#31572C] border border-[#DDE8E0]">
                          Batas Plot Lahan
                        </span>
                      </div>

                      {/* Watermark Koordinat GPS */}
                      <div className="absolute bottom-2.5 right-3 px-2 py-0.5 rounded-lg bg-white/95 text-[9px] font-mono text-[#367B5C] border border-[#DDE8E0]">
                        {preset.coords}
                      </div>
                    </div>
                  </div>

                  {/* BOTTOM INFO PANEL */}
                  <div className="p-4 space-y-2">
                    <h3
                      className="font-semibold text-sm text-[#183326] line-clamp-1 leading-snug"
                      title={farm.name}
                    >
                      {farm.name}
                    </h3>

                    <div className="flex items-center gap-2 text-[#64746A]">
                      <svg className="w-3.5 h-3.5 text-[#629D70] shrink-0" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                        <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={1.6} d="M17.657 16.657L13.414 20.9a1.998 1.998 0 01-2.827 0l-4.244-4.243a8 8 0 1111.314 0z" />
                        <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={1.6} d="M15 11a3 3 0 11-6 0 3 3 0 016 0z" />
                      </svg>
                      <p className="text-[11px] font-normal text-[#64746A] truncate" title={farm.address || 'Alamat belum diatur'}>
                        {farm.address || 'Alamat belum diatur'}
                      </p>
                    </div>

                    <div className="flex items-center gap-2 text-[#64746A]">
                      <svg className="w-3.5 h-3.5 text-[#629D70] shrink-0" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                        <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={1.6} d="M4 8V4m0 0h4M4 4l5 5m11-1V4m0 0h-4m4 0l-5 5M4 16v4m0 0h4m-4 0l5-5m11 5l-5-5m5 5v-4m0 4h-4" />
                      </svg>
                      <span className="text-[11px] font-medium text-[#183326]">
                        {farm.area_size} {unit}
                      </span>
                    </div>

                    <div className="pt-1">
                      <span
                        className={`inline-flex items-center px-2.5 py-0.5 rounded-full text-[10px] font-semibold capitalize ${isPribadi
                          ? 'bg-[#EAF4EE] text-[#31572C]'
                          : isSewa
                            ? 'bg-[#FBF3E4] text-[#8D6529]'
                            : 'bg-[#EEF4FA] text-[#385E82]'
                          }`}
                      >
                        {(farm.ownership_type || 'pribadi').replace('_', ' ')}
                      </span>
                    </div>
                  </div>
                </div>

                {/* Card Actions Footer */}
                <div className="px-4 py-3 bg-[#F9FCFA] border-t border-[#DDE8E0] flex items-center justify-end gap-2">
                  <button
                    onClick={() => handleOpenEdit(farm)}
                    className="px-2.5 py-1 bg-white hover:bg-[#EAF4EE] text-[#31572C] border border-[#DDE8E0] rounded-lg text-xs font-semibold transition-colors"
                  >
                    Edit
                  </button>
                  <button
                    onClick={() => handleDelete(farm.id, farm.name)}
                    className="px-2.5 py-1 bg-white hover:bg-[#FBF0F0] text-[#9E4747] border border-[#F3D8D8] rounded-lg text-xs font-semibold transition-colors"
                  >
                    Hapus
                  </button>
                </div>
              </div>
            );
          })}
        </div>
      ) : (
        /* ── TAMPILAN TABEL LENGKAP DENGAN THUMBNAIL POLOS ── */
        <div className="bg-white rounded-3xl shadow-[0_2px_14px_rgba(31,53,39,0.03)] border border-[#DDE8E0] overflow-hidden">
          <div className="overflow-x-auto">
            <table className="w-full text-left border-collapse">
              <thead>
                <tr className="bg-[#F2FBF5] border-b border-[#DDE8E0] text-[#367B5C] text-xs font-semibold uppercase tracking-wider">
                  <th className="p-4 w-16 text-center">Plot</th>
                  <th className="p-4">Nama Lahan</th>
                  <th className="p-4">Alamat & Lokasi</th>
                  <th className="p-4">Luas Lahan</th>
                  <th className="p-4">Tipe Kepemilikan</th>
                  <th className="p-4">Tanggal Dibuat</th>
                  <th className="p-4 text-center w-36">Aksi</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-[#F2FBF5]">
                {filteredFarms.map((farm) => {
                  const ownership = (farm.ownership_type || '').toLowerCase();
                  const isPribadi = ownership === 'pribadi';
                  const isSewa = ownership === 'sewa';
                  const unit = farm.area_unit === 'm2' ? 'm²' : farm.area_unit || 'Hektar';

                  return (
                    <tr key={farm.id} className="hover:bg-[#F2FBF5] transition-colors">
                      {/* Thumbnail Ikon Polos */}
                      <td className="p-4 text-center">
                      </td>

                      <td className="p-4">
                        <p className="text-sm font-semibold text-[#183326]">{farm.name}</p>
                      </td>

                      <td className="p-4 text-xs text-[#64746A]">
                        <span>{farm.address || '-'}</span>
                      </td>

                      <td className="p-4 text-xs font-semibold text-[#31572C]">
                        <span className="px-2.5 py-1 bg-[#F2FBF5] rounded-lg">
                          {farm.area_size} {unit}
                        </span>
                      </td>

                      <td className="p-4">
                        <span
                          className={`inline-flex items-center px-3 py-1 rounded-full text-xs font-semibold capitalize ${isPribadi
                            ? 'bg-[#EAF4EE] text-[#31572C]'
                            : isSewa
                              ? 'bg-[#FBF3E4] text-[#8D6529]'
                              : 'bg-[#EEF4FA] text-[#385E82]'
                            }`}
                        >
                          {(farm.ownership_type || 'pribadi').replace('_', ' ')}
                        </span>
                      </td>

                      <td className="p-4 text-xs text-[#64746A]">
                        {farm.date_created
                          ? new Date(farm.date_created).toLocaleDateString('id-ID', {
                            day: 'numeric',
                            month: 'long',
                            year: 'numeric',
                          })
                          : '-'}
                      </td>

                      <td className="p-4">
                        <div className="flex gap-2 justify-center">
                          <button
                            onClick={() => handleOpenEdit(farm)}
                            className="px-3 py-1.5 bg-[#F2FBF5] text-[#31572C] hover:bg-[#DDE8E0] rounded-lg text-xs font-semibold transition-colors"
                          >
                            Edit
                          </button>
                          <button
                            onClick={() => handleDelete(farm.id, farm.name)}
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
