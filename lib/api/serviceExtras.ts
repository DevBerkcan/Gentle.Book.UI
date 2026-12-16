// lib/api/serviceExtras.ts
// Mindestalter und Pflegehinweise pro Leistung — see Gentle.Book.API/Controllers/ServiceExtrasController.cs.
import api from './client';

export interface ServiceExtras { id: string; name: string; isActive: boolean; categoryName: string; minimumAge: number | null; aftercareText: string | null }

export const serviceExtrasApi = {
  getPublic: async (tenantSlug: string): Promise<{ minimumAge: Record<string, number> }> =>
    (await api.get('/service-extras/public', { params: { tenantSlug } })).data,
  getServices: async (): Promise<ServiceExtras[]> => (await api.get('/service-extras/services')).data,
  setService: async (id: string, minimumAge: number | null, aftercareText: string | null) =>
    (await api.put(`/service-extras/services/${id}`, { minimumAge, aftercareText })).data,
};
