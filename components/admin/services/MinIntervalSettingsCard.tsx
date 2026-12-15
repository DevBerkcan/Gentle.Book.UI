// components/admin/services/MinIntervalSettingsCard.tsx
// Beauty: minimum days between two bookings of the same service per customer (e.g. laser 28).
// Renders nothing for other industries (IndustryFeatures.MinInterval).
"use client";

import { useEffect, useState } from "react";
import { CalendarClock, ChevronDown, ChevronUp, Loader2, Check } from "lucide-react";
import { minIntervalApi, type MinIntervalService } from "@/lib/api/minInterval";
import { industryFeaturesApi } from "@/lib/api/industryFeatures";

type Row = MinIntervalService & { draft: string; saving?: boolean; saved?: boolean; error?: string | null };

const PRESETS = [{ label: "2 Wo.", days: 14 }, { label: "4 Wo.", days: 28 }, { label: "6 Wo.", days: 42 }];

export function MinIntervalSettingsCard() {
  const [available, setAvailable] = useState(false);
  const [open, setOpen] = useState(false);
  const [rows, setRows] = useState<Row[] | null>(null);

  useEffect(() => {
    industryFeaturesApi.isAvailable("min_interval").then(setAvailable);
  }, []);

  useEffect(() => {
    if (!open || rows) return;
    minIntervalApi.getServices()
      .then((list) => setRows(list.map((s) => ({ ...s, draft: s.minIntervalDays != null ? String(s.minIntervalDays) : "" }))))
      .catch(() => setRows([]));
  }, [open, rows]);

  if (!available) return null;

  const update = (id: string, patch: Partial<Row>) => setRows((rs) => rs?.map((r) => (r.id === id ? { ...r, ...patch } : r)) ?? null);

  async function save(r: Row, value = r.draft) {
    const days = value.trim() === "" ? null : Number(value);
    update(r.id, { draft: value, saving: true, error: null });
    try {
      await minIntervalApi.setService(r.id, days);
      update(r.id, { saving: false, saved: true, minIntervalDays: days });
    } catch (err: any) {
      update(r.id, { saving: false, error: err?.response?.data?.message ?? "Speichern fehlgeschlagen." });
    }
  }

  const count = rows?.filter((r) => r.minIntervalDays != null).length;

  return (
    <div className="mb-6 bg-white rounded-xl border border-[#ECEBF2]/60 shadow-sm">
      <button type="button" onClick={() => setOpen(!open)} className="w-full flex items-center justify-between gap-3 p-4 text-left">
        <span>
          <span className="font-semibold text-[#1E1E1E] text-sm flex items-center gap-2"><CalendarClock size={15} className="text-[#6355E4]" /> Mindestabstand zwischen Behandlungen</span>
          <span className="block text-xs text-gb-textSecondary mt-0.5">
            z. B. Laser frühestens nach 4 Wochen: Zu frühe Online-Buchungen derselben Leistung werden abgelehnt, im Kalender erscheint eine Warnung.
            {count != null && ` ${count} Leistung${count === 1 ? "" : "en"} mit Mindestabstand.`}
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
                <li key={r.id} className={`py-2 flex flex-col sm:flex-row sm:items-center gap-2 ${r.isActive ? "" : "opacity-60"}`}>
                  <div className="flex-1 min-w-0">
                    <p className="text-sm font-medium text-[#1E1E1E]">{r.name}</p>
                    <p className="text-[11px] text-gb-textSecondary">{r.categoryName}</p>
                  </div>
                  <div className="flex items-center gap-1.5 flex-wrap">
                    {PRESETS.map((p) => (
                      <button key={p.days} type="button" onClick={() => save(r, String(p.days))}
                        className={`px-2 py-1 rounded-md text-[11px] font-semibold border ${r.minIntervalDays === p.days ? "border-[#6355E4] text-[#6355E4] bg-[#6355E4]/5" : "border-[#ECEBF2] text-gb-textSecondary hover:border-[#6355E4]/40"}`}>
                        {p.label}
                      </button>
                    ))}
                    <input value={r.draft} onChange={(e) => update(r.id, { draft: e.target.value, saved: false })} inputMode="numeric" placeholder="–"
                      className="w-16 border border-[#ECEBF2] rounded-lg px-2 py-1 text-sm" aria-label={`Mindestabstand in Tagen für ${r.name}`} />
                    <span className="text-[11px] text-gb-textSecondary">Tage</span>
                    <button type="button" onClick={() => save(r)} disabled={r.saving}
                      className="px-2.5 py-1 rounded-lg text-xs font-semibold bg-[#6355E4] text-white hover:bg-[#5145c9] disabled:opacity-50 inline-flex items-center gap-1">
                      {r.saving ? <Loader2 size={11} className="animate-spin" /> : r.saved ? <Check size={11} /> : null} Speichern
                    </button>
                  </div>
                  {r.error && <p className="text-[11px] text-red-600 sm:w-full">{r.error}</p>}
                </li>
              ))}
            </ul>
          )}
          <p className="text-[11px] text-gb-textSecondary mt-2">Leer lassen = kein Mindestabstand. Gilt pro Kundin und Leistung, in beide Richtungen.</p>
        </div>
      )}
    </div>
  );
}
