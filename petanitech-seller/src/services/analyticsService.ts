import { AnalyticsSummary } from '@/types';
import { axiosInstance } from '@/services/api/client';

class AnalyticsService {
  async getAnalytics(): Promise<AnalyticsSummary> {
    try {
      const response = await axiosInstance.get('/seller/analytics');
      const data = response.data?.data || response.data;
      if (data && data.summary) {
        return data as AnalyticsSummary;
      }
    } catch (err) {
      console.warn('API getAnalytics error:', err);
    }

    return {
      summary: {
        totalVisitors: 0,
        conversionRate: 0,
        totalOrders: 0,
        averageOrderValue: 0,
      },
      dailyData: [],
      weeklyData: [],
      monthlyData: [],
      topProducts: [],
    } as unknown as AnalyticsSummary;
  }
}

export const analyticsService = new AnalyticsService();
export default analyticsService;
