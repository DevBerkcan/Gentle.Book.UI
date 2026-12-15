// components/admin/settings/DictationSettingsSection.tsx
// "Notizen diktieren (KI)" — Beauty studios only. The owner switches it on deliberately, after
// reading what happens with the audio (processed by OpenAI, not stored).
"use client";

import { useEffect, useState } from "react";
import { Mic, Loader2 } from "lucide-react";
import Link from "next/link";
import { dictationApi, type DictationSettings } from "@/lib/api/dictation";

export function DictationSettingsSection() {
  const [s, setS] = useState<DictationSettings | null>(null);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);

  useEffect(() => {
    dictationApi.getSettings().then(setS).catch(() => {});
  }, []);

  if (!s || !s.industryAllowed) return null;

  async function toggle() {
    if (!s) return;
    setBusy(true);
    setError(null);
    try {
      setS(await dictationApi.updateSettings(!s.switchedOn));
    } catch (err: any) {
      setError(err?.response?.data?.message ?? "Das hat leider nicht geklappt.");
    } finally {
      setBusy(false);
    }
  }

  return (
    <div id="section-dictation" className="bg-white rounded-2xl overflow-hidden scroll-mt-6">
      <div className="flex items-center gap-3 px-1 pb-4">
        <div className="w-8 h-8 bg-[#6355E4] rounded-xl flex items-center justify-center shrink-0">
          <Mic size={15} className="text-white" />
        </div>
        <div>
          <p className="font-semibold text-[#111318] text-sm leading-tight">Notizen diktieren (KI)</p>
          <p className="text-[11px] text-gb-textMuted leading-tight mt-0.5">Behandlungsnotizen und NiSV-Protokolle per Sprache erfassen</p>
        </div>
      </div>
      <div className="px-1 space-y-3 text-sm">
        <p className="text-[#374151]">
          Nach der Behandlung aufs Mikrofon tippen und erzählen – die KI macht daraus eine saubere Notiz bzw. füllt im
          NiSV-Behandlungsprotokoll Areal, Hauttyp, Parameter und Hautreaktion vor. Sie prüfen den Text und speichern selbst.
        </p>
        <ul className="text-xs text-gb-textSecondary list-disc pl-4 space-y-0.5">
          <li>Die Aufnahme wird zur Verschriftlichung an OpenAI übermittelt (Auftragsverarbeitung) und bei GentleBook nicht gespeichert.</li>
          <li>Diktate können Gesundheitsdaten enthalten – bitte nur Behandlungsrelevantes diktieren und in Ihrer Datenschutzerklärung erwähnen.</li>
          <li>Nutzbar für Admins in der Kundenakte und im NiSV-Protokoll; max. {Math.round(s.maxSeconds / 60)} Minuten am Stück.</li>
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
                {busy ? <Loader2 size={14} className="animate-spin" /> : s.switchedOn ? "Ausschalten" : "Diktieren einschalten"}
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
