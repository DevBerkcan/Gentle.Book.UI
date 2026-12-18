// components/admin/services/HealthQuestionsCard.tsx
// Beauty: which health questions a service asks before online booking. Renders nothing for
// other industries (IndustryFeatures.HealthQuestions).
"use client";

import { useEffect, useState } from "react";
import { HeartPulse, ChevronDown, ChevronUp, Loader2, Check } from "lucide-react";
import { healthQuestionsApi, type HealthQuestion, type HealthQuestionService } from "@/lib/api/healthQuestions";
import { industryFeaturesApi } from "@/lib/api/industryFeatures";

const SHORT: Record<string, string> = {
  pregnancy: "Schwangerschaft/Stillzeit", sunburn: "Sonnenbrand/Solarium", photosensitive_meds: "Lichtempfindl. Medikamente",
  skin_condition: "Wunden/Entzündung", implants: "Herzschrittmacher/Implantate", epilepsy: "Epilepsie", blood_thinners: "Blutverdünner",
};

type Row = HealthQuestionService & { keys: string[]; custom: string; saving?: boolean; saved?: boolean; error?: string | null };

export function HealthQuestionsCard() {
  const [available, setAvailable] = useState(false);
  const [open, setOpen] = useState(false);
  const [catalog, setCatalog] = useState<HealthQuestion[]>([]);
  const [rows, setRows] = useState<Row[] | null>(null);

  useEffect(() => { industryFeaturesApi.isAvailable("health_questions").then(setAvailable); }, []);

  useEffect(() => {
    if (!open || rows) return;
    healthQuestionsApi.getServices()
      .then((d) => { setCatalog(d.catalog); setRows(d.services.map((s) => ({ ...s, keys: s.healthQuestionKeys, custom: s.healthQuestionCustom ?? "" }))); })
      .catch(() => setRows([]));
  }, [open, rows]);

  if (!available) return null;

  const update = (id: string, patch: Partial<Row>) => setRows((rs) => rs?.map((r) => (r.id === id ? { ...r, ...patch, saved: patch.saved ?? false } : r)) ?? null);

  async function save(r: Row) {
    update(r.id, { saving: true, error: null });
    try {
      await healthQuestionsApi.setService(r.id, r.keys, r.custom.trim() || null);
      update(r.id, { saving: false, saved: true, healthQuestionKeys: r.keys, healthQuestionCustom: r.custom.trim() || null });
    } catch (err: any) {
      update(r.id, { saving: false, error: err?.response?.data?.message ?? "Speichern fehlgeschlagen." });
    }
  }

  const count = rows?.filter((r) => r.healthQuestionKeys.length > 0 || r.healthQuestionCustom).length;

  return (
    <div className="mb-6 bg-white rounded-xl border border-[#ECEBF2]/60 shadow-sm">
      <button type="button" onClick={() => setOpen(!open)} className="w-full flex items-center justify-between gap-3 p-4 text-left">
        <span>
          <span className="font-semibold text-[#1E1E1E] text-sm flex items-center gap-2"><HeartPulse size={15} className="text-[#6355E4]" /> Gesundheitsfragen vor der Buchung</span>
          <span className="block text-xs text-gb-textSecondary mt-0.5">
            Kundinnen beantworten vor z. B. Laser, Peeling oder Microneedling kurze Ja/Nein-Fragen. Bei einem „Ja“ ist vorher eine Rücksprache nötig statt der Online-Buchung.
            {count != null && ` ${count} Leistung${count === 1 ? "" : "en"} mit Fragen.`}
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
                  <div className="flex items-center justify-between gap-2">
                    <span>
                      <span className="text-sm font-medium text-[#1E1E1E]">{r.name}</span>
                      <span className="block text-[11px] text-gb-textSecondary">{r.categoryName}</span>
                    </span>
                    <button type="button" onClick={() => save(r)} disabled={r.saving}
                      className="px-2.5 py-1 rounded-lg text-xs font-semibold bg-[#6355E4] text-white hover:bg-[#5145c9] disabled:opacity-50 inline-flex items-center gap-1">
                      {r.saving ? <Loader2 size={11} className="animate-spin" /> : r.saved ? <Check size={11} /> : null} Speichern
                    </button>
                  </div>
                  <div className="flex flex-wrap gap-1.5">
                    {catalog.map((q) => {
                      const on = r.keys.includes(q.key);
                      return (
                        <button key={q.key} type="button" title={q.text}
                          onClick={() => update(r.id, { keys: on ? r.keys.filter((k) => k !== q.key) : [...r.keys, q.key] })}
                          className={`px-2 py-1 rounded-md text-[11px] font-semibold border ${on ? "border-[#6355E4] text-[#6355E4] bg-[#6355E4]/5" : "border-[#ECEBF2] text-gb-textSecondary hover:border-[#6355E4]/40"}`}>
                          {SHORT[q.key] ?? q.key}
                        </button>
                      );
                    })}
                  </div>
                  <input value={r.custom} onChange={(e) => update(r.id, { custom: e.target.value })} maxLength={300}
                    placeholder="Eigene Ja/Nein-Frage (optional), z. B. „Waren Sie in den letzten 4 Wochen beim Waxing?“"
                    className="w-full border border-[#ECEBF2] rounded-lg px-2.5 py-1.5 text-sm" />
                  {r.error && <p className="text-[11px] text-red-600">{r.error}</p>}
                </li>
              ))}
            </ul>
          )}
          <p className="text-[11px] text-gb-textSecondary mt-2">Gespeichert wird nur, dass alle Fragen mit „Nein“ beantwortet wurden – keine einzelnen Gesundheitsangaben.</p>
        </div>
      )}
    </div>
  );
}
