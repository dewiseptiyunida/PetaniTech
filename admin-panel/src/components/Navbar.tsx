'use client';
import { useRouter, usePathname } from 'next/navigation';

interface NavbarProps {
  onMenuClick?: () => void;
}

export default function Navbar({ onMenuClick }: NavbarProps) {
  const router = useRouter();
  const pathname = usePathname();

  const handleLogout = () => {
    if (typeof window !== 'undefined') {
      localStorage.removeItem('token');
      router.push('/login');
    }
  };

  const getPageTitle = () => {
    if (pathname === '/users') return { title: 'Manajemen Pengguna', subtitle: 'Kelola data petani, penyuluh, dan administrator' };
    if (pathname === '/farms') return { title: 'Lahan Pertanian', subtitle: 'Monitoring dan kelola lahan terdaftar' };
    if (pathname === '/posts') return { title: 'Komunitas & Post', subtitle: 'Kelola artikel edukasi dan forum petani' };
    if (pathname === '/seller') return { title: 'Seller Center', subtitle: 'Kelola produk, toko, dan mitra penjual pertanian' };
    return { title: 'Beranda', subtitle: 'Pantau aktivitas ekosistem PetaniTech' };
  };

  const { title, subtitle } = getPageTitle();

  return (
    <header className="h-16 sm:h-20 bg-white/85 backdrop-blur-md border-b border-[#DDE8E0] flex items-center justify-between gap-3 px-4 sm:px-7 lg:px-10 sticky top-0 z-10">
      <div className="flex items-center gap-3 min-w-0">
        {onMenuClick ? (
          <button
            type="button"
            onClick={onMenuClick}
            aria-label="Buka menu navigasi"
            className="lg:hidden shrink-0 w-9 h-9 rounded-xl bg-[#F2FBF5] border border-[#DDE8E0] flex items-center justify-center text-[#31572C] hover:bg-[#EAF4EE] transition-colors"
          >
            <svg className="w-5 h-5" fill="none" stroke="currentColor" viewBox="0 0 24 24">
              <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={1.85} d="M4 6h16M4 12h16M4 18h16" />
            </svg>
          </button>
        ) : null}
        <div className="min-w-0">
          <h2 className="text-sm sm:text-base font-bold text-[#183326] tracking-tight truncate">{title}</h2>
          <p className="text-[11px] sm:text-xs text-[#64746A] font-normal truncate">{subtitle}</p>
        </div>
      </div>

      <div className="flex items-center gap-2 sm:gap-3 shrink-0">
        {/* Admin profile chip */}
        <div className="hidden md:flex items-center gap-2.5 py-1.5 px-2.5 rounded-full bg-[#F2FBF5] border border-[#DDE8E0]">
          <div className="w-7 h-7 rounded-full bg-gradient-to-br from-[#5E9B6C] to-[#457F53] text-white flex items-center justify-center font-semibold text-xs shadow-2xs">
            PT
          </div>
          <div className="text-left pr-1">
            <p className="text-xs font-semibold text-[#183326] leading-tight">Admin PetaniTech</p>
            <p className="text-[10px] text-[#64746A] font-medium leading-tight">Super Administrator</p>
          </div>
        </div>

        {/* Logout button */}
        <button
          onClick={handleLogout}
          className="flex items-center gap-1.5 px-3 sm:px-3.5 py-2 text-xs font-semibold text-[#9E4747] bg-[#FBF0F0] hover:bg-[#F7E2E2] rounded-full border border-[#F3D8D8] transition-colors shrink-0"
          title="Keluar dari sesi admin"
        >
          <svg className="w-4 h-4" fill="none" stroke="currentColor" viewBox="0 0 24 24">
            <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={1.65} d="M17 16l4-4m0 0l-4-4m4 4H7m6 4v1a3 3 0 01-3 3H6a3 3 0 01-3-3V7a3 3 0 013-3h4a3 3 0 013 3v1" />
          </svg>
          <span className="hidden sm:inline">Keluar</span>
        </button>
      </div>
    </header>
  );
}

