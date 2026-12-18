// lib/api/walkIn.ts
// Walk-in-Warteschlange (Barbershop) — see Gentle.Book.API/Controllers/WalkInController.cs.
import api from './client';

export interface WalkInStatus {
  enabled: boolean; open?: boolean; studioName?: string | null; waiting?: number; estimatedMinutes?: number;
  services?: { id: string; name: string; durationMinutes: number }[];
}
export interface WalkInTicket { studioName: string | null; name: string; status: 'Waiting' | 'Called' | 'Done' | 'Left'; position: number; estimatedMinutes: number; createdAt: string }
export interface WalkInQueueItem {
  id: string; name: string; phone: string | null; source: string; status: string; createdAt: string; calledAt: string | null;
  position: number; estimatedMinutes: number; serviceName: string | null;
}
export interface WalkInQueue { waiting: WalkInQueueItem[]; called: WalkInQueueItem[]; doneToday: number }
export interface WalkInSettings { available: boolean; enabled: boolean; canToggle: boolean; slug: string }

export const walkInApi = {
  status: async (slug: string): Promise<WalkInStatus> => (await api.get(`/walk-in/${slug}/status`)).data,
  join: async (slug: string, p: { name: string; phone?: string | null; email?: string | null; serviceId?: string | null }) =>
    (await api.post(`/walk-in/${slug}/join`, p)).data as { token: string },
  ticket: async (token: string): Promise<WalkInTicket> => (await api.get(`/walk-in/ticket/${token}`)).data,
  leave: async (token: string) => (await api.post(`/walk-in/ticket/${token}/leave`)).data,
  settings: async (): Promise<WalkInSettings> => (await api.get('/walk-in/settings')).data,
  updateSettings: async (enabled: boolean): Promise<WalkInSettings> => (await api.put('/walk-in/settings', { enabled })).data,
  queue: async (): Promise<WalkInQueue> => (await api.get('/walk-in/queue')).data,
  add: async (p: { name: string; phone?: string | null; serviceId?: string | null }) => (await api.post('/walk-in/queue', p)).data,
  setStatus: async (id: string, status: string) => (await api.put(`/walk-in/queue/${id}/status`, { status })).data,
};
