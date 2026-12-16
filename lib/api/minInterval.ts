// lib/api/minInterval.ts
// Mindestabstand zwischen Behandlungen (Beauty) — see Gentle.Book.API/Controllers/MinIntervalController.cs.
import api from './client';

export interface MinIntervalService { id: string; name: string; isActive: boolean; categoryName: string; minIntervalDays: number | null }

export const minIntervalApi = {
  getServices: async (): Promise<MinIntervalService[]> => (await api.get('/min-interval/services')).data,
  setService: async (id: string, days: number | null) => (await api.put(`/min-interval/services/${id}`, { days })).data,
};
