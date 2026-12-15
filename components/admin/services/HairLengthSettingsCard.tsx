// components/admin/services/HairLengthSettingsCard.tsx
// Friseur: per service, price and duration for medium and long hair ("Kurz" = the normal
// values). Renders nothing for other industries (IndustryFeatures.HairLengthPricing).
"use client";

import { useEffect, useState } from "react";
import { Scissors, ChevronDown, ChevronUp, Loader2, Check } from "lucide-react";
import { hairLengthApi, type HairLengthServiceSettings } from "@/lib/api/hairLength";
import { industryFeaturesApi } from "@/lib/api/industryFeatures";
import { formatPrice } from "@/lib/utils/currency";

type Row = HairLengthServiceSettings & { draft: { enabled: boolean; priceMedium: string; durationMedium: string; priceLong: string; durationLong: string }; saving?: boolean; saved?: boolean; error?: string | null };

const toDraft = (s: HairLengthServiceSettings): Row["draft"] => ({
  enabled: s.hairLengthPricing,
  priceMedium: s.priceMedium != null ? String(s.priceMedium) : "",
  durationMedium: s.durationMedium != null ? String(s.durationMedium) : "",
  priceLong: s.priceLong != null ? String(s.priceLong) : "",
  durationLong: s.durationLong != null ? String(s.durationLong) : "",
});

const num = (v: string) => (v.trim() === "" ? null : Number(v.replace(",", ".")));

export function HairLengthSettingsCard() {
  const [available, setAvailable] = useState(false);
  const [open, setOpen] = useState(false);
  const [rows, setRows] = useState<Row[] | null>(null);

  useEffect(() => {
    industryFeaturesApi.isAvailable("hair_length_pricing").then(setAvailable);
  }, []);

  useEffect(() => {
    if (!open || rows) return;
    hairLengthApi.getServices().then((list) => setRows(list.map((s) => ({ ...s, draft: toDraft(s) })))).catch(() => setRows([]));
  }, [open, rows]);

  if (!available) return null;

  const update = (id: string, patch: Partial<Row>) => setRows((rs) => rs?.map((r) => (r.id === id ? { ...r, ...patch } : r)) ?? null);
  const setDraft = (r: Row, patch: Partial<Row["draft"]>) => update(r.id, { draft: { ...r.draft, ...patch }, saved: false });

  async function save(r: Row) {
    update(r.id, { saving: true, error: null });
    try {
      await hairLengthApi.saveService(r.id, {
        enabled: r.draft.enabled,
        priceMedium: num(r.draft.priceMedium), durationMedium: num(r.draft.durationMedium),
        priceLong: num(r.draft.priceLong), durationLong: num(r.draft.durationLong),
      });
      update(r.id, { saving: false, saved: true, hairLengthPricing: r.draft.enabled });
    } catch (err: any) {
      update(r.id, { saving: false, error: err?.response?.data?.message ?? "Speichern fehlgeschlagen." });
    }
  }

  const enabledCount = rows?.filter((r) => r.hairLengthPricing).length;
  const cell = "border border-[#ECEBF2] rounded-lg px-2 py-1.5 text-sm w-full disabled:bg-[#F6F5FA] disabled:text-gb-textSecondary";

  return (
    <div className="mb-6 bg-white rounded-xl border border-[#ECEBF2]/60 shadow-sm">
      <button type="button" onClick={() => setOpen(!open)} className="w-full flex items-center justify-between gap-3 p-4 text-left">
        <span>
          <span className="font-semibold text-[#1E1E1E] text-sm flex items-center gap-2"><Scissors size={15} className="text-[#6355E4]" /> Preis & Dauer nach Haarlänge</span>
          <span className="block text-xs text-gb-textSecondary mt-0.5">
            Für Leistungen wie Schnitt oder Farbe: Kundinnen wählen bei der Online-Buchung kurz, mittel oder lang – Dauer und Preis passen sich an.
            {enabledCount != null && ` ${enabledCount} Leistung${enabledCount === 1 ? "" : "en"} aktiv.`}
          </span>
        </span>
        {open ? <ChevronUp size={18} className="text-gb-textSecondary" /> : <ChevronDown size={18} className="text-gb-textSecondary" />}
      </button>
      {open && (
        <div className="px-4 pb-4 overflow-x-auto">
          {!rows ? <Loader2 size={16} className="animate-spin text-gb-textSecondary" /> : rows.length === 0 ? (
            <p className="text-sm text-gb-textSecondary">Noch keine Leistungen angelegt.</p>
          ) : (
            <table className="w-full text-sm min-w-[720px]">
              <thead>
                <tr className="text-left text-[11px] text-gb-textSecondary">
                  <th className="py-2 pr-2 font-medium">Leistung</th>
                  <th className="py-2 pr-2 font-medium">An</th>
                  <th className="py-2 pr-2 font-medium">Kurz</th>
                  <th className="py-2 pr-2 font-medium">Mittel: Preis / Min.</th>
                  <th className="py-2 pr-2 font-medium">Lang: Preis / Min.</th>
                  <th className="py-2" />
                </tr>
              </thead>
              <tbody className="divide-y divide-[#ECEBF2]">
                {rows.map((r) => (
                  <tr key={r.id} className={r.isActive ? "" : "opacity-60"}>
                    <td className="py-2 pr-2">
                      <p className="font-medium text-[#1E1E1E]">{r.name}</p>
                      <p className="text-[11px] text-gb-textSecondary">{r.categoryName}</p>
                    </td>
                    <td className="py-2 pr-2">
                      <input type="checkbox" checked={r.draft.enabled} onChange={(e) => setDraft(r, { enabled: e.target.checked })} aria-label={`Haarlänge für ${r.name}`} />
                    </td>
                    <td className="py-2 pr-2 text-xs text-gb-textSecondary whitespace-nowrap">{formatPrice(r.price, r.currency)} · {r.durationMinutes} Min.</td>
                    <td className="py-2 pr-2">
                      <div className="flex gap-1">
                        <input value={r.draft.priceMedium} disabled={!r.draft.enabled} onChange={(e) => setDraft(r, { priceMedium: e.target.value })} placeholder={String(r.price)} inputMode="decimal" className={cell} />
                        <input value={r.draft.durationMedium} disabled={!r.draft.enabled} onChange={(e) => setDraft(r, { durationMedium: e.target.value })} placeholder={String(r.durationMinutes)} inputMode="numeric" className={cell} />
                      </div>
                    </td>
                    <td className="py-2 pr-2">
                      <div className="flex gap-1">
                        <input value={r.draft.priceLong} disabled={!r.draft.enabled} onChange={(e) => setDraft(r, { priceLong: e.target.value })} placeholder={r.draft.priceMedium || String(r.price)} inputMode="decimal" className={cell} />
                        <input value={r.draft.durationLong} disabled={!r.draft.enabled} onChange={(e) => setDraft(r, { durationLong: e.target.value })} placeholder={r.draft.durationMedium || String(r.durationMinutes)} inputMode="numeric" className={cell} />
                      </div>
                    </td>
                    <td className="py-2 text-right whitespace-nowrap">
                      <button type="button" onClick={() => save(r)} disabled={r.saving}
                        className="px-3 py-1.5 rounded-lg text-xs font-semibold bg-[#6355E4] text-white hover:bg-[#5145c9] disabled:opacity-50 inline-flex items-center gap-1">
                        {r.saving ? <Loader2 size={12} className="animate-spin" /> : r.saved ? <Check size={12} /> : null} Speichern
                      </button>
                      {r.error && <p className="text-[11px] text-red-600 mt-1 max-w-[180px] whitespace-normal">{r.error}</p>}
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          )}
          <p className="text-[11px] text-gb-textSecondary mt-2">Leere Felder übernehmen den Wert der kürzeren Länge. „Kurz“ entspricht Preis und Dauer der Leistung.</p>
        </div>
      )}
    </div>
  );
}
