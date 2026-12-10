// ---------------------------------------------------------------------------
// User Roles – Architecture ready for Seller / Admin / Buyer
// ---------------------------------------------------------------------------
export type UserRole = 'seller' | 'admin' | 'buyer';

export interface BankAccount {
  bankName: string;
  accountNumber: string;
  accountHolder: string;
}

export type SellerAccountStatus =
  | 'Menunggu Verifikasi'
  | 'Verifikasi Ditolak'
  | 'Seller Aktif'
  | 'Seller Terverifikasi'
  | 'Akun Ditangguhkan';

export interface UserProfile {
  id: string;
  name: string;
  email: string;
  phone: string;
  role: UserRole;
  storeName: string;
  storeId: string;
  status: SellerAccountStatus;
  avatar: string;
  storeAddress: string;
  originCityId?: string;
  joinedDate: string;
  ktpNumber?: string;
  ktpImage?: string;
  npwpNumber?: string;
  npwpImage?: string;
  verificationNote?: string;
  verifiedAt?: string;
  rating: number;
  totalReview: number;
  balance: number;
  bankAccount: BankAccount;
}

export interface AuthState {
  user: UserProfile | null;
  isAuthenticated: boolean;
  isLoading: boolean;
}
