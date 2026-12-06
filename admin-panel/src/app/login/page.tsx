
'use client';

import { useRef, useState } from 'react';
import Script from 'next/script';
import { useRouter } from 'next/navigation';
import Image from 'next/image';
import api from '@/lib/api';

declare global {
  interface Window {
    grecaptcha?: {
      ready: (callback: () => void) => void;
      render: (element: HTMLElement, options: {
        sitekey: string;
        callback: (token: string) => void;
        'expired-callback': () => void;
        'error-callback': () => void;
      }) => number;
      reset: (id: number) => void;
    };
  }
}

export default function LoginPage() {
  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [showPassword, setShowPassword] = useState(false);
  const [errorMsg, setErrorMsg] = useState('');
  const [isLoading, setIsLoading] = useState(false);
  const [captchaToken, setCaptchaToken] = useState('');
  const captchaContainer = useRef<HTMLDivElement>(null);
  const captchaWidget = useRef<number | null>(null);
  const submitting = useRef(false);
  const siteKey = process.env.NEXT_PUBLIC_RECAPTCHA_SITE_KEY || '';

  const renderCaptcha = () => {
    window.grecaptcha?.ready(() => {
      if (!captchaContainer.current || captchaWidget.current !== null || !siteKey) return;
      captchaWidget.current = window.grecaptcha!.render(captchaContainer.current, {
        sitekey: siteKey,
        callback: setCaptchaToken,
        'expired-callback': () => setCaptchaToken(''),
        'error-callback': () => {
          setCaptchaToken('');
          setErrorMsg('Google reCAPTCHA gagal dimuat. Muat ulang halaman.');
        },
      });
    });
  };

  const router = useRouter();

  const handleLogin = async (e: React.FormEvent) => {
    e.preventDefault();
    if (submitting.current) return;
    if (!captchaToken) { setErrorMsg('Selesaikan Google reCAPTCHA terlebih dahulu.'); return; }
    submitting.current = true;
    setErrorMsg('');
    setIsLoading(true);

    try {
      const response = await api.post('/auth/admin/login', {
        email,
        password,
        recaptcha_token: captchaToken,
      });

      const token = response.data?.token;
      const role = String(response.data?.role || '').toLowerCase();

      if (token && role === 'admin') {
        localStorage.setItem('token', token);
        router.push('/');
      } else if (token) {
        setErrorMsg('Akses ditolak: akun ini bukan Administrator.');
      } else {
        setErrorMsg('Autentikasi gagal: Token tidak ditemukan.');
      }
    } catch (error: any) {
      if (error.response?.data?.error) {
        setErrorMsg(error.response.data.error);
      } else {
        setErrorMsg(
          'Terjadi kesalahan pada server. Pastikan backend aktif.'
        );
      }
    } finally {
      submitting.current = false;
      setCaptchaToken('');
      if (captchaWidget.current !== null) window.grecaptcha?.reset(captchaWidget.current);
      setIsLoading(false);
    }
  };

  return (
    <div className="min-h-screen w-full flex items-center justify-center p-6 sm:p-10 bg-[#EDF2EE]">
      {siteKey && <Script
        src="https://www.google.com/recaptcha/api.js?render=explicit"
        strategy="afterInteractive"
        onReady={renderCaptcha}
        onError={() => setErrorMsg('Google reCAPTCHA gagal dimuat. Periksa koneksi lalu muat ulang halaman.')}
      />}
      {/* Split-Panel Login Card (Matching Reference Layout with PetaniTech Soft Botanical Theme) */}
      <div className="relative w-full max-w-[960px] bg-white rounded-[32px] p-4 sm:p-5 shadow-[0_22px_60px_rgba(31,53,39,0.08)] border border-[#E3ECE6] grid grid-cols-1 md:grid-cols-12 gap-4 sm:gap-6 overflow-hidden">
        {/* Subtle soft sage accent glow on top-right corner */}
        <div className="absolute -top-16 -right-16 w-64 h-64 rounded-full bg-[#DCEADF]/60 blur-3xl pointer-events-none" />

        {/* Left Illustration Panel */}
        <div className="hidden md:flex md:col-span-6 rounded-[24px] bg-[#5B8367] text-white flex-col justify-between overflow-hidden relative min-h-[540px]">
          <div className="relative z-10 px-8 pt-9 pb-2">
            <h2 className="text-[28px] lg:text-[31px] font-bold leading-[1.22] tracking-tight text-white">
              Permudah kelola dalam satu dasbor
            </h2>
            <p className="text-xs sm:text-[13px] text-white/85 mt-3 leading-relaxed max-w-[300px]">
              Kelola data pengguna, lahan pertanian, komunitas, dan Seller Center PetaniTech secara terintegrasi.
            </p>
          </div>

          <div className="relative z-0 mt-auto w-full">
            <div className="absolute inset-x-0 top-0 h-14 bg-gradient-to-b from-[#5B8367] to-transparent pointer-events-none z-10" />
            <img
              src="/login-illustration.jpg"
              alt="Ilustrasi Admin PetaniTech"
              className="w-full h-[360px] object-cover object-center block"
            />
          </div>
        </div>

        {/* Right Login Form Panel */}
        <div className="md:col-span-6 flex flex-col justify-center px-5 sm:px-10 py-8 sm:py-10 relative z-10">
          <div className="max-w-[340px] w-full mx-auto">
            {/* Compact Centered Brand Lockup */}
            <div className="flex items-center justify-center gap-2.5 mb-5">
              <div className="w-8 h-8 rounded-xl bg-[#EEF5F0] p-1 flex items-center justify-center">
                <Image
                  src="/logo.png"
                  alt="PetaniTech Logo"
                  width={26}
                  height={26}
                  className="object-contain"
                  priority
                />
              </div>
              <span className="text-lg font-bold text-[#4E7A5B] tracking-tight">
                PetaniTech
              </span>
            </div>

            {/* Centered Heading */}
            <div className="text-center mb-7">
              <h1 className="text-2xl font-bold text-[#1F2D24] tracking-tight">
                Selamat Datang
              </h1>
              <p className="text-xs text-[#88988E] mt-1.5">
                Silakan masuk ke akun administrator Anda
              </p>
            </div>

            {/* Error Message */}
            {errorMsg && (
              <div
                role="alert"
                className="mb-5 p-3.5 bg-[#FBF0F0] border border-[#F3D8D8] text-[#9E4747] rounded-xl text-xs font-medium flex items-start gap-2.5"
              >
                <svg
                  className="w-4 h-4 text-[#B85C5C] mt-0.5 shrink-0"
                  fill="none"
                  stroke="currentColor"
                  viewBox="0 0 24 24"
                >
                  <path
                    strokeLinecap="round"
                    strokeLinejoin="round"
                    strokeWidth={1.65}
                    d="M12 8v4m0 4h.01M21 12a9 9 0 11-18 0 9 9 0 0118 0z"
                  />
                </svg>

                <span>{errorMsg}</span>
              </div>
            )}

            {/* Login Form (sesuai aturan autentikasi sistem) */}
            <form onSubmit={handleLogin} className="space-y-3.5">
              <div>
                <input
                  type="email"
                  value={email}
                  onChange={(e) => setEmail(e.target.value)}
                  autoComplete="username"
                  aria-label="Email Akun"
                  className="w-full px-4 py-3.5 rounded-xl border border-transparent bg-[#F3F6F4] text-sm text-[#1F3527] placeholder-[#8E9F94] focus:bg-white focus:outline-none focus:ring-2 focus:ring-[#5A8C69]/20 focus:border-[#78A385] transition-all"
                  placeholder="Email"
                  required
                />
              </div>

              <div className="relative">
                <input
                  type={showPassword ? 'text' : 'password'}
                  value={password}
                  onChange={(e) => setPassword(e.target.value)}
                  autoComplete="current-password"
                  aria-label="Kata Sandi"
                  className="w-full pl-4 pr-11 py-3.5 rounded-xl border border-transparent bg-[#F3F6F4] text-sm text-[#1F3527] placeholder-[#8E9F94] focus:bg-white focus:outline-none focus:ring-2 focus:ring-[#5A8C69]/20 focus:border-[#78A385] transition-all"
                  placeholder="Kata Sandi"
                  required
                />

                <button
                  type="button"
                  onClick={() => setShowPassword(!showPassword)}
                  aria-label={showPassword ? 'Sembunyikan kata sandi' : 'Tampilkan kata sandi'}
                  className="absolute inset-y-0 right-0 pr-3.5 flex items-center text-[#8A9B90] hover:text-[#5A8C69] transition-colors"
                >
                  {showPassword ? (
                    <svg
                      className="w-4 h-4"
                      fill="none"
                      stroke="currentColor"
                      viewBox="0 0 24 24"
                    >
                      <path
                        strokeLinecap="round"
                        strokeLinejoin="round"
                        strokeWidth={1.65}
                        d="M13.875 18.825A10.05 10.05 0 0112 19c-4.478 0-8.268-2.943-9.543-7a9.97 9.97 0 011.563-3.029m5.858.908a3 3 0 114.243 4.243M9.878 9.878l4.242 4.242M9.88 9.88l-3.29-3.29m7.532 7.532l3.29 3.29M3 3l18 18"
                      />
                    </svg>
                  ) : (
                    <svg
                      className="w-4 h-4"
                      fill="none"
                      stroke="currentColor"
                      viewBox="0 0 24 24"
                    >
                      <path
                        strokeLinecap="round"
                        strokeLinejoin="round"
                        strokeWidth={1.65}
                        d="M15 12a3 3 0 11-6 0 3 3 0 016 0z"
                      />
                      <path
                        strokeLinecap="round"
                        strokeLinejoin="round"
                        strokeWidth={1.65}
                        d="M2.458 12C3.732 7.943 7.523 5 12 5c4.478 0 8.268 2.943 9.542 7-1.274 4.057-5.064 7-9.542 7-4.477 0-8.268-2.943-9.542-7z"
                      />
                    </svg>
                  )}
                </button>
              </div>

              {/* Login Button */}
              <div className="overflow-x-auto">
                {siteKey ? <div ref={captchaContainer} /> : (
                  <p role="alert" className="text-xs text-[#9E4747]">
                    Google reCAPTCHA belum dikonfigurasi. Isi NEXT_PUBLIC_RECAPTCHA_SITE_KEY.
                  </p>
                )}
              </div>
              <div className="pt-2">
                <button
                  type="submit"
                  disabled={isLoading || !captchaToken}
                  className={`w-full py-3.5 px-4 rounded-xl font-semibold text-sm transition-colors ${isLoading
                      ? 'bg-[#94B89F] text-white cursor-not-allowed'
                      : 'bg-[#5A8C69] hover:bg-[#4B7A59] text-white'
                    }`}
                >
                  {isLoading ? (
                    <div className="flex items-center justify-center gap-2">
                      <svg
                        className="animate-spin h-4 w-4 text-white"
                        fill="none"
                        viewBox="0 0 24 24"
                      >
                        <circle
                          className="opacity-25"
                          cx="12"
                          cy="12"
                          r="10"
                          stroke="currentColor"
                          strokeWidth="4"
                        />
                        <path
                          className="opacity-75"
                          fill="currentColor"
                          d="M4 12a8 8 0 018-8V0C5.373 0 0 5.373 0 12h4zm2 5.291A7.962 7.962 0 014 12H0c0 3.042 1.135 5.824 3 7.938l3-2.647z"
                        />
                      </svg>

                      <span>Memverifikasi Akun...</span>
                    </div>
                  ) : (
                    'Masuk ke Sistem'
                  )}
                </button>
              </div>
            </form>
          </div>
        </div>
      </div>
    </div>
  );
}
