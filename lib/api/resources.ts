// lib/api/resources.ts
// Räume/Liegen und Partnermassage — see Gentle.Book.API/Controllers/ResourcesController.cs.
import api from './client';

export interface ResourceItem { id: string; name: string; isActive: boolean }
export interface ResourceService { id: string; name: string; isActive: boolean; categoryName: string; resourceIds: string[]; requiredStaff: number }
export interface ResourceOverview { roomsAvailable: boolean; partnerAvailable: boolean; resources: ResourceItem[]; services: ResourceService[] }

export const resourcesApi = {
  get: async (): Promise<ResourceOverview> => (await api.get('/resources')).data,
  create: async (name: string): Promise<ResourceItem> => (await api.post('/resources', { name, isActive: true })).data,
  update: async (id: string, name: string, isActive: boolean): Promise<ResourceItem> => (await api.put(`/resources/${id}`, { name, isActive })).data,
  remove: async (id: string) => { await api.delete(`/resources/${id}`); },
  setService: async (serviceId: string, p: { resourceIds?: string[]; requiredStaff?: number }) => (await api.put(`/resources/services/${serviceId}`, p)).data,
};
