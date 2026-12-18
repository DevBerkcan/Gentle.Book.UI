// lib/api/prescriptions.ts
// Verordnungen & Serientermine (Physio) — see Gentle.Book.API/Controllers/PrescriptionsController.cs.
import api from './client';

export interface PrescriptionAppointment { id: string; date: string; startTime: string; status: string }
export interface Prescription {
  id: string; customerId: string; issuedOn: string; startBy: string | null; physician: string | null; remedy: string;
  serviceId: string | null; units: number; frequency: string | null; payerType: string; notes: string | null; closedAt: string | null;
  used: number; completed: number; remaining: number; warnings: string[]; appointments: PrescriptionAppointment[];
}
export interface PrescriptionList { insuranceType: string | null; insuranceTypes: string[]; payerTypes: string[]; prescriptions: Prescription[] }
export interface SavePrescription {
  customerId: string; issuedOn: string; startBy?: string | null; physician?: string | null; remedy: string;
  serviceId?: string | null; units: number; frequency?: string | null; payerType: string; notes?: string | null;
}
export interface SeriesRequest { firstDate: string; startTime: string; intervalDays: number; count: number; employeeId: string }
export interface SeriesSlot { date: string; startTime: string; endTime: string; available: boolean; reason: string | null }

export const prescriptionsApi = {
  forCustomer: async (customerId: string): Promise<PrescriptionList> => (await api.get(`/prescriptions/customers/${customerId}`)).data,
  setInsurance: async (customerId: string, insuranceType: string | null) =>
    (await api.put(`/prescriptions/customers/${customerId}/insurance`, { insuranceType })).data,
  create: async (p: SavePrescription): Promise<Prescription> => (await api.post('/prescriptions', p)).data,
  update: async (id: string, p: SavePrescription): Promise<Prescription> => (await api.put(`/prescriptions/${id}`, p)).data,
  close: async (id: string, closed: boolean): Promise<Prescription> => (await api.post(`/prescriptions/${id}/close`, { closed })).data,
  remove: async (id: string) => { await api.delete(`/prescriptions/${id}`); },
  previewSeries: async (id: string, r: SeriesRequest): Promise<SeriesSlot[]> => (await api.post(`/prescriptions/${id}/series/preview`, r)).data,
  createSeries: async (id: string, r: SeriesRequest) =>
    (await api.post(`/prescriptions/${id}/series`, r)).data as { created: { id: string; date: string; startTime: string }[]; skipped: { date: string; reason: string }[] },
};
