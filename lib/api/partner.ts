// lib/api/partner.ts
// API client for the partner portal (/partner). It has its own axios instance and token,
// separate from the studio login (access_token) and the SuperAdmin login (superadmin_token):
// the API only accepts partner tokens on /api/partner/* and nowhere else.
import axios from 'axios';

const API_BASE_URL = process.env.NEXT_PUBLIC_API_URL;
const TOKEN_KEY = 'partner_token';
const USER_KEY = 'partner_user';

export interface PartnerUser { id: string; name: string; email: string }
export interface PartnerMe extends PartnerUser {
  commissionPercent: number;
  /** Personal trial sign-up link on gentlebook.de; studios signing up through it are assigned automatically. */
  referralCode: string | null;
  referralUrl: string | null;
}

export type PartnerLeadStatus = 'Pending' | 'Approved' | 'Expired' | 'Rejected' | 'Converted';
export interface PartnerLead {
  id: string; studioName: string; city: string; industry: string | null; contactName: string | null;
  email: string | null; phone: string | null; note: string | null; status: PartnerLeadStatus;
  createdAt: string; protectedUntil: string | null; convertedAt: string | null;
  /** Only for rejected leads: the reason from GentleBook. */
  reviewNote: string | null;
}
export interface PartnerLeadInput {
  studioName: string; city: string; industry?: string; contactName?: string; email?: string; phone?: string; note?: string;
}

export const partnerSession = {
  getToken: () => (typeof window === 'undefined' ? null : window.localStorage.getItem(TOKEN_KEY)),
  getUser: (): PartnerUser | null => {
    if (typeof window === 'undefined') return null;
    try { return JSON.parse(window.localStorage.getItem(USER_KEY) ?? 'null'); } catch { return null; }
  },
  set: (token: string, user: PartnerUser) => {
    window.localStorage.setItem(TOKEN_KEY, token);
    window.localStorage.setItem(USER_KEY, JSON.stringify(user));
  },
  clear: () => {
    if (typeof window === 'undefined') return;
    window.localStorage.removeItem(TOKEN_KEY);
    window.localStorage.removeItem(USER_KEY);
  },
};

const client = axios.create({ baseURL: API_BASE_URL, headers: { 'Content-Type': 'application/json' } });

client.interceptors.request.use((config) => {
  const token = partnerSession.getToken();
  if (token) config.headers.Authorization = `Bearer ${token}`;
  return config;
});

client.interceptors.response.use(
  (r) => r,
  (error) => {
    if (typeof window !== 'undefined' && error.response?.status === 401) {
      const path = window.location.pathname;
      const isAuthPage = path.startsWith('/partner/login') || path.startsWith('/partner/passwort');
      if (!isAuthPage) {
        partnerSession.clear();
        window.location.href = '/partner/login';
      }
    }
    return Promise.reject(error);
  },
);

export function partnerErrorMessage(e: any, fallback: string) {
  return e?.response?.data?.message ?? fallback;
}

export interface PartnerProductTile {
  id: string;
  name: string;
  tagline: string | null;
  tileColor: string;
  commissionInfo: string | null;
  documentCount: number;
}

export interface PartnerDocument {
  id: string;
  title: string;
  fileName: string;
  contentType: string;
  sizeBytes: number;
  uploadedAt: string;
}

export interface PartnerProductDetail {
  id: string;
  name: string;
  tagline: string | null;
  tileColor: string;
  briefing: string | null;
  pricing: string | null;
  commissionInfo: string | null;
  websiteUrl: string | null;
  updatedAt: string;
  documents: PartnerDocument[];
}

export interface PartnerStatementMonth { month: string; count: number; revenue: number; commission: number }
export interface PartnerStatementPayout { id: string; paidAt: string; amount: number; note: string | null }
export interface PartnerStatement {
  months: PartnerStatementMonth[];
  totalRevenue: number;
  totalCommission: number;
  totalPaidOut: number;
  openBalance: number;
  payouts: PartnerStatementPayout[];
}

export interface PartnerStatementLine {
  source: 'auto' | 'manual';
  month: string;
  productName: string;
  customer: string;
  issueDate: string;
  plan: string;
  interval: string;
  revenue: number;
  commissionPercent: number;
  commission: number;
}

export interface PartnerCustomer {
  name: string;
  since: string | null;
  plan: string | null;
  status: string | null;
  interval: string | null;
}

export const partnerApi = {
  async login(email: string, password: string) {
    const { data } = await client.post('/partner/auth/login', { email, password });
    return data as { token: string; partner: PartnerUser };
  },
  async forgotPassword(email: string) {
    const { data } = await client.post('/partner/auth/forgot-password', { email });
    return data as { message: string };
  },
  async setPassword(token: string, password: string) {
    const { data } = await client.post('/partner/auth/set-password', { token, password });
    return data as { token: string; partner: PartnerUser };
  },
  async me() {
    const { data } = await client.get('/partner/me');
    return data as PartnerMe;
  },
  async products() {
    const { data } = await client.get('/partner/products');
    return data as PartnerProductTile[];
  },
  async product(id: string) {
    const { data } = await client.get(`/partner/products/${id}`);
    return data as PartnerProductDetail;
  },
  async downloadDocument(productId: string, doc: PartnerDocument) {
    const res = await client.get(`/partner/products/${productId}/documents/${doc.id}`, { responseType: 'blob' });
    const url = URL.createObjectURL(res.data as Blob);
    const a = document.createElement('a');
    a.href = url;
    a.download = doc.fileName;
    a.click();
    setTimeout(() => URL.revokeObjectURL(url), 1000);
  },
  async statement() {
    const { data } = await client.get('/partner/statement');
    return data as PartnerStatement;
  },
  async statementMonth(month: string) {
    const { data } = await client.get(`/partner/statement/${month}`);
    return data as PartnerStatementLine[];
  },
  async leads() {
    const { data } = await client.get('/partner/leads');
    return data as { protectionDays: number; industries: string[]; leads: PartnerLead[] };
  },
  async createLead(payload: PartnerLeadInput) {
    const { data } = await client.post('/partner/leads', payload);
    return data as PartnerLead;
  },
  async deleteLead(id: string) {
    await client.delete(`/partner/leads/${id}`);
  },
  async customers() {
    const { data } = await client.get('/partner/customers');
    return data as PartnerCustomer[];
  },
};

export const eur = (n: number) => n.toLocaleString('de-DE', { style: 'currency', currency: 'EUR' });
export const berlinDate = (s: string) =>
  new Date(s).toLocaleDateString('de-DE', { day: '2-digit', month: '2-digit', year: 'numeric', timeZone: 'Europe/Berlin' });
export function monthLabel(month: string) {
  const [y, m] = month.split('-').map(Number);
  return new Date(y, m - 1, 1).toLocaleDateString('de-DE', { month: 'long', year: 'numeric' });
}
export function fileSize(bytes: number) {
  if (bytes < 1024 * 1024) return `${Math.max(1, Math.round(bytes / 1024))} KB`;
  return `${(bytes / 1024 / 1024).toLocaleString('de-DE', { maximumFractionDigits: 1 })} MB`;
}
