// components/admin/customers/NoShowBlockPanel.tsx
// No-Show-Schutz: shows when this customer can't book online any more (too many no-shows the
// studio marked) and lets an admin allow it again. Hidden while the block is switched off.
"use client";

import { useEffect, useState } from "react";
import { ShieldAlert, Loader2 } from "lucide-react";
import { noShowProtectionApi, type CustomerNoShowStatus } from "@/lib/api/noShowProtection";

export function NoShowBlockPanel({ customerId }: { customerId: string }) {
  const [s, setS] = useState<CustomerNoShowStatus | null>(null);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);

  useEffect(() => {
    setS(null);
    noShowProtectionApi.getCustomer(customerId).then(setS).catch(() => {});
  }, [customerId]);

  if (!s || s.threshold <= 0) return null;

  async function allow() {
    setBusy(true);
    setError(null);
    try {
      setS(await noShowProtectionApi.allowOnlineBooking(customerId));
    } catch (err: any) {
      setError(err?.response?.data?.message ?? "Das hat leider nicht geklappt.");
    } finally {
      setBusy(false);
    }
  }

  if (!s.blocked) {
    return (
      <p className="text-xs text-gb-textSecondary px-1">
        Nicht erschienen (vom Studio markiert{s.resetAt ? ` seit ${new Date(s.resetAt).toLocaleDateString("de-DE")}` : ""}): {s.countedNoShows} von {s.threshold} bis zur Sperre der Online-Buchung.
      </p>
    );
  }

  return (
    <div className="rounded-xl border border-red-200 bg-red-50 p-4 space-y-2">
      <div className="flex items-center gap-2">
        <ShieldAlert size={16} className="text-red-600" />
        <p className="font-semibold text-sm text-red-800">Online-Buchung gesperrt</p>
      </div>
      <p className="text-xs text-red-700">
        {s.countedNoShows}× nicht erschienen (Grenze: {s.threshold}). Die Kundin sieht beim Online-Buchen nur den Hinweis, sich direkt bei Ihnen zu melden.
        Sie selbst können weiterhin Termine für sie eintragen.
      </p>
      {s.canAllow && (
        <button type="button" onClick={allow} disabled={busy}
          className="px-3 py-1.5 rounded-lg text-xs font-semibold bg-white border border-red-200 text-red-700 hover:bg-red-100 disabled:opacity-50">
          {busy ? <Loader2 size={12} className="animate-spin" /> : "Online-Buchung wieder erlauben"}
        </button>
      )}
      {error && <p className="text-xs text-red-600">{error}</p>}
    </div>
  );
}
