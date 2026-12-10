'use client';
import { useEffect, useState } from 'react';
import Link from 'next/link';
import api from '@/lib/api';

export default function DashboardPage() {
  const [stats, setStats] = useState({ users: 0, farms: 0, posts: 0, seller_products: 0 });
  const [isLoading, setIsLoading] = useState(true);
  const [error, setError] = useState('');

  useEffect(() => {
    const fetchStats = async () => {
      setIsLoading(true);
      setError('');
      try {
        // Mengambil statistik real-time dari database
        const statsRes = await api.get('/stats');
        if (statsRes.data && typeof statsRes.data.users === 'number') {
          setStats({
            users: statsRes.data.users,
            farms: statsRes.data.farms,
            posts: statsRes.data.posts,
            seller_products: statsRes.data.seller_products || 0,
          });
          setIsLoading(false);
          return;
        }
      } catch (err) {
        console.warn('Endpoint /stats fallback ke endpoint individual:', err);
      }

      try {
        // Fallback toleran jika endpoint /stats belum siap
        const results = await Promise.allSettled([
          api.get('/users/'),
          api.get('/farms/'),
          api.get('/posts/'),
          api.get('/seller/products'),
        ]);

        const getCount = (result: PromiseSettledResult<any>) => {
          if (result.status !== 'fulfilled') return 0;
          const res = result.value;
          if (Array.isArray(res?.data)) return res.data.length;
          if (Array.isArray(res?.data?.data)) return res.data.data.length;
          if (Array.isArray(res?.data?.value)) return res.data.value.length;
          return 0;
        };

        setStats({
          users: getCount(results[0]),
          farms: getCount(results[1]),
          posts: getCount(results[2]),
          seller_products: getCount(results[3]),
        });
      } catch (err: any) {
        console.error('Error fetching stats:', err);
        setError('Gagal memuat statistik. Pastikan backend aktif.');
      } finally {
        setIsLoading(false);
      }
    };

    fetchStats();
  }, []);

  return (
    <div className="space-y-8">
      {/* Unified Overview Panel (Welcome + Ecosystem Metrics in one calm container) */}
      <div className="bg-white rounded-3xl border border-[#DDE8E0] shadow-[0_2px_14px_rgba(31,53,39,0.03)] overflow-hidden">
        {/* Soft Botanical Welcome Section */}
        <div className="bg-gradient-to-br from-[#EAF4EE] via-[#F0F6F2] to-[#F2FBF5] p-7 sm:p-9 border-b border-[#DDE8E0]">
          <div className="max-w-2xl">
            <h1 className="text-2xl sm:text-3xl font-bold text-[#183326] tracking-tight">
              Selamat Datang di Admin PetaniTech
            </h1>
            <p className="text-sm text-[#5E7265] mt-2 font-normal leading-relaxed">
              Pusat kendali ekosistem aplikasi mobile PetaniTech dan Petani-Tech Seller Center. Pantau data pengguna, validasi lahan pertanian terdaftar, kelola artikel edukasi, dan monitor katalog produk penjual.
            </p>
            <div className="mt-5 flex flex-wrap gap-2.5">
              <Link
                href="/seller"
                className="px-4 py-2.5 rounded-xl bg-[#40916C] text-white font-semibold text-xs hover:bg-[#367B5C] transition-colors flex items-center gap-1.5"
              >
                <span>+ Kelola Seller</span>
              </Link>
              <Link
                href="/farms"
                className="px-4 py-2.5 rounded-xl bg-white text-[#2F573D] font-semibold text-xs hover:bg-[#F2F7F3] transition-colors border border-[#DDE8E0] flex items-center gap-1.5"
              >
                <span>+ Kelola Lahan</span>
              </Link>
              <Link
                href="/posts"
                className="px-4 py-2.5 rounded-xl bg-white text-[#2F573D] font-semibold text-xs hover:bg-[#F2F7F3] transition-colors border border-[#DDE8E0] flex items-center gap-1.5"
              >
                <span>+ Publikasi Artikel</span>
              </Link>
            </div>
          </div>
        </div>

        {/* Integrated 4-Column Ecosystem Metrics Strip */}
        <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 divide-y sm:divide-y-0 sm:divide-x divide-[#DDE8E0]">
          {/* Metric: Total Pengguna */}
          <Link
            href="/users"
            className="p-6 sm:p-7 hover:bg-[#F2FBF5] transition-colors group"
          >
            <div className="flex items-center justify-between mb-3">
              <span className="text-xs font-semibold uppercase tracking-wider text-[#40916C]">
                Total Pengguna
              </span>
              <span className="text-[#629D70] group-hover:text-[#367B5C] transition-colors">
                <svg className="w-5 h-5" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                  <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={1.6} d="M12 4.354a4 4 0 110 5.292M15 21H3v-1a6 6 0 0112 0v1zm0 0h6v-1a6 6 0 00-9-5.197M13 7a4 4 0 11-8 0 4 4 0 018 0z" />
                </svg>
              </span>
            </div>
            {isLoading ? (
              <div className="animate-pulse h-9 w-20 bg-[#F2FBF5] rounded-lg my-1"></div>
            ) : (
              <p className="text-3xl font-bold text-[#183326] tracking-tight">{stats.users}</p>
            )}
            <p className="text-[#64746A] text-xs mt-2.5 flex items-center gap-1 font-medium">
              <span>Akun terdaftar di Mobile App</span>
              <span className="text-[#40916C] group-hover:translate-x-1 transition-transform">â†’</span>
            </p>
          </Link>

          {/* Metric: Seller Center & Produk */}
          <Link
            href="/seller"
            className="p-6 sm:p-7 hover:bg-[#F2FBF5] transition-colors group"
          >
            <div className="flex items-center justify-between mb-3">
              <span className="text-xs font-semibold uppercase tracking-wider text-[#40916C]">
                Seller & Produk
              </span>
              <span className="text-[#629D70] group-hover:text-[#367B5C] transition-colors">
                <svg className="w-5 h-5" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                  <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={1.6} d="M16 11V7a4 4 0 00-8 0v4M5 9h14l1 12H4L5 9z" />
                </svg>
              </span>
            </div>
            {isLoading ? (
              <div className="animate-pulse h-9 w-20 bg-[#F2FBF5] rounded-lg my-1"></div>
            ) : (
              <p className="text-3xl font-bold text-[#183326] tracking-tight">{stats.seller_products}</p>
            )}
            <p className="text-[#64746A] text-xs mt-2.5 flex items-center gap-1 font-medium">
              <span>Produk mitra seller aktif</span>
              <span className="text-[#40916C] group-hover:translate-x-1 transition-transform">â†’</span>
            </p>
          </Link>

          {/* Metric: Total Lahan */}
          <Link
            href="/farms"
            className="p-6 sm:p-7 hover:bg-[#F2FBF5] transition-colors group"
          >
            <div className="flex items-center justify-between mb-3">
              <span className="text-xs font-semibold uppercase tracking-wider text-[#40916C]">
                Lahan Pertanian
              </span>
              <span className="text-[#629D70] group-hover:text-[#367B5C] transition-colors">
                <svg className="w-5 h-5" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                  <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={1.6} d="M5 3v4M3 5h4M6 17v4m-2-2h4m5-16l2.286 6.857L21 12l-5.714 2.143L13 21l-2.286-6.857L5 12l5.714-2.143L13 3z" />
                </svg>
              </span>
            </div>
            {isLoading ? (
              <div className="animate-pulse h-9 w-20 bg-[#F2FBF5] rounded-lg my-1"></div>
            ) : (
              <p className="text-3xl font-bold text-[#183326] tracking-tight">{stats.farms}</p>
            )}
            <p className="text-[#64746A] text-xs mt-2.5 flex items-center gap-1 font-medium">
              <span>Lahan aktif dipantau</span>
              <span className="text-[#40916C] group-hover:translate-x-1 transition-transform">â†’</span>
            </p>
          </Link>

          {/* Metric: Total Artikel */}
          <Link
            href="/posts"
            className="p-6 sm:p-7 hover:bg-[#F2FBF5] transition-colors group"
          >
            <div className="flex items-center justify-between mb-3">
              <span className="text-xs font-semibold uppercase tracking-wider text-[#8F764A]">
                Komunitas & Post
              </span>
              <span className="text-[#B89B67] group-hover:text-[#8F764A] transition-colors">
                <svg className="w-5 h-5" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                  <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={1.6} d="M19 20H5a2 2 0 01-2-2V6a2 2 0 012-2h10a2 2 0 012 2v1m2 13a2 2 0 01-2-2V7m2 13a2 2 0 002-2V9a2 2 0 00-2-2h-2m-4-3H9M7 16h6M7 8h6v4H7V8z" />
                </svg>
              </span>
            </div>
            {isLoading ? (
              <div className="animate-pulse h-9 w-20 bg-[#F8F1E3] rounded-lg my-1"></div>
            ) : (
              <p className="text-3xl font-bold text-[#183326] tracking-tight">{stats.posts}</p>
            )}
            <p className="text-[#64746A] text-xs mt-2.5 flex items-center gap-1 font-medium">
              <span>Artikel & tips budidaya</span>
              <span className="text-[#8F764A] group-hover:translate-x-1 transition-transform">â†’</span>
            </p>
          </Link>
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
    </div>
  );
}
