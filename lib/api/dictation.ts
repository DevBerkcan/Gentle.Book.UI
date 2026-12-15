// lib/api/dictation.ts
// Notizen per Sprache diktieren (Beauty, Pro/Agency) — see Gentle.Book.API/Controllers/DictationController.cs.
import api from './client';

export interface DictationSettings {
  industryAllowed: boolean;
  available: boolean;
  unavailableReason: string | null;
  switchedOn: boolean;
  enabled: boolean;
  enabledAt: string | null;
  canToggle: boolean;
  maxSeconds: number;
}

export type DictationMode = 'note' | 'nisv';

export interface NisvDictationFields {
  bodyArea: string | null;
  skinType: string | null;
  parameters: string | null;
  skinReaction: string | null;
  notes: string | null;
}

export interface DictationResult {
  transcript: string;
  note: string | null;
  nisv: NisvDictationFields | null;
}

let settingsPromise: Promise<DictationSettings | null> | null = null;

export const dictationApi = {
  getSettings: async (): Promise<DictationSettings> => (await api.get('/dictation/settings')).data,
  /** Cached for the page lifetime — used by every DictationButton to decide whether to show itself. */
  getSettingsCached: (): Promise<DictationSettings | null> => {
    settingsPromise ??= dictationApi.getSettings().catch(() => null);
    return settingsPromise;
  },
  updateSettings: async (enabled: boolean): Promise<DictationSettings> => {
    const data = (await api.put('/dictation/settings', { enabled })).data as DictationSettings;
    settingsPromise = Promise.resolve(data);
    return data;
  },
  transcribe: async (audio: Blob, durationSeconds: number, mode: DictationMode): Promise<DictationResult> => {
    const ext = audio.type.includes('mp4') ? 'mp4' : audio.type.includes('ogg') ? 'ogg' : 'webm';
    const form = new FormData();
    form.append('audio', audio, `diktat.${ext}`);
    form.append('durationSeconds', String(Math.round(durationSeconds)));
    return (await api.post(`/dictation/transcribe?mode=${mode}`, form, { timeout: 120000 })).data;
  },
};
