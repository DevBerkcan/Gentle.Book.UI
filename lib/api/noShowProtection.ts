// lib/api/noShowProtection.ts
// No-Show-Schutz (ohne Zahlung) — see Gentle.Book.API/Controllers/NoShowProtectionController.cs.
import api from './client';

export interface NoShowSettings {
  noShowBlockThreshold: number;
  requirePolicyConsent: boolean;
  /** The rule customers would tick; null when the studio has no cancellation rule yet. */
  policyText: string | null;
  canEdit: boolean;
}

export interface CustomerNoShowStatus {
  threshold: number;
  countedNoShows: number;
  blocked: boolean;
  resetAt: string | null;
  canAllow: boolean;
}

export interface AttendanceView {
  studioName: string | null;
  serviceName: string | null;
  bookingDate: string;
  startTime: string;
  confirmed: boolean;
  message: string | null;
}

export const noShowProtectionApi = {
  getSettings: async (): Promise<NoShowSettings> => (await api.get('/no-show-protection/settings')).data,
  updateSettings: async (noShowBlockThreshold: number, requirePolicyConsent: boolean): Promise<NoShowSettings> =>
    (await api.put('/no-show-protection/settings', { noShowBlockThreshold, requirePolicyConsent })).data,
  getCustomer: async (customerId: string): Promise<CustomerNoShowStatus> =>
    (await api.get(`/no-show-protection/customers/${customerId}`)).data,
  allowOnlineBooking: async (customerId: string): Promise<CustomerNoShowStatus> =>
    (await api.post(`/no-show-protection/customers/${customerId}/allow`)).data,
  previewAttendance: async (token: string): Promise<AttendanceView> =>
    (await api.get(`/no-show-protection/attend/${encodeURIComponent(token)}`)).data,
  confirmAttendance: async (token: string): Promise<AttendanceView> =>
    (await api.post(`/no-show-protection/attend/${encodeURIComponent(token)}`)).data,
};
