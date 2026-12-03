import { FinanceSummary, Transaction } from '@/types';
import { axiosInstance } from '@/services/api/client';

class FinanceService {
  async getFinanceSummary(): Promise<FinanceSummary> {
    try {
      const response = await axiosInstance.get('/seller/finance/summary');
      return response.data?.data || response.data;
    } catch (err) {
      console.warn('API getFinanceSummary error:', err);
      return {
        availableBalance: 0,
        monthlyRevenue: 0,
        pendingBalance: 0,
        totalWithdrawn: 0,
      };
    }
  }

  async getTransactions(): Promise<Transaction[]> {
    try {
      const response = await axiosInstance.get('/seller/finance/transactions');
      const raw = response.data;
      const list = Array.isArray(raw)
        ? raw
        : Array.isArray(raw?.data)
        ? raw.data
        : null;
      return list || [];
    } catch (err) {
      console.warn('API getTransactions error:', err);
      return [];
    }
  }

  async withdrawBalance(amount: number, bankDetails: string): Promise<Transaction> {
    const response = await axiosInstance.post('/seller/finance/withdraw', {
      amount,
      bankDetails,
    });
    return response.data?.data || response.data;
  }
}

export const financeService = new FinanceService();
export default financeService;
