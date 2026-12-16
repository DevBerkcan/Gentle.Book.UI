// components/admin/services/ServiceExtrasCard.tsx
// Per service: minimum age for online booking (e.g. tattoo 18+) and aftercare instructions sent
// by email after the appointment. Available for every industry.
"use client";

import { useEffect, useState } from "react";
import { ShieldAlert, ChevronDown, ChevronUp, Loader2, Check } from "lucide-react";
import { serviceExtrasApi, type ServiceExtras } from "@/lib/api/serviceExtras";

type Row = ServiceExtras & { age: string; text: string; saving?: boolean; saved?: boolean; error?: string | null };

export function ServiceExtrasCard() {
  const [open, setOpen] = useState(false);
  const [rows, setRows] = useState<Row[] | null>(null);
  const [expanded, setExpanded] = useState<string | null>(null);

  useEffect(() => {
    if (!open || rows) return;
    serviceExtrasApi.getServices()
      .then((list) => setRows(list.map((s) => ({ ...s, age: s.minimumAge != null ? String(s.minimumAge) : "", text: s.aftercareText ?? "" }))))
      .catch(() => setRows([]));
  }, [open, rows]);

  const update = (id: string, patch: Partial<Row>) => setRows((rs) => rs?.map((r) => (r.id === id ? { ...r, ...patch, saved: patch.saved ?? false } : r)) ?? null);

  async function save(r: Row) {
    update(r.id, { saving: true, error: null });
    try {
      await serviceExtrasApi.setService(r.id, r.age.trim() === "" ? null : Number(r.age), r.text.trim() || null);
      update(r.id, { saving: false, saved: true, minimumAge: r.age.trim() === "" ? null : Number(r.age), aftercareText: r.text.trim() || null });
    } catch (err: any) {
      update(r.id, { saving: false, error: err?.response?.data?.message ?? "Speichern fehlgeschlagen." });
    }
  }

  return (
    <div className="mb-6 bg-white rounded-xl border border-[#ECEBF2]/60 shadow-sm">
      <button type="button" onClick={() => setOpen(!open)} className="w-full flex items-center justify-between gap-3 p-4 text-left">
        <span>
          <span className="font-semibold text-[#1E1E1E] text-sm flex items-center gap-2"><ShieldAlert size={15} className="text-[#6355E4]" /> Mindestalter & Pflegehinweise</span>
          <span className="block text-xs text-gb-textSecondary mt-0.5">
            Pro Leistung: Mindestalter, das Kunden bei der Online-Buchung bestätigen (z. B. Tattoo 18+), und Pflegehinweise, die nach dem Termin automatisch per E-Mail kommen.
          </span>
        </span>
        {open ? <ChevronUp size={18} className="text-gb-textSecondary" /> : <ChevronDown size={18} className="text-gb-textSecondary" />}
      </button>
      {open && (
        <div className="px-4 pb-4">
          {!rows ? <Loader2 size={16} className="animate-spin text-gb-textSecondary" /> : rows.length === 0 ? (
            <p className="text-sm text-gb-textSecondary">Noch keine Leistungen angelegt.</p>
          ) : (
            <ul className="divide-y divide-[#ECEBF2]">
              {rows.map((r) => (
                <li key={r.id} className={`py-3 space-y-2 ${r.isActive ? "" : "opacity-60"}`}>
                  <div className="flex items-center gap-3 flex-wrap">
                    <span className="flex-1 min-w-[180px]">
                      <span className="text-sm font-medium text-[#1E1E1E]">{r.name}</span>
                      <span className="block text-[11px] text-gb-textSecondary">
                        {r.categoryName}{r.minimumAge ? ` · ab ${r.minimumAge}` : ""}{r.aftercareText ? " · Pflegehinweise aktiv" : ""}
                      </span>
                    </span>
                    <label className="flex items-center gap-1.5 text-xs text-gb-textSecondary">
                      Mindestalter
                      <input value={r.age} onChange={(e) => update(r.id, { age: e.target.value })} inputMode="numeric" placeholder="–" className="w-14 border border-[#ECEBF2] rounded-lg px-2 py-1 text-sm" />
                    </label>
                    <button type="button" onClick={() => setExpanded(expanded === r.id ? null : r.id)} className="text-xs font-semibold text-[#6355E4] hover:underline">
                      Pflegehinweise {expanded === r.id ? "schließen" : "bearbeiten"}
                    </button>
                    <button type="button" onClick={() => save(r)} disabled={r.saving}
                      className="px-2.5 py-1 rounded-lg text-xs font-semibold bg-[#6355E4] text-white hover:bg-[#5145c9] disabled:opacity-50 inline-flex items-center gap-1">
                      {r.saving ? <Loader2 size={11} className="animate-spin" /> : r.saved ? <Check size={11} /> : null} Speichern
                    </button>
                  </div>
                  {expanded === r.id && (
                    <textarea value={r.text} onChange={(e) => update(r.id, { text: e.target.value })} rows={4} maxLength={4000}
                      placeholder="z. B. 2 Wochen keine Sonne und kein Schwimmbad, 3x täglich dünn eincremen, nicht kratzen."
                      className="w-full border border-[#ECEBF2] rounded-lg px-2.5 py-2 text-sm" />
                  )}
                  {r.error && <p className="text-[11px] text-red-600">{r.error}</p>}
                </li>
              ))}
            </ul>
          )}
          <p className="text-[11px] text-gb-textSecondary mt-2">Pflegehinweise gehen etwa eine Stunde, nachdem der Termin als abgeschlossen gilt, an Kunden mit E-Mail-Adresse – einmal pro Termin.</p>
        </div>
      )}
    </div>
  );
}
