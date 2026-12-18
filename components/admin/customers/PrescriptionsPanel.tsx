// components/admin/customers/PrescriptionsPanel.tsx
// Physio: Verordnungen eines Patienten (Einheiten, Restzähler, Behandlungsbeginn), Serientermine
// in einem Schritt und Kasse/privat. Renders nothing for other industries.
"use client";

import { useCallback, useEffect, useState } from "react";
import { FileText, Plus, Loader2, CalendarPlus, AlertTriangle, X, Check, Archive, ArchiveRestore } from "lucide-react";
import { prescriptionsApi, type Prescription, type PrescriptionList, type SeriesSlot } from "@/lib/api/prescriptions";
import { industryFeaturesApi } from "@/lib/api/industryFeatures";
import { serviceExtrasApi } from "@/lib/api/serviceExtras";
import { getEmployees } from "@/lib/api/employees";

const inputCls = "mt-1 w-full border border-[#ECEBF2] rounded-lg px-2.5 py-1.5 text-sm text-[#1E1E1E] bg-white";
const labelCls = "block text-[11px] font-medium text-gb-textSecondary";
const apiError = (err: any) => err?.response?.data?.message ?? "Das hat leider nicht geklappt.";
const fmt = (v: string | null) => (v ? new Date(`${v}T00:00:00`).toLocaleDateString("de-DE") : "–");
const todayIso = () => new Date().toISOString().slice(0, 10);

export function PrescriptionsPanel({ customerId }: { customerId: string }) {
  const [enabled, setEnabled] = useState(false);
  const [data, setData] = useState<PrescriptionList | null>(null);
  const [services, setServices] = useState<{ id: string; name: string }[]>([]);
  const [employees, setEmployees] = useState<{ id: string; name: string }[]>([]);
  const [showForm, setShowForm] = useState(false);
  const [seriesFor, setSeriesFor] = useState<Prescription | null>(null);
  const [error, setError] = useState<string | null>(null);

  const load = useCallback(() => {
    prescriptionsApi.forCustomer(customerId).then(setData).catch((err) => setError(apiError(err)));
  }, [customerId]);

  useEffect(() => {
    industryFeaturesApi.isAvailable("prescriptions").then((ok) => {
      setEnabled(ok);
      if (!ok) return;
      load();
      serviceExtrasApi.getServices().then((s) => setServices(s.filter((x) => x.isActive).map((x) => ({ id: x.id, name: x.name })))).catch(() => {});
      getEmployees(true).then((e) => setEmployees(e.map((x) => ({ id: x.id, name: x.name })))).catch(() => {});
    });
  }, [load]);

  if (!enabled || !data) return null;

  const open = data.prescriptions.filter((p) => !p.closedAt);
  const closed = data.prescriptions.filter((p) => p.closedAt);

  async function setInsurance(value: string) {
    try {
      await prescriptionsApi.setInsurance(customerId, value || null);
      setData((d) => d && { ...d, insuranceType: value || null });
    } catch (err) {
      setError(apiError(err));
    }
  }

  async function toggleClosed(p: Prescription) {
    try {
      await prescriptionsApi.close(p.id, !p.closedAt);
      load();
    } catch (err) {
      setError(apiError(err));
    }
  }

  return (
    <div className="bg-[#F6F5FA] rounded-xl p-4 border border-[#ECEBF2]/20 space-y-3">
      <div className="flex items-center justify-between gap-2 flex-wrap">
        <h3 className="font-semibold text-[#1E1E1E] text-sm flex items-center gap-1.5"><FileText size={14} className="text-[#6355E4]" /> Verordnungen</h3>
        <div className="flex items-center gap-2">
          <select value={data.insuranceType ?? ""} onChange={(e) => setInsurance(e.target.value)}
            className="border border-[#ECEBF2] rounded-lg px-2 py-1 text-xs bg-white" aria-label="Versicherung">
            <option value="">Versicherung: –</option>
            {data.insuranceTypes.map((t) => <option key={t} value={t}>{t}</option>)}
          </select>
          {!showForm && (
            <button type="button" onClick={() => setShowForm(true)}
              className="inline-flex items-center gap-1 px-2.5 py-1.5 rounded-lg text-xs font-semibold bg-[#6355E4] text-white hover:bg-[#5145c9]">
              <Plus size={12} /> Verordnung
            </button>
          )}
        </div>
      </div>
      {error && <p className="text-xs text-red-600">{error}</p>}

      {showForm && (
        <PrescriptionForm customerId={customerId} services={services} payerTypes={data.payerTypes}
          onCancel={() => setShowForm(false)} onSaved={() => { setShowForm(false); load(); }} />
      )}

      {open.length === 0 && !showForm && <p className="text-xs text-gb-textSecondary">Keine offene Verordnung.</p>}
      {open.map((p) => (
        <PrescriptionCard key={p.id} p={p} onSeries={() => setSeriesFor(p)} onToggleClosed={() => toggleClosed(p)} />
      ))}
      {closed.length > 0 && (
        <details className="text-xs">
          <summary className="cursor-pointer text-gb-textSecondary">Abgeschlossene Verordnungen ({closed.length})</summary>
          <div className="mt-2 space-y-2">
            {closed.map((p) => <PrescriptionCard key={p.id} p={p} onToggleClosed={() => toggleClosed(p)} />)}
          </div>
        </details>
      )}

      {seriesFor && (
        <SeriesDialog prescription={seriesFor} employees={employees} onClose={() => setSeriesFor(null)} onDone={() => { setSeriesFor(null); load(); }} />
      )}
    </div>
  );
}

function PrescriptionCard({ p, onSeries, onToggleClosed }: { p: Prescription; onSeries?: () => void; onToggleClosed: () => void }) {
  const pct = Math.min(100, Math.round((p.used / Math.max(1, p.units)) * 100));
  const next = p.appointments.find((a) => a.date >= todayIso() && a.status !== "Cancelled" && a.status !== "NoShow");
  return (
    <div className={`bg-white rounded-lg border border-[#ECEBF2]/60 p-3 space-y-2 ${p.closedAt ? "opacity-70" : ""}`}>
      <div className="flex items-start justify-between gap-2">
        <div>
          <p className="text-sm font-semibold text-[#1E1E1E]">{p.units}× {p.remedy}{p.frequency ? ` · ${p.frequency}` : ""}</p>
          <p className="text-[11px] text-gb-textSecondary">
            Ausgestellt {fmt(p.issuedOn)}{p.physician ? ` von ${p.physician}` : ""} · {p.payerType} · Beginn bis {fmt(p.startBy)}
          </p>
        </div>
        <div className="flex gap-1 shrink-0">
          {onSeries && p.remaining > 0 && (
            <button type="button" onClick={onSeries} className="inline-flex items-center gap-1 px-2 py-1 rounded-lg text-[11px] font-semibold border border-[#ECEBF2] text-[#6355E4] hover:bg-[#F6F5FA]">
              <CalendarPlus size={12} /> Serie planen
            </button>
          )}
          <button type="button" onClick={onToggleClosed} title={p.closedAt ? "Wieder öffnen" : "Abschließen"} className="p-1 text-gb-textSecondary hover:text-[#1E1E1E]">
            {p.closedAt ? <ArchiveRestore size={14} /> : <Archive size={14} />}
          </button>
        </div>
      </div>
      <div>
        <div className="h-2 rounded-full bg-[#ECEBF2] overflow-hidden">
          <div className="h-full bg-[#6355E4]" style={{ width: `${pct}%` }} />
        </div>
        <p className="text-[11px] text-gb-textSecondary mt-1">
          {p.used} von {p.units} Einheiten verplant · {p.completed} durchgeführt · <span className="font-semibold text-[#1E1E1E]">{p.remaining} übrig</span>
          {next && ` · nächster Termin ${fmt(next.date)} ${next.startTime}`}
        </p>
      </div>
      {p.warnings.map((w) => (
        <p key={w} className="text-[11px] text-amber-700 flex items-center gap-1"><AlertTriangle size={11} /> {w}</p>
      ))}
    </div>
  );
}

function PrescriptionForm({ customerId, services, payerTypes, onCancel, onSaved }: {
  customerId: string; services: { id: string; name: string }[]; payerTypes: string[]; onCancel: () => void; onSaved: () => void;
}) {
  const [f, setF] = useState({ issuedOn: todayIso(), startBy: "", physician: "", remedy: "", serviceId: "", units: "6", frequency: "", payerType: payerTypes[0] ?? "Kasse", notes: "" });
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const set = (k: keyof typeof f) => (e: React.ChangeEvent<HTMLInputElement | HTMLSelectElement>) => setF((x) => ({ ...x, [k]: e.target.value }));

  async function save() {
    setBusy(true);
    setError(null);
    try {
      await prescriptionsApi.create({
        customerId, issuedOn: f.issuedOn, startBy: f.startBy || null, physician: f.physician || null, remedy: f.remedy,
        serviceId: f.serviceId || null, units: Number(f.units), frequency: f.frequency || null, payerType: f.payerType, notes: f.notes || null,
      });
      onSaved();
    } catch (err) {
      setError(apiError(err));
    } finally {
      setBusy(false);
    }
  }

  return (
    <div className="bg-white rounded-lg border border-[#ECEBF2] p-3 space-y-2">
      <div className="grid grid-cols-2 sm:grid-cols-4 gap-2">
        <label className={labelCls}>Heilmittel *<input value={f.remedy} onChange={set("remedy")} maxLength={100} className={inputCls} placeholder="z. B. KG, MT, MLD" /></label>
        <label className={labelCls}>Einheiten *<input value={f.units} onChange={set("units")} inputMode="numeric" className={inputCls} /></label>
        <label className={labelCls}>Frequenz<input value={f.frequency} onChange={set("frequency")} maxLength={50} className={inputCls} placeholder="z. B. 1–2× pro Woche" /></label>
        <label className={labelCls}>Kostenträger
          <select value={f.payerType} onChange={set("payerType")} className={inputCls}>{payerTypes.map((t) => <option key={t} value={t}>{t}</option>)}</select>
        </label>
        <label className={labelCls}>Ausgestellt am *<input type="date" value={f.issuedOn} onChange={set("issuedOn")} className={inputCls} /></label>
        <label className={labelCls}>Beginn spätestens<input type="date" value={f.startBy} onChange={set("startBy")} className={inputCls} /></label>
        <label className={labelCls}>Ärztin / Arzt<input value={f.physician} onChange={set("physician")} maxLength={200} className={inputCls} /></label>
        <label className={labelCls}>Leistung (für Termine)
          <select value={f.serviceId} onChange={set("serviceId")} className={inputCls}>
            <option value="">–</option>
            {services.map((s) => <option key={s.id} value={s.id}>{s.name}</option>)}
          </select>
        </label>
      </div>
      <label className={labelCls}>Notiz<input value={f.notes} onChange={set("notes")} maxLength={1000} className={inputCls} /></label>
      <p className="text-[11px] text-gb-textSecondary">Ohne Angabe gilt als spätester Behandlungsbeginn: 28 Tage nach Ausstellung.</p>
      {error && <p className="text-xs text-red-600">{error}</p>}
      <div className="flex gap-2 justify-end">
        <button type="button" onClick={onCancel} className="px-3 py-1.5 rounded-lg text-xs font-semibold text-gb-textSecondary hover:bg-[#F6F5FA]">Abbrechen</button>
        <button type="button" onClick={save} disabled={busy || !f.remedy.trim()}
          className="px-3 py-1.5 rounded-lg text-xs font-semibold bg-[#6355E4] text-white hover:bg-[#5145c9] disabled:opacity-40">
          {busy ? <Loader2 size={12} className="animate-spin" /> : "Speichern"}
        </button>
      </div>
    </div>
  );
}

function SeriesDialog({ prescription, employees, onClose, onDone }: {
  prescription: Prescription; employees: { id: string; name: string }[]; onClose: () => void; onDone: () => void;
}) {
  const [f, setF] = useState({ firstDate: todayIso(), startTime: "10:00", intervalDays: "7", count: String(prescription.remaining), employeeId: employees[0]?.id ?? "" });
  const [preview, setPreview] = useState<SeriesSlot[] | null>(null);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [result, setResult] = useState<string | null>(null);
  const set = (k: keyof typeof f) => (e: React.ChangeEvent<HTMLInputElement | HTMLSelectElement>) => { setF((x) => ({ ...x, [k]: e.target.value })); setPreview(null); };
  const req = () => ({ firstDate: f.firstDate, startTime: f.startTime, intervalDays: Number(f.intervalDays), count: Number(f.count), employeeId: f.employeeId });

  async function check() {
    setBusy(true);
    setError(null);
    try {
      setPreview(await prescriptionsApi.previewSeries(prescription.id, req()));
    } catch (err) {
      setError(apiError(err));
    } finally {
      setBusy(false);
    }
  }

  async function book() {
    setBusy(true);
    setError(null);
    try {
      const r = await prescriptionsApi.createSeries(prescription.id, req());
      setResult(`${r.created.length} Termin${r.created.length === 1 ? "" : "e"} gebucht${r.skipped.length ? `, ${r.skipped.length} übersprungen` : ""}.`);
      setTimeout(onDone, 1200);
    } catch (err) {
      setError(apiError(err));
    } finally {
      setBusy(false);
    }
  }

  const free = preview?.filter((p) => p.available).length ?? 0;

  return (
    <div className="fixed inset-0 z-[60] flex items-center justify-center bg-black/40 p-4" role="dialog" aria-modal="true">
      <div className="w-full max-w-lg bg-white rounded-2xl shadow-xl p-5 space-y-3 max-h-[90vh] overflow-y-auto">
        <div className="flex items-start justify-between">
          <div>
            <p className="font-bold text-[#1E1E1E]">Serientermine planen</p>
            <p className="text-xs text-gb-textSecondary">{prescription.units}× {prescription.remedy} · noch {prescription.remaining} Einheiten</p>
          </div>
          <button type="button" onClick={onClose} className="p-1 text-gb-textSecondary"><X size={16} /></button>
        </div>
        <div className="grid grid-cols-2 gap-2">
          <label className={labelCls}>Erster Termin<input type="date" value={f.firstDate} min={todayIso()} onChange={set("firstDate")} className={inputCls} /></label>
          <label className={labelCls}>Uhrzeit<input type="time" value={f.startTime} onChange={set("startTime")} className={inputCls} /></label>
          <label className={labelCls}>Alle … Tage<input value={f.intervalDays} onChange={set("intervalDays")} inputMode="numeric" className={inputCls} /></label>
          <label className={labelCls}>Anzahl Termine<input value={f.count} onChange={set("count")} inputMode="numeric" className={inputCls} /></label>
          <label className={`${labelCls} col-span-2`}>Therapeut:in
            <select value={f.employeeId} onChange={set("employeeId")} className={inputCls}>
              {employees.map((e) => <option key={e.id} value={e.id}>{e.name}</option>)}
            </select>
          </label>
        </div>
        {preview && (
          <ul className="divide-y divide-[#ECEBF2] border border-[#ECEBF2] rounded-lg">
            {preview.map((p) => (
              <li key={p.date} className="px-3 py-1.5 flex items-center justify-between text-sm">
                <span>{new Date(`${p.date}T00:00:00`).toLocaleDateString("de-DE", { weekday: "short", day: "2-digit", month: "2-digit", year: "numeric" })} · {p.startTime}</span>
                {p.available
                  ? <span className="text-[#17A398] text-xs font-semibold flex items-center gap-1"><Check size={12} /> frei</span>
                  : <span className="text-red-600 text-xs">{p.reason}</span>}
              </li>
            ))}
          </ul>
        )}
        {error && <p className="text-xs text-red-600">{error}</p>}
        {result && <p className="text-xs text-[#17A398] font-semibold">{result}</p>}
        <div className="flex gap-2 justify-end">
          <button type="button" onClick={check} disabled={busy || !f.employeeId}
            className="px-3 py-2 rounded-lg text-xs font-semibold border border-[#ECEBF2] text-[#1E1E1E] hover:bg-[#F6F5FA] disabled:opacity-40">
            Verfügbarkeit prüfen
          </button>
          <button type="button" onClick={book} disabled={busy || !preview || free === 0 || !!result}
            className="px-3 py-2 rounded-lg text-xs font-semibold bg-[#6355E4] text-white hover:bg-[#5145c9] disabled:opacity-40">
            {busy ? <Loader2 size={12} className="animate-spin" /> : `${free} freie Termine buchen`}
          </button>
        </div>
        <p className="text-[11px] text-gb-textSecondary">Belegte Termine werden übersprungen. Für Serientermine gehen keine einzelnen Bestätigungsmails raus.</p>
      </div>
    </div>
  );
}
