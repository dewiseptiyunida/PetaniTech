'use client';
import { useEffect, useState } from 'react';
import { useRouter } from 'next/navigation';
import Sidebar from '@/components/Sidebar';
import Navbar from '@/components/Navbar';
import { DialogProvider } from '@/components/DialogProvider';
import api from '@/lib/api';

export default function DashboardLayout({
  children,
}: {
  children: React.ReactNode;
}) {
  const router = useRouter();
  const [checked, setChecked] = useState(false);
  const [isSidebarOpen, setIsSidebarOpen] = useState(false);

  useEffect(() => {
    let active = true;

    const verifyAdminSession = async () => {
      const token = typeof window !== 'undefined' ? localStorage.getItem('token') : null;
      if (!token) {
        router.replace('/login');
        return;
      }

      try {
        const res = await api.get('/admin/me');
        const role = String(res.data?.data?.role || '').toLowerCase();
        if (role !== 'admin') {
          localStorage.removeItem('token');
          router.replace('/login');
          return;
        }
        if (active) {
          setChecked(true);
        }
      } catch {
        if (typeof window !== 'undefined') {
          localStorage.removeItem('token');
        }
        if (active) {
          router.replace('/login');
        }
      }
    };

    verifyAdminSession();
    return () => {
      active = false;
    };
  }, [router]);

  if (!checked) {
    return (
      <div className="flex min-h-screen items-center justify-center pt-seller-ambient p-6">
        <div className="flex flex-col items-center gap-3 px-8 py-6 rounded-[22px] bg-white/85 border border-[#DDE8E0] shadow-[0_8px_24px_rgba(45,106,79,0.08)]">
          <div className="w-7 h-7 border-2 border-[#40916C] border-t-transparent rounded-full animate-spin"></div>
          <span className="text-xs text-[#64746A] font-medium">Memverifikasi sesi administrator...</span>
        </div>
      </div>
    );
  }

  return (
    <DialogProvider>
      <div className="min-h-screen pt-seller-ambient text-[#183326] p-0 sm:p-4 lg:p-7 flex justify-center">
        <div className="w-full max-w-[1360px] bg-white/95 backdrop-blur-sm sm:rounded-[28px] sm:border border-[#DDE8E0] shadow-[0_14px_44px_rgba(45,106,79,0.08)] flex overflow-x-clip min-h-screen sm:min-h-[calc(100vh-2rem)] lg:min-h-[calc(100vh-3.5rem)]">
          <Sidebar isOpen={isSidebarOpen} onClose={() => setIsSidebarOpen(false)} />
          <div className="flex-1 flex flex-col min-w-0 bg-[#FAF9F6]/70">
            <Navbar onMenuClick={() => setIsSidebarOpen(true)} />
            <main className="flex-1 px-4 sm:px-7 lg:px-10 py-5 sm:py-7 lg:py-8 min-w-0">
              {children}
            </main>
          </div>
        </div>
      </div>
    </DialogProvider>
  );
}
