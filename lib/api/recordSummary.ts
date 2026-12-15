// lib/api/recordSummary.ts
// "Kurz vor dem Termin" — AI summary of the Kundenakte (Pro/Agency, switched on by the owner).
// See Gentle.Book.API/Controllers/RecordSummaryController.cs.
import api from './client';

export interface RecordSummarySettings {
  available: boolean;
  unavailableReason: string | null;
  switchedOn: boolean;
  enabled: boolean;
  enabledAt: string | null;
  canToggle: boolean;
}

export interface RecordSummaryResult {
  summary: string;
  attention: string[];
  generatedAt: string;
}

let settingsPromise: Promise<RecordSummarySettings | null> | null = null;

export const recordSummaryApi = {
  getSettings: async (): Promise<RecordSummarySettings> => (await api.get('/record-summary/settings')).data,
  getSettingsCached: (): Promise<RecordSummarySettings | null> => {
    settingsPromise ??= recordSummaryApi.getSettings().catch(() => null);
    return settingsPromise;
  },
  updateSettings: async (enabled: boolean): Promise<RecordSummarySettings> => {
    const data = (await api.put('/record-summary/settings', { enabled })).data as RecordSummarySettings;
    settingsPromise = Promise.resolve(data);
    return data;
  },
  summarize: async (customerId: string): Promise<RecordSummaryResult> =>
    (await api.post(`/record-summary/customers/${customerId}`, {}, { timeout: 60000 })).data,
};
