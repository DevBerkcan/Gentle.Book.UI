// components/admin/customers/RecordSummaryCard.tsx
// "Kurz vor dem Termin": AI summary of the Kundenakte on demand. Renders nothing unless the
// studio switched the feature on (Pro/Agency).
"use client";

import { useEffect, useState } from "react";
import { Sparkles, Loader2, AlertTriangle, RefreshCw } from "lucide-react";
import { recordSummaryApi, type RecordSummaryResult } from "@/lib/api/recordSummary";

export function RecordSummaryCard({ customerId }: { customerId: string }) {
  const [enabled, setEnabled] = useState(false);
  const [result, setResult] = useState<RecordSummaryResult | null>(null);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [budgetExhausted, setBudgetExhausted] = useState(false);

  useEffect(() => {
    let alive = true;
    recordSummaryApi.getSettingsCached().then((s) => { if (alive) setEnabled(!!s?.enabled); });
    return () => { alive = false; };
  }, []);

  useEffect(() => { setResult(null); setError(null); }, [customerId]);

  if (!enabled) return null;

  async function load() {
    setBusy(true);
    setError(null);
    setBudgetExhausted(false);
    try {
      setResult(await recordSummaryApi.summarize(customerId));
    } catch (err: any) {
      // Monthly AI allowance used up: a pause until the 1st, not a fault — calm amber notice.
      setBudgetExhausted(err?.response?.data?.budgetExhausted === true);
      setError(err?.response?.data?.message ?? "Die Zusammenfassung konnte nicht erstellt werden.");
    } finally {
      setBusy(false);
    }
  }

  return (
    <div className="rounded-xl p-4 border border-[#6355E4]/20 bg-gradient-to-br from-[#6355E4]/5 to-white">
      <div className="flex items-center justify-between gap-2">
        <h3 className="font-semibold text-[#1E1E1E] text-sm flex items-center gap-1.5">
          <Sparkles size={14} className="text-[#6355E4]" /> Kurz vor dem Termin
        </h3>
        {result ? (
          <button type="button" onClick={load} disabled={busy} title="Neu erstellen"
            className="p-1 text-gb-textSecondary hover:text-[#1E1E1E] disabled:opacity-50">
            {busy ? <Loader2 size={13} className="animate-spin" /> : <RefreshCw size={13} />}
          </button>
        ) : (
          <button type="button" onClick={load} disabled={busy}
            className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg text-xs font-semibold bg-[#6355E4] text-white hover:bg-[#5145c9] disabled:opacity-50">
            {busy ? <Loader2 size={12} className="animate-spin" /> : <Sparkles size={12} />} Akte zusammenfassen
          </button>
        )}
      </div>
      {!result && !error && !busy && (
        <p className="text-[11px] text-gb-textSecondary mt-1">Die KI fasst Termine, Behandlungsnotizen und Protokolle in wenigen Sätzen zusammen.</p>
      )}
      {error && <p className={`text-xs mt-2 ${budgetExhausted ? "text-amber-700" : "text-red-600"}`}>{error}</p>}
      {result && (
        <div className="mt-2 space-y-2">
          <p className="text-sm text-[#1E1E1E]">{result.summary}</p>
          {result.attention.length > 0 && (
            <div>
              <p className="text-[11px] font-semibold text-amber-700 flex items-center gap-1"><AlertTriangle size={11} /> Worauf achten</p>
              <ul className="list-disc pl-5 text-xs text-[#1E1E1E] space-y-0.5 mt-0.5">
                {result.attention.map((a, i) => <li key={i}>{a}</li>)}
              </ul>
            </div>
          )}
          <p className="text-[10px] text-gb-textSecondary">KI-Zusammenfassung aus Ihren Notizen – bitte im Zweifel in der Akte nachlesen.</p>
        </div>
      )}
    </div>
  );
}
