// components/admin/color/ColorRecordPanel.tsx
// Farbkartei (Friseur): colour formulas of a customer — in the Kundenakte (customerId) or in an
// appointment (bookingId, also for the stylist's own appointments). "Letzte Rezeptur übernehmen"
// prefills a new formula from the latest one. Renders nothing for other industries / plans.
"use client";

import { useCallback, useEffect, useState } from "react";
import { Palette, Plus, Copy, Pencil, Trash2, Loader2, X, Save, ChevronDown, ChevronUp } from "lucide-react";
import { colorRecordsApi, type ColorRecord, type SaveColorRecordPayload, type ColorComponent } from "@/lib/api/colorRecords";
import { industryFeaturesApi } from "@/lib/api/industryFeatures";
import { useAuth } from "@/lib/contexts/AuthContext";
import { useConfirm } from "@/components/ConfirmDialog";

const inputCls = "mt-1 w-full border border-[#ECEBF2] rounded-lg px-2.5 py-1.5 text-sm text-[#1E1E1E] bg-white";
const labelCls = "block text-[11px] font-medium text-gb-textSecondary";
const apiError = (err: any) => err?.response?.data?.message ?? "Das hat leider nicht geklappt.";
const fmtDate = (v: string) => new Date(`${v}T00:00:00`).toLocaleDateString("de-DE");
const todayIso = () => {
  const d = new Date();
  return `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, "0")}-${String(d.getDate()).padStart(2, "0")}`;
};

type Draft = Omit<SaveColorRecordPayload, "processingMinutes" | "components"> & { processingMinutes: string; components: ColorComponent[] };

const emptyDraft = (): Draft => ({
  appliedOn: todayIso(), technique: "", brand: "", components: [{ shade: "", amount: "" }], developer: "", mixRatio: "",
  processingMinutes: "", area: "", baseShade: "", targetShade: "", result: "", notes: "",
});

const fromRecord = (r: ColorRecord, keepDate: boolean): Draft => ({
  appliedOn: keepDate ? r.appliedOn : todayIso(),
  technique: r.technique, brand: r.brand ?? "",
  components: r.components.length ? r.components.map((c) => ({ shade: c.shade, amount: c.amount ?? "" })) : [{ shade: "", amount: "" }],
  developer: r.developer ?? "", mixRatio: r.mixRatio ?? "",
  processingMinutes: r.processingMinutes != null ? String(r.processingMinutes) : "",
  area: r.area ?? "", baseShade: r.baseShade ?? "", targetShade: r.targetShade ?? "",
  // A copied formula gets a fresh result/notes — those describe the new appointment.
  result: keepDate ? r.result ?? "" : "", notes: keepDate ? r.notes ?? "" : "",
});

export function ColorRecordPanel({ customerId, bookingId }: { customerId?: string; bookingId?: string }) {
  const { isEmployee, employee } = useAuth();
  const { confirm, dialog } = useConfirm();
  const [enabled, setEnabled] = useState(false);
  const [records, setRecords] = useState<ColorRecord[] | null>(null);
  const [techniques, setTechniques] = useState<string[]>([]);
  // Nail studios use the same card as a Design-Kartei (colours, shape/length) — no developer/processing fields.
  const [isNail, setIsNail] = useState(false);
  const [editing, setEditing] = useState<{ id: string | null; draft: Draft } | null>(null);
  const [showAll, setShowAll] = useState(false);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);

  const load = useCallback(async () => {
    try {
      const data = bookingId ? await colorRecordsApi.forBooking(bookingId) : await colorRecordsApi.forCustomer(customerId!);
      setRecords(data.records);
      setTechniques(data.techniques);
      setIsNail(data.kind === "Nail");
    } catch {
      setEnabled(false);
    }
  }, [bookingId, customerId]);

  useEffect(() => {
    let alive = true;
    setRecords(null);
    setEditing(null);
    industryFeaturesApi.isAvailable("color_records").then((ok) => {
      if (!alive) return;
      setEnabled(ok);
      if (ok) void load();
    });
    return () => { alive = false; };
  }, [load]);

  if (!enabled || !records) return null;

  const canEdit = (r: ColorRecord) => !isEmployee || (r.employeeId != null && r.employeeId === employee?.id);
  const last = records[0];
  const visible = showAll ? records : records.slice(0, 3);

  async function save() {
    if (!editing) return;
    const d = editing.draft;
    const payload: SaveColorRecordPayload = {
      ...d,
      customerId: bookingId ? null : customerId,
      bookingId: bookingId ?? null,
      processingMinutes: d.processingMinutes.trim() === "" ? null : Number(d.processingMinutes),
      components: d.components.filter((c) => c.shade.trim()).map((c) => ({ shade: c.shade.trim(), amount: c.amount?.trim() || null })),
    };
    setBusy(true);
    setError(null);
    try {
      if (editing.id) await colorRecordsApi.update(editing.id, payload);
      else await colorRecordsApi.create(payload);
      setEditing(null);
      await load();
    } catch (err) {
      setError(apiError(err));
    } finally {
      setBusy(false);
    }
  }

  async function remove(r: ColorRecord) {
    if (!(await confirm({ title: "Rezeptur löschen?", message: `Rezeptur vom ${fmtDate(r.appliedOn)} (${r.technique}) wirklich löschen?`, variant: "danger" }))) return;
    try {
      await colorRecordsApi.remove(r.id);
      await load();
    } catch (err) {
      setError(apiError(err));
    }
  }

  const set = (patch: Partial<Draft>) => setEditing((e) => e && { ...e, draft: { ...e.draft, ...patch } });

  return (
    <div className="bg-[#F6F5FA] rounded-xl p-4 border border-[#ECEBF2]/20 space-y-3">
      {dialog}
      <div className="flex items-center justify-between gap-2 flex-wrap">
        <h3 className="font-semibold text-[#1E1E1E] text-sm flex items-center gap-1.5"><Palette size={14} className="text-[#6355E4]" /> {isNail ? "Design-Kartei" : "Farbkartei"}</h3>
        {!editing && (
          <div className="flex gap-2">
            {last && (
              <button type="button" onClick={() => setEditing({ id: null, draft: fromRecord(last, false) })}
                className="inline-flex items-center gap-1 px-2.5 py-1.5 rounded-lg text-xs font-semibold bg-[#6355E4] text-white hover:bg-[#5145c9]">
                <Copy size={12} /> {isNail ? "Letztes Design übernehmen" : "Letzte Rezeptur übernehmen"}
              </button>
            )}
            <button type="button" onClick={() => setEditing({ id: null, draft: emptyDraft() })}
              className="inline-flex items-center gap-1 px-2.5 py-1.5 rounded-lg text-xs font-semibold border border-[#ECEBF2] bg-white text-[#6355E4] hover:bg-[#F6F5FA]">
              <Plus size={12} /> {isNail ? "Neues Design" : "Neue Rezeptur"}
            </button>
          </div>
        )}
      </div>

      {error && <p className="text-xs text-red-600">{error}</p>}

      {editing && (
        <div className="bg-white rounded-lg border border-[#ECEBF2] p-3 space-y-2">
          <div className="grid grid-cols-2 sm:grid-cols-4 gap-2">
            <label className={labelCls}>Datum
              <input type="date" value={editing.draft.appliedOn ?? ""} max={todayIso()} onChange={(e) => set({ appliedOn: e.target.value })} className={inputCls} />
            </label>
            <label className={labelCls}>Technik *
              <select value={editing.draft.technique} onChange={(e) => set({ technique: e.target.value })} className={inputCls}>
                <option value="">Bitte wählen</option>
                {techniques.map((t) => <option key={t} value={t}>{t}</option>)}
              </select>
            </label>
            <label className={labelCls}>Marke / Serie
              <input value={editing.draft.brand ?? ""} onChange={(e) => set({ brand: e.target.value })} maxLength={100} className={inputCls} placeholder={isNail ? "z. B. LCN, Gelish" : "z. B. Wella Koleston"} />
            </label>
            <label className={labelCls}>{isNail ? "Form & Länge" : "Bereich"}
              <input value={editing.draft.area ?? ""} onChange={(e) => set({ area: e.target.value })} maxLength={100} className={inputCls} placeholder={isNail ? "z. B. Mandel, mittel" : "z. B. Ansatz"} />
            </label>
          </div>

          <div>
            <p className={labelCls}>{isNail ? "Farben" : "Nuancen & Mengen"}</p>
            <div className="space-y-1.5 mt-1">
              {editing.draft.components.map((c, i) => (
                <div key={i} className="flex gap-2 items-center">
                  <input value={c.shade} onChange={(e) => set({ components: editing.draft.components.map((x, j) => (j === i ? { ...x, shade: e.target.value } : x)) })}
                    maxLength={50} placeholder={isNail ? "Farbe / Nr., z. B. Nude 12" : "Nuance, z. B. 7/1"} className="flex-1 border border-[#ECEBF2] rounded-lg px-2.5 py-1.5 text-sm" />
                  <input value={c.amount ?? ""} onChange={(e) => set({ components: editing.draft.components.map((x, j) => (j === i ? { ...x, amount: e.target.value } : x)) })}
                    maxLength={30} placeholder={isNail ? "wo, z. B. Akzentnagel" : "Menge, z. B. 30 g"} className="w-32 border border-[#ECEBF2] rounded-lg px-2.5 py-1.5 text-sm" />
                  {editing.draft.components.length > 1 && (
                    <button type="button" title="Entfernen" onClick={() => set({ components: editing.draft.components.filter((_, j) => j !== i) })}
                      className="p-1 text-gb-textSecondary hover:text-red-600"><X size={14} /></button>
                  )}
                </div>
              ))}
              {editing.draft.components.length < 10 && (
                <button type="button" onClick={() => set({ components: [...editing.draft.components, { shade: "", amount: "" }] })}
                  className="text-xs font-semibold text-[#6355E4] hover:underline">{isNail ? "+ Farbe hinzufügen" : "+ Nuance hinzufügen"}</button>
              )}
            </div>
          </div>

          {!isNail && <div className="grid grid-cols-2 sm:grid-cols-5 gap-2">
            <label className={labelCls}>Oxidant
              <input value={editing.draft.developer ?? ""} onChange={(e) => set({ developer: e.target.value })} maxLength={30} className={inputCls} placeholder="z. B. 6 %" />
            </label>
            <label className={labelCls}>Mischverhältnis
              <input value={editing.draft.mixRatio ?? ""} onChange={(e) => set({ mixRatio: e.target.value })} maxLength={20} className={inputCls} placeholder="z. B. 1:1" />
            </label>
            <label className={labelCls}>Einwirkzeit (Min.)
              <input type="number" min={0} max={300} value={editing.draft.processingMinutes} onChange={(e) => set({ processingMinutes: e.target.value })} className={inputCls} />
            </label>
            <label className={labelCls}>Ausgangsfarbe
              <input value={editing.draft.baseShade ?? ""} onChange={(e) => set({ baseShade: e.target.value })} maxLength={100} className={inputCls} placeholder="z. B. 6, 30 % grau" />
            </label>
            <label className={labelCls}>Zielfarbe
              <input value={editing.draft.targetShade ?? ""} onChange={(e) => set({ targetShade: e.target.value })} maxLength={100} className={inputCls} />
            </label>
          </div>}
          <label className={labelCls}>Ergebnis
            <input value={editing.draft.result ?? ""} onChange={(e) => set({ result: e.target.value })} maxLength={1000} className={inputCls} placeholder={isNail ? "z. B. hält gut, Nagelbett empfindlich" : "z. B. gleichmäßig, Grau gut abgedeckt"} />
          </label>
          <label className={labelCls}>Notiz
            <input value={editing.draft.notes ?? ""} onChange={(e) => set({ notes: e.target.value })} maxLength={1000} className={inputCls} placeholder="z. B. nächstes Mal 5 Min. länger einwirken" />
          </label>
          <div className="flex gap-2 justify-end">
            <button type="button" onClick={() => setEditing(null)} className="px-3 py-1.5 rounded-lg text-xs font-semibold text-gb-textSecondary hover:bg-[#F6F5FA] flex items-center gap-1"><X size={12} /> Abbrechen</button>
            <button type="button" onClick={save} disabled={busy || !editing.draft.technique}
              className="px-3 py-1.5 rounded-lg text-xs font-semibold bg-[#6355E4] text-white hover:bg-[#5145c9] disabled:opacity-40 flex items-center gap-1">
              {busy ? <Loader2 size={12} className="animate-spin" /> : <Save size={12} />} Speichern
            </button>
          </div>
        </div>
      )}

      {records.length === 0 && !editing && <p className="text-xs text-gb-textSecondary">{isNail ? "Noch kein Design gespeichert." : "Noch keine Rezeptur gespeichert."}</p>}

      {visible.map((r, idx) => (
        <div key={r.id} className={`bg-white rounded-lg border p-3 ${idx === 0 ? "border-[#6355E4]/30" : "border-[#ECEBF2]/40"}`}>
          <div className="flex items-start justify-between gap-2">
            <div>
              <p className="text-sm font-semibold text-[#1E1E1E]">
                {r.technique}{r.brand ? ` · ${r.brand}` : ""}
                {idx === 0 && <span className="ml-2 text-[10px] font-semibold px-2 py-0.5 rounded-full bg-[#6355E4]/10 text-[#6355E4]">zuletzt</span>}
              </p>
              <p className="text-[11px] text-gb-textSecondary">{fmtDate(r.appliedOn)}{r.employeeName ? ` · ${r.employeeName}` : ""}{r.area ? ` · ${r.area}` : ""}</p>
            </div>
            <div className="flex gap-1 shrink-0">
              <button type="button" title="Als Vorlage für neue Rezeptur" onClick={() => setEditing({ id: null, draft: fromRecord(r, false) })} className="p-1 text-gb-textSecondary hover:text-[#6355E4]"><Copy size={13} /></button>
              {canEdit(r) && (
                <>
                  <button type="button" title="Bearbeiten" onClick={() => setEditing({ id: r.id, draft: fromRecord(r, true) })} className="p-1 text-gb-textSecondary hover:text-[#1E1E1E]"><Pencil size={13} /></button>
                  <button type="button" title="Löschen" onClick={() => remove(r)} className="p-1 text-gb-textSecondary hover:text-red-600"><Trash2 size={13} /></button>
                </>
              )}
            </div>
          </div>
          {r.components.length > 0 && (
            <p className="text-sm text-[#1E1E1E] mt-1.5 font-mono">
              {r.components.map((c) => `${c.shade}${c.amount ? ` (${c.amount})` : ""}`).join(" + ")}
            </p>
          )}
          <p className="text-xs text-gb-textSecondary mt-1">
            {[r.developer && `Oxidant ${r.developer}`, r.mixRatio && `Mischung ${r.mixRatio}`, r.processingMinutes != null && `${r.processingMinutes} Min.`,
              r.baseShade && `Ausgang ${r.baseShade}`, r.targetShade && `Ziel ${r.targetShade}`].filter(Boolean).join(" · ")}
          </p>
          {r.result && <p className="text-xs text-[#1E1E1E] mt-1"><span className="text-gb-textSecondary">Ergebnis:</span> {r.result}</p>}
          {r.notes && <p className="text-xs text-[#1E1E1E] mt-0.5"><span className="text-gb-textSecondary">Notiz:</span> {r.notes}</p>}
        </div>
      ))}

      {records.length > 3 && (
        <button type="button" onClick={() => setShowAll(!showAll)} className="text-xs font-semibold text-[#6355E4] hover:underline flex items-center gap-1">
          {showAll ? <><ChevronUp size={12} /> Weniger anzeigen</> : <><ChevronDown size={12} /> Alle {records.length} Rezepturen anzeigen</>}
        </button>
      )}
    </div>
  );
}
