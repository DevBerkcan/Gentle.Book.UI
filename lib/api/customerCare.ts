// lib/api/customerCare.ts
// Kundenakte, Einwilligung für Terminerinnerungen, "Kunden erinnern" —
// see Gentle.Book.API/Controllers/CustomerCareController.cs.
import api from './client';

export type ConsentState = 'Confirmed' | 'Pending' | 'OptedOut' | 'None';
export type RecallStatus = 'NoVisit' | 'Upcoming' | 'NotYet' | 'Due' | 'Reminded';

export interface CustomerVisit {
  id: string;
  bookingNumber: string;
  date: string;
  startTime: string;
  endTime: string;
  status: string;
  serviceName: string;
  employeeName: string | null;
  price: number;
  currency: string;
  customerNotes: string | null;
  adminNotes: string | null;
}

export interface CustomerRecord {
  customerId: string;
  completedVisits: number;
  /** "Kunden erinnern" is part of the plan (Pro/Agency/Trial). */
  remindersAvailable: boolean;
  marketing: {
    state: ConsentState;
    consentAt: string | null;
    source: string | null;
    requestedAt: string | null;
    optOutAt: string | null;
    lastRecallSentAt: string | null;
    hasEmail: boolean;
  };
  recall: { lastVisit: string | null; lastServiceName: string | null; intervalWeeks: number; dueOn: string | null; status: RecallStatus };
  visits: CustomerVisit[];
}

export interface RecallItem {
  customerId: string;
  name: string;
  email: string | null;
  phone: string | null;
  lastVisit: string | null;
  lastServiceName: string | null;
  intervalWeeks: number;
  dueOn: string | null;
  overdueDays: number;
  status: RecallStatus;
  consent: ConsentState;
  canEmail: boolean;
  lastRecallSentAt: string | null;
}

export interface RecallList {
  totalCount: number;
  page: number;
  pageSize: number;
  totalPages: number;
  summary: { due: number; dueWithConsent: number; reminded: number; upcoming: number; notYet: number };
  items: RecallItem[];
}

export interface RecallSettings {
  defaultWeeks: number;
  emailText: string | null;
  autoSend: boolean;
  autoSendMaxOverdueDays: number;
  /** AI writes subject + intro of each reminder. */
  aiPersonalize: boolean;
  /** Plan Pro/Agency and AI configured on the platform. */
  aiAvailable: boolean;
  services: { id: string; name: string; isActive: boolean; categoryName: string; intervalWeeks: number | null }[];
}

export interface RecallPreview {
  customerName: string;
  greeting: string;
  subject: string;
  intro: string;
  studioText: string | null;
  isAi: boolean;
}

export const customerCareApi = {
  getRecord: async (customerId: string): Promise<CustomerRecord> =>
    (await api.get(`/customer-care/customers/${customerId}/record`)).data,
  updateNote: async (customerId: string, bookingId: string, adminNotes: string | null) =>
    (await api.put(`/customer-care/customers/${customerId}/visits/${bookingId}/note`, { adminNotes })).data as { id: string; adminNotes: string | null },
  setConsent: async (customerId: string, given: boolean) =>
    (await api.put(`/customer-care/customers/${customerId}/marketing-consent`, { given })).data as { state: ConsentState; consentAt: string | null; source: string | null },

  getRecallList: async (params: { filter?: string; search?: string; onlyWithConsent?: boolean; page?: number; pageSize?: number }): Promise<RecallList> =>
    (await api.get('/customer-care/recall', { params })).data,
  sendRecall: async (customerIds: string[]) =>
    (await api.post('/customer-care/recall/send', { customerIds })).data as { queued: number; skippedNoConsent: number; skippedRecentlyReminded: number; notFound: number },
  getSettings: async (): Promise<RecallSettings> => (await api.get('/customer-care/recall/settings')).data,
  updateSettings: async (defaultWeeks: number, emailText: string | null, extras?: { autoSend?: boolean; aiPersonalize?: boolean }) =>
    (await api.put('/customer-care/recall/settings', { defaultWeeks, emailText, ...extras })).data as { defaultWeeks: number; emailText: string | null; autoSend: boolean; aiPersonalize: boolean },
  previewRecall: async (customerId?: string) =>
    (await api.post('/customer-care/recall/preview', { customerId: customerId ?? null })).data as RecallPreview,
  setServiceInterval: async (serviceId: string, weeks: number | null) =>
    (await api.put(`/customer-care/recall/services/${serviceId}`, { weeks })).data,
};

export const CONSENT_LABELS: Record<ConsentState, string> = {
  Confirmed: 'Einwilligung liegt vor',
  Pending: 'Bestätigung ausstehend',
  OptedOut: 'Abgemeldet',
  None: 'Keine Einwilligung',
};

export const RECALL_STATUS_LABELS: Record<RecallStatus, string> = {
  NoVisit: 'Noch kein Besuch',
  Upcoming: 'Nächster Termin gebucht',
  NotYet: 'Noch nicht fällig',
  Due: 'Fällig',
  Reminded: 'Erinnert',
};
