'use client';
import Link from 'next/link';
import Image from 'next/image';
import { usePathname } from 'next/navigation';

interface SidebarProps {
  isOpen?: boolean;
  onClose?: () => void;
}

export default function Sidebar({ isOpen = false, onClose }: SidebarProps) {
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

  const renderSidebarBody = (isMobile = false) => (
    <aside className="w-64 h-full shrink-0 bg-gradient-to-b from-[#F2FBF5] via-[#F7FCF9] to-[#FAF9F6] text-[#183326] flex flex-col border-r border-[#DDE8E0]">
      {/* Brand Header */}
      <div className="h-16 sm:h-20 flex items-center justify-between px-5 sm:px-6 border-b border-[#DDE8E0]">
        <div className="flex items-center space-x-3">
          <div className="w-9 h-9 rounded-xl bg-gradient-to-br from-[#D1F5E8] to-[#EAF4EE] border border-[#DDE8E0] p-1.5 flex items-center justify-center shadow-2xs">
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
            <span className="font-bold text-base tracking-tight text-[#183326] block leading-tight">
              PetaniTech
            </span>
            <p className="text-[10px] font-medium text-[#64746A] tracking-wide uppercase">
              Admin Panel
            </p>
          </div>
        </div>
        {isMobile && onClose ? (
          <button
            type="button"
            onClick={onClose}
            aria-label="Tutup menu"
            className="lg:hidden w-8 h-8 rounded-full bg-white border border-[#DDE8E0] flex items-center justify-center text-[#64746A] hover:text-[#183326]"
          >
            <svg className="w-4 h-4" fill="none" stroke="currentColor" viewBox="0 0 24 24">
              <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M6 18L18 6M6 6l12 12" />
            </svg>
          </button>
        ) : null}
      </div>

      {/* Navigation Section */}
      <div className="px-6 pt-5 pb-2">
        <p className="text-[10px] font-semibold text-[#7E9180] uppercase tracking-wider">
          Menu Utama
        </p>
      </div>
      <nav className="flex-1 px-4 space-y-1.5 overflow-y-auto">
        {navItems.map((item) => {
          const isActive = pathname === item.href;
          return (
            <Link
              key={item.href}
              href={item.href}
              onClick={() => {
                if (isMobile && onClose) onClose();
              }}
              className={`flex items-center gap-3 px-3.5 py-2.5 rounded-full text-sm transition-all group ${isActive
                ? 'bg-gradient-to-r from-[#5E9B6C] to-[#457F53] text-white font-semibold shadow-[0_4px_12px_rgba(45,106,79,0.20)]'
                : 'text-[#64746A] hover:text-[#183326] hover:bg-[#EAF4EE]/80 font-medium'
                }`}
            >
              <span
                className={`transition-colors shrink-0 ${isActive
                  ? 'text-[#ECF39E]'
                  : 'text-[#629D70] group-hover:text-[#31572C]'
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
      <div className="px-6 py-4 border-t border-[#DDE8E0] flex items-center justify-between text-xs">
        <div className="flex items-center gap-2">
          <span className="w-2 h-2 rounded-full bg-[#40916C] shadow-[0_0_8px_rgba(64,145,108,0.5)]" />
          <p className="font-semibold text-[#183326]">Sistem Aktif</p>
        </div>
      </div>
    </aside>
  );

  return (
    <>
      <div className="hidden lg:flex shrink-0">{renderSidebarBody(false)}</div>
      {isOpen ? (
        <div className="fixed inset-0 z-50 flex lg:hidden">
          <div
            className="fixed inset-0 bg-[#183326]/40 backdrop-blur-[2px]"
            onClick={onClose}
            aria-hidden="true"
          />
          <div className="relative z-10 h-full shadow-2xl">{renderSidebarBody(true)}</div>
        </div>
      ) : null}
    </>
  );
}

