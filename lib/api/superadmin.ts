// lib/api/superadmin.ts
// API calls for the Super Admin panel.
import api from './client';

export interface TenantListItem {
  id: string;
  name: string;
  slug: string;
  industryType: string;
  isActive: boolean;
  source?: 'Manual' | 'Website';
  createdAt: string;
  companyName: string;
  logoUrl?: string;
  primaryColor?: string;
  employeeCount?: number;
  bookingCount?: number;
  subscription?: {
    plan: string;
    status: string;
    trialEndsAt: string;
    trialDaysRemaining: number;
    isInTrial: boolean;
    isAccessAllowed: boolean;
    currentPeriodEnd?: string | null;
    pastDueSince?: string | null;
  };
}

export interface WebsiteTrialItem {
  id: string;
  name: string;
  slug: string;
  industryType: string;
  createdAt: string;
  status: string;
  plan: string;
  trialEndsAt?: string | null;
  contactName: string;
  contactEmail?: string | null;
  lastLoginAt?: string | null;
}

export interface WebsiteTrials {
  total: number;
  newThisWeek: number;
  waiting: number;
  inTrial: number;
  paying: number;
  ended: number;
  items: WebsiteTrialItem[];
}

export interface CreateTenantPayload {
  name: string;
  slug: string;
  industryType: string;
  currency?: string;
  timeZone?: string;
  adminEmail?: string;
  adminFirstName?: string;
  adminLastName?: string;
  sendWelcomeEmail?: boolean;
  plan?: string;
  personalNote?: string;
}

export interface UpdateTenantSettingsPayload {
  companyName?: string;
  primaryColor?: string;
  secondaryColor?: string;
  accentColor?: string;
  tagline?: string;
  phone?: string;
  email?: string;
  website?: string;
  address?: string;
  welcomeMessage?: string;
  cancellationPolicy?: string;
  defaultCurrency?: string;
  timeZone?: string;
  bookingIntervalMinutes?: number;
  maxAdvanceBookingDays?: number;
}

export interface IndustryFeatureInfo {
  key: string;
  label: string;
  description: string;
  industries: string[];
  appliesToIndustry: boolean;
  planAllowed: boolean;
  planLabel: string;
  hasSwitch: boolean;
  switchedOn: boolean | null;
  active: boolean;
}

export interface TenantIndustryFeatures {
  industry: string;
  plan: string;
  features: IndustryFeatureInfo[];
}

export interface TenantNisvStatus {
  available: boolean;
  unavailableReason: string | null;
  switchedOn: boolean;
  enabled: boolean;
  enabledAt: string | null;
}

export interface SalesPartnerStudio {
  tenantId: string;
  name: string;
  slug: string;
  salesPartnerAssignedAt: string | null;
  plan: string | null;
  status: string | null;
  interval: string | null;
}

export interface SalesLead {
  id: string; salesPartnerId: string; salesPartnerName: string | null;
  studioName: string; city: string; industry: string | null; contactName: string | null;
  email: string | null; phone: string | null; note: string | null;
  status: 'Pending' | 'Approved' | 'Expired' | 'Rejected' | 'Converted';
  createdAt: string; reviewedAt: string | null; reviewNote: string | null; protectedUntil: string | null;
  tenantId: string | null; tenantName: string | null; convertedAt: string | null;
  /** Only for leads waiting for review: other partners' leads or existing studios that match. */
  conflicts: string[];
}

export interface SalesPartner {
  id: string;
  name: string;
  email: string | null;
  commissionPercent: number;
  isActive: boolean;
  notes: string | null;
  createdAt: string;
  hasPortalAccess?: boolean;
  invitedAt?: string | null;
  lastLoginAt?: string | null;
  referralCode?: string | null;
  referralUrl?: string | null;
  productIds?: string[];
  studios?: SalesPartnerStudio[];
}

export interface SalesPartnerInput {
  name: string;
  email?: string | null;
  commissionPercent?: number | null;
  notes?: string | null;
  isActive?: boolean | null;
}

export interface TenantSalesPartner {
  tenantId: string;
  salesPartnerId: string | null;
  salesPartnerName: string | null;
  salesPartnerAssignedAt: string | null;
}

export interface SalesCommissionLine {
  source: 'auto' | 'manual';
  entryId: string | null;
  month: string;
  productName: string;
  salesPartnerId: string;
  salesPartnerName: string;
  tenantId: string | null;
  studioName: string;
  tenantSlug: string;
  invoiceNumber: string;
  issueDate: string;
  planName: string;
  interval: string;
  invoiceAmount: number;
  commissionPercent: number;
  commission: number;
}

export interface SalesCommissionPartnerTotal {
  salesPartnerId: string;
  name: string;
  email: string | null;
  isActive: boolean;
  commissionPercent: number;
  assignedStudios: number;
  paymentCount: number;
  invoiceAmount: number;
  commission: number;
}

export interface SalesCommissionReport {
  year: number;
  month: number;
  partners: SalesCommissionPartnerTotal[];
  lines: SalesCommissionLine[];
  totalInvoiceAmount: number;
  totalCommission: number;
}

export interface PartnerProductListItem {
  id: string;
  name: string;
  tagline: string | null;
  tileColor: string;
  commissionInfo: string | null;
  isGentleBook: boolean;
  isPublished: boolean;
  sortOrder: number;
  updatedAt: string;
  documentCount: number;
  partnerCount: number;
}

export interface PartnerProductDocumentItem {
  id: string;
  title: string;
  fileName: string;
  contentType: string;
  sizeBytes: number;
  uploadedAt: string;
}

export interface PartnerProductDetail extends Omit<PartnerProductListItem, 'documentCount' | 'partnerCount'> {
  briefing: string | null;
  pricing: string | null;
  websiteUrl: string | null;
  documents: PartnerProductDocumentItem[];
  partnerIds: string[];
}

export interface PartnerProductInput {
  name: string;
  tagline?: string | null;
  tileColor?: string | null;
  briefing?: string | null;
  pricing?: string | null;
  commissionInfo?: string | null;
  websiteUrl?: string | null;
  isGentleBook?: boolean;
  isPublished?: boolean;
  sortOrder?: number | null;
}

export interface PartnerStatementSummary {
  months: { month: string; count: number; revenue: number; commission: number }[];
  totalRevenue: number;
  totalCommission: number;
  totalPaidOut: number;
  openBalance: number;
  payouts: { id: string; paidAt: string; amount: number; note: string | null }[];
}

export const superAdminApi = {
  // ── Tenants ──────────────────────────────────────────────────
  async getTenants(page = 1, pageSize = 20) {
    const { data } = await api.get('/superadmin/tenants', { params: { page, pageSize } });
    return data as { items: TenantListItem[]; totalCount: number; page: number; pageSize: number };
  },

  /** Trials started via the form on gentlebook.de. */
  async getWebsiteTrials(limit = 100) {
    const { data } = await api.get('/superadmin/website-trials', { params: { limit } });
    return data as WebsiteTrials;
  },

  async getTenant(id: string) {
    const { data } = await api.get(`/superadmin/tenants/${id}`);
    return data;
  },

  async createTenant(payload: CreateTenantPayload) {
    const { data } = await api.post('/superadmin/tenants', payload);
    return data as { id: string; name: string; slug: string; status: string; activationExpiresAt: string };
  },

  async updateTenant(id: string, payload: { name?: string; industryType?: string }) {
    await api.put(`/superadmin/tenants/${id}`, payload);
  },

  async activateTenant(id: string) {
    await api.patch(`/superadmin/tenants/${id}/activate`);
  },

  async deactivateTenant(id: string) {
    await api.patch(`/superadmin/tenants/${id}/deactivate`);
  },

  async deleteTenant(id: string) {
    await api.delete(`/superadmin/tenants/${id}`);
  },

  // ── Settings / Branding ──────────────────────────────────────
  async updateSettings(id: string, payload: UpdateTenantSettingsPayload) {
    await api.put(`/superadmin/tenants/${id}/settings`, payload);
  },

  async uploadLogo(id: string, file: File) {
    const form = new FormData();
    form.append('logo', file);
    const { data } = await api.post(`/superadmin/tenants/${id}/logo`, form, {
      headers: { 'Content-Type': 'multipart/form-data' },
    });
    return data as { logoUrl: string };
  },

  // ── Users ────────────────────────────────────────────────────
  async createUser(tenantId: string, payload: {
    email: string; firstName: string; lastName: string;
  }) {
    const { data } = await api.post(`/superadmin/tenants/${tenantId}/users`, payload);
    return data;
  },

  // ── Trial & Plan ─────────────────────────────────────────────
  async extendTrial(tenantId: string, days: number) {
    const { data } = await api.post(`/superadmin/tenants/${tenantId}/trial/extend`, { days });
    return data as { trialEndsAt: string; trialDaysRemaining: number };
  },

  async activatePreparedTrial(tenantId: string) {
    const { data } = await api.post(`/superadmin/tenants/${tenantId}/trial/activate`);
    return data as { status: string; trialStartedAt: string; trialEndsAt: string; activatedByUserId?: string; sentTo: string };
  },

  async changePlan(tenantId: string, plan: string, options?: {
    interval?: string;
    negotiatedMonthlyPrice?: number;
    negotiatedAnnualPrice?: number;
  }) {
    const { data } = await api.patch(`/superadmin/tenants/${tenantId}/plan`, {
      plan,
      interval: options?.interval,
      negotiatedMonthlyPrice: options?.negotiatedMonthlyPrice,
      negotiatedAnnualPrice: options?.negotiatedAnnualPrice,
    });
    return data as { plan: string; status: string; displayName: string; maxEmployees: number; maxServices: number };
  },

  // ── Branchenfunktionen (API Configuration/IndustryFeatures.cs) ──
  async getIndustryFeatures(tenantId: string) {
    const { data } = await api.get(`/superadmin/tenants/${tenantId}/industry-features`);
    return data as TenantIndustryFeatures;
  },

  async setIndustryFeature(tenantId: string, key: string, enabled: boolean) {
    const { data } = await api.put(`/superadmin/tenants/${tenantId}/industry-features/${key}`, { enabled });
    return data as TenantIndustryFeatures;
  },

  // ── NiSV-Modul (Beauty, Pro/Agency/Trial) ──
  async getTenantNisv(tenantId: string) {
    const { data } = await api.get(`/superadmin/tenants/${tenantId}/nisv`);
    return data as TenantNisvStatus;
  },

  async setTenantNisv(tenantId: string, enabled: boolean) {
    const { data } = await api.put(`/superadmin/tenants/${tenantId}/nisv`, { enabled });
    return data as TenantNisvStatus;
  },

  // Support: turns off a studio admin's two-factor sign-in (phone and recovery codes lost).
  async resetUserTwoFactor(tenantId: string, userId: string) {
    const { data } = await api.post(`/superadmin/tenants/${tenantId}/users/${userId}/reset-2fa`);
    return data as { reset: boolean; message: string };
  },

  async resendWelcomeEmail(tenantId: string) {
    const { data } = await api.post(`/superadmin/tenants/${tenantId}/resend-welcome`);
    return data as { sent: boolean; sentTo: string };
  },

  // ── Revenue (realized, from Mollie-collected invoices) + churn/conversion ──
  async getRevenue(granularity: 'week' | 'month' = 'month', periods = 12) {
    const { data } = await api.get('/superadmin/revenue', { params: { granularity, periods } });
    return data as { granularity: 'week' | 'month'; periods: number; buckets: RevenueBucket[] };
  },

  // ── Stats ────────────────────────────────────────────────────
  async getStats() {
    const { data } = await api.get('/superadmin/stats');
    return data as {
      totalTenants: number;
      activeTenants: number;
      trialTenants: number;
      activeSubscriptions: number;
      expiredTenants: number;
      totalBookings: number;
      mrr: number;
      planDistribution: { plan: string; count: number; monthlyPrice: number }[];
    };
  },

  // ── Systemfehler (unbehandelte API-Fehler seit dem letzten App-Start) ──
  async getSystemErrors() {
    const { data } = await api.get('/superadmin/system/errors');
    return data as SystemErrorsResponse;
  },

  async getReadiness() {
    const { data } = await api.get('/superadmin/system/readiness');
    return data as ReadinessResponse;
  },

  // Sends one probe to the CRM (stores nothing there): is it reachable and is the key accepted?
  async testCrmConnection() {
    const { data } = await api.post('/superadmin/system/crm-test');
    return data as CrmConnectionTestResponse;
  },

  // ── Email Logs ───────────────────────────────────────────────
  async getEmailLogs(params?: { tenantId?: string; status?: string; emailType?: string; page?: number; pageSize?: number }) {
    const { data } = await api.get('/superadmin/email-logs', { params });
    return data as {
      items: EmailLogItem[];
      totalCount: number;
      page: number;
      pageSize: number;
      sentCount: number;
      failedCount: number;
    };
  },

  // ── Tenant Stats ─────────────────────────────────────────────
  async getTenantStats(id: string) {
    const { data } = await api.get(`/superadmin/tenants/${id}/stats`);
    return data as TenantStats;
  },

  // ── Tenant Billing (live Mollie status) ───────────────────────
  async getTenantBilling(id: string) {
    const { data } = await api.get(`/superadmin/tenants/${id}/billing`);
    return data as TenantBillingStatus;
  },

  // ── Eigene Domain ────────────────────────────────────────────
  async getTenantDomain(id: string) {
    const { data } = await api.get(`/superadmin/tenants/${id}/domain`);
    return data as { domain: string | null; status: string; requestedAt: string | null };
  },

  async setTenantDomainStatus(id: string, status: 'PendingVerification' | 'Verified' | 'Failed') {
    const { data } = await api.post(`/superadmin/tenants/${id}/domain/status`, { status });
    return data as { domain: string | null; status: string };
  },

  // ── Preisrechner-Link (Professional + Agency) ────────────────
  async getTenantPriceCalculator(id: string) {
    const { data } = await api.get(`/superadmin/tenants/${id}/price-calculator`);
    return data as PriceCalculatorInfo;
  },

  async setTenantPriceCalculator(id: string, url: string | null) {
    const { data } = await api.put(`/superadmin/tenants/${id}/price-calculator`, { url });
    return data as PriceCalculatorInfo;
  },

  // ── Impersonate ──────────────────────────────────────────────
  // Reason is required by the backend — written into the audit log the tenant itself can
  // later see (AdminController.GetSupportAccessLog), per the "nur auf Anlass, protokolliert"
  // support-access rule in the AVV.
  async impersonate(tenantId: string, reason: string): Promise<{
    access_token: string;
    tenant_slug: string;
    tenant_name: string;
    user_email: string;
    user_id: string;
  }> {
    const { data } = await api.post(`/superadmin/tenants/${tenantId}/impersonate`, { reason });
    return data;
  },

  // ── Activity Feed ────────────────────────────────────────────
  async getActivity(limit = 30) {
    const { data } = await api.get('/superadmin/activity', { params: { limit } });
    return data as ActivityItem[];
  },

  // ── Platform Overview (charts + health) ──────────────────────
  async getOverview() {
    const { data } = await api.get('/superadmin/overview');
    return data as OverviewData;
  },

  // ── AI usage/cost (last 30 days, per tenant) ──────────────────
  async getAiUsage() {
    const { data } = await api.get('/superadmin/ai-usage');
    return data as {
      since: string;
      totalCostLast30Days: number;
      tenants: {
        tenantId: string;
        tenantName: string;
        totalCost: number;
        totalCalls: number;
        inputTokens: number;
        outputTokens: number;
      }[];
    };
  },

  // ── Platform-wide Agency AI cost overview ──────────────────────
  async getAgencyAiOverview() {
    const { data } = await api.get('/superadmin/agency-ai-overview');
    return data as AgencyAiOverview;
  },

  // ── Per-tenant AI usage/budget ────────────────────────────────
  async getTenantAiUsage(id: string) {
    const { data } = await api.get(`/superadmin/tenants/${id}/ai-usage`);
    return data as TenantAiUsageDetail;
  },

  async setTenantAiBudget(id: string, monthlyBudgetUsd: number | null) {
    const { data } = await api.patch(`/superadmin/tenants/${id}/ai-budget`, { monthlyBudgetUsd });
    return data as { tenantId: string; monthlyBudgetUsd: number | null };
  },

  // ── AI budget top-up packages (sold + invoiced after a hard-cap alert) ─
  async purchaseAiBudgetPackage(id: string, additionalBudgetUsd: number, priceEur: number, packageLabel: string) {
    const { data } = await api.post(`/superadmin/tenants/${id}/ai-budget/purchase-package`, {
      additionalBudgetUsd, priceEur, packageLabel,
    });
    return data as { tenantId: string; monthlyBudgetUsd: number; message: string };
  },

  // ── AI budget increase requests ("customer wants more capacity") ─
  async getAiBudgetRequests(status: string = 'Pending') {
    const { data } = await api.get('/superadmin/ai-budget-requests', { params: { status } });
    return data as { items: AiBudgetRequestItem[]; pendingCount: number };
  },

  async approveAiBudgetRequest(id: string, approvedBudgetUsd?: number) {
    const { data } = await api.post(`/superadmin/ai-budget-requests/${id}/approve`, { approvedBudgetUsd });
    return data as { tenantId: string; monthlyBudgetUsd: number };
  },

  async declineAiBudgetRequest(id: string) {
    const { data } = await api.post(`/superadmin/ai-budget-requests/${id}/decline`);
    return data as { message: string };
  },

  // ── Subscription Requests ────────────────────────────────────
  async getSubscriptionRequests(status?: string) {
    const { data } = await api.get('/superadmin/subscription-requests', { params: status ? { status } : {} });
    return data as { data: SubscriptionRequestItem[]; pendingCount: number };
  },

  async activateSubscriptionRequest(id: string, options?: {
    confirmOverrideMollie?: boolean;
    negotiatedMonthlyPrice?: number;
    negotiatedAnnualPrice?: number;
  }) {
    const { data } = await api.post(`/superadmin/subscription-requests/${id}/activate`, {
      confirmOverrideMollie: options?.confirmOverrideMollie ?? false,
      negotiatedMonthlyPrice: options?.negotiatedMonthlyPrice,
      negotiatedAnnualPrice: options?.negotiatedAnnualPrice,
    });
    return data as { message: string };
  },

  async sendAgencyOffer(id: string, monthlyPrice: number, annualPrice: number, validForDays = 14, note?: string) {
    const { data } = await api.post(`/superadmin/subscription-requests/${id}/offer`, {
      monthlyPrice, annualPrice, validForDays, note,
    });
    return data as { message: string };
  },

  async declineSubscriptionRequest(id: string) {
    const { data } = await api.post(`/superadmin/subscription-requests/${id}/decline`);
    return data as { message: string };
  },

  // ── Plan Pricing ─────────────────────────────────────────────
  async getPlanPricing() {
    const { data } = await api.get('/superadmin/plan-pricing');
    return data as PlanPriceItem[];
  },

  async updatePlanPricing(plan: string, monthlyPrice: number, annualPrice: number) {
    const { data } = await api.put(`/superadmin/plan-pricing/${plan}`, { monthlyPrice, annualPrice });
    return data as { plan: string; monthlyPrice: number; annualPrice: number };
  },

  // ── Audit Log ────────────────────────────────────────────────
  async getAuditLog(params?: { page?: number; pageSize?: number; tenantId?: string; action?: string }) {
    const { data } = await api.get('/superadmin/audit-log', { params });
    return data as { items: AuditLogItem[]; totalCount: number; page: number; pageSize: number };
  },

  // ── Legal Documents (immutable archive, gates real Mollie checkout) ─
  async getLegalDocuments() {
    const { data } = await api.get('/superadmin/legal-documents');
    return data as LegalDocumentItem[];
  },

  async createLegalDocument(dto: { type: string; version: string; language?: string; fullText: string }) {
    const { data } = await api.post('/superadmin/legal-documents', dto);
    return data as LegalDocumentItem;
  },

  // ── GDPR data-subject requests (Art. 15/17) ─────────────────
  async getDataRequests(status: string = 'Pending') {
    const { data } = await api.get('/superadmin/data-requests', { params: { status } });
    return data as SuperAdminDataRequestItem[];
  },

  async approveDataRequest(id: string) {
    const { data } = await api.post(`/superadmin/data-requests/${id}/approve`, {});
    return data as { message: string };
  },

  async rejectDataRequest(id: string, reason: string) {
    const { data } = await api.post(`/superadmin/data-requests/${id}/reject`, { reason });
    return data as { message: string };
  },

  // ── At-risk subscriptions (cancelling / dunning) ────────────
  async getAtRiskSubscriptions() {
    const { data } = await api.get('/superadmin/at-risk-subscriptions');
    return data as {
      cancelling: AtRiskCancellingItem[];
      dunning: AtRiskDunningItem[];
      aiCostRisk: AtRiskAiCostItem[];
      totalAtRisk: number;
    };
  },

  // ── Invoices ─────────────────────────────────────────────────
  async getInvoices(params?: { tenantId?: string; page?: number; pageSize?: number }) {
    const { data } = await api.get('/superadmin/invoices', { params });
    return data as {
      items: InvoiceItem[];
      totalCount: number;
      page: number;
      pageSize: number;
      totalAmount: number;
    };
  },

  invoicePdfUrl(id: string) {
    return `${process.env.NEXT_PUBLIC_API_URL}/superadmin/invoices/${id}/pdf`;
  },

  async resendInvoice(id: string) {
    const { data } = await api.post(`/superadmin/invoices/${id}/resend`);
    return data as { message: string };
  },

  // ── Leads der Vertriebspartner ───────────────────────────────
  async getSalesLeads(status?: string) {
    const { data } = await api.get('/superadmin/sales-leads', { params: status ? { status } : {} });
    return data as { protectionDays: number; leads: SalesLead[] };
  },
  async getPendingSalesLeadCount() {
    const { data } = await api.get('/superadmin/sales-leads/pending-count');
    return (data as { count: number }).count;
  },
  async approveSalesLead(id: string, force = false) {
    const { data } = await api.post(`/superadmin/sales-leads/${id}/approve`, { force });
    return data as { id: string; status: string; protectedUntil: string };
  },
  async rejectSalesLead(id: string, note: string) {
    const { data } = await api.post(`/superadmin/sales-leads/${id}/reject`, { note });
    return data as { id: string; status: string };
  },
  async convertSalesLead(id: string, tenantId: string) {
    const { data } = await api.post(`/superadmin/sales-leads/${id}/convert`, { tenantId });
    return data as { id: string; status: string };
  },
  async searchTenantsForLead(q: string) {
    const { data } = await api.get('/superadmin/sales-leads/tenant-search', { params: { q } });
    return data as { id: string; name: string; slug: string; salesPartnerName: string | null; plan: string | null }[];
  },

  // ── Vertriebspartner & Provision ─────────────────────────────
  async getSalesPartners() {
    const { data } = await api.get('/superadmin/sales-partners');
    return data as SalesPartner[];
  },

  async createSalesPartner(payload: SalesPartnerInput) {
    const { data } = await api.post('/superadmin/sales-partners', payload);
    return data as SalesPartner;
  },

  async updateSalesPartner(id: string, payload: SalesPartnerInput) {
    const { data } = await api.put(`/superadmin/sales-partners/${id}`, payload);
    return data as SalesPartner;
  },

  async getTenantSalesPartner(tenantId: string) {
    const { data } = await api.get(`/superadmin/tenants/${tenantId}/sales-partner`);
    return data as TenantSalesPartner;
  },

  async setTenantSalesPartner(tenantId: string, salesPartnerId: string | null, assignedFrom?: string | null) {
    const { data } = await api.patch(`/superadmin/tenants/${tenantId}/sales-partner`, { salesPartnerId, assignedFrom: assignedFrom || null });
    return data as TenantSalesPartner;
  },

  async getSalesCommissions(month: string, salesPartnerId?: string) {
    const { data } = await api.get('/superadmin/sales-commissions', { params: { month, salesPartnerId } });
    return data as SalesCommissionReport;
  },

  // ── Partnerportal ────────────────────────────────────────────
  async getPartnerProducts() {
    const { data } = await api.get('/superadmin/partner-products');
    return data as PartnerProductListItem[];
  },

  async getPartnerProduct(id: string) {
    const { data } = await api.get(`/superadmin/partner-products/${id}`);
    return data as PartnerProductDetail;
  },

  async createPartnerProduct(payload: PartnerProductInput) {
    const { data } = await api.post('/superadmin/partner-products', payload);
    return data as { id: string };
  },

  async updatePartnerProduct(id: string, payload: PartnerProductInput) {
    const { data } = await api.put(`/superadmin/partner-products/${id}`, payload);
    return data as { id: string };
  },

  async deletePartnerProduct(id: string) {
    await api.delete(`/superadmin/partner-products/${id}`);
  },

  async uploadPartnerProductDocument(productId: string, file: File, title?: string) {
    const form = new FormData();
    form.append('file', file);
    if (title) form.append('title', title);
    const { data } = await api.post(`/superadmin/partner-products/${productId}/documents`, form);
    return data as PartnerProductDocumentItem;
  },

  async downloadPartnerProductDocument(productId: string, doc: PartnerProductDocumentItem) {
    const res = await api.get(`/superadmin/partner-products/${productId}/documents/${doc.id}`, { responseType: 'blob' });
    const url = URL.createObjectURL(res.data as Blob);
    const a = document.createElement('a');
    a.href = url;
    a.download = doc.fileName;
    a.click();
    setTimeout(() => URL.revokeObjectURL(url), 1000);
  },

  async deletePartnerProductDocument(productId: string, documentId: string) {
    await api.delete(`/superadmin/partner-products/${productId}/documents/${documentId}`);
  },

  async setSalesPartnerProducts(partnerId: string, productIds: string[]) {
    const { data } = await api.put(`/superadmin/sales-partners/${partnerId}/products`, { productIds });
    return data as { productIds: string[] };
  },

  async inviteSalesPartner(partnerId: string) {
    const { data } = await api.post(`/superadmin/sales-partners/${partnerId}/invite`);
    return data as { message: string; invitedAt: string };
  },

  async renewSalesPartnerReferralCode(partnerId: string) {
    const { data } = await api.post(`/superadmin/sales-partners/${partnerId}/referral-code`);
    return data as { referralCode: string; referralUrl: string };
  },

  async getSalesPartnerStatement(partnerId: string) {
    const { data } = await api.get(`/superadmin/sales-partners/${partnerId}/statement`);
    return data as PartnerStatementSummary;
  },

  async getSalesPartnerStatementMonth(partnerId: string, month: string) {
    const { data } = await api.get(`/superadmin/sales-partners/${partnerId}/statement/${month}`);
    return data as SalesCommissionLine[];
  },

  async addSalesCommissionEntry(partnerId: string, payload: { month: string; productId: string | null; customerName: string; description?: string | null; revenue: number; commission?: number | null }) {
    const { data } = await api.post(`/superadmin/sales-partners/${partnerId}/entries`, payload);
    return data as { id: string; commission: number };
  },

  async deleteSalesCommissionEntry(partnerId: string, entryId: string) {
    await api.delete(`/superadmin/sales-partners/${partnerId}/entries/${entryId}`);
  },

  async addSalesCommissionPayout(partnerId: string, payload: { amount: number; paidAt?: string | null; note?: string | null }) {
    const { data } = await api.post(`/superadmin/sales-partners/${partnerId}/payouts`, payload);
    return data as { id: string };
  },

  async deleteSalesCommissionPayout(partnerId: string, payoutId: string) {
    await api.delete(`/superadmin/sales-partners/${partnerId}/payouts/${payoutId}`);
  },

  async downloadSalesCommissionsCsv(month: string) {
    const res = await api.get('/superadmin/sales-commissions', { params: { month, format: 'csv' }, responseType: 'blob' });
    return res.data as Blob;
  },
};

// ── Extra Types ───────────────────────────────────────────────────────────────

export interface SubscriptionRequestItem {
  id: string;
  requestedPlan: string;
  contactEmail: string;
  status: string;
  note?: string;
  interval?: 'Monthly' | 'Yearly';
  offeredMonthlyPrice?: number;
  offeredAnnualPrice?: number;
  offeredAt?: string;
  offerExpiresAt?: string;
  acceptedInterval?: 'Monthly' | 'Yearly';
  acceptedPrice?: number;
  acceptedAt?: string;
  acceptedByEmail?: string;
  createdAt: string;
  processedAt?: string;
  tenantId: string;
  tenantName: string;
  tenantSlug: string;
}

export interface AuditLogItem {
  id: string;
  tenantId?: string;
  actorType: string;
  actorName?: string;
  action: string;
  entityType?: string;
  entityId?: string;
  details?: string;
  ipAddress?: string;
  createdAt: string;
}

export interface LegalDocumentItem {
  id: string;
  type: string;
  version: string;
  language: string;
  sha256Hash: string;
  releasedAt: string;
  releasedByUserId: string;
  textLength: number;
}

export interface SuperAdminDataRequestItem {
  id: string;
  tenantId: string;
  tenantName: string | null;
  tenantSlug: string | null;
  type: 'Export' | 'Deletion';
  status: 'Pending' | 'Completed' | 'Rejected';
  requestedAt: string;
  processedAt: string | null;
  notes: string | null;
}

export interface AtRiskCancellingItem {
  tenantId: string;
  companyName: string;
  tenantSlug: string;
  plan: string;
  cancelRequestedAt: string;
  cancelReason?: string;
  currentPeriodEnd?: string;
}

export interface AtRiskDunningItem {
  tenantId: string;
  companyName: string;
  tenantSlug: string;
  plan: string;
  pastDueSince: string;
  failedPaymentCount: number;
  dunningWarningEmailSent: boolean;
  daysUntilAutoCancel: number;
}

export interface AtRiskAiCostItem {
  tenantId: string;
  companyName: string;
  tenantSlug: string;
  currentPeriodCostUsd: number;
  monthlyBudgetUsd: number;
  percentUsed: number;
  isHardCapped: boolean;
}

export interface AiBudgetRequestItem {
  id: string;
  tenantId: string;
  companyName: string;
  tenantSlug: string;
  status: string;
  createdOn: string;
  confirmedOn?: string;
  requestedBudgetUsd: number | null;
  note: string | null;
  currentBudgetUsd: number;
}

export interface AgencyAiOverviewTenant {
  tenantId: string;
  companyName: string;
  tenantSlug: string;
  negotiatedMonthlyPriceEur: number | null;
  currentPeriodCostUsd: number;
  monthlyBudgetUsd: number;
  percentUsed: number;
}

export interface AgencyAiOverview {
  agencyTenantCount: number;
  totalSpendThisMonth: number;
  worstCaseIfAllCapped: number;
  trend: { year: number; month: number; label: string; cost: number }[];
  tenants: AgencyAiOverviewTenant[];
}

export interface TenantAiUsageDetail {
  tenantId: string;
  monthToDate: { cost: number; requests: number; inputTokens: number; outputTokens: number };
  budget: {
    monthlyBudgetUsd: number;
    isCustomOverride: boolean;
    /** Regular monthly budget without this month's package top-up. */
    baseMonthlyBudgetUsd?: number;
    /** Package top-up for the current month only; cleared on the 1st. */
    periodTopUpUsd?: number;
    currentPeriodCostUsd: number;
    percentUsed: number;
    isHardCapped: boolean;
  };
  pendingBudgetRequest: {
    id: string;
    createdOn: string;
    requested: { requestedBudgetUsd: number | null; note: string | null };
  } | null;
  last6Months: { year: number; month: number; label: string; cost: number; requests: number }[];
}

export interface PlanPriceItem {
  plan: string;
  displayName: string;
  monthlyPrice: number;
  annualPrice: number;
  maxEmployees: number;
  maxServices: number;
}

export interface RevenueBucket {
  periodStart: string;
  periodEnd: string;
  label: string;
  realizedRevenue: number;
  invoiceCount: number;
  churnedTenants: number;
  activeTenantsAtStart: number;
  churnRatePercent: number | null;
  trialsEnded: number;
  converted: number;
  conversionRatePercent: number | null;
}

export interface MollieRecentPayment {
  id: string;
  status: string; // open, pending, paid, failed, canceled, expired
  amount: number;
  currency: string;
  description?: string;
  createdAt: string;
}

export interface TenantBillingStatus {
  available: boolean;
  error?: string | null;
  subscriptionStatus?: string | null;
  nextPaymentDate?: string | null;
  mandateStatus?: string | null;
  consumerName?: string | null;
  consumerAccountMasked?: string | null;
  recentPayments: MollieRecentPayment[];
}

export interface InvoiceItem {
  id: string;
  tenantId: string;
  companyName: string;
  tenantSlug: string;
  invoiceNumber: string;
  issueDate: string;
  periodStart: string;
  periodEnd: string;
  planName: string;
  amount: number;
  currency: string;
  molliePaymentId: string;
  emailSent: boolean;
  emailSentAt?: string;
}

export interface EmailLogItem {
  id: string;
  tenantId: string;
  companyName: string;
  tenantSlug: string;
  recipientEmail: string;
  subject: string;
  emailType: string;
  status: string;
  sentAt?: string;
  errorMessage?: string;
  createdAt: string;
}

export interface TenantStats {
  monthlyStats: { year: number; month: number; label: string; bookings: number; revenue: number }[];
  totalBookings: number;
  totalRevenue: number;
  totalCustomers: number;
  totalEmployees: number;
  confirmedCount: number;
  cancelledCount: number;
  completedCount: number;
}

export interface ActivityItem {
  type: string;
  icon: string;
  title: string;
  detail: string;
  tenantId?: string;
  timestamp: string;
}

export interface OverviewData {
  monthlyData: Array<{
    year: number; month: number; label: string;
    bookings: number; confirmed: number; cancelled: number; newTenants: number;
  }>;
  emailStats: { sent: number; failed: number; pending: number };
  topTenants: Array<{ tenantId: string; companyName: string; slug: string; bookingCount: number }>;
}

// ── SuperAdmin Login (uses separate secret) ───────────────────
export async function superAdminLogin(email: string, password: string) {
  const apiUrl = process.env.NEXT_PUBLIC_API_URL;
  if (!apiUrl) throw new Error('NEXT_PUBLIC_API_URL is not configured');

  const res = await fetch(`${apiUrl}/auth/superadmin/login`, {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify({ email, password }),
  });

  if (!res.ok) {
    const err = await res.json().catch(() => ({}));
    throw new Error(err.message ?? 'Login failed');
  }

  return res.json() as Promise<SuperAdminLoginResult>;
}

export interface SuperAdminSessionUser {
  id: string; email: string; firstName: string; lastName: string; role: string; twoFactorEnabled?: boolean;
}

/** Either the session (no two-factor) or the challenge for the code step. */
export type SuperAdminLoginResult =
  | { token: string; user: SuperAdminSessionUser; usedRecoveryCode?: boolean; recoveryCodesLeft?: number | null; twoFactorRequired?: undefined }
  | { twoFactorRequired: true; challengeToken: string; token?: undefined };

// Second login step: code from the authenticator app or a recovery code.
export async function superAdminLoginTwoFactor(challengeToken: string, code: string) {
  const apiUrl = process.env.NEXT_PUBLIC_API_URL;
  if (!apiUrl) throw new Error('NEXT_PUBLIC_API_URL is not configured');

  const res = await fetch(`${apiUrl}/auth/superadmin/login/2fa`, {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify({ challengeToken, code }),
  });

  if (!res.ok) {
    const err = await res.json().catch(() => ({}));
    const e = new Error(err.message ?? 'Anmeldung fehlgeschlagen') as Error & { expired?: boolean };
    e.expired = !!err.expired;
    throw e;
  }

  return res.json() as Promise<{ token: string; user: SuperAdminSessionUser; usedRecoveryCode: boolean; recoveryCodesLeft: number | null }>;
}

// ── Two-factor management (Superadmin → Sicherheit) ───────────
export const superAdminTwoFactorApi = {
  async status() {
    const { data } = await api.get('/superadmin/2fa');
    return data as { enabled: boolean; enabledAt: string | null; recoveryCodesLeft: number };
  },
  async setup() {
    const { data } = await api.post('/superadmin/2fa/setup', {});
    return data as { secret: string; otpauthUri: string };
  },
  async enable(code: string) {
    const { data } = await api.post('/superadmin/2fa/enable', { code });
    return data as { enabled: true; recoveryCodes: string[] };
  },
  async disable(password: string, code: string) {
    const { data } = await api.post('/superadmin/2fa/disable', { password, code });
    return data as { enabled: false };
  },
  async renewRecoveryCodes(code: string) {
    const { data } = await api.post('/superadmin/2fa/recovery-codes', { code });
    return data as { recoveryCodes: string[] };
  },
};

export interface PriceCalculatorInfo {
  url: string | null;
  plan: string;
  availableForPlan: boolean;
}

export interface SystemErrorEntry {
  occurredAt: string;
  method: string;
  path: string;
  exceptionType: string;
  message: string;
  traceId: string;
  tenantId: string | null;
}

export type ReadinessLevel = 'ok' | 'warning' | 'error';

export interface ReadinessResponse {
  checkedAt: string;
  checks: { key: string; label: string; level: ReadinessLevel; detail: string }[];
}

export interface CrmConnectionTestResponse {
  ok: boolean;
  message: string;
  checkedAt: string;
}

export interface SystemErrorsResponse {
  since: string;
  recent: SystemErrorEntry[];
  signatures: { signature: string; count: number; lastOccurredAt: string }[];
}
