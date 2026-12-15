// lib/api/hairLength.ts
// Preis & Dauer nach Haarlänge (Friseur) — see Gentle.Book.API/Controllers/HairLengthController.cs.
import api from './client';

export type HairLengthKey = 'Short' | 'Medium' | 'Long';
export interface HairLengthOption { key: HairLengthKey; label: string; durationMinutes: number; price: number }
export interface PublicHairLength { enabled: boolean; services: Record<string, HairLengthOption[]> }

export interface HairLengthServiceSettings {
  id: string; name: string; isActive: boolean; categoryName: string; currency: string;
  price: number; durationMinutes: number;
  hairLengthPricing: boolean;
  priceMedium: number | null; durationMedium: number | null;
  priceLong: number | null; durationLong: number | null;
}

export const HAIR_LENGTH_LABELS: Record<HairLengthKey, string> = { Short: 'Kurz', Medium: 'Mittel', Long: 'Lang' };

export const hairLengthApi = {
  getPublic: async (tenantSlug: string): Promise<PublicHairLength> =>
    (await api.get('/hair-length/public', { params: { tenantSlug } })).data,
  /** Logged-in staff (manual booking in the calendar). */
  getOptions: async (): Promise<PublicHairLength> => (await api.get('/hair-length/options')).data,
  getServices: async (): Promise<HairLengthServiceSettings[]> => (await api.get('/hair-length/services')).data,
  saveService: async (id: string, p: { enabled: boolean; priceMedium: number | null; durationMedium: number | null; priceLong: number | null; durationLong: number | null }) =>
    (await api.put(`/hair-length/services/${id}`, p)).data,
};
