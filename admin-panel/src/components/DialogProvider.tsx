'use client';

import React, { createContext, useCallback, useContext, useEffect, useState } from 'react';

type DialogVariant = 'info' | 'warning' | 'danger' | 'success';

interface DialogOptions {
  title?: string;
  confirmText?: string;
  cancelText?: string;
  variant?: DialogVariant;
}

interface ActiveDialog {
  mode: 'alert' | 'confirm';
  message: string;
  title: string;
  confirmText: string;
  cancelText: string;
  variant: DialogVariant;
  resolve: (value: boolean) => void;
}

interface DialogContextValue {
  showAlert: (message: string, options?: DialogOptions) => Promise<void>;
  showConfirm: (message: string, options?: DialogOptions) => Promise<boolean>;
}

const DialogContext = createContext<DialogContextValue | null>(null);

export function DialogProvider({ children }: { children: React.ReactNode }) {
  const [dialog, setDialog] = useState<ActiveDialog | null>(null);

  const showAlert = useCallback((message: string, options?: DialogOptions) => {
    return new Promise<void>((resolve) => {
      setDialog({
        mode: 'alert',
        message,
        title: options?.title || 'Informasi',
        confirmText: options?.confirmText || 'Mengerti',
        cancelText: 'Batal',
        variant: options?.variant || 'warning',
        resolve: () => resolve(),
      });
    });
  }, []);

  const showConfirm = useCallback((message: string, options?: DialogOptions) => {
    return new Promise<boolean>((resolve) => {
      setDialog({
        mode: 'confirm',
        message,
        title: options?.title || 'Konfirmasi',
        confirmText: options?.confirmText || 'Ya, Lanjutkan',
        cancelText: options?.cancelText || 'Batal',
        variant: options?.variant || 'warning',
        resolve,
      });
    });
  }, []);

  const closeWith = useCallback((result: boolean) => {
    setDialog((prev) => {
      if (prev) prev.resolve(result);
      return null;
    });
  }, []);

  useEffect(() => {
    if (!dialog) return;
    const onKeyDown = (e: KeyboardEvent) => {
      if (e.key === 'Escape') closeWith(false);
    };
    window.addEventListener('keydown', onKeyDown);
    return () => window.removeEventListener('keydown', onKeyDown);
  }, [dialog, closeWith]);

  const iconBox = (() => {
    if (!dialog) return null;
    switch (dialog.variant) {
      case 'danger':
        return (
          <div className="w-11 h-11 rounded-2xl bg-red-50 text-red-600 flex items-center justify-center shrink-0">
            <svg className="w-5 h-5" fill="none" viewBox="0 0 24 24" stroke="currentColor" strokeWidth={2}>
              <path strokeLinecap="round" strokeLinejoin="round" d="M12 9v3.75m-9.303 3.376c-.866 1.5.217 3.374 1.948 3.374h14.71c1.73 0 2.813-1.874 1.948-3.374L13.949 3.378c-.866-1.5-3.032-1.5-3.898 0L2.697 16.126ZM12 15.75h.007v.008H12v-.008Z" />
            </svg>
          </div>
        );
      case 'success':
        return (
          <div className="w-11 h-11 rounded-2xl bg-[#EAF4EE] text-[#2D6A4F] flex items-center justify-center shrink-0">
            <svg className="w-5 h-5" fill="none" viewBox="0 0 24 24" stroke="currentColor" strokeWidth={2}>
              <path strokeLinecap="round" strokeLinejoin="round" d="M9 12.75 11.25 15 15 9.75M21 12a9 9 0 1 1-18 0 9 9 0 0 1 18 0Z" />
            </svg>
          </div>
        );
      case 'info':
        return (
          <div className="w-11 h-11 rounded-2xl bg-[#EAF4EE] text-[#2D6A4F] flex items-center justify-center shrink-0">
            <svg className="w-5 h-5" fill="none" viewBox="0 0 24 24" stroke="currentColor" strokeWidth={2}>
              <path strokeLinecap="round" strokeLinejoin="round" d="m11.25 11.25.041-.02a.75.75 0 0 1 1.063.852l-.708 2.836a.75.75 0 0 0 1.063.853l.041-.021M21 12a9 9 0 1 1-18 0 9 9 0 0 1 18 0Zm-9-3.75h.008v.008H12V8.25Z" />
            </svg>
          </div>
        );
      default:
        return (
          <div className="w-11 h-11 rounded-2xl bg-amber-50 text-amber-600 flex items-center justify-center shrink-0">
            <svg className="w-5 h-5" fill="none" viewBox="0 0 24 24" stroke="currentColor" strokeWidth={2}>
              <path strokeLinecap="round" strokeLinejoin="round" d="M12 9v3.75m-9.303 3.376c-.866 1.5.217 3.374 1.948 3.374h14.71c1.73 0 2.813-1.874 1.948-3.374L13.949 3.378c-.866-1.5-3.032-1.5-3.898 0L2.697 16.126ZM12 15.75h.007v.008H12v-.008Z" />
            </svg>
          </div>
        );
    }
  })();

  return (
    <DialogContext.Provider value={{ showAlert, showConfirm }}>
      {children}
      {dialog && (
        <div
          className="fixed inset-0 z-[100] flex items-center justify-center p-4 bg-black/45 backdrop-blur-xs"
          onClick={() => closeWith(false)}
        >
          <div
            className="w-full max-w-md rounded-2xl bg-white border border-[#DDE8E0] shadow-2xl overflow-hidden animate-in fade-in zoom-in-95 duration-150"
            onClick={(e) => e.stopPropagation()}
          >
            <div className="flex items-start justify-between gap-3 p-5 pb-3">
              <div className="flex items-start gap-3.5">
                {iconBox}
                <div>
                  <h3 className="text-base font-bold text-[#183326]">{dialog.title}</h3>
                  <p className="mt-1.5 text-sm text-[#4A6353] whitespace-pre-line leading-relaxed">
                    {dialog.message}
                  </p>
                </div>
              </div>
              <button
                type="button"
                onClick={() => closeWith(false)}
                className="p-1.5 rounded-lg text-[#7E9180] hover:text-[#183326] hover:bg-[#F3F7F4] transition"
                aria-label="Tutup"
              >
                <svg className="w-4 h-4" fill="none" viewBox="0 0 24 24" stroke="currentColor" strokeWidth={2}>
                  <path strokeLinecap="round" strokeLinejoin="round" d="M6 18 18 6M6 6l12 12" />
                </svg>
              </button>
            </div>

            <div className="flex items-center justify-end gap-2.5 px-5 py-4 bg-[#FAF9F6] border-t border-[#EBF2EC]">
              {dialog.mode === 'confirm' && (
                <button
                  type="button"
                  onClick={() => closeWith(false)}
                  className="px-4 py-2 rounded-xl border border-[#DDE8E0] bg-white text-sm font-semibold text-[#31572C] hover:bg-[#F3F7F4] transition"
                >
                  {dialog.cancelText}
                </button>
              )}
              <button
                type="button"
                onClick={() => closeWith(true)}
                className={`px-4 py-2 rounded-xl text-sm font-semibold text-white transition shadow-xs ${
                  dialog.variant === 'danger'
                    ? 'bg-red-600 hover:bg-red-700'
                    : 'bg-[#2D6A4F] hover:bg-[#23533D]'
                }`}
              >
                {dialog.confirmText}
              </button>
            </div>
          </div>
        </div>
      )}
    </DialogContext.Provider>
  );
}

export function useDialog(): DialogContextValue {
  const ctx = useContext(DialogContext);
  if (!ctx) {
    throw new Error('useDialog must be used within a DialogProvider');
  }
  return ctx;
}
