// lib/api/healthQuestions.ts
// Gesundheitsfragen vor der Buchung (Beauty) — see Gentle.Book.API/Controllers/HealthQuestionsController.cs.
import api from './client';

export interface HealthQuestion { key: string; text: string }
export interface PublicHealthQuestions { enabled: boolean; phone: string | null; services: Record<string, HealthQuestion[]> }
export interface HealthQuestionService { id: string; name: string; isActive: boolean; categoryName: string; healthQuestionKeys: string[]; healthQuestionCustom: string | null }

export const healthQuestionsApi = {
  getPublic: async (tenantSlug: string): Promise<PublicHealthQuestions> =>
    (await api.get('/health-questions/public', { params: { tenantSlug } })).data,
  getServices: async (): Promise<{ catalog: HealthQuestion[]; services: HealthQuestionService[] }> =>
    (await api.get('/health-questions/services')).data,
  setService: async (id: string, keys: string[], custom: string | null) =>
    (await api.put(`/health-questions/services/${id}`, { keys, custom })).data,
};
