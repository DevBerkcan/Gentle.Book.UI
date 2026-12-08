// app/admin/nisv/page.tsx
// NiSV-Modul (Beauty, Pro/Agency): switch, overview with warnings, which services are NiSV
// treatments, Fachkunde per employee, Gerätebuch and a protocol search. Per-customer
// documentation lives in the Kundenkartei (CustomerNisvPanel).
"use client";

import { useCallback, useEffect, useMemo, useState } from "react";
import Link from "next/link";
import {
  ShieldCheck, Loader2, AlertTriangle, CheckCircle2, Plus, Trash2, Pencil, Printer, Search, Wrench, Users, Scissors, FileText, LayoutDashboard,
} from "lucide-react";
import {
  nisvApi, apiErrorMessage, NISV_TECH_LABELS, NISV_TECHNOLOGIES, NISV_LOG_TYPE_LABELS,
  type NisvSettings, type NisvOverview, type NisvService, type NisvEmployee, type NisvQualification, type NisvDevice,
  type NisvTechnology, type NisvDeviceLogType, type NisvProtocolListItem, type SaveDevicePayload,
} from "@/lib/api/nisv";
import {
  StatusChip, formatDate, formatDateTime, todayIso, printConsultation, printTreatment, inputCls, labelCls, primaryBtn, ghostBtn,
} from "@/components/admin/nisv/NisvShared";
import { useConfirm } from "@/components/ConfirmDialog";

type Tab = "overview" | "services" | "qualifications" | "devices" | "protocols";

const TABS: { key: Tab; label: string; icon: typeof ShieldCheck }[] = [
  { key: "overview", label: "Übersicht", icon: LayoutDashboard },
  { key: "services", label: "Leistungen", icon: Scissors },
  { key: "qualifications", label: "Fachkunde", icon: Users },
  { key: "devices", label: "Gerätebuch", icon: Wrench },
  { key: "protocols", label: "Protokolle", icon: FileText },
];

const card = "bg-white rounded-xl border border-[#ECEBF2] p-5";

export default function NisvPage() {
  const [settings, setSettings] = useState<NisvSettings | null>(null);
  const [loading, setLoading] = useState(true);
  const [loadError, setLoadError] = useState<string | null>(null);
  const [tab, setTab] = useState<Tab>("overview");
  const [toggling, setToggling] = useState(false);
  const [error, setError] = useState<string | null>(null);

  const load = useCallback(async () => {
    try {
      setSettings(await nisvApi.getSettings());
      setLoadError(null);
    } catch (err) {
      setLoadError(apiErrorMessage(err, "Das NiSV-Modul konnte nicht geladen werden."));
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => { void load(); }, [load]);

  async function toggle(enabled: boolean) {
    setToggling(true);
    setError(null);
    try {
      setSettings(await nisvApi.updateSettings(enabled));
    } catch (err) {
      setError(apiErrorMessage(err));
    } finally {
      setToggling(false);
    }
  }

  if (loading) {
    return <div className="p-8 flex items-center gap-2 text-sm text-gb-textSecondary"><Loader2 size={16} className="animate-spin" /> Wird geladen …</div>;
  }
  if (loadError || !settings) {
    return <div className="p-8 text-sm text-red-600">{loadError}</div>;
  }

  const showContent = settings.enabled || settings.hasData;

  return (
    <div className="p-4 md:p-8 max-w-6xl mx-auto space-y-5">
      <div>
        <h1 className="text-2xl font-bold text-[#1E1E1E] flex items-center gap-2">
          <ShieldCheck className="text-[#6355E4]" /> NiSV-Dokumentation
        </h1>
        <p className="text-sm text-gb-textSecondary mt-1 max-w-3xl">
          Für Studios, die Laser/IPL, Hochfrequenz, Ultraschall oder EMS einsetzen: Fachkunde-Nachweise, Gerätebuch,
          Beratungsprotokolle mit Einverständniserklärung und Behandlungsprotokolle nach der NiSV – mit 10 Jahren Aufbewahrung.
        </p>
      </div>

      {/* Schalter */}
      <div className={`${card} flex flex-col sm:flex-row sm:items-center gap-4 justify-between`}>
        <div>
          <p className="font-semibold text-[#1E1E1E] flex items-center gap-2">
            NiSV-Modul {settings.enabled ? <StatusChip tone="ok">aktiv</StatusChip> : <StatusChip tone="muted">aus</StatusChip>}
          </p>
          <p className="text-xs text-gb-textSecondary mt-1">
            {!settings.available
              ? settings.unavailableReason
              : settings.enabled
                ? `Aktiv seit ${formatDate(settings.enabledAt)}. NiSV-Behandlungen können nur bei Mitarbeitenden mit gültiger Fachkunde gebucht werden.`
                : "Nach dem Einschalten werden NiSV-Behandlungen nur noch Mitarbeitenden mit gültigem Fachkunde-Nachweis zugeordnet."}
          </p>
          {!settings.available && settings.unavailableReason?.includes("Tarif") && (
            <Link href="/admin/subscription" className="text-xs font-semibold text-[#6355E4] hover:underline">Tarif ansehen</Link>
          )}
        </div>
        {settings.canToggle && settings.available && (
          <button
            type="button"
            disabled={toggling}
            onClick={() => toggle(!settings.switchedOn)}
            className={settings.switchedOn
              ? "px-4 py-2 rounded-lg text-sm font-semibold border border-[#ECEBF2] text-[#1E1E1E] hover:bg-[#F6F5FA] disabled:opacity-50"
              : "px-4 py-2 rounded-lg text-sm font-semibold bg-[#6355E4] text-white hover:bg-[#5145c9] disabled:opacity-50"}
          >
            {toggling ? <Loader2 size={14} className="animate-spin" /> : settings.switchedOn ? "Ausschalten" : "NiSV-Modul einschalten"}
          </button>
        )}
      </div>
      {error && <p className="text-sm text-red-600 bg-red-50 rounded-lg px-3 py-2">{error}</p>}
      {settings.switchedOn && !settings.enabled && settings.available === false && (
        <p className="text-xs text-amber-700 bg-amber-50 rounded-lg px-3 py-2">
          Das Modul ist eingeschaltet, aber im aktuellen Tarif bzw. für die aktuelle Branche nicht verfügbar. Bestehende Protokolle bleiben lesbar.
        </p>
      )}

      {showContent && (
        <>
          <div className="flex gap-1 overflow-x-auto border-b border-[#ECEBF2]">
            {TABS.map(({ key, label, icon: Icon }) => (
              <button
                key={key}
                type="button"
                onClick={() => setTab(key)}
                className={`flex items-center gap-1.5 px-3 py-2 text-sm font-medium whitespace-nowrap border-b-2 -mb-px ${tab === key ? "border-[#6355E4] text-[#6355E4]" : "border-transparent text-gb-textSecondary hover:text-[#1E1E1E]"}`}
              >
                <Icon size={15} /> {label}
              </button>
            ))}
          </div>

          {tab === "overview" && <OverviewTab onNavigate={setTab} />}
          {tab === "services" && <ServicesTab settings={settings} />}
          {tab === "qualifications" && <QualificationsTab writable={settings.enabled} />}
          {tab === "devices" && <DevicesTab writable={settings.enabled} />}
          {tab === "protocols" && <ProtocolsTab />}
        </>
      )}

      <p className="text-[11px] text-gb-textSecondary max-w-3xl">
        Hinweis: GentleBook stellt die Dokumentation technisch bereit. Die Pflichten nach der NiSV (u. a. Anzeige bei der Behörde,
        Fachkunde, Inhalte der Aufklärung) liegen beim Studio als Betreiber. Texte für Aufklärung und Einwilligung bitte fachlich prüfen lassen.
      </p>
    </div>
  );
}

// ── Übersicht ────────────────────────────────────────────────────

const ISSUE_LABELS: Record<string, string> = {
  NoOperator: "keine Anwender:in zugeordnet",
  OperatorNotQualified: "Anwender:in ohne gültige Fachkunde",
  NoConsultation: "Beratungsprotokoll fehlt",
  NotReported: "Anzeige bei der Behörde fehlt",
  MaintenanceDue: "keine Wartung in den letzten 12 Monaten",
};

function OverviewTab({ onNavigate }: { onNavigate: (t: Tab) => void }) {
  const [data, setData] = useState<NisvOverview | null>(null);
  const [error, setError] = useState<string | null>(null);

  useEffect(() => {
    nisvApi.getOverview().then(setData).catch((err) => setError(apiErrorMessage(err)));
  }, []);

  if (error) return <p className="text-sm text-red-600">{error}</p>;
  if (!data) return <Loader2 size={16} className="animate-spin text-gb-textSecondary" />;

  const allGood = data.qualificationWarnings.length === 0 && data.bookingIssues.length === 0
    && data.deviceWarnings.length === 0 && data.physicianOnlyHints.length === 0;

  const stat = (label: string, value: number, tab: Tab) => (
    <button type="button" onClick={() => onNavigate(tab)} className={`${card} text-left hover:border-[#6355E4]/40`}>
      <p className="text-2xl font-bold text-[#1E1E1E]">{value}</p>
      <p className="text-xs text-gb-textSecondary">{label}</p>
    </button>
  );

  return (
    <div className="space-y-4">
      <div className="grid grid-cols-2 md:grid-cols-5 gap-3">
        {stat("NiSV-Leistungen", data.counts.nisvServices, "services")}
        {stat("Mitarbeitende mit Fachkunde", data.counts.qualifiedEmployees, "qualifications")}
        {stat("Geräte in Betrieb", data.counts.devices, "devices")}
        {stat("Beratungsprotokolle", data.counts.consultations, "protocols")}
        {stat("Behandlungsprotokolle", data.counts.treatmentRecords, "protocols")}
      </div>

      {data.counts.nisvServices === 0 && (
        <div className={`${card} text-sm`}>
          <p className="font-semibold text-[#1E1E1E]">Erster Schritt: Leistungen zuordnen</p>
          <p className="text-gb-textSecondary text-xs mt-1">Legen Sie fest, welche Ihrer Leistungen mit Laser/IPL, HF, Ultraschall oder EMS erfolgen.</p>
          <button type="button" onClick={() => onNavigate("services")} className={`${primaryBtn} mt-3`}>Leistungen zuordnen</button>
        </div>
      )}

      {allGood && data.counts.nisvServices > 0 && (
        <div className={`${card} flex items-center gap-2 text-sm text-[#17A398]`}>
          <CheckCircle2 size={18} /> Alles in Ordnung – keine offenen Punkte.
        </div>
      )}

      {data.bookingIssues.length > 0 && (
        <WarningCard title={`Termine in den nächsten 30 Tagen mit offenen Punkten (${data.bookingIssues.length})`}>
          {data.bookingIssues.map((b) => (
            <li key={b.bookingId} className="py-2 flex flex-col sm:flex-row sm:items-center gap-1 sm:gap-3">
              <span className="text-xs text-gb-textSecondary w-32 shrink-0">{formatDate(b.date)} · {b.time}</span>
              <span className="text-sm text-[#1E1E1E] flex-1">{b.customerName} – {b.serviceName}{b.employeeName ? ` (${b.employeeName})` : ""}</span>
              <span className="flex flex-wrap gap-1">{b.issues.map((i) => <StatusChip key={i} tone={i === "NoConsultation" ? "warn" : "bad"}>{ISSUE_LABELS[i]}</StatusChip>)}</span>
            </li>
          ))}
        </WarningCard>
      )}

      {data.qualificationWarnings.length > 0 && (
        <WarningCard title="Fachkunde läuft ab oder ist abgelaufen">
          {data.qualificationWarnings.map((q) => (
            <li key={q.id} className="py-2 flex items-center gap-3">
              <span className="text-sm text-[#1E1E1E] flex-1">{q.employeeName} – {NISV_TECH_LABELS[q.technology]}</span>
              <StatusChip tone={q.status === "Expired" ? "bad" : "warn"}>
                {q.status === "Expired" ? "abgelaufen" : "läuft ab"} {formatDate(q.validUntil)}
              </StatusChip>
            </li>
          ))}
        </WarningCard>
      )}

      {data.deviceWarnings.length > 0 && (
        <WarningCard title="Gerätebuch">
          {data.deviceWarnings.map((d) => (
            <li key={d.id} className="py-2 flex flex-col sm:flex-row sm:items-center gap-1 sm:gap-3">
              <span className="text-sm text-[#1E1E1E] flex-1">{d.name} ({NISV_TECH_LABELS[d.technology]})</span>
              <span className="flex flex-wrap gap-1">{d.issues.map((i) => <StatusChip key={i} tone="warn">{ISSUE_LABELS[i]}</StatusChip>)}</span>
            </li>
          ))}
        </WarningCard>
      )}

      {data.physicianOnlyHints.length > 0 && (
        <WarningCard title="Möglicherweise Ärzten vorbehalten">
          {data.physicianOnlyHints.map((s) => (
            <li key={s.id} className="py-2 text-sm text-[#1E1E1E]">
              {s.name} <span className="text-xs text-gb-textSecondary">– bitte prüfen, ob diese Anwendung unter den Arztvorbehalt fällt (z. B. Tattooentfernung, Pigment- oder Gefäßbehandlung, Fettreduktion).</span>
            </li>
          ))}
        </WarningCard>
      )}
    </div>
  );
}

function WarningCard({ title, children }: { title: string; children: React.ReactNode }) {
  return (
    <div className={card}>
      <p className="font-semibold text-[#1E1E1E] text-sm flex items-center gap-2 mb-1">
        <AlertTriangle size={15} className="text-amber-500" /> {title}
      </p>
      <ul className="divide-y divide-[#ECEBF2]">{children}</ul>
    </div>
  );
}

// ── Leistungen ───────────────────────────────────────────────────

function ServicesTab({ settings }: { settings: NisvSettings }) {
  const [services, setServices] = useState<NisvService[] | null>(null);
  const [busy, setBusy] = useState<string | null>(null);
  const [error, setError] = useState<string | null>(null);

  useEffect(() => {
    nisvApi.getServices().then(setServices).catch((err) => setError(apiErrorMessage(err)));
  }, []);

  async function set(service: NisvService, technology: NisvTechnology | null) {
    setBusy(service.id);
    setError(null);
    try {
      const updated = await nisvApi.setServiceTechnology(service.id, technology);
      setServices((list) => list?.map((s) => (s.id === service.id ? { ...s, technology, physicianOnlyHint: updated.physicianOnlyHint } : s)) ?? null);
    } catch (err) {
      setError(apiErrorMessage(err));
    } finally {
      setBusy(null);
    }
  }

  return (
    <div className="grid lg:grid-cols-3 gap-4">
      <div className={`${card} lg:col-span-2`}>
        <p className="font-semibold text-[#1E1E1E] text-sm">Welche Leistung nutzt welche Technik?</p>
        <p className="text-xs text-gb-textSecondary mb-3">
          Für zugeordnete Leistungen bietet die Online-Buchung nur noch Mitarbeitende mit gültiger Fachkunde an.
        </p>
        {error && <p className="text-xs text-red-600 bg-red-50 rounded-lg px-3 py-2 mb-2">{error}</p>}
        {!services ? <Loader2 size={16} className="animate-spin text-gb-textSecondary" /> : services.length === 0 ? (
          <p className="text-sm text-gb-textSecondary">Noch keine Leistungen angelegt.</p>
        ) : (
          <ul className="divide-y divide-[#ECEBF2]">
            {services.map((s) => (
              <li key={s.id} className="py-2 flex flex-col sm:flex-row sm:items-center gap-2">
                <div className="flex-1 min-w-0">
                  <p className={`text-sm ${s.isActive ? "text-[#1E1E1E]" : "text-gb-textSecondary line-through"}`}>{s.name}</p>
                  <p className="text-[11px] text-gb-textSecondary">{s.categoryName}</p>
                  {s.physicianOnlyHint && (
                    <p className="text-[11px] text-amber-700 flex items-center gap-1 mt-0.5">
                      <AlertTriangle size={11} /> Möglicherweise Ärzten vorbehalten – bitte prüfen.
                    </p>
                  )}
                </div>
                <select
                  value={s.technology ?? ""}
                  disabled={!settings.enabled || busy === s.id}
                  onChange={(e) => set(s, (e.target.value || null) as NisvTechnology | null)}
                  className="border border-[#ECEBF2] rounded-lg px-2.5 py-1.5 text-sm text-[#1E1E1E] bg-white sm:w-72 disabled:opacity-60"
                >
                  <option value="">Keine NiSV-Behandlung</option>
                  {NISV_TECHNOLOGIES.map((t) => <option key={t} value={t}>{NISV_TECH_LABELS[t]}</option>)}
                </select>
              </li>
            ))}
          </ul>
        )}
      </div>

      <div className={`${card} space-y-3`}>
        <p className="font-semibold text-[#1E1E1E] text-sm">Arztvorbehalt</p>
        <p className="text-xs text-gb-textSecondary">Diese Anwendungen dürfen nach der NiSV nur approbierte Ärztinnen und Ärzte durchführen:</p>
        {settings.technologies.filter((t) => t.physicianOnly.length > 0).map((t) => (
          <div key={t.key}>
            <p className="text-xs font-semibold text-[#1E1E1E]">{t.label} <span className="font-normal text-gb-textSecondary">({t.paragraph})</span></p>
            <ul className="list-disc pl-4 text-[11px] text-gb-textSecondary space-y-0.5 mt-1">
              {t.physicianOnly.map((p) => <li key={p}>{p}</li>)}
            </ul>
          </div>
        ))}
      </div>
    </div>
  );
}

// ── Fachkunde ────────────────────────────────────────────────────

const QUAL_STATUS: Record<NisvQualification["status"], { label: string; tone: "ok" | "warn" | "bad" }> = {
  Valid: { label: "gültig", tone: "ok" },
  ExpiringSoon: { label: "läuft bald ab", tone: "warn" },
  Expired: { label: "abgelaufen", tone: "bad" },
};

function QualificationsTab({ writable }: { writable: boolean }) {
  const { confirm, dialog } = useConfirm();
  const [employees, setEmployees] = useState<NisvEmployee[] | null>(null);
  const [editing, setEditing] = useState<{ employeeId: string; qualification?: NisvQualification } | null>(null);
  const [error, setError] = useState<string | null>(null);

  const load = useCallback(() => {
    nisvApi.getEmployees().then(setEmployees).catch((err) => setError(apiErrorMessage(err)));
  }, []);
  useEffect(() => { load(); }, [load]);

  async function remove(q: NisvQualification) {
    if (!(await confirm({ title: "Nachweis löschen?", message: "Nur löschen, wenn er versehentlich angelegt wurde. Eine abgelaufene Fachkunde bitte stattdessen aktualisieren.", variant: "danger" }))) return;
    try { await nisvApi.deleteQualification(q.id); load(); } catch (err) { setError(apiErrorMessage(err)); }
  }

  return (
    <div className={card}>
      {dialog}
      <p className="font-semibold text-[#1E1E1E] text-sm">Fachkunde-Nachweise</p>
      <p className="text-xs text-gb-textSecondary mb-3">
        Pro Person und Technik. Die Fachkunde muss mindestens alle 5 Jahre aktualisiert werden (§ 4 Abs. 3 NiSV) – das Ablaufdatum wird automatisch vorgeschlagen.
      </p>
      {error && <p className="text-xs text-red-600 bg-red-50 rounded-lg px-3 py-2 mb-2">{error}</p>}
      {!employees ? <Loader2 size={16} className="animate-spin text-gb-textSecondary" /> : (
        <ul className="divide-y divide-[#ECEBF2]">
          {employees.map((e) => (
            <li key={e.id} className="py-3 space-y-2">
              <div className="flex items-center justify-between gap-2">
                <p className={`text-sm font-semibold ${e.isActive ? "text-[#1E1E1E]" : "text-gb-textSecondary"}`}>{e.name}{!e.isActive && " (inaktiv)"}</p>
                {writable && (
                  <button type="button" onClick={() => setEditing({ employeeId: e.id })} className="flex items-center gap-1 text-xs font-semibold text-[#6355E4] hover:underline">
                    <Plus size={13} /> Nachweis
                  </button>
                )}
              </div>
              {e.qualifications.length === 0 && <p className="text-xs text-gb-textSecondary">Kein Fachkunde-Nachweis hinterlegt.</p>}
              {e.qualifications.map((q) => (
                <div key={q.id} className="flex flex-wrap items-center gap-2 bg-[#F6F5FA] rounded-lg px-3 py-2">
                  <span className="text-xs font-semibold text-[#1E1E1E] flex-1 min-w-[160px]">{NISV_TECH_LABELS[q.technology]}</span>
                  <span className="text-[11px] text-gb-textSecondary">{formatDate(q.certifiedOn)} – {formatDate(q.validUntil)}{q.certificationBody ? ` · ${q.certificationBody}` : ""}</span>
                  <StatusChip tone={QUAL_STATUS[q.status].tone}>{QUAL_STATUS[q.status].label}</StatusChip>
                  {writable && (
                    <>
                      <button type="button" title="Bearbeiten / aktualisieren" onClick={() => setEditing({ employeeId: e.id, qualification: q })} className="p-1 text-gb-textSecondary hover:text-[#1E1E1E]"><Pencil size={13} /></button>
                      <button type="button" title="Löschen" onClick={() => remove(q)} className="p-1 text-gb-textSecondary hover:text-red-600"><Trash2 size={13} /></button>
                    </>
                  )}
                </div>
              ))}
              {editing?.employeeId === e.id && (
                <QualificationForm
                  employeeId={e.id}
                  existing={editing.qualification}
                  onCancel={() => setEditing(null)}
                  onSaved={() => { setEditing(null); load(); }}
                />
              )}
            </li>
          ))}
        </ul>
      )}
    </div>
  );
}

function QualificationForm({ employeeId, existing, onCancel, onSaved }: {
  employeeId: string; existing?: NisvQualification; onCancel: () => void; onSaved: () => void;
}) {
  const [technology, setTechnology] = useState<NisvTechnology | "">(existing?.technology ?? "");
  const [certifiedOn, setCertifiedOn] = useState(existing?.certifiedOn ?? "");
  const [validUntil, setValidUntil] = useState(existing?.validUntil ?? "");
  const [body, setBody] = useState(existing?.certificationBody ?? "");
  const [number, setNumber] = useState(existing?.certificateNumber ?? "");
  const [notes, setNotes] = useState(existing?.notes ?? "");
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);

  // Suggest "+5 years" whenever the exam date changes and the user hasn't typed their own date.
  const suggested = useMemo(() => {
    if (!certifiedOn) return "";
    const [y, m, d] = certifiedOn.split("-").map(Number);
    return `${y + 5}-${String(m).padStart(2, "0")}-${String(d).padStart(2, "0")}`;
  }, [certifiedOn]);

  async function save() {
    if (!technology) return;
    setBusy(true); setError(null);
    const payload = {
      employeeId, technology, certifiedOn, validUntil: validUntil || suggested || null,
      certificationBody: body || null, certificateNumber: number || null, notes: notes || null,
    };
    try {
      if (existing) await nisvApi.updateQualification(existing.id, payload);
      else await nisvApi.createQualification(payload);
      onSaved();
    } catch (err) {
      setError(apiErrorMessage(err));
    } finally {
      setBusy(false);
    }
  }

  return (
    <div className="bg-white rounded-lg border border-[#ECEBF2] p-3 space-y-2">
      <div className="grid grid-cols-1 sm:grid-cols-2 gap-2">
        <label className={labelCls}>Fachkundegruppe *
          <select value={technology} onChange={(e) => setTechnology(e.target.value as NisvTechnology)} className={inputCls}>
            <option value="">Bitte wählen</option>
            {NISV_TECHNOLOGIES.map((t) => <option key={t} value={t}>{NISV_TECH_LABELS[t]}</option>)}
          </select>
        </label>
        <label className={labelCls}>Prüfung / letzte Aktualisierung am *
          <input type="date" value={certifiedOn} max={todayIso()} onChange={(e) => { setCertifiedOn(e.target.value); setValidUntil(""); }} className={inputCls} />
        </label>
        <label className={labelCls}>Gültig bis
          <input type="date" value={validUntil || suggested} onChange={(e) => setValidUntil(e.target.value)} className={inputCls} />
        </label>
        <label className={labelCls}>Zertifizierungsstelle / Schulungsanbieter
          <input value={body} onChange={(e) => setBody(e.target.value)} maxLength={200} className={inputCls} />
        </label>
        <label className={labelCls}>Zertifikatsnummer
          <input value={number} onChange={(e) => setNumber(e.target.value)} maxLength={100} className={inputCls} />
        </label>
        <label className={labelCls}>Notiz
          <input value={notes} onChange={(e) => setNotes(e.target.value)} maxLength={1000} className={inputCls} />
        </label>
      </div>
      {error && <p className="text-xs text-red-600">{error}</p>}
      <div className="flex gap-2 justify-end">
        <button type="button" onClick={onCancel} className={ghostBtn}>Abbrechen</button>
        <button type="button" onClick={save} disabled={busy || !technology || !certifiedOn} className={primaryBtn}>
          {busy ? <Loader2 size={13} className="animate-spin" /> : "Speichern"}
        </button>
      </div>
    </div>
  );
}

// ── Gerätebuch ───────────────────────────────────────────────────

function DevicesTab({ writable }: { writable: boolean }) {
  const { confirm, dialog } = useConfirm();
  const [devices, setDevices] = useState<NisvDevice[] | null>(null);
  const [employees, setEmployees] = useState<NisvEmployee[]>([]);
  const [editing, setEditing] = useState<NisvDevice | "new" | null>(null);
  const [logFor, setLogFor] = useState<string | null>(null);
  const [error, setError] = useState<string | null>(null);

  const load = useCallback(() => {
    nisvApi.getDevices().then(setDevices).catch((err) => setError(apiErrorMessage(err)));
  }, []);
  useEffect(() => {
    load();
    nisvApi.getEmployees().then((e) => setEmployees(e.filter((x) => x.isActive))).catch(() => {});
  }, [load]);

  async function remove(d: NisvDevice) {
    if (!(await confirm({ title: "Gerät löschen?", message: "Nur für versehentlich angelegte Geräte ohne Einträge. Sonst bitte ein Datum der Außerbetriebnahme eintragen.", variant: "danger" }))) return;
    try { await nisvApi.deleteDevice(d.id); load(); } catch (err) { setError(apiErrorMessage(err)); }
  }

  return (
    <div className="space-y-3">
      {dialog}
      <div className="flex items-center justify-between">
        <p className="text-xs text-gb-textSecondary max-w-2xl">
          Pro Gerät: Installation, Einweisungen, Wartungen, Reparaturen und Störungen (§ 3 Abs. 2 NiSV). Aufbewahrung 3 Jahre nach der letzten Nutzung.
        </p>
        {writable && editing !== "new" && (
          <button type="button" onClick={() => setEditing("new")} className={primaryBtn}><Plus size={13} className="inline -mt-0.5" /> Gerät</button>
        )}
      </div>
      {error && <p className="text-xs text-red-600 bg-red-50 rounded-lg px-3 py-2">{error}</p>}
      {editing === "new" && <DeviceForm onCancel={() => setEditing(null)} onSaved={() => { setEditing(null); load(); }} />}
      {!devices ? <Loader2 size={16} className="animate-spin text-gb-textSecondary" /> : devices.length === 0 ? (
        <div className={`${card} text-sm text-gb-textSecondary`}>Noch keine Geräte erfasst.</div>
      ) : devices.map((d) => (
        <div key={d.id} className={`${card} space-y-3 ${d.decommissionedOn ? "opacity-70" : ""}`}>
          {editing !== "new" && editing?.id === d.id ? (
            <DeviceForm existing={d} onCancel={() => setEditing(null)} onSaved={() => { setEditing(null); load(); }} />
          ) : (
            <div className="flex flex-col sm:flex-row sm:items-start gap-2 justify-between">
              <div>
                <p className="font-semibold text-[#1E1E1E] text-sm flex items-center gap-2">
                  {d.name} {d.decommissionedOn && <StatusChip tone="muted">außer Betrieb seit {formatDate(d.decommissionedOn)}</StatusChip>}
                </p>
                <p className="text-xs text-gb-textSecondary">
                  {NISV_TECH_LABELS[d.technology]}{d.manufacturer ? ` · ${d.manufacturer}` : ""}{d.model ? ` ${d.model}` : ""}{d.serialNumber ? ` · SN ${d.serialNumber}` : ""}{d.location ? ` · ${d.location}` : ""}
                </p>
                <p className="text-xs text-gb-textSecondary mt-1">
                  Installiert: {formatDate(d.installedOn)} · Anzeige bei der Behörde:{" "}
                  {d.reportedToAuthorityOn ? `${formatDate(d.reportedToAuthorityOn)}${d.authorityName ? ` (${d.authorityName})` : ""}` : <span className="text-amber-700">noch nicht eingetragen</span>}
                </p>
              </div>
              {writable && (
                <div className="flex gap-1">
                  <button type="button" onClick={() => setLogFor(logFor === d.id ? null : d.id)} className={ghostBtn}><Plus size={12} className="inline -mt-0.5" /> Eintrag</button>
                  <button type="button" title="Bearbeiten" onClick={() => setEditing(d)} className="p-1.5 text-gb-textSecondary hover:text-[#1E1E1E]"><Pencil size={14} /></button>
                  {d.log.length === 0 && <button type="button" title="Löschen" onClick={() => remove(d)} className="p-1.5 text-gb-textSecondary hover:text-red-600"><Trash2 size={14} /></button>}
                </div>
              )}
            </div>
          )}
          {logFor === d.id && (
            <DeviceLogForm deviceId={d.id} employees={employees} onCancel={() => setLogFor(null)} onSaved={() => { setLogFor(null); load(); }} />
          )}
          {d.log.length > 0 && (
            <ul className="divide-y divide-[#ECEBF2] border-t border-[#ECEBF2]">
              {d.log.map((l) => (
                <li key={l.id} className="py-2 flex flex-col sm:flex-row gap-1 sm:gap-3 text-xs">
                  <span className="text-gb-textSecondary w-24 shrink-0">{formatDate(l.occurredOn)}</span>
                  <span className="font-semibold text-[#1E1E1E] w-40 shrink-0">{NISV_LOG_TYPE_LABELS[l.type]}</span>
                  <span className="text-[#1E1E1E] flex-1">
                    {l.description}
                    {l.employeeName && <span className="text-gb-textSecondary"> · eingewiesen: {l.employeeName}</span>}
                    {l.performedBy && <span className="text-gb-textSecondary"> · durch {l.performedBy}</span>}
                  </span>
                </li>
              ))}
            </ul>
          )}
        </div>
      ))}
    </div>
  );
}

function DeviceForm({ existing, onCancel, onSaved }: { existing?: NisvDevice; onCancel: () => void; onSaved: () => void }) {
  const [f, setF] = useState<SaveDevicePayload>({
    technology: existing?.technology ?? ("" as NisvTechnology),
    name: existing?.name ?? "", manufacturer: existing?.manufacturer ?? "", model: existing?.model ?? "",
    serialNumber: existing?.serialNumber ?? "", location: existing?.location ?? "", installedOn: existing?.installedOn ?? "",
    reportedToAuthorityOn: existing?.reportedToAuthorityOn ?? "", authorityName: existing?.authorityName ?? "",
    decommissionedOn: existing?.decommissionedOn ?? "",
  });
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const set = (k: keyof SaveDevicePayload) => (e: React.ChangeEvent<HTMLInputElement | HTMLSelectElement>) => setF((x) => ({ ...x, [k]: e.target.value }));

  async function save() {
    setBusy(true); setError(null);
    const payload = Object.fromEntries(Object.entries(f).map(([k, v]) => [k, v === "" ? null : v])) as unknown as SaveDevicePayload;
    try {
      if (existing) await nisvApi.updateDevice(existing.id, payload);
      else await nisvApi.createDevice(payload);
      onSaved();
    } catch (err) {
      setError(apiErrorMessage(err));
    } finally {
      setBusy(false);
    }
  }

  return (
    <div className="bg-[#F6F5FA] rounded-lg border border-[#ECEBF2] p-3 space-y-2">
      <div className="grid grid-cols-1 sm:grid-cols-3 gap-2">
        <label className={labelCls}>Technik *
          <select value={f.technology} onChange={set("technology")} className={inputCls}>
            <option value="">Bitte wählen</option>
            {NISV_TECHNOLOGIES.map((t) => <option key={t} value={t}>{NISV_TECH_LABELS[t]}</option>)}
          </select>
        </label>
        <label className={labelCls}>Bezeichnung *<input value={f.name} onChange={set("name")} maxLength={200} className={inputCls} placeholder="z. B. Diodenlaser Raum 2" /></label>
        <label className={labelCls}>Hersteller<input value={f.manufacturer ?? ""} onChange={set("manufacturer")} maxLength={200} className={inputCls} /></label>
        <label className={labelCls}>Modell<input value={f.model ?? ""} onChange={set("model")} maxLength={200} className={inputCls} /></label>
        <label className={labelCls}>Seriennummer<input value={f.serialNumber ?? ""} onChange={set("serialNumber")} maxLength={100} className={inputCls} /></label>
        <label className={labelCls}>Standort / Raum<input value={f.location ?? ""} onChange={set("location")} maxLength={200} className={inputCls} /></label>
        <label className={labelCls}>Installiert am<input type="date" value={f.installedOn ?? ""} onChange={set("installedOn")} className={inputCls} /></label>
        <label className={labelCls}>Anzeige bei der Behörde am<input type="date" value={f.reportedToAuthorityOn ?? ""} onChange={set("reportedToAuthorityOn")} className={inputCls} /></label>
        <label className={labelCls}>Zuständige Behörde<input value={f.authorityName ?? ""} onChange={set("authorityName")} maxLength={200} className={inputCls} /></label>
        {existing && (
          <label className={labelCls}>Außer Betrieb seit<input type="date" value={f.decommissionedOn ?? ""} onChange={set("decommissionedOn")} className={inputCls} /></label>
        )}
      </div>
      {error && <p className="text-xs text-red-600">{error}</p>}
      <div className="flex gap-2 justify-end">
        <button type="button" onClick={onCancel} className={ghostBtn}>Abbrechen</button>
        <button type="button" onClick={save} disabled={busy || !f.technology || !f.name.trim()} className={primaryBtn}>
          {busy ? <Loader2 size={13} className="animate-spin" /> : "Speichern"}
        </button>
      </div>
    </div>
  );
}

function DeviceLogForm({ deviceId, employees, onCancel, onSaved }: {
  deviceId: string; employees: NisvEmployee[]; onCancel: () => void; onSaved: () => void;
}) {
  const [type, setType] = useState<NisvDeviceLogType | "">("");
  const [occurredOn, setOccurredOn] = useState(todayIso());
  const [description, setDescription] = useState("");
  const [performedBy, setPerformedBy] = useState("");
  const [employeeId, setEmployeeId] = useState("");
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);

  async function save() {
    if (!type) return;
    setBusy(true); setError(null);
    try {
      await nisvApi.addDeviceLogEntry(deviceId, { type, occurredOn, description, performedBy: performedBy || null, employeeId: employeeId || null });
      onSaved();
    } catch (err) {
      setError(apiErrorMessage(err));
    } finally {
      setBusy(false);
    }
  }

  return (
    <div className="bg-[#F6F5FA] rounded-lg border border-[#ECEBF2] p-3 space-y-2">
      <div className="grid grid-cols-1 sm:grid-cols-3 gap-2">
        <label className={labelCls}>Art *
          <select value={type} onChange={(e) => setType(e.target.value as NisvDeviceLogType)} className={inputCls}>
            <option value="">Bitte wählen</option>
            {(Object.keys(NISV_LOG_TYPE_LABELS) as NisvDeviceLogType[]).map((t) => <option key={t} value={t}>{NISV_LOG_TYPE_LABELS[t]}</option>)}
          </select>
        </label>
        <label className={labelCls}>Datum *<input type="date" value={occurredOn} max={todayIso()} onChange={(e) => setOccurredOn(e.target.value)} className={inputCls} /></label>
        <label className={labelCls}>Durchgeführt von<input value={performedBy} onChange={(e) => setPerformedBy(e.target.value)} maxLength={200} className={inputCls} placeholder="Techniker / Firma" /></label>
        {type === "Briefing" && (
          <label className={labelCls}>Eingewiesene Person *
            <select value={employeeId} onChange={(e) => setEmployeeId(e.target.value)} className={inputCls}>
              <option value="">Bitte wählen</option>
              {employees.map((e) => <option key={e.id} value={e.id}>{e.name}</option>)}
            </select>
          </label>
        )}
      </div>
      <label className={labelCls}>Beschreibung *
        <textarea value={description} onChange={(e) => setDescription(e.target.value)} rows={2} maxLength={2000} className={inputCls}
          placeholder="z. B. Jährliche Wartung, Kühlung geprüft, Ergebnis: in Ordnung" />
      </label>
      {error && <p className="text-xs text-red-600">{error}</p>}
      <div className="flex gap-2 justify-end">
        <button type="button" onClick={onCancel} className={ghostBtn}>Abbrechen</button>
        <button type="button" onClick={save} disabled={busy || !type || !description.trim() || (type === "Briefing" && !employeeId)} className={primaryBtn}>
          {busy ? <Loader2 size={13} className="animate-spin" /> : "Eintrag speichern"}
        </button>
      </div>
    </div>
  );
}

// ── Protokolle ───────────────────────────────────────────────────

function ProtocolsTab() {
  const [search, setSearch] = useState("");
  const [items, setItems] = useState<NisvProtocolListItem[] | null>(null);
  const [error, setError] = useState<string | null>(null);

  const load = useCallback((term: string) => {
    setItems(null);
    nisvApi.searchProtocols(term).then(setItems).catch((err) => setError(apiErrorMessage(err)));
  }, []);
  useEffect(() => { load(""); }, [load]);

  async function print(item: NisvProtocolListItem) {
    try {
      const ok = item.kind === "Consultation"
        ? printConsultation(await nisvApi.getConsultation(item.id))
        : printTreatment(await nisvApi.getTreatment(item.id));
      if (!ok) setError("Das Druckfenster wurde blockiert. Bitte Pop-ups für diese Seite erlauben.");
    } catch (err) {
      setError(apiErrorMessage(err));
    }
  }

  return (
    <div className={card}>
      <form onSubmit={(e) => { e.preventDefault(); load(search); }} className="flex gap-2 mb-3">
        <div className="relative flex-1">
          <Search size={14} className="absolute left-2.5 top-1/2 -translate-y-1/2 text-gb-textSecondary" />
          <input value={search} onChange={(e) => setSearch(e.target.value)} placeholder="Nach Kundenname suchen"
            className="w-full border border-[#ECEBF2] rounded-lg pl-8 pr-3 py-2 text-sm" />
        </div>
        <button type="submit" className={primaryBtn}>Suchen</button>
      </form>
      <p className="text-xs text-gb-textSecondary mb-2">Neue Protokolle legen Sie in der Kundenkartei an (Kunden → Kunde öffnen → NiSV-Dokumentation).</p>
      {error && <p className="text-xs text-red-600 bg-red-50 rounded-lg px-3 py-2 mb-2">{error}</p>}
      {!items ? <Loader2 size={16} className="animate-spin text-gb-textSecondary" /> : items.length === 0 ? (
        <p className="text-sm text-gb-textSecondary">Keine Protokolle gefunden.</p>
      ) : (
        <ul className="divide-y divide-[#ECEBF2]">
          {items.map((i) => (
            <li key={`${i.kind}-${i.id}`} className={`py-2 flex items-center gap-3 ${i.voided ? "opacity-60" : ""}`}>
              <span className="text-xs text-gb-textSecondary w-36 shrink-0">{formatDateTime(i.at)}</span>
              <span className="text-sm text-[#1E1E1E] flex-1 min-w-0 truncate">
                {i.customerName} <span className="text-gb-textSecondary text-xs">· {i.kind === "Consultation" ? "Beratung" : "Behandlung"} · {NISV_TECH_LABELS[i.technology]} · {i.by}</span>
              </span>
              {i.voided && <StatusChip tone="bad">storniert</StatusChip>}
              <button type="button" title="Drucken / PDF" onClick={() => print(i)} className="p-1 text-gb-textSecondary hover:text-[#1E1E1E]"><Printer size={14} /></button>
            </li>
          ))}
        </ul>
      )}
    </div>
  );
}
