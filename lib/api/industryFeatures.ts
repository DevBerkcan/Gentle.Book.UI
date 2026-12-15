// lib/api/industryFeatures.ts
// Branchenfunktionen of the logged-in studio (API Configuration/IndustryFeatures.cs). Only extras of
// the studio's own industry are returned; `available` = the plan includes it.
import api from './client';

export interface TenantIndustryFeature { key: string; label: string; available: boolean; active: boolean }

let cache: Promise<TenantIndustryFeature[]> | null = null;

export const industryFeaturesApi = {
  /** Cached for the page lifetime. Empty list on error (e.g. older API) → extras stay hidden. */
  get: (): Promise<TenantIndustryFeature[]> => {
    cache ??= api.get('/tenant/industry-features')
      .then((res) => (res.data?.features ?? []) as TenantIndustryFeature[])
      .catch(() => []);
    return cache;
  },
  isAvailable: async (key: string) => (await industryFeaturesApi.get()).some((f) => f.key === key && f.available),
};
