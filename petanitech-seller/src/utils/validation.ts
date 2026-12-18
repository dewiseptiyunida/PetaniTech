import { Alert, Platform } from 'react-native';
import { useToastStore } from '@/store/useToastStore';

export const isValidEmail = (email: string): boolean => {
  const emailRegex = /^[^\s@]+@[^\s@]+\.[^\s@]+$/;
  return emailRegex.test(email.trim());
};

export const isValidPhone = (phone: string): boolean => {
  const phoneRegex = /^(\+62|62|0)8[1-9][0-9]{6,10}$/;
  return phoneRegex.test(phone.replace(/\s|-/g, ''));
};

export const isPositiveNumber = (val: string | number): boolean => {
  const n = Number(val);
  return !isNaN(n) && n > 0;
};

export const isNegativeNumericInput = (raw: string): boolean => {
  const trimmed = raw.trim();
  if (!trimmed) return false;
  if (trimmed.includes('-')) return true;
  const parsed = Number(trimmed);
  return !Number.isNaN(parsed) && parsed < 0;
};

export const showSellerAlert = (
  title: string,
  message: string,
  variant: 'error' | 'warning' | 'success' | 'info' = 'error'
): void => {
  useToastStore.getState().addToast({ title, message, variant });
  if (Platform.OS === 'web') {
    if (typeof window !== 'undefined' && typeof window.alert === 'function') {
      window.alert(`${title}\n\n${message}`);
    }
  } else {
    Alert.alert(title, message);
  }
};

/**
 * Rejects negative numeric input with an immediate alert and blocks storing the minus value.
 * Returns true if the input was negative/rejected.
 */
export const rejectNegativeInput = (
  raw: string,
  fieldLabel: string,
  setValue: (val: string) => void,
  setError?: (msg: string | null) => void
): boolean => {
  if (isNegativeNumericInput(raw)) {
    const msg = `${fieldLabel} tidak boleh bernilai minus (minimal 0).`;
    setError?.(msg);
    showSellerAlert('Input Tidak Valid', msg, 'error');
    const sanitized = raw.replace(/-/g, '');
    setValue(sanitized);
    return true;
  }
  setError?.(null);
  setValue(raw);
  return false;
};

export const validatePasswordStrength = (password: string): string | null => {
  if (!password || password.length < 8) {
    return 'Kata sandi minimal 8 karakter, serta wajib mengandung angka dan simbol (mis. @, #, !).';
  }
  const hasDigit = /\d/.test(password);
  const hasSymbol = /[^A-Za-z0-9\s]/.test(password);
  const missing: string[] = [];
  if (!hasDigit) missing.push('angka');
  if (!hasSymbol) missing.push('simbol (mis. @, #, !)');
  if (missing.length > 0) {
    return `Kata sandi wajib mengandung ${missing.join(' dan ')}.`;
  }
  return null;
};
