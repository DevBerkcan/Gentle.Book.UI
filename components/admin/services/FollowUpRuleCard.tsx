// components/admin/services/FollowUpRuleCard.tsx
// Nails: "Auffüllen" only within X days after the last Modellage — otherwise the customer has to
// book the predecessor service. Renders nothing for other industries (IndustryFeatures.FollowUpRule).
"use client";

import { useEffect, useState } from "react";
import { Repeat, ChevronDown, ChevronUp, Loader2, Check } from "lucide-react";
import { followUpRuleApi, type FollowUpService } from "@/lib/api/followUpRule";
import { industryFeaturesApi } from "@/lib/api/industryFeatures";

type Row = FollowUpService & { enabled: boolean; days: string; preds: string[]; saving?: boolean; saved?: boolean; error?: string | null };

export function FollowUpRuleCard() {
  const [available, setAvailable] = useState(false);
  const [open, setOpen] = useState(false);
  const [rows, setRows] = useState<Row[] | null>(null);

  useEffect(() => { industryFeaturesApi.isAvailable("follow_up_rule").then(setAvailable); }, []);

  useEffect(() => {
    if (!open || rows) return;
    followUpRuleApi.getServices()
      .then((list) => setRows(list.map((s) => ({ ...s, enabled: s.followUpMaxDays != null, days: String(s.followUpMaxDays ?? 28), preds: s.followUpOfServiceIds }))))
      .catch(() => setRows([]));
  }, [open, rows]);

  if (!available) return null;

  const update = (id: string, patch: Partial<Row>) => setRows((rs) => rs?.map((r) => (r.id === id ? { ...r, ...patch, saved: patch.saved ?? false } : r)) ?? null);

  async function save(r: Row) {
    update(r.id, { saving: true, error: null });
    try {
      await followUpRuleApi.setService(r.id, r.enabled ? Number(r.days) : null, r.enabled ? r.preds : []);
      update(r.id, { saving: false, saved: true, followUpMaxDays: r.enabled ? Number(r.days) : null });
    } catch (err: any) {
      update(r.id, { saving: false, error: err?.response?.data?.message ?? "Speichern fehlgeschlagen." });
    }
  }

  const count = rows?.filter((r) => r.followUpMaxDays != null).length;

  return (
    <div className="mb-6 bg-white rounded-xl border border-[#ECEBF2]/60 shadow-sm">
      <button type="button" onClick={() => setOpen(!open)} className="w-full flex items-center justify-between gap-3 p-4 text-left">
        <span>
          <span className="font-semibold text-[#1E1E1E] text-sm flex items-center gap-2"><Repeat size={15} className="text-[#6355E4]" /> Auffüll-Regel</span>
          <span className="block text-xs text-gb-textSecondary mt-0.5">
            „Auffüllen“ nur innerhalb von z. B. 4 Wochen nach der letzten Modellage – sonst muss die Kundin „Neumodellage“ buchen.
            {count != null && ` ${count} Leistung${count === 1 ? "" : "en"} mit Regel.`}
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
                    <label className="flex items-center gap-2 flex-1 min-w-[200px]">
                      <input type="checkbox" checked={r.enabled} onChange={(e) => update(r.id, { enabled: e.target.checked })} />
                      <span>
                        <span className="text-sm font-medium text-[#1E1E1E]">{r.name}</span>
                        <span className="block text-[11px] text-gb-textSecondary">{r.categoryName}</span>
                      </span>
                    </label>
                    {r.enabled && (
                      <span className="flex items-center gap-1.5 text-xs text-gb-textSecondary">
                        nur bis
                        <input value={r.days} onChange={(e) => update(r.id, { days: e.target.value })} inputMode="numeric" className="w-14 border border-[#ECEBF2] rounded-lg px-2 py-1 text-sm" />
                        Tage nach:
                      </span>
                    )}
                    <button type="button" onClick={() => save(r)} disabled={r.saving}
                      className="px-2.5 py-1 rounded-lg text-xs font-semibold bg-[#6355E4] text-white hover:bg-[#5145c9] disabled:opacity-50 inline-flex items-center gap-1">
                      {r.saving ? <Loader2 size={11} className="animate-spin" /> : r.saved ? <Check size={11} /> : null} Speichern
                    </button>
                  </div>
                  {r.enabled && (
                    <div className="flex flex-wrap gap-1.5 pl-6">
                      {rows.filter((o) => o.id !== r.id).map((o) => {
                        const on = r.preds.includes(o.id);
                        return (
                          <button key={o.id} type="button"
                            onClick={() => update(r.id, { preds: on ? r.preds.filter((p) => p !== o.id) : [...r.preds, o.id] })}
                            className={`px-2 py-1 rounded-md text-[11px] font-semibold border ${on ? "border-[#6355E4] text-[#6355E4] bg-[#6355E4]/5" : "border-[#ECEBF2] text-gb-textSecondary hover:border-[#6355E4]/40"}`}>
                            {o.name}
                          </button>
                        );
                      })}
                    </div>
                  )}
                  {r.error && <p className="text-[11px] text-red-600 pl-6">{r.error}</p>}
                </li>
              ))}
            </ul>
          )}
          <p className="text-[11px] text-gb-textSecondary mt-2">Ein früheres Auffüllen zählt automatisch mit. Im Kalender können Admins die Regel bei Bedarf übergehen.</p>
        </div>
      )}
    </div>
  );
}
