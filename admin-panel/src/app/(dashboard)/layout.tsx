'use client';
import { useEffect, useState } from 'react';
import { useRouter } from 'next/navigation';
import Sidebar from '@/components/Sidebar';
import Navbar from '@/components/Navbar';
import api from '@/lib/api';

export default function DashboardLayout({
  children,
}: {
  children: React.ReactNode;
}) {
  const router = useRouter();
  const [checked, setChecked] = useState(false);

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
      <div className="flex min-h-screen items-center justify-center bg-[#EAF1EC] p-6">
        <div className="flex flex-col items-center gap-3 px-8 py-6">
          <div className="w-7 h-7 border-2 border-[#5A8C69] border-t-transparent rounded-full animate-spin"></div>
          <span className="text-xs text-[#687A6E] font-medium">Memverifikasi sesi administrator...</span>
        </div>
      </div>
    );
  }

  return (
    <div className="min-h-screen bg-[#EAF1EC] text-[#1F3527] p-4 sm:p-6 lg:p-8 flex justify-center">
      <div className="w-full max-w-[1360px] bg-white rounded-[28px] border border-[#E1EAE4] shadow-[0_12px_40px_rgba(31,53,39,0.05)] flex overflow-clip min-h-[calc(100vh-4rem)]">
        <Sidebar />
        <div className="flex-1 flex flex-col min-w-0 bg-[#FCFDFC]">
          <Navbar />
          <main className="flex-1 px-6 sm:px-9 lg:px-11 py-7 sm:py-9">
            {children}
          </main>
        </div>
      </div>
    </div>
  );
}
