// lib/api/followUpRule.ts
// Auffüll-Regel (Nails) — see Gentle.Book.API/Controllers/FollowUpRuleController.cs.
import api from './client';

export interface FollowUpService { id: string; name: string; isActive: boolean; categoryName: string; followUpMaxDays: number | null; followUpOfServiceIds: string[] }

export const followUpRuleApi = {
  getServices: async (): Promise<FollowUpService[]> => (await api.get('/follow-up-rule/services')).data,
  setService: async (id: string, maxDays: number | null, predecessorIds: string[]) =>
    (await api.put(`/follow-up-rule/services/${id}`, { maxDays, predecessorIds })).data,
};
