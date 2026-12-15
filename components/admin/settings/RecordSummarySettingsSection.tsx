// components/admin/settings/RecordSummarySettingsSection.tsx
// "Kundenakte zusammenfassen (KI)" — owner switches it on deliberately: treatment notes (possibly
// health data) are processed by OpenAI to create the summary; nothing is stored.
"use client";

import { useEffect, useState } from "react";
import Link from "next/link";
import { Sparkles, Loader2 } from "lucide-react";
import { recordSummaryApi, type RecordSummarySettings } from "@/lib/api/recordSummary";

export function RecordSummarySettingsSection() {
  const [s, setS] = useState<RecordSummarySettings | null>(null);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);

  useEffect(() => {
    recordSummaryApi.getSettings().then(setS).catch(() => {});
  }, []);

  if (!s) return null;

  async function toggle() {
    if (!s) return;
    setBusy(true);
    setError(null);
    try {
      setS(await recordSummaryApi.updateSettings(!s.switchedOn));
    } catch (err: any) {
      setError(err?.response?.data?.message ?? "Das hat leider nicht geklappt.");
    } finally {
      setBusy(false);
    }
  }

  return (
    <div id="section-record-summary" className="bg-white rounded-2xl overflow-hidden scroll-mt-6">
      <div className="flex items-center gap-3 px-1 pb-4">
        <div className="w-8 h-8 bg-[#6355E4] rounded-xl flex items-center justify-center shrink-0">
          <Sparkles size={15} className="text-white" />
        </div>
        <div>
          <p className="font-semibold text-[#111318] text-sm leading-tight">Kundenakte zusammenfassen (KI)</p>
          <p className="text-[11px] text-gb-textMuted leading-tight mt-0.5">„Kurz vor dem Termin“ – das Wichtigste aus der Akte auf einen Blick</p>
        </div>
      </div>
      <div className="px-1 space-y-3 text-sm">
        <p className="text-[#374151]">
          In der Kundenkartei fasst die KI auf Knopfdruck Termine, Behandlungsnotizen, Hinweise der Kundin und ggf. NiSV-Protokolle
          in wenigen Sätzen zusammen – mit „Worauf achten“-Punkten für den nächsten Termin.
        </p>
        <ul className="text-xs text-gb-textSecondary list-disc pl-4 space-y-0.5">
          <li>Dafür werden die Notizen an OpenAI übermittelt (Auftragsverarbeitung) – ohne Name, E-Mail, Telefon oder Geburtsdatum.</li>
          <li>Notizen können Gesundheitsdaten enthalten – bitte in Ihrer Datenschutzerklärung erwähnen.</li>
          <li>Die Zusammenfassung wird nicht gespeichert, nur angezeigt.</li>
        </ul>
        {!s.available ? (
          <p className="text-xs text-amber-700 bg-amber-50 rounded-lg px-3 py-2">
            {s.unavailableReason}{" "}
            {s.unavailableReason?.includes("Tarif") && <Link href="/admin/subscription" className="font-semibold underline">Tarif ansehen</Link>}
          </p>
        ) : (
          <div className="flex items-center gap-3">
            {s.canToggle ? (
              <button type="button" onClick={toggle} disabled={busy}
                className={s.switchedOn
                  ? "px-4 py-2 rounded-xl text-sm font-semibold border border-[#E5E7EB] text-[#374151] hover:bg-[#F6F5FA] disabled:opacity-50"
                  : "px-4 py-2 rounded-xl text-sm font-semibold bg-[#6355E4] text-white hover:bg-[#5145c9] disabled:opacity-50"}>
                {busy ? <Loader2 size={14} className="animate-spin" /> : s.switchedOn ? "Ausschalten" : "Zusammenfassung einschalten"}
              </button>
            ) : (
              <span className="text-xs text-gb-textSecondary">Nur der Inhaber kann das ein- und ausschalten.</span>
            )}
            <span className={`text-xs font-semibold ${s.enabled ? "text-[#17A398]" : "text-gb-textSecondary"}`}>
              {s.enabled ? `Aktiv${s.enabledAt ? ` seit ${new Date(s.enabledAt).toLocaleDateString("de-DE")}` : ""}` : "Aus"}
            </span>
          </div>
        )}
        {error && <p className="text-xs text-red-600">{error}</p>}
      </div>
    </div>
  );
}
