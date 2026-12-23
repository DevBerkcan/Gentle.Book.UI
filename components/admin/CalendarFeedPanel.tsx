// components/admin/CalendarFeedPanel.tsx
// "Kalender-Abo": private iCal link that Google Calendar, Apple Calendar or Outlook subscribe to.
// Read-only and one-way — appointments are still managed in GentleBook. Customer names/phone
// numbers are opt-in because they then end up at the calendar provider.
"use client";

import { useEffect, useState } from "react";
import { CalendarArrowDown, Copy, Check, Loader2, RefreshCw, Trash2, ShieldAlert } from "lucide-react";
import { calendarFeedApi, type CalendarFeedSettings } from "@/lib/api/calendarFeed";
import { useConfirm } from "@/components/ConfirmDialog";

const scopeText: Record<CalendarFeedSettings["scope"], string> = {
  own: "deine eigenen Termine",
  studio: "alle Termine des Studios",
  location: "alle Termine deines Standorts",
};

export function CalendarFeedPanel() {
  const { confirm, dialog } = useConfirm();
  const [feed, setFeed] = useState<CalendarFeedSettings | null>(null);
  const [loading, setLoading] = useState(true);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [copied, setCopied] = useState(false);

  useEffect(() => {
    calendarFeedApi.get()
      .then(setFeed)
      .catch((err: any) => setError(err?.response?.data?.message ?? "Das Kalender-Abo konnte nicht geladen werden."))
      .finally(() => setLoading(false));
  }, []);

  async function run(action: () => Promise<CalendarFeedSettings>) {
    setBusy(true);
    setError(null);
    try {
      setFeed(await action());
    } catch (err: any) {
      setError(err?.response?.data?.message ?? "Das hat nicht geklappt.");
    } finally {
      setBusy(false);
    }
  }

  async function toggleDetails(value: boolean) {
    if (value) {
      const ok = await confirm({
        title: "Kundendaten im Kalender anzeigen?",
        message: "Name, Telefonnummer und Notiz der Kundschaft werden dann an deinen Kalender-Anbieter (z. B. Google, Apple oder Microsoft) übertragen und dort gespeichert. Nutze das nur, wenn dein Studio mit diesem Anbieter einen Vertrag zur Auftragsverarbeitung hat.",
        confirmLabel: "Ja, anzeigen",
        variant: "warning",
      });
      if (!ok) return;
    }
    await run(() => calendarFeedApi.save(value));
  }

  async function renew() {
    const ok = await confirm({
      title: "Neuen Link erzeugen?",
      message: "Der bisherige Link funktioniert danach nicht mehr. Kalender, die ihn abonniert haben, musst du mit dem neuen Link neu verbinden.",
      confirmLabel: "Neuen Link erzeugen",
      variant: "warning",
    });
    if (ok && feed) await run(() => calendarFeedApi.save(feed.includeCustomerDetails, true));
  }

  async function remove() {
    const ok = await confirm({
      title: "Kalender-Abo beenden?",
      message: "Der Link wird sofort ungültig. Bereits übertragene Termine verschwinden aus deinem Kalender, sobald er das nächste Mal aktualisiert.",
      confirmLabel: "Abo beenden",
      variant: "danger",
    });
    if (ok) await run(() => calendarFeedApi.remove());
  }

  async function copy(url: string) {
    try {
      await navigator.clipboard.writeText(url);
      setCopied(true);
      setTimeout(() => setCopied(false), 2000);
    } catch {
      setError("Kopieren nicht möglich – bitte den Link markieren und manuell kopieren.");
    }
  }

  if (loading) return <div className="flex items-center gap-2 text-sm text-gb-textSecondary"><Loader2 size={15} className="animate-spin" /> Lädt …</div>;

  const url = feed?.path ? calendarFeedApi.url(feed.path) : null;
  const webcal = url?.replace(/^https?:\/\//, "webcal://");

  return (
    <div className="space-y-4 text-sm">
      <p className="text-gb-textSecondary">
        Mit diesem privaten Link siehst du {feed ? scopeText[feed.scope] : "deine Termine"} in Google Kalender, Apple Kalender oder Outlook.
        Der Kalender zeigt die Termine nur an – Änderungen machst du weiterhin in GentleBook.
      </p>

      {!feed?.exists || !url ? (
        <button
          onClick={() => run(() => calendarFeedApi.save(false))}
          disabled={busy || !feed}
          className="inline-flex items-center gap-2 rounded-xl bg-[#6355E4] px-4 py-2.5 font-semibold text-white hover:bg-[#5446d4] disabled:opacity-60"
        >
          {busy ? <Loader2 size={16} className="animate-spin" /> : <CalendarArrowDown size={16} />} Kalender-Abo einrichten
        </button>
      ) : (
        <>
          <div className="flex flex-wrap gap-2">
            <a
              href={`https://calendar.google.com/calendar/render?cid=${encodeURIComponent(webcal!)}`}
              target="_blank" rel="noopener noreferrer"
              className="inline-flex items-center gap-2 rounded-xl border border-[#E5E7EB] bg-white px-3.5 py-2 font-semibold text-[#111318] hover:border-[#C7D2FE]"
            >
              Zu Google Kalender hinzufügen
            </a>
            <a
              href={webcal}
              className="inline-flex items-center gap-2 rounded-xl border border-[#E5E7EB] bg-white px-3.5 py-2 font-semibold text-[#111318] hover:border-[#C7D2FE]"
            >
              Apple Kalender / iPhone
            </a>
          </div>

          <div>
            <div className="mb-1 text-xs font-semibold text-gb-textSecondary">Link für Outlook und andere Kalender („Kalender aus dem Internet abonnieren“)</div>
            <div className="flex gap-2">
              <input readOnly value={url} onFocus={(e) => e.currentTarget.select()} className="min-w-0 flex-1 rounded-xl border border-[#E5E7EB] bg-[#F7F7F8] px-3 py-2 font-mono text-xs text-[#374151]" />
              <button onClick={() => copy(url)} className="inline-flex items-center gap-1.5 rounded-xl border border-[#E5E7EB] bg-white px-3 py-2 font-semibold text-[#111318] hover:border-[#C7D2FE]">
                {copied ? <><Check size={14} className="text-[#047857]" /> Kopiert</> : <><Copy size={14} /> Kopieren</>}
              </button>
            </div>
            <p className="mt-1.5 flex items-start gap-1.5 text-xs text-[#92400E]">
              <ShieldAlert size={13} className="mt-0.5 shrink-0" /> Wer diesen Link hat, sieht die Termine. Nicht weitergeben – im Zweifel einen neuen Link erzeugen.
            </p>
          </div>

          <label className="flex items-start gap-2.5 cursor-pointer">
            <input
              type="checkbox"
              checked={feed.includeCustomerDetails}
              disabled={busy}
              onChange={(e) => toggleDetails(e.target.checked)}
              className="mt-0.5 h-4 w-4 accent-[#6355E4]"
            />
            <span>
              <span className="font-semibold text-[#111318]">Kundenname, Telefonnummer und Kundennotiz anzeigen</span>
              <span className="block text-xs text-gb-textSecondary">Aus: Im Kalender steht nur die Leistung, z. B. „Aquafacial“.</span>
            </span>
          </label>

          <p className="text-xs text-gb-textMuted">
            Google Kalender aktualisiert abonnierte Kalender nur alle paar Stunden, Apple und Outlook meist schneller. Neue oder verschobene Termine erscheinen deshalb mit Verzögerung.
            {feed.lastAccessedAt && <> Zuletzt abgerufen: {new Date(feed.lastAccessedAt).toLocaleString("de-DE")}.</>}
          </p>

          <div className="flex flex-wrap gap-3 pt-1">
            <button onClick={renew} disabled={busy} className="inline-flex items-center gap-1.5 text-xs font-semibold text-[#374151] hover:text-[#6355E4] disabled:opacity-50">
              <RefreshCw size={13} /> Neuen Link erzeugen
            </button>
            <button onClick={remove} disabled={busy} className="inline-flex items-center gap-1.5 text-xs font-semibold text-[#B91C1C] hover:underline disabled:opacity-50">
              <Trash2 size={13} /> Abo beenden
            </button>
          </div>
        </>
      )}

      {error && <p className="text-xs text-[#B91C1C]">{error}</p>}
      {dialog}
    </div>
  );
}
