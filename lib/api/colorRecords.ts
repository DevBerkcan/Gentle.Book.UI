// lib/api/colorRecords.ts
// Farbkartei (Friseur) — see Gentle.Book.API/Controllers/ColorRecordsController.cs.
import api from './client';

export interface ColorComponent { shade: string; amount: string | null }

export interface ColorRecord {
  id: string;
  customerId: string;
  bookingId: string | null;
  employeeId: string | null;
  employeeName: string | null;
  appliedOn: string;
  technique: string;
  brand: string | null;
  components: ColorComponent[];
  developer: string | null;
  mixRatio: string | null;
  processingMinutes: number | null;
  area: string | null;
  baseShade: string | null;
  targetShade: string | null;
  result: string | null;
  notes: string | null;
  createdAt: string;
  updatedAt: string;
}

export interface ColorRecordList { kind?: 'Hairdresser' | 'Nail'; techniques: string[]; records: ColorRecord[]; customerId?: string; bookingDate?: string }

export interface SaveColorRecordPayload {
  customerId?: string | null;
  bookingId?: string | null;
  appliedOn?: string | null;
  technique: string;
  brand?: string | null;
  components: ColorComponent[];
  developer?: string | null;
  mixRatio?: string | null;
  processingMinutes?: number | null;
  area?: string | null;
  baseShade?: string | null;
  targetShade?: string | null;
  result?: string | null;
  notes?: string | null;
}

export const colorRecordsApi = {
  forCustomer: async (customerId: string): Promise<ColorRecordList> => (await api.get(`/color-records/customers/${customerId}`)).data,
  forBooking: async (bookingId: string): Promise<ColorRecordList> => (await api.get(`/color-records/for-booking/${bookingId}`)).data,
  create: async (p: SaveColorRecordPayload): Promise<ColorRecord> => (await api.post('/color-records', p)).data,
  update: async (id: string, p: SaveColorRecordPayload): Promise<ColorRecord> => (await api.put(`/color-records/${id}`, p)).data,
  remove: async (id: string) => { await api.delete(`/color-records/${id}`); },
};
