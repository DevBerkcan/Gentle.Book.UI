// components/admin/customers/CustomerNisvPanel.tsx
// Kundenkartei: NiSV documentation of one customer — Beratungsprotokoll + Einverständnis
// (with signature) and Behandlungsprotokolle. Renders nothing when the studio has neither the
// module switched on nor any NiSV data (e.g. non-Beauty studios). Protocols are immutable:
// only "stornieren" with a reason, never edit/delete (see NisvController).
"use client";

import { useCallback, useEffect, useState } from "react";
import { ShieldCheck, Loader2, Plus, Printer, Ban, FileSignature, Stethoscope } from "lucide-react";
import {
  nisvApi, apiErrorMessage, NISV_TECH_LABELS, NISV_TECHNOLOGIES,
  type NisvSettings, type NisvCustomerProtocols, type NisvTechnology, type NisvEmployee, type NisvDevice, type NisvService,
} from "@/lib/api/nisv";
import {
  SignaturePad, printConsultation, printTreatment, formatDateTime, StatusChip, todayIso,
  inputCls, labelCls, primaryBtn, ghostBtn,
} from "@/components/admin/nisv/NisvShared";
import { usePrompt } from "@/components/PromptDialog";
import { DictationButton } from "@/components/admin/dictation/DictationButton";

type FormKind = "consultation" | "treatment" | null;

export function CustomerNisvPanel({ customerId, customerName }: { customerId: string; customerName?: string }) {
  const { prompt, dialog } = usePrompt();
  const [settings, setSettings] = useState<NisvSettings | null>(null);
  const [data, setData] = useState<NisvCustomerProtocols | null>(null);
  const [loading, setLoading] = useState(true);
  const [form, setForm] = useState<FormKind>(null);
  const [error, setError] = useState<string | null>(null);
  const [busy, setBusy] = useState(false);

  const [employees, setEmployees] = useState<NisvEmployee[]>([]);
  const [devices, setDevices] = useState<NisvDevice[]>([]);
  const [services, setServices] = useState<NisvService[]>([]);

  const load = useCallback(async () => {
    setLoading(true);
    try {
      const s = await nisvApi.getSettings();
      setSettings(s);
      if (s.enabled || s.hasData) setData(await nisvApi.getCustomerProtocols(customerId));
    } catch {
      setSettings(null); // 403/404/old backend → hide the panel
    } finally {
      setLoading(false);
    }
  }, [customerId]);

  useEffect(() => { void load(); }, [load]);

  useEffect(() => {
    if (!form || employees.length > 0) return;
    Promise.all([nisvApi.getEmployees(), nisvApi.getDevices(), nisvApi.getServices()])
      .then(([e, d, s]) => { setEmployees(e.filter((x) => x.isActive)); setDevices(d.filter((x) => !x.decommissionedOn)); setServices(s.filter((x) => x.technology)); })
      .catch(() => {});
  }, [form, employees.length]);

  if (loading) {
    return (
      <div className="bg-[#F6F5FA] rounded-xl p-4 border border-[#ECEBF2]/20 flex items-center gap-2 text-xs text-gb-textSecondary">
        <Loader2 size={13} className="animate-spin" /> NiSV-Dokumentation wird geladen …
      </div>
    );
  }
  if (!settings || !(settings.enabled || settings.hasData) || !data) return null;

  const consultedTechs = new Set(data.consultations.filter((c) => !c.voidedAt).map((c) => c.technology));

  async function voidProtocol(kind: "consultation" | "treatment", id: string) {
    const reason = await prompt({
      title: "Protokoll stornieren",
      message: "Protokolle werden nie gelöscht, sondern mit Begründung als storniert markiert und bleiben 10 Jahre gespeichert.",
      label: "Grund der Stornierung",
      placeholder: "z. B. falsche Kundin ausgewählt",
    });
    if (!reason) return;
    try {
      if (kind === "consultation") await nisvApi.voidConsultation(id, reason);
      else await nisvApi.voidTreatment(id, reason);
      await load();
    } catch (err) {
      setError(apiErrorMessage(err));
    }
  }

  async function printProtocol(kind: "consultation" | "treatment", id: string) {
    try {
      const ok = kind === "consultation"
        ? printConsultation(await nisvApi.getConsultation(id))
        : printTreatment(await nisvApi.getTreatment(id));
      if (!ok) setError("Das Druckfenster wurde blockiert. Bitte Pop-ups für diese Seite erlauben.");
    } catch (err) {
      setError(apiErrorMessage(err));
    }
  }

  return (
    <div className="bg-[#F6F5FA] rounded-xl p-4 border border-[#ECEBF2]/20 space-y-3" data-testid="customer-nisv-panel">
      {dialog}
      <div className="flex items-center justify-between gap-2">
        <h3 className="font-semibold text-[#1E1E1E] text-sm flex items-center gap-1.5">
          <ShieldCheck size={14} className="text-[#6355E4]" /> NiSV-Dokumentation
        </h3>
        {settings.enabled && !form && (
          <div className="flex gap-3">
            <button type="button" onClick={() => { setForm("consultation"); setError(null); }}
              className="flex items-center gap-1 text-xs font-semibold text-[#6355E4] hover:underline">
              <Plus size={13} /> Beratung
            </button>
            <button type="button" onClick={() => { setForm("treatment"); setError(null); }}
              className="flex items-center gap-1 text-xs font-semibold text-[#6355E4] hover:underline">
              <Plus size={13} /> Behandlung
            </button>
          </div>
        )}
      </div>

      {!settings.enabled && (
        <p className="text-xs text-gb-textSecondary">Das NiSV-Modul ist ausgeschaltet. Bestehende Protokolle bleiben lesbar.</p>
      )}

      {error && <p className="text-xs text-red-600 bg-red-50 rounded-lg px-3 py-2">{error}</p>}

      {form === "consultation" && (
        <ConsultationForm
          customerId={customerId}
          customerName={customerName ?? data.customerName}
          employees={employees}
          services={services}
          technologies={settings.technologies.map((x) => x.key)}
          busy={busy}
          onCancel={() => { setForm(null); setError(null); }}
          onSubmit={async (payload) => {
            setBusy(true); setError(null);
            try { await nisvApi.createConsultation(payload); setForm(null); await load(); }
            catch (err) { setError(apiErrorMessage(err)); }
            finally { setBusy(false); }
          }}
        />
      )}

      {form === "treatment" && (
        <TreatmentForm
          customerId={customerId}
          employees={employees}
          devices={devices}
          services={services}
          consultedTechs={consultedTechs}
          busy={busy}
          onCancel={() => { setForm(null); setError(null); }}
          onSubmit={async (payload) => {
            setBusy(true); setError(null);
            try { await nisvApi.createTreatment(payload); setForm(null); await load(); }
            catch (err) { setError(apiErrorMessage(err)); }
            finally { setBusy(false); }
          }}
        />
      )}

      {/* Beratungsprotokolle */}
      <div className="space-y-1.5">
        <p className="text-[11px] font-semibold uppercase tracking-wide text-gb-textSecondary">Beratung & Einverständnis</p>
        {data.consultations.length === 0 && (
          <p className="text-xs text-gb-textSecondary">Noch keine Beratung dokumentiert. Vor der ersten Behandlung erforderlich.</p>
        )}
        {data.consultations.map((c) => (
          <div key={c.id} className={`bg-white rounded-lg border border-[#ECEBF2] px-3 py-2 flex items-center gap-2 ${c.voidedAt ? "opacity-60" : ""}`}>
            <FileSignature size={14} className="text-[#6355E4] shrink-0" />
            <div className="min-w-0 flex-1">
              <p className="text-xs font-semibold text-[#1E1E1E] truncate">{NISV_TECH_LABELS[c.technology]}{c.serviceName ? ` · ${c.serviceName}` : ""}</p>
              <p className="text-[11px] text-gb-textSecondary">{formatDateTime(c.consultedAt)} · {c.consultantName}{c.hasSignature ? " · unterschrieben" : ""}</p>
            </div>
            {c.voidedAt ? <StatusChip tone="bad">storniert</StatusChip> : <StatusChip tone="ok">gültig</StatusChip>}
            <button type="button" title="Drucken / PDF" onClick={() => printProtocol("consultation", c.id)} className="p-1 text-gb-textSecondary hover:text-[#1E1E1E]"><Printer size={14} /></button>
            {!c.voidedAt && settings.enabled && (
              <button type="button" title="Stornieren" onClick={() => voidProtocol("consultation", c.id)} className="p-1 text-gb-textSecondary hover:text-red-600"><Ban size={14} /></button>
            )}
          </div>
        ))}
      </div>

      {/* Behandlungsprotokolle */}
      <div className="space-y-1.5">
        <p className="text-[11px] font-semibold uppercase tracking-wide text-gb-textSecondary">Behandlungen</p>
        {data.treatments.length === 0 && <p className="text-xs text-gb-textSecondary">Noch keine Behandlung dokumentiert.</p>}
        {data.treatments.map((r) => (
          <div key={r.id} className={`bg-white rounded-lg border border-[#ECEBF2] px-3 py-2 flex items-center gap-2 ${r.voidedAt ? "opacity-60" : ""}`}>
            <Stethoscope size={14} className="text-[#17A398] shrink-0" />
            <div className="min-w-0 flex-1">
              <p className="text-xs font-semibold text-[#1E1E1E] truncate">
                {r.serviceName ?? NISV_TECH_LABELS[r.technology]}{r.bodyArea ? ` · ${r.bodyArea}` : ""}
              </p>
              <p className="text-[11px] text-gb-textSecondary truncate">
                {formatDateTime(r.treatedAt)} · {r.operatorName}{r.parameters ? ` · ${r.parameters}` : ""}
              </p>
            </div>
            {r.voidedAt && <StatusChip tone="bad">storniert</StatusChip>}
            <button type="button" title="Drucken / PDF" onClick={() => printProtocol("treatment", r.id)} className="p-1 text-gb-textSecondary hover:text-[#1E1E1E]"><Printer size={14} /></button>
            {!r.voidedAt && settings.enabled && (
              <button type="button" title="Stornieren" onClick={() => voidProtocol("treatment", r.id)} className="p-1 text-gb-textSecondary hover:text-red-600"><Ban size={14} /></button>
            )}
          </div>
        ))}
      </div>

      <p className="text-[10px] text-gb-textSecondary">
        Aufbewahrung {settings.retentionYears} Jahre (§ 3 Abs. 2 NiSV), danach automatische Löschung zum Jahresende. Bleibt auch bei Löschung der Kundendaten erhalten.
      </p>
    </div>
  );
}

// ── Beratungsprotokoll ───────────────────────────────────────────

function ConsultationForm({
  customerId, customerName, employees, services, technologies, busy, onCancel, onSubmit,
}: {
  customerId: string; customerName: string; employees: NisvEmployee[]; services: NisvService[];
  technologies: NisvTechnology[]; busy: boolean; onCancel: () => void;
  onSubmit: (p: Parameters<typeof nisvApi.createConsultation>[0]) => void;
}) {
  const [technology, setTechnology] = useState<NisvTechnology | "">("");
  const [serviceId, setServiceId] = useState("");
  const [employeeId, setEmployeeId] = useState("");
  const [consultantName, setConsultantName] = useState("");
  const [birthDate, setBirthDate] = useState("");
  const [explainedProcedure, setExplainedProcedure] = useState(false);
  const [explainedRisks, setExplainedRisks] = useState(false);
  const [explainedAlternatives, setExplainedAlternatives] = useState(false);
  const [plan, setPlan] = useState("");
  const [medical, setMedical] = useState(false);
  const [medicalNote, setMedicalNote] = useState("");
  const [contra, setContra] = useState("");
  const [notes, setNotes] = useState("");
  const [consent, setConsent] = useState(false);
  const [signer, setSigner] = useState(customerName);
  const [signature, setSignature] = useState<string | null>(null);

  const servicesForTech = services.filter((s) => !technology || s.technology === technology);
  const canSubmit = technology && plan.trim() && explainedProcedure && explainedRisks && explainedAlternatives
    && consent && signer.trim() && (employeeId || consultantName.trim());

  return (
    <div className="bg-white rounded-lg border border-[#ECEBF2] p-3 space-y-3">
      <p className="text-xs font-semibold text-[#1E1E1E]">Beratungsprotokoll mit Einverständniserklärung</p>
      <div className="grid grid-cols-1 sm:grid-cols-2 gap-2">
        <label className={labelCls}>Technik *
          <select value={technology} onChange={(e) => { setTechnology(e.target.value as NisvTechnology); setServiceId(""); }} className={inputCls}>
            <option value="">Bitte wählen</option>
            {(technologies.length ? technologies : []).map((t) => <option key={t} value={t}>{NISV_TECH_LABELS[t]}</option>)}
          </select>
        </label>
        <label className={labelCls}>Leistung
          <select value={serviceId} onChange={(e) => setServiceId(e.target.value)} className={inputCls}>
            <option value="">–</option>
            {servicesForTech.map((s) => <option key={s.id} value={s.id}>{s.name}</option>)}
          </select>
        </label>
        <label className={labelCls}>Beratende Person *
          <select value={employeeId} onChange={(e) => setEmployeeId(e.target.value)} className={inputCls}>
            <option value="">Andere Person (Name eintragen)</option>
            {employees.map((e) => <option key={e.id} value={e.id}>{e.name}</option>)}
          </select>
        </label>
        {!employeeId ? (
          <label className={labelCls}>Name der beratenden Person *
            <input value={consultantName} onChange={(e) => setConsultantName(e.target.value)} maxLength={200} className={inputCls} />
          </label>
        ) : <div />}
        <label className={labelCls}>Geburtsdatum Kundin/Kunde
          <input type="date" value={birthDate} max={todayIso()} onChange={(e) => setBirthDate(e.target.value)} className={inputCls} />
        </label>
      </div>

      <div className="space-y-1.5">
        <p className={labelCls}>Aufklärung nach § 3 Abs. 1 Nr. 6 NiSV *</p>
        <Check checked={explainedProcedure} onChange={setExplainedProcedure}>a) Anwendung und Wirkungen erklärt</Check>
        <Check checked={explainedRisks} onChange={setExplainedRisks}>b) Gesundheitliche Risiken und Nebenwirkungen erklärt</Check>
        <Check checked={explainedAlternatives} onChange={setExplainedAlternatives}>c) Alternative Behandlungsmöglichkeiten erklärt</Check>
      </div>
      <label className={labelCls}>d) Individueller Behandlungsplan *
        <textarea value={plan} onChange={(e) => setPlan(e.target.value)} rows={3} maxLength={4000} className={inputCls}
          placeholder="z. B. 6 Sitzungen Achseln, Abstand 4–6 Wochen, Diodenlaser, Hauttyp II" />
      </label>
      <Check checked={medical} onChange={setMedical}>e) Vorherige ärztliche Abklärung empfohlen</Check>
      {medical && (
        <input value={medicalNote} onChange={(e) => setMedicalNote(e.target.value)} maxLength={2000} className={inputCls}
          placeholder="Grund, z. B. auffälliges Muttermal im Behandlungsareal" />
      )}
      <label className={labelCls}>Ausschlusskriterien / Kontraindikationen geprüft
        <textarea value={contra} onChange={(e) => setContra(e.target.value)} rows={2} maxLength={4000} className={inputCls}
          placeholder="z. B. keine Schwangerschaft, keine photosensibilisierenden Medikamente, keine frische Bräune" />
      </label>
      <label className={labelCls}>Weitere Notizen
        <textarea value={notes} onChange={(e) => setNotes(e.target.value)} rows={2} maxLength={4000} className={inputCls} />
      </label>

      <div className="rounded-lg bg-[#F6F5FA] p-3 space-y-2">
        <Check checked={consent} onChange={setConsent}>
          Die Kundin / der Kunde wurde wie oben beraten, konnte Fragen stellen und ist mit der Anwendung einverstanden. *
        </Check>
        <label className={labelCls}>Name der unterschreibenden Person *
          <input value={signer} onChange={(e) => setSigner(e.target.value)} maxLength={250} className={inputCls} />
        </label>
        <SignaturePad onChange={setSignature} />
      </div>

      <div className="flex gap-2 justify-end">
        <button type="button" onClick={onCancel} className={ghostBtn}>Abbrechen</button>
        <button type="button" disabled={!canSubmit || busy} className={primaryBtn}
          onClick={() => onSubmit({
            customerId, technology: technology as NisvTechnology, serviceId: serviceId || null,
            employeeId: employeeId || null, consultantName: employeeId ? null : consultantName,
            customerBirthDate: birthDate || null, explainedProcedure, explainedRisks, explainedAlternatives,
            treatmentPlan: plan, medicalClarificationAdvised: medical, medicalClarificationNote: medical ? medicalNote : null,
            contraindicationNotes: contra || null, notes: notes || null, consentGiven: consent, consentSignerName: signer,
            signatureDataUrl: signature,
          })}>
          {busy ? <Loader2 size={13} className="animate-spin" /> : "Protokoll speichern"}
        </button>
      </div>
      <p className="text-[10px] text-gb-textSecondary">Gespeicherte Protokolle können nicht mehr geändert, nur storniert werden.</p>
    </div>
  );
}

// ── Behandlungsprotokoll ─────────────────────────────────────────

function TreatmentForm({
  customerId, employees, devices, services, consultedTechs, busy, onCancel, onSubmit,
}: {
  customerId: string; employees: NisvEmployee[]; devices: NisvDevice[]; services: NisvService[];
  consultedTechs: Set<NisvTechnology>; busy: boolean; onCancel: () => void;
  onSubmit: (p: Parameters<typeof nisvApi.createTreatment>[0]) => void;
}) {
  const [technology, setTechnology] = useState<NisvTechnology | "">(consultedTechs.size === 1 ? [...consultedTechs][0] : "");
  const [serviceId, setServiceId] = useState("");
  const [employeeId, setEmployeeId] = useState("");
  const [deviceId, setDeviceId] = useState("");
  const [bodyArea, setBodyArea] = useState("");
  const [skinType, setSkinType] = useState("");
  const [parameters, setParameters] = useState("");
  const [deviceCheck, setDeviceCheck] = useState(false);
  const [contraChecked, setContraChecked] = useState(false);
  const [testPatch, setTestPatch] = useState(false);
  const [reaction, setReaction] = useState("");
  const [notes, setNotes] = useState("");

  const today = todayIso();
  const tech = technology || null;
  const qualifiedEmployees = employees.filter((e) =>
    !tech || e.qualifications.some((q) => q.technology === tech && q.certifiedOn <= today && q.validUntil >= today));
  const canSubmit = technology && employeeId && deviceCheck && contraChecked;

  return (
    <div className="bg-white rounded-lg border border-[#ECEBF2] p-3 space-y-3">
      <div className="flex items-center justify-between gap-2">
        <p className="text-xs font-semibold text-[#1E1E1E]">Behandlung dokumentieren</p>
        <DictationButton mode="nisv" label="Protokoll diktieren" onResult={(r) => {
          const f = r.nisv;
          if (!f) return;
          if (f.bodyArea) setBodyArea(f.bodyArea);
          if (f.skinType) setSkinType(f.skinType);
          if (f.parameters) setParameters(f.parameters);
          if (f.skinReaction) setReaction(f.skinReaction);
          if (f.notes) setNotes((n) => (n.trim() ? `${n.trim()}\n${f.notes}` : f.notes!));
        }} />
      </div>
      {consultedTechs.size === 0 && (
        <p className="text-xs text-amber-700 bg-amber-50 rounded-lg px-3 py-2">
          Für diese Kundin / diesen Kunden liegt noch keine Beratung mit Einverständnis vor. Bitte zuerst die Beratung dokumentieren.
        </p>
      )}
      <div className="grid grid-cols-1 sm:grid-cols-2 gap-2">
        <label className={labelCls}>Technik *
          <select value={technology} onChange={(e) => { setTechnology(e.target.value as NisvTechnology); setEmployeeId(""); setDeviceId(""); setServiceId(""); }} className={inputCls}>
            <option value="">Bitte wählen</option>
            {NISV_TECHNOLOGIES.map((t) => (
              <option key={t} value={t} disabled={!consultedTechs.has(t)}>
                {NISV_TECH_LABELS[t]}{consultedTechs.has(t) ? "" : " (keine Beratung)"}
              </option>
            ))}
          </select>
        </label>
        <label className={labelCls}>Leistung
          <select value={serviceId} onChange={(e) => setServiceId(e.target.value)} className={inputCls}>
            <option value="">–</option>
            {services.filter((s) => !tech || s.technology === tech).map((s) => <option key={s.id} value={s.id}>{s.name}</option>)}
          </select>
        </label>
        <label className={labelCls}>Behandelnde Person (mit Fachkunde) *
          <select value={employeeId} onChange={(e) => setEmployeeId(e.target.value)} className={inputCls}>
            <option value="">Bitte wählen</option>
            {qualifiedEmployees.map((e) => <option key={e.id} value={e.id}>{e.name}</option>)}
          </select>
          {tech && qualifiedEmployees.length === 0 && (
            <span className="block mt-1 text-[11px] text-red-600">Niemand hat eine gültige Fachkunde für diese Technik.</span>
          )}
        </label>
        <label className={labelCls}>Gerät
          <select value={deviceId} onChange={(e) => setDeviceId(e.target.value)} className={inputCls}>
            <option value="">–</option>
            {devices.filter((d) => !tech || d.technology === tech).map((d) => <option key={d.id} value={d.id}>{d.name}</option>)}
          </select>
        </label>
        <label className={labelCls}>Behandlungsareal
          <input value={bodyArea} onChange={(e) => setBodyArea(e.target.value)} maxLength={200} className={inputCls} placeholder="z. B. Achseln" />
        </label>
        <label className={labelCls}>Hauttyp (Fitzpatrick)
          <select value={skinType} onChange={(e) => setSkinType(e.target.value)} className={inputCls}>
            <option value="">–</option>
            {["I", "II", "III", "IV", "V", "VI"].map((v) => <option key={v} value={v}>{v}</option>)}
          </select>
        </label>
      </div>
      <label className={labelCls}>Geräteparameter
        <input value={parameters} onChange={(e) => setParameters(e.target.value)} maxLength={2000} className={inputCls}
          placeholder="z. B. 810 nm, 16 J/cm², 20 ms, Spot 12 mm" />
      </label>
      <div className="space-y-1.5">
        <Check checked={deviceCheck} onChange={setDeviceCheck}>Funktions- und Zustandsprüfung des Geräts vor der Anwendung durchgeführt (§ 3 Abs. 1 Nr. 4 NiSV) *</Check>
        <Check checked={contraChecked} onChange={setContraChecked}>Ausschlusskriterien / Kontraindikationen vor der Behandlung erneut geprüft *</Check>
        <Check checked={testPatch} onChange={setTestPatch}>Probebehandlung / Testareal</Check>
      </div>
      <label className={labelCls}>Hautreaktion / Verlauf
        <input value={reaction} onChange={(e) => setReaction(e.target.value)} maxLength={2000} className={inputCls} placeholder="z. B. leichte Rötung, nach 10 Min. abgeklungen" />
      </label>
      <label className={labelCls}>Notizen
        <textarea value={notes} onChange={(e) => setNotes(e.target.value)} rows={2} maxLength={4000} className={inputCls} />
      </label>
      <div className="flex gap-2 justify-end">
        <button type="button" onClick={onCancel} className={ghostBtn}>Abbrechen</button>
        <button type="button" disabled={!canSubmit || busy} className={primaryBtn}
          onClick={() => onSubmit({
            customerId, technology: technology as NisvTechnology, serviceId: serviceId || null, employeeId,
            deviceId: deviceId || null, bodyArea: bodyArea || null, skinType: skinType || null, parameters: parameters || null,
            deviceCheckDone: deviceCheck, contraindicationsChecked: contraChecked, testPatch,
            skinReaction: reaction || null, notes: notes || null,
          })}>
          {busy ? <Loader2 size={13} className="animate-spin" /> : "Behandlung speichern"}
        </button>
      </div>
    </div>
  );
}

function Check({ checked, onChange, children }: { checked: boolean; onChange: (v: boolean) => void; children: React.ReactNode }) {
  return (
    <label className="flex items-start gap-2 text-xs text-[#1E1E1E] cursor-pointer">
      <input type="checkbox" checked={checked} onChange={(e) => onChange(e.target.checked)} className="mt-0.5 accent-[#6355E4]" />
      <span>{children}</span>
    </label>
  );
}

