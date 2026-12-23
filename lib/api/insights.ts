// lib/api/insights.ts
// Studio-Auswertung — see Gentle.Book.API/Services/StudioInsightsService.cs for definitions.
import api from './client';

export interface StudioInsights {
  days: number;
  from: string;
  to: string;
  currency: string;
  otherCurrencies: boolean;
  kpis: {
    appointments: number;
    appointmentsChange: number | null;
    revenue: number;
    revenueChange: number | null;
    averageValue: number;
    cancelRate: number | null;
    noShowRate: number | null;
    noShows: number;
    newCustomers: number;
    customers: number;
    returningShare: number | null;
    utilization: number | null;
    upcomingAppointments: number;
    upcomingRevenue: number;
  };
  trend: { month: string; appointments: number; revenue: number }[];
  services: { name: string; appointments: number; revenue: number }[];
  team: { name: string; appointments: number; revenue: number; noShows: number; utilization: number | null }[];
  /** day: 0 = Sunday … 6 = Saturday, ordered Monday first. */
  weekdays: { day: number; appointments: number }[];
  hours: { hour: number; appointments: number }[];
}

export const insightsApi = {
  get: async (days: number): Promise<StudioInsights> => (await api.get('/admin/insights', { params: { days } })).data,
};
