'use client';
import Link from 'next/link';
import Image from 'next/image';
import { usePathname } from 'next/navigation';

export default function Sidebar() {
  const pathname = usePathname();

  const navItems = [
    {
      name: 'Beranda',
      href: '/',
      icon: (
        <svg className="w-[18px] h-[18px]" fill="none" stroke="currentColor" viewBox="0 0 24 24">
          <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={1.65} d="M3 12l2-2m0 0l7-7 7 7M5 10v10a1 1 0 001 1h3m10-11l2 2m-2-2v10a1 1 0 01-1 1h-3m-6 0a1 1 0 001-1v-4a1 1 0 011-1h2a1 1 0 011 1v4a1 1 0 001 1m-6 0h6" />
        </svg>
      ),
    },
    {
      name: 'Pengguna',
      href: '/users',
      icon: (
        <svg className="w-[18px] h-[18px]" fill="none" stroke="currentColor" viewBox="0 0 24 24">
          <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={1.65} d="M12 4.354a4 4 0 110 5.292M15 21H3v-1a6 6 0 0112 0v1zm0 0h6v-1a6 6 0 00-9-5.197M13 7a4 4 0 11-8 0 4 4 0 018 0z" />
        </svg>
      ),
    },
    {
      name: 'Lahan Pertanian',
      href: '/farms',
      icon: (
        <svg className="w-[18px] h-[18px]" fill="none" stroke="currentColor" viewBox="0 0 24 24">
          <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={1.65} d="M5 3v4M3 5h4M6 17v4m-2-2h4m5-16l2.286 6.857L21 12l-5.714 2.143L13 21l-2.286-6.857L5 12l5.714-2.143L13 3z" />
        </svg>
      ),
    },
    {
      name: 'Komunitas & Post',
      href: '/posts',
      icon: (
        <svg className="w-[18px] h-[18px]" fill="none" stroke="currentColor" viewBox="0 0 24 24">
          <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={1.65} d="M19 20H5a2 2 0 01-2-2V6a2 2 0 012-2h10a2 2 0 012 2v1m2 13a2 2 0 01-2-2V7m2 13a2 2 0 002-2V9a2 2 0 00-2-2h-2m-4-3H9M7 16h6M7 8h6v4H7V8z" />
        </svg>
      ),
    },
    {
      name: 'Seller Center',
      href: '/seller',
      icon: (
        <svg className="w-[18px] h-[18px]" fill="none" stroke="currentColor" viewBox="0 0 24 24">
          <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={1.65} d="M16 11V7a4 4 0 00-8 0v4M5 9h14l1 12H4L5 9z" />
        </svg>
      ),
    },
  ];

  return (
    <aside className="w-64 shrink-0 bg-[#F7FAF8] text-[#1F3527] flex flex-col border-r border-[#E8F0EB]">
      {/* Brand Header */}
      <div className="h-20 flex items-center px-6 border-b border-[#EBF2ED]">
        <div className="flex items-center space-x-3">
          <div className="w-9 h-9 rounded-xl bg-[#EAF2EC] p-1.5 flex items-center justify-center">
            <Image
              src="/logo.png"
              alt="PetaniTech Logo"
              width={30}
              height={30}
              className="object-contain"
              priority
            />
          </div>
          <div>
            <span className="font-bold text-base tracking-tight text-[#1F3527] block leading-tight">
              PetaniTech
            </span>
            <p className="text-[10px] font-medium text-[#687A6E] tracking-wide uppercase">
              Admin Panel
            </p>
          </div>
        </div>
      </div>

      {/* Navigation Section */}
      <div className="px-6 pt-6 pb-2">
        <p className="text-[10px] font-semibold text-[#8A9B90] uppercase tracking-wider">
          Menu Utama
        </p>
      </div>
      <nav className="flex-1 px-4 space-y-1 overflow-y-auto">
        {navItems.map((item) => {
          const isActive = pathname === item.href;
          return (
            <Link
              key={item.href}
              href={item.href}
              className={`flex items-center gap-3 px-3.5 py-2.5 rounded-xl text-sm transition-colors group ${isActive
                ? 'bg-[#E6F0E9] text-[#264A33] font-semibold'
                : 'text-[#687A6E] hover:text-[#1F3527] hover:bg-[#EFF5F1] font-medium'
                }`}
            >
              <span
                className={`transition-colors shrink-0 ${isActive
                  ? 'text-[#4F7E5F]'
                  : 'text-[#84A38D] group-hover:text-[#4F7E5F]'
                  }`}
              >
                {item.icon}
              </span>
              <span>{item.name}</span>
            </Link>
          );
        })}
      </nav>

      {/* Footer System Status */}
      <div className="px-6 py-5 border-t border-[#EBF2ED] flex items-center justify-between text-xs">
        <div>
          <p className="font-semibold text-[#1F3527]">Sistem Aktif</p>
        </div>
      </div>
    </aside>
  );
}

