// lib/api/nisv.ts
// NiSV-Modul (Beauty, Pro/Agency) — see Gentle.Book.API/Controllers/NisvController.cs.
import api from './client';

export type NisvTechnology = 'LaserIpl' | 'HighFrequency' | 'Ultrasound' | 'StimulationFace' | 'MuscleStimulation';
export type NisvDeviceLogType = 'Installation' | 'Briefing' | 'Maintenance' | 'Repair' | 'Malfunction' | 'OperatingError' | 'Other';

export interface NisvTechnologyInfo { key: NisvTechnology; label: string; paragraph: string; physicianOnly: string[] }

export interface NisvSettings {
  available: boolean;
  unavailableReason: string | null;
  switchedOn: boolean;
  enabled: boolean;
  enabledAt: string | null;
  hasData: boolean;
  canToggle: boolean;
  retentionYears: number;
  technologies: NisvTechnologyInfo[];
}

export interface NisvOverview {
  counts: { nisvServices: number; qualifiedEmployees: number; devices: number; consultations: number; treatmentRecords: number };
  qualificationWarnings: { id: string; employeeId: string; employeeName: string; technology: NisvTechnology; validUntil: string; status: 'Expired' | 'ExpiringSoon' }[];
  bookingIssues: {
    bookingId: string; bookingNumber: string; date: string; time: string; customerId: string; customerName: string;
    serviceName: string; employeeName: string | null; technology: NisvTechnology;
    issues: ('NoOperator' | 'OperatorNotQualified' | 'NoConsultation')[];
  }[];
  deviceWarnings: { id: string; name: string; technology: NisvTechnology; issues: ('NotReported' | 'MaintenanceDue')[] }[];
  physicianOnlyHints: { id: string; name: string; technology: NisvTechnology }[];
}

export interface NisvService { id: string; name: string; categoryName: string; isActive: boolean; technology: NisvTechnology | null; physicianOnlyHint: boolean }

export interface NisvQualification {
  id: string; employeeId: string; technology: NisvTechnology; certifiedOn: string; validUntil: string;
  certificationBody: string | null; certificateNumber: string | null; notes: string | null;
  status: 'Valid' | 'ExpiringSoon' | 'Expired';
}
export interface NisvEmployee { id: string; name: string; isActive: boolean; qualifications: NisvQualification[] }

export interface NisvDeviceLogEntry {
  id: string; type: NisvDeviceLogType; occurredOn: string; description: string; performedBy: string | null;
  employeeId: string | null; employeeName: string | null; createdAt: string;
}
export interface NisvDevice {
  id: string; technology: NisvTechnology; name: string; manufacturer: string | null; model: string | null;
  serialNumber: string | null; location: string | null; installedOn: string | null; reportedToAuthorityOn: string | null;
  authorityName: string | null; decommissionedOn: string | null; log: NisvDeviceLogEntry[];
}

export interface NisvConsultation {
  id: string; customerId: string; technology: NisvTechnology; customerName: string; customerBirthDate: string | null;
  serviceId: string | null; serviceName: string | null; employeeId: string | null; consultantName: string; consultedAt: string;
  explainedProcedure: boolean; explainedRisks: boolean; explainedAlternatives: boolean; treatmentPlan: string;
  medicalClarificationAdvised: boolean; medicalClarificationNote: string | null; contraindicationNotes: string | null; notes: string | null;
  consentGiven: boolean; consentSignerName: string; hasSignature: boolean; signatureDataUrl: string | null;
  deleteAfter: string; voidedAt: string | null; voidReason: string | null; createdAt: string;
}

export interface NisvTreatment {
  id: string; customerId: string; technology: NisvTechnology; consultationId: string | null; customerName: string;
  bookingId: string | null; serviceId: string | null; serviceName: string | null; employeeId: string | null; operatorName: string;
  deviceId: string | null; deviceName: string | null; treatedAt: string; bodyArea: string | null; skinType: string | null;
  parameters: string | null; deviceCheckDone: boolean; contraindicationsChecked: boolean; testPatch: boolean;
  skinReaction: string | null; notes: string | null; deleteAfter: string; voidedAt: string | null; voidReason: string | null; createdAt: string;
}

export interface NisvCustomerProtocols { customerId: string; customerName: string; consultations: NisvConsultation[]; treatments: NisvTreatment[] }

export interface NisvProtocolListItem {
  kind: 'Consultation' | 'Treatment'; id: string; customerId: string; customerName: string;
  technology: NisvTechnology; at: string; by: string; voided: boolean;
}

export interface SaveQualificationPayload {
  employeeId: string; technology: NisvTechnology; certifiedOn: string; validUntil?: string | null;
  certificationBody?: string | null; certificateNumber?: string | null; notes?: string | null;
}
export interface SaveDevicePayload {
  technology: NisvTechnology; name: string; manufacturer?: string | null; model?: string | null; serialNumber?: string | null;
  location?: string | null; installedOn?: string | null; reportedToAuthorityOn?: string | null; authorityName?: string | null;
  decommissionedOn?: string | null;
}
export interface CreateConsultationPayload {
  customerId: string; technology: NisvTechnology; serviceId?: string | null; employeeId?: string | null; consultantName?: string | null;
  customerBirthDate?: string | null; explainedProcedure: boolean; explainedRisks: boolean; explainedAlternatives: boolean;
  treatmentPlan: string; medicalClarificationAdvised: boolean; medicalClarificationNote?: string | null;
  contraindicationNotes?: string | null; notes?: string | null; consentGiven: boolean; consentSignerName: string;
  signatureDataUrl?: string | null;
}
export interface CreateTreatmentPayload {
  customerId: string; technology: NisvTechnology; bookingId?: string | null; serviceId?: string | null; employeeId: string;
  deviceId?: string | null; treatedAt?: string | null; bodyArea?: string | null; skinType?: string | null; parameters?: string | null;
  deviceCheckDone: boolean; contraindicationsChecked: boolean; testPatch: boolean; skinReaction?: string | null; notes?: string | null;
}

export const nisvApi = {
  getSettings: async (): Promise<NisvSettings> => (await api.get('/nisv/settings')).data,
  updateSettings: async (enabled: boolean): Promise<NisvSettings> => (await api.put('/nisv/settings', { enabled })).data,
  getOverview: async (): Promise<NisvOverview> => (await api.get('/nisv/overview')).data,

  getServices: async (): Promise<NisvService[]> => (await api.get('/nisv/services')).data,
  setServiceTechnology: async (id: string, technology: NisvTechnology | null) =>
    (await api.put(`/nisv/services/${id}`, { technology })).data,

  getEmployees: async (): Promise<NisvEmployee[]> => (await api.get('/nisv/employees')).data,
  createQualification: async (p: SaveQualificationPayload): Promise<NisvQualification> => (await api.post('/nisv/qualifications', p)).data,
  updateQualification: async (id: string, p: SaveQualificationPayload): Promise<NisvQualification> =>
    (await api.put(`/nisv/qualifications/${id}`, p)).data,
  deleteQualification: async (id: string) => { await api.delete(`/nisv/qualifications/${id}`); },

  getDevices: async (): Promise<NisvDevice[]> => (await api.get('/nisv/devices')).data,
  createDevice: async (p: SaveDevicePayload): Promise<NisvDevice> => (await api.post('/nisv/devices', p)).data,
  updateDevice: async (id: string, p: SaveDevicePayload): Promise<NisvDevice> => (await api.put(`/nisv/devices/${id}`, p)).data,
  deleteDevice: async (id: string) => { await api.delete(`/nisv/devices/${id}`); },
  addDeviceLogEntry: async (id: string, p: { type: NisvDeviceLogType; occurredOn: string; description: string; performedBy?: string | null; employeeId?: string | null }) =>
    (await api.post(`/nisv/devices/${id}/log`, p)).data,

  getCustomerProtocols: async (customerId: string): Promise<NisvCustomerProtocols> => (await api.get(`/nisv/customers/${customerId}`)).data,
  searchProtocols: async (search?: string): Promise<NisvProtocolListItem[]> =>
    (await api.get('/nisv/protocols', { params: { search: search || undefined } })).data,

  getConsultation: async (id: string): Promise<NisvConsultation> => (await api.get(`/nisv/consultations/${id}`)).data,
  createConsultation: async (p: CreateConsultationPayload): Promise<NisvConsultation> => (await api.post('/nisv/consultations', p)).data,
  voidConsultation: async (id: string, reason: string) => (await api.post(`/nisv/consultations/${id}/void`, { reason })).data,

  getTreatment: async (id: string): Promise<NisvTreatment> => (await api.get(`/nisv/treatments/${id}`)).data,
  createTreatment: async (p: CreateTreatmentPayload): Promise<NisvTreatment> => (await api.post('/nisv/treatments', p)).data,
  voidTreatment: async (id: string, reason: string) => (await api.post(`/nisv/treatments/${id}/void`, { reason })).data,
};

export const NISV_TECH_LABELS: Record<NisvTechnology, string> = {
  LaserIpl: 'Laser / IPL',
  HighFrequency: 'Hochfrequenz (HF)',
  Ultrasound: 'Ultraschall',
  StimulationFace: 'Stimulation Gesicht/Hals (EMS, Magnetfeld)',
  MuscleStimulation: 'EMS Muskelstimulation (Körper)',
};

export const NISV_TECHNOLOGIES = Object.keys(NISV_TECH_LABELS) as NisvTechnology[];

export const NISV_LOG_TYPE_LABELS: Record<NisvDeviceLogType, string> = {
  Installation: 'Installationsprüfung',
  Briefing: 'Einweisung',
  Maintenance: 'Inspektion / Wartung',
  Repair: 'Instandsetzung / Reparatur',
  Malfunction: 'Funktionsstörung',
  OperatingError: 'Bedienungsfehler',
  Other: 'Sonstiges',
};

export function apiErrorMessage(err: any, fallback = 'Das hat leider nicht geklappt. Bitte erneut versuchen.'): string {
  return err?.response?.data?.message ?? fallback;
}
