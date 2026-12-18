// lib/api/bookingRequests.ts
// Anfragen mit Referenzbildern (Tattoo) — see Gentle.Book.API/Controllers/BookingRequestsController.cs.
import api from './client';

export interface PublicRequestInfo { enabled: boolean; studioName?: string | null; artists?: { id: string; name: string }[]; maxFiles?: number; maxMb?: number }
export interface BookingRequestItem {
  id: string; name: string; email: string; phone: string | null; description: string; placement: string | null; size: string | null;
  style: string | null; status: string; reply: string | null; priceFrom: number | null; priceTo: number | null;
  createdAt: string; answeredAt: string | null; preferredEmployee: string | null; images: string[];
}
export interface RequestSettings { enabled: boolean; canToggle: boolean; slug: string }

export const bookingRequestsApi = {
  publicInfo: async (slug: string): Promise<PublicRequestInfo> => (await api.get(`/requests/public/${slug}`)).data,
  send: async (slug: string, form: FormData) => (await api.post(`/requests/public/${slug}`, form, { timeout: 120000 })).data as { id: string },
  settings: async (): Promise<RequestSettings> => (await api.get('/requests/settings')).data,
  updateSettings: async (enabled: boolean): Promise<RequestSettings> => (await api.put('/requests/settings', { enabled })).data,
  list: async (status: string): Promise<{ newCount: number; items: BookingRequestItem[] }> => (await api.get('/requests', { params: { status } })).data,
  /** Images are only served to logged-in staff — fetched as blob and shown via object URL. */
  imageUrl: async (id: string, file: string): Promise<string> =>
    URL.createObjectURL((await api.get(`/requests/${id}/images/${encodeURIComponent(file)}`, { responseType: 'blob' })).data),
  reply: async (id: string, p: { reply: string; priceFrom: number | null; priceTo: number | null; includeBookingLink: boolean }) =>
    (await api.post(`/requests/${id}/reply`, p)).data,
  setStatus: async (id: string, status: string) => (await api.put(`/requests/${id}/status`, { status })).data,
  remove: async (id: string) => { await api.delete(`/requests/${id}`); },
};
