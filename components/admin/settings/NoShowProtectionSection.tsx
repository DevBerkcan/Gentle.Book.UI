// components/admin/settings/NoShowProtectionSection.tsx
// No-Show-Schutz without taking money: block online booking after N no-shows the studio marked,
// and make online customers tick the cancellation / no-show rule. "Ich komme" in the reminder
// email is always on.
"use client";

import { useEffect, useState } from "react";
import { ShieldCheck, Loader2 } from "lucide-react";
import { noShowProtectionApi, type NoShowSettings } from "@/lib/api/noShowProtection";

export function NoShowProtectionSection() {
  const [s, setS] = useState<NoShowSettings | null>(null);
  const [threshold, setThreshold] = useState(0);
  const [requirePolicy, setRequirePolicy] = useState(false);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [saved, setSaved] = useState(false);

  useEffect(() => {
    noShowProtectionApi.getSettings()
      .then((v) => { setS(v); setThreshold(v.noShowBlockThreshold); setRequirePolicy(v.requirePolicyConsent); })
      .catch(() => {});
  }, []);

  if (!s) return null;
  const dirty = threshold !== s.noShowBlockThreshold || requirePolicy !== s.requirePolicyConsent;

  async function save() {
    setBusy(true);
    setError(null);
    setSaved(false);
    try {
      const v = await noShowProtectionApi.updateSettings(threshold, requirePolicy);
      setS(v);
      setThreshold(v.noShowBlockThreshold);
      setRequirePolicy(v.requirePolicyConsent);
      setSaved(true);
    } catch (err: any) {
      setError(err?.response?.data?.message ?? "Das hat leider nicht geklappt.");
    } finally {
      setBusy(false);
    }
  }

  return (
    <div id="section-no-show" className="bg-white rounded-2xl overflow-hidden scroll-mt-6">
      <div className="flex items-center gap-3 px-1 pb-4">
        <div className="w-8 h-8 bg-[#1F2937] rounded-xl flex items-center justify-center shrink-0">
          <ShieldCheck size={15} className="text-white" />
        </div>
        <div>
          <p className="font-semibold text-[#111318] text-sm leading-tight">Schutz vor Nichterscheinen</p>
          <p className="text-[11px] text-gb-textMuted leading-tight mt-0.5">Ohne Anzahlung – es läuft kein Geld über GentleBook</p>
        </div>
      </div>

      <div className="px-1 space-y-4 text-sm">
        <div className="rounded-xl bg-[#F6F5FA] px-3 py-2.5 text-xs text-[#374151]">
          <span className="font-semibold">Immer aktiv:</span> In der Erinnerungsmail am Vortag gibt es den Button „Ja, ich komme“.
          Wer bestätigt hat, sehen Sie im Termin mit einem grünen Haken.
        </div>

        <div className="space-y-1.5">
          <label className="block font-medium text-[#111318]" htmlFor="no-show-threshold">Online-Buchung sperren nach</label>
          <div className="flex items-center gap-2">
            <select id="no-show-threshold" value={threshold} disabled={!s.canEdit}
              onChange={(e) => setThreshold(parseInt(e.target.value))}
              className="px-3 py-2 rounded-xl border border-[#E5E7EB] bg-white text-sm disabled:opacity-60">
              <option value={0}>nie (aus)</option>
              {[1, 2, 3, 4, 5].map((n) => <option key={n} value={n}>{n}× nicht erschienen</option>)}
            </select>
          </div>
          <p className="text-xs text-gb-textSecondary">
            Es zählen nur Termine, die Sie selbst als „Nicht erschienen“ markiert haben – nicht die automatische Markierung.
            Gesperrte Kundinnen sehen nur den Hinweis, sich direkt bei Ihnen zu melden. In der Kundenkartei können Sie die Sperre jederzeit aufheben.
          </p>
        </div>

        <div className="space-y-1.5">
          <label className="flex items-start gap-2 cursor-pointer">
            <input type="checkbox" checked={requirePolicy} disabled={!s.canEdit}
              onChange={(e) => setRequirePolicy(e.target.checked)} className="mt-0.5" />
            <span className="font-medium text-[#111318]">Kundinnen müssen die Storno- und Ausfallregel bei der Buchung bestätigen</span>
          </label>
          {s.policyText ? (
            <p className="text-xs text-gb-textSecondary pl-6">
              Angezeigt wird: <span className="italic text-[#374151]">„{s.policyText}“</span>
              <br />Die bestätigte Regel wird mit dem Termin gespeichert. Eine Ausfallgebühr stellen Sie selbst in Rechnung.
            </p>
          ) : (
            <p className="text-xs text-amber-700 bg-amber-50 rounded-lg px-3 py-2 ml-6">
              Bitte zuerst oben eine Stornierungsrichtlinie oder Stornofrist / Ausfallgebühr eintragen und speichern.
            </p>
          )}
        </div>

        {s.canEdit ? (
          <div className="flex items-center gap-3">
            <button type="button" onClick={save} disabled={busy || !dirty}
              className="px-4 py-2 rounded-xl text-sm font-semibold bg-[#6355E4] text-white hover:bg-[#5145c9] disabled:opacity-40">
              {busy ? <Loader2 size={14} className="animate-spin" /> : "Speichern"}
            </button>
            {saved && !dirty && <span className="text-xs font-semibold text-[#17A398]">Gespeichert</span>}
          </div>
        ) : (
          <p className="text-xs text-gb-textSecondary">Nur der Inhaber kann das ändern.</p>
        )}
        {error && <p className="text-xs text-red-600">{error}</p>}
      </div>
    </div>
  );
}
