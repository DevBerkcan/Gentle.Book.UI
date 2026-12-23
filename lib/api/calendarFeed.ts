// lib/api/calendarFeed.ts
// Kalender-Abo — see Gentle.Book.API/Controllers/CalendarFeedController.cs.
import api from './client';

export interface CalendarFeedSettings {
  exists: boolean;
  /** Relative to the API base URL, e.g. "/calendar-feed/{token}.ics". */
  path: string | null;
  includeCustomerDetails: boolean;
  createdAt: string | null;
  lastAccessedAt: string | null;
  /** What the feed contains: own appointments, whole studio, or one location. */
  scope: 'own' | 'studio' | 'location';
}

export const calendarFeedApi = {
  get: async (): Promise<CalendarFeedSettings> => (await api.get('/admin/calendar-feed')).data,
  save: async (includeCustomerDetails: boolean, renew = false): Promise<CalendarFeedSettings> =>
    (await api.post('/admin/calendar-feed', { includeCustomerDetails, renew })).data,
  remove: async (): Promise<CalendarFeedSettings> => (await api.delete('/admin/calendar-feed')).data,
  /** Absolute https URL of the feed. */
  url: (path: string) => `${(api.defaults.baseURL ?? '').replace(/\/$/, '')}${path}`,
};
