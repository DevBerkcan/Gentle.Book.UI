// app/admin/walk-in/page.tsx
// Barbershop: today's walk-in list — call up the next customer, mark done / gone, add someone at
// the counter. The owner switches the feature on; the links lead to the public and tablet pages.
"use client";

import { useCallback, useEffect, useState } from "react";
import { Users, Loader2, BellRing, Check, X, Plus, ExternalLink, Tablet, RotateCcw } from "lucide-react";
import { walkInApi, type WalkInQueue, type WalkInSettings, type WalkInQueueItem } from "@/lib/api/walkIn";

const card = "bg-white rounded-xl border border-[#ECEBF2] p-5";
const time = (v: string) => new Date(v).toLocaleTimeString("de-DE", { hour: "2-digit", minute: "2-digit" });

export default function WalkInAdminPage() {
  const [settings, setSettings] = useState<WalkInSettings | null>(null);
  const [queue, setQueue] = useState<WalkInQueue | null>(null);
  const [name, setName] = useState("");
  const [busy, setBusy] = useState<string | null>(null);
  const [error, setError] = useState<string | null>(null);

  const loadQueue = useCallback(() => {
    walkInApi.queue().then(setQueue).catch(() => setQueue(null));
  }, []);

  useEffect(() => {
    walkInApi.settings().then((s) => { setSettings(s); if (s.enabled) loadQueue(); }).catch(() => setSettings(null));
  }, [loadQueue]);

  useEffect(() => {
    if (!settings?.enabled) return;
    const t = setInterval(loadQueue, 15000);
    return () => clearInterval(t);
  }, [settings?.enabled, loadQueue]);

  async function toggle() {
    if (!settings) return;
    try {
      const s = await walkInApi.updateSettings(!settings.enabled);
      setSettings(s);
      if (s.enabled) loadQueue();
    } catch (err: any) {
      setError(err?.response?.data?.message ?? "Das hat nicht geklappt.");
    }
  }

  async function setStatus(item: WalkInQueueItem, status: string) {
    setBusy(item.id);
    try {
      await walkInApi.setStatus(item.id, status);
      loadQueue();
    } catch (err: any) {
      setError(err?.response?.data?.message ?? "Das hat nicht geklappt.");
    } finally {
      setBusy(null);
    }
  }

  async function add() {
    if (!name.trim()) return;
    setBusy("add");
    try {
      await walkInApi.add({ name });
      setName("");
      loadQueue();
    } catch (err: any) {
      setError(err?.response?.data?.message ?? "Das hat nicht geklappt.");
    } finally {
      setBusy(null);
    }
  }

  if (!settings) return <div className="p-8"><Loader2 className="animate-spin text-gb-textSecondary" /></div>;
  if (!settings.available) return <div className="p-8 text-sm text-gb-textSecondary">Die Walk-in-Liste gibt es nur für Barbershops.</div>;

  const publicUrl = typeof window !== "undefined" ? `${window.location.origin}/walk-in/${settings.slug}` : `/walk-in/${settings.slug}`;

  return (
    <div className="p-4 md:p-8 max-w-4xl mx-auto space-y-5">
      <div>
        <h1 className="text-2xl font-bold text-[#1E1E1E] flex items-center gap-2"><Users className="text-[#6355E4]" /> Walk-in-Liste</h1>
        <p className="text-sm text-gb-textSecondary mt-1">Kunden ohne Termin setzen sich online oder am Tablet im Laden auf die Liste und sehen ihre Wartezeit.</p>
      </div>

      <div className={`${card} flex flex-col sm:flex-row sm:items-center justify-between gap-3`}>
        <div>
          <p className="font-semibold text-sm text-[#1E1E1E]">Walk-in-Liste {settings.enabled ? "aktiv" : "aus"}</p>
          {settings.enabled && (
            <div className="flex flex-wrap gap-3 mt-1 text-xs">
              <a href={publicUrl} target="_blank" rel="noreferrer" className="text-[#6355E4] font-semibold inline-flex items-center gap-1"><ExternalLink size={12} /> Online-Seite</a>
              <a href={`${publicUrl}?kiosk=1`} target="_blank" rel="noreferrer" className="text-[#6355E4] font-semibold inline-flex items-center gap-1"><Tablet size={12} /> Tablet im Laden</a>
              <span className="text-gb-textSecondary break-all">{publicUrl}</span>
            </div>
          )}
        </div>
        {settings.canToggle && (
          <button type="button" onClick={toggle}
            className={settings.enabled ? "px-4 py-2 rounded-lg text-sm font-semibold border border-[#ECEBF2]" : "px-4 py-2 rounded-lg text-sm font-semibold bg-[#6355E4] text-white"}>
            {settings.enabled ? "Ausschalten" : "Einschalten"}
          </button>
        )}
      </div>
      {error && <p className="text-sm text-red-600">{error}</p>}

      {settings.enabled && queue && (
        <>
          <div className={`${card} flex gap-2`}>
            <input value={name} onChange={(e) => setName(e.target.value)} onKeyDown={(e) => e.key === "Enter" && add()} maxLength={100}
              placeholder="Kunde am Tresen eintragen (Name)" className="flex-1 border border-[#ECEBF2] rounded-lg px-3 py-2 text-sm" />
            <button type="button" onClick={add} disabled={busy === "add" || !name.trim()}
              className="px-4 py-2 rounded-lg text-sm font-semibold bg-[#6355E4] text-white disabled:opacity-40 inline-flex items-center gap-1"><Plus size={14} /> Eintragen</button>
          </div>

          {queue.called.length > 0 && (
            <div className={card}>
              <p className="font-semibold text-sm text-[#1E1E1E] mb-2">Aufgerufen</p>
              <ul className="divide-y divide-[#ECEBF2]">
                {queue.called.map((w) => (
                  <li key={w.id} className="py-2 flex items-center gap-3">
                    <BellRing size={16} className="text-emerald-600" />
                    <span className="flex-1 text-sm font-medium">{w.name}{w.serviceName ? ` · ${w.serviceName}` : ""}</span>
                    <span className="text-xs text-gb-textSecondary">seit {w.calledAt ? time(w.calledAt) : "–"}</span>
                    <button type="button" onClick={() => setStatus(w, "Done")} disabled={busy === w.id} className="px-2.5 py-1 rounded-lg text-xs font-semibold bg-emerald-600 text-white inline-flex items-center gap-1"><Check size={12} /> Fertig</button>
                    <button type="button" onClick={() => setStatus(w, "Waiting")} disabled={busy === w.id} title="Zurück in die Liste" className="p-1 text-gb-textSecondary"><RotateCcw size={14} /></button>
                    <button type="button" onClick={() => setStatus(w, "Left")} disabled={busy === w.id} title="Nicht erschienen" className="p-1 text-gb-textSecondary hover:text-red-600"><X size={14} /></button>
                  </li>
                ))}
              </ul>
            </div>
          )}

          <div className={card}>
            <p className="font-semibold text-sm text-[#1E1E1E] mb-2">Wartend ({queue.waiting.length}) · heute fertig: {queue.doneToday}</p>
            {queue.waiting.length === 0 ? <p className="text-sm text-gb-textSecondary">Niemand wartet.</p> : (
              <ul className="divide-y divide-[#ECEBF2]">
                {queue.waiting.map((w) => (
                  <li key={w.id} className="py-2 flex items-center gap-3">
                    <span className="w-7 h-7 rounded-full bg-[#6355E4]/10 text-[#6355E4] text-sm font-bold flex items-center justify-center">{w.position}</span>
                    <span className="flex-1 min-w-0">
                      <span className="text-sm font-medium block truncate">{w.name}{w.serviceName ? ` · ${w.serviceName}` : ""}</span>
                      <span className="text-[11px] text-gb-textSecondary">seit {time(w.createdAt)} · {w.source} · ca. {w.estimatedMinutes} Min.</span>
                    </span>
                    <button type="button" onClick={() => setStatus(w, "Called")} disabled={busy === w.id} className="px-2.5 py-1 rounded-lg text-xs font-semibold bg-[#6355E4] text-white inline-flex items-center gap-1"><BellRing size={12} /> Aufrufen</button>
                    <button type="button" onClick={() => setStatus(w, "Left")} disabled={busy === w.id} title="Entfernen" className="p-1 text-gb-textSecondary hover:text-red-600"><X size={14} /></button>
                  </li>
                ))}
              </ul>
            )}
          </div>
        </>
      )}
    </div>
  );
}
