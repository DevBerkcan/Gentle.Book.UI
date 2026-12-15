// app/admin/reminders/page.tsx
// "Kunden erinnern": who is due for their next appointment according to their rhythm, and
// sending a reminder email — only to customers who have agreed to receive one.
"use client";

import { useCallback, useEffect, useMemo, useState } from "react";
import Link from "next/link";
import { BellRing, Loader2, Search, Send, Settings2, MailCheck, MailX, Mail, ChevronLeft, ChevronRight, Info, Sparkles, Eye } from "lucide-react";
import {
  customerCareApi, CONSENT_LABELS, RECALL_STATUS_LABELS,
  type RecallList, type RecallItem, type RecallSettings, type RecallPreview,
} from "@/lib/api/customerCare";
import { useConfirm } from "@/components/ConfirmDialog";

type Filter = "due" | "reminded" | "upcoming" | "notyet" | "all";
const FILTERS: { key: Filter; label: string }[] = [
  { key: "due", label: "Fällig" },
  { key: "reminded", label: "Erinnert" },
  { key: "upcoming", label: "Termin gebucht" },
  { key: "notyet", label: "Noch nicht fällig" },
  { key: "all", label: "Alle" },
];

const card = "bg-white rounded-xl border border-[#ECEBF2] p-5";
const fmtDate = (v: string | null | undefined) => {
  if (!v) return "–";
  const d = new Date(v.length === 10 ? `${v}T00:00:00` : v);
  return Number.isNaN(d.getTime()) ? v : d.toLocaleDateString("de-DE");
};
const apiError = (err: any) => err?.response?.data?.message ?? "Das hat leider nicht geklappt. Bitte erneut versuchen.";

export default function RemindersPage() {
  const { confirm, dialog } = useConfirm();
  const [filter, setFilter] = useState<Filter>("due");
  const [search, setSearch] = useState("");
  const [term, setTerm] = useState("");
  const [onlyWithConsent, setOnlyWithConsent] = useState(false);
  const [page, setPage] = useState(1);
  const [data, setData] = useState<RecallList | null>(null);
  const [loading, setLoading] = useState(true);
  const [selected, setSelected] = useState<Set<string>>(new Set());
  const [sending, setSending] = useState(false);
  const [message, setMessage] = useState<{ tone: "ok" | "error"; text: string } | null>(null);
  const [showSettings, setShowSettings] = useState(false);
  const [upgradeMessage, setUpgradeMessage] = useState<string | null>(null);

  const load = useCallback(async () => {
    setLoading(true);
    try {
      setData(await customerCareApi.getRecallList({ filter, search: term || undefined, onlyWithConsent, page, pageSize: 50 }));
    } catch (err: any) {
      if (err?.response?.status === 402) setUpgradeMessage(apiError(err));
      else setMessage({ tone: "error", text: apiError(err) });
    } finally {
      setLoading(false);
    }
  }, [filter, term, onlyWithConsent, page]);

  useEffect(() => { void load(); }, [load]);
  useEffect(() => { setSelected(new Set()); }, [filter, term, onlyWithConsent, page]);
  useEffect(() => {
    const id = setTimeout(() => { setTerm(search.trim()); setPage(1); }, 400);
    return () => clearTimeout(id);
  }, [search]);

  const selectable = useMemo(() => (data?.items ?? []).filter((i) => i.canEmail && i.status !== "Reminded"), [data]);
  const allSelected = selectable.length > 0 && selectable.every((i) => selected.has(i.customerId));

  function toggle(id: string) {
    setSelected((s) => {
      const next = new Set(s);
      if (next.has(id)) next.delete(id); else next.add(id);
      return next;
    });
  }

  async function send() {
    const ids = Array.from(selected);
    if (ids.length === 0) return;
    const ok = await confirm({
      title: `Erinnerung an ${ids.length} ${ids.length === 1 ? "Kunde" : "Kunden"} senden?`,
      message: "Die E-Mail erinnert an den nächsten Termin und enthält Ihren Buchungslink sowie einen Abmeldelink. Gesendet wird nur an Kunden mit Einwilligung.",
      confirmLabel: "Jetzt senden",
      variant: "info",
    });
    if (!ok) return;
    setSending(true);
    setMessage(null);
    try {
      const res = await customerCareApi.sendRecall(ids);
      const extra = [
        res.skippedNoConsent ? `${res.skippedNoConsent} ohne Einwilligung übersprungen` : null,
        res.skippedRecentlyReminded ? `${res.skippedRecentlyReminded} wurden in den letzten 7 Tagen schon erinnert` : null,
      ].filter(Boolean).join(", ");
      setMessage({ tone: "ok", text: `${res.queued} ${res.queued === 1 ? "Erinnerung wird" : "Erinnerungen werden"} jetzt versendet.${extra ? ` (${extra})` : ""}` });
      setSelected(new Set());
      await load();
    } catch (err) {
      setMessage({ tone: "error", text: apiError(err) });
    } finally {
      setSending(false);
    }
  }

  if (upgradeMessage) {
    return (
      <div className="p-4 md:p-8 max-w-3xl mx-auto">
        <div className={`${card} text-center space-y-3 py-10`}>
          <BellRing className="mx-auto text-[#6355E4]" size={36} />
          <h1 className="text-xl font-bold text-[#1E1E1E]">Kunden erinnern</h1>
          <p className="text-sm text-gb-textSecondary">{upgradeMessage}</p>
          <p className="text-xs text-gb-textSecondary">
            Sehen Sie, wer laut Rhythmus wieder fällig ist, und erinnern Sie Kundinnen und Kunden mit Einwilligung per E-Mail an den nächsten Termin.
          </p>
          <Link href="/admin/subscription" className="inline-block px-4 py-2 rounded-lg text-sm font-semibold bg-[#6355E4] text-white hover:bg-[#5145c9]">
            Tarif ansehen
          </Link>
        </div>
      </div>
    );
  }

  return (
    <div className="p-4 md:p-8 max-w-6xl mx-auto space-y-5">
      {dialog}
      <div className="flex flex-col sm:flex-row sm:items-end justify-between gap-3">
        <div>
          <h1 className="text-2xl font-bold text-[#1E1E1E] flex items-center gap-2"><BellRing className="text-[#6355E4]" /> Kunden erinnern</h1>
          <p className="text-sm text-gb-textSecondary mt-1 max-w-3xl">
            Wer ist laut Rhythmus wieder fällig? Erinnern Sie Ihre Kundinnen und Kunden per E-Mail an den nächsten Termin –
            nur wer zugestimmt hat, bekommt eine E-Mail.
          </p>
        </div>
        <button type="button" onClick={() => setShowSettings(!showSettings)}
          className="flex items-center gap-1.5 px-3 py-2 rounded-lg text-sm font-semibold border border-[#ECEBF2] text-[#1E1E1E] hover:bg-[#F6F5FA]">
          <Settings2 size={15} /> Rhythmus & E-Mail-Text
        </button>
      </div>

      <AutoSendCard />
      <AiPersonalizeCard />

      {showSettings && <SettingsCard onSaved={load} />}

      {data && (
        <div className="grid grid-cols-2 md:grid-cols-4 gap-3">
          <Stat label="Fällig" value={data.summary.due} hint={`${data.summary.dueWithConsent} mit Einwilligung`} active={filter === "due"} onClick={() => { setFilter("due"); setPage(1); }} />
          <Stat label="Erinnert" value={data.summary.reminded} active={filter === "reminded"} onClick={() => { setFilter("reminded"); setPage(1); }} />
          <Stat label="Termin gebucht" value={data.summary.upcoming} active={filter === "upcoming"} onClick={() => { setFilter("upcoming"); setPage(1); }} />
          <Stat label="Noch nicht fällig" value={data.summary.notYet} active={filter === "notyet"} onClick={() => { setFilter("notyet"); setPage(1); }} />
        </div>
      )}

      <div className={card}>
        <div className="flex flex-col md:flex-row gap-2 md:items-center mb-3">
          <div className="flex gap-1 overflow-x-auto">
            {FILTERS.map((f) => (
              <button key={f.key} type="button" onClick={() => { setFilter(f.key); setPage(1); }}
                className={`px-3 py-1.5 rounded-lg text-xs font-semibold whitespace-nowrap ${filter === f.key ? "bg-[#6355E4] text-white" : "text-gb-textSecondary hover:bg-[#F6F5FA]"}`}>
                {f.label}
              </button>
            ))}
          </div>
          <div className="relative flex-1">
            <Search size={14} className="absolute left-2.5 top-1/2 -translate-y-1/2 text-gb-textSecondary" />
            <input value={search} onChange={(e) => setSearch(e.target.value)} placeholder="Name oder E-Mail"
              className="w-full border border-[#ECEBF2] rounded-lg pl-8 pr-3 py-1.5 text-sm" />
          </div>
          <label className="flex items-center gap-1.5 text-xs text-gb-textSecondary whitespace-nowrap">
            <input type="checkbox" checked={onlyWithConsent} onChange={(e) => { setOnlyWithConsent(e.target.checked); setPage(1); }} />
            nur mit Einwilligung
          </label>
        </div>

        {message && (
          <p className={`text-xs rounded-lg px-3 py-2 mb-3 ${message.tone === "ok" ? "bg-[#17A398]/10 text-[#17A398]" : "bg-red-50 text-red-600"}`}>{message.text}</p>
        )}

        {selectable.length > 0 && (
          <div className="flex flex-wrap items-center gap-3 mb-2">
            <label className="flex items-center gap-1.5 text-xs text-[#1E1E1E]">
              <input type="checkbox" checked={allSelected}
                onChange={() => setSelected(allSelected ? new Set() : new Set(selectable.map((i) => i.customerId)))} />
              Alle mit Einwilligung auf dieser Seite auswählen ({selectable.length})
            </label>
            <button type="button" onClick={send} disabled={sending || selected.size === 0}
              className="ml-auto flex items-center gap-1.5 px-4 py-2 rounded-lg text-sm font-semibold bg-[#6355E4] text-white hover:bg-[#5145c9] disabled:opacity-40">
              {sending ? <Loader2 size={14} className="animate-spin" /> : <Send size={14} />}
              Erinnerung senden{selected.size > 0 ? ` (${selected.size})` : ""}
            </button>
          </div>
        )}

        {loading && !data ? (
          <Loader2 size={16} className="animate-spin text-gb-textSecondary" />
        ) : !data || data.items.length === 0 ? (
          <p className="text-sm text-gb-textSecondary py-6 text-center">Keine Kunden in dieser Ansicht.</p>
        ) : (
          <ul className={`divide-y divide-[#ECEBF2] ${loading ? "opacity-60" : ""}`}>
            {data.items.map((i) => <Row key={i.customerId} item={i} checked={selected.has(i.customerId)} onToggle={() => toggle(i.customerId)} />)}
          </ul>
        )}

        {data && data.totalPages > 1 && (
          <div className="flex items-center justify-between pt-3">
            <span className="text-xs text-gb-textSecondary">Seite {data.page} von {data.totalPages}</span>
            <div className="flex gap-2">
              <button type="button" disabled={page <= 1} onClick={() => setPage((p) => p - 1)} className="p-1.5 rounded-lg border border-[#ECEBF2] disabled:opacity-40"><ChevronLeft size={14} /></button>
              <button type="button" disabled={page >= data.totalPages} onClick={() => setPage((p) => p + 1)} className="p-1.5 rounded-lg border border-[#ECEBF2] disabled:opacity-40"><ChevronRight size={14} /></button>
            </div>
          </div>
        )}
      </div>

      <div className="flex items-start gap-2 text-[11px] text-gb-textSecondary max-w-3xl">
        <Info size={13} className="shrink-0 mt-0.5" />
        <p>
          Erinnerungen per E-Mail sind Werbung und nur mit ausdrücklicher Einwilligung erlaubt. Kunden willigen bei der Online-Buchung
          per Häkchen ein und bestätigen das per E-Mail-Link (Double-Opt-In). Eine im Studio eingeholte Einwilligung tragen Sie in der
          Kundenkartei ein – bitte schriftlich dokumentieren. Jede Erinnerung enthält einen Abmeldelink.
          Kunden ohne Einwilligung können Sie natürlich weiterhin persönlich oder telefonisch ansprechen.
        </p>
      </div>
    </div>
  );
}

function Stat({ label, value, hint, active, onClick }: { label: string; value: number; hint?: string; active: boolean; onClick: () => void }) {
  return (
    <button type="button" onClick={onClick} className={`${card} text-left ${active ? "border-[#6355E4]" : "hover:border-[#6355E4]/40"}`}>
      <p className="text-2xl font-bold text-[#1E1E1E]">{value}</p>
      <p className="text-xs text-gb-textSecondary">{label}</p>
      {hint && <p className="text-[11px] text-[#17A398] mt-0.5">{hint}</p>}
    </button>
  );
}

function Row({ item: i, checked, onToggle }: { item: RecallItem; checked: boolean; onToggle: () => void }) {
  const canSelect = i.canEmail && i.status !== "Reminded";
  const consentIcon = i.consent === "Confirmed" ? <MailCheck size={13} className="text-[#17A398]" />
    : i.consent === "OptedOut" ? <MailX size={13} className="text-red-500" /> : <Mail size={13} className="text-gb-textSecondary" />;
  return (
    <li className="py-2.5 flex items-center gap-3">
      <input type="checkbox" checked={checked} disabled={!canSelect} onChange={onToggle}
        title={canSelect ? "" : i.canEmail ? "Bereits erinnert" : "Keine Einwilligung für E-Mails"} />
      <div className="flex-1 min-w-0">
        <Link href={`/admin/customers?customer=${i.customerId}`} className="text-sm font-semibold text-[#1E1E1E] hover:text-[#6355E4]">{i.name}</Link>
        <p className="text-[11px] text-gb-textSecondary truncate">
          Zuletzt {fmtDate(i.lastVisit)}{i.lastServiceName ? ` · ${i.lastServiceName}` : ""} · alle {i.intervalWeeks} Wochen
          {i.phone ? ` · ${i.phone}` : ""}
        </p>
      </div>
      <div className="hidden sm:block text-right">
        <p className={`text-xs font-semibold ${i.status === "Due" ? "text-amber-700" : "text-gb-textSecondary"}`}>
          {i.status === "Due" ? (i.overdueDays > 0 ? `seit ${i.overdueDays} Tagen fällig` : "ab heute fällig") : RECALL_STATUS_LABELS[i.status]}
        </p>
        <p className="text-[11px] text-gb-textSecondary">
          {i.lastRecallSentAt ? `erinnert am ${fmtDate(i.lastRecallSentAt)}` : `fällig ab ${fmtDate(i.dueOn)}`}
        </p>
      </div>
      <span title={CONSENT_LABELS[i.consent]} className="shrink-0">{consentIcon}</span>
    </li>
  );
}

function SettingsCard({ onSaved }: { onSaved: () => void }) {
  const [settings, setSettings] = useState<RecallSettings | null>(null);
  const [weeks, setWeeks] = useState("6");
  const [text, setText] = useState("");
  const [busy, setBusy] = useState(false);
  const [savingService, setSavingService] = useState<string | null>(null);
  const [message, setMessage] = useState<{ tone: "ok" | "error"; text: string } | null>(null);

  useEffect(() => {
    customerCareApi.getSettings().then((s) => {
      setSettings(s);
      setWeeks(String(s.defaultWeeks));
      setText(s.emailText ?? "");
    }).catch((err) => setMessage({ tone: "error", text: apiError(err) }));
  }, []);

  async function save() {
    setBusy(true);
    setMessage(null);
    try {
      await customerCareApi.updateSettings(Number(weeks), text.trim() || null);
      setMessage({ tone: "ok", text: "Gespeichert." });
      onSaved();
    } catch (err) {
      setMessage({ tone: "error", text: apiError(err) });
    } finally {
      setBusy(false);
    }
  }

  async function setServiceWeeks(id: string, value: string) {
    const parsed = value === "" ? null : Number(value);
    if (parsed !== null && (!Number.isInteger(parsed) || parsed < 1 || parsed > 104)) return;
    setSavingService(id);
    try {
      await customerCareApi.setServiceInterval(id, parsed);
      setSettings((s) => s && { ...s, services: s.services.map((x) => (x.id === id ? { ...x, intervalWeeks: parsed } : x)) });
      onSaved();
    } catch (err) {
      setMessage({ tone: "error", text: apiError(err) });
    } finally {
      setSavingService(null);
    }
  }

  if (!settings) return <div className={card}><Loader2 size={16} className="animate-spin text-gb-textSecondary" /></div>;

  return (
    <div className={`${card} grid lg:grid-cols-2 gap-6`}>
      <div className="space-y-3">
        <p className="font-semibold text-[#1E1E1E] text-sm">Standard-Rhythmus</p>
        <label className="block text-xs font-medium text-gb-textSecondary">
          Kunden gelten als fällig nach … Wochen (wenn die Leistung keinen eigenen Rhythmus hat)
          <input type="number" min={1} max={104} value={weeks} onChange={(e) => setWeeks(e.target.value)}
            className="mt-1 w-28 border border-[#ECEBF2] rounded-lg px-2.5 py-2 text-sm text-[#1E1E1E]" />
        </label>
        <label className="block text-xs font-medium text-gb-textSecondary">
          Eigener Text in der Erinnerung (optional)
          <textarea value={text} onChange={(e) => setText(e.target.value)} rows={4} maxLength={2000}
            placeholder="z. B. Diesen Monat erhalten Sie zu jeder Gesichtsbehandlung eine kostenlose Augenmaske."
            className="mt-1 w-full border border-[#ECEBF2] rounded-lg px-2.5 py-2 text-sm text-[#1E1E1E]" />
        </label>
        <p className="text-[11px] text-gb-textSecondary">
          Die E-Mail beginnt automatisch mit „Ihr letzter Termin … war am …, wir empfehlen etwa alle X Wochen einen Termin“ und
          enthält einen Button zu Ihrer Buchungsseite sowie einen Abmeldelink.
        </p>
        {message && <p className={`text-xs ${message.tone === "ok" ? "text-[#17A398]" : "text-red-600"}`}>{message.text}</p>}
        <button type="button" onClick={save} disabled={busy}
          className="px-4 py-2 rounded-lg text-sm font-semibold bg-[#6355E4] text-white hover:bg-[#5145c9] disabled:opacity-40">
          {busy ? <Loader2 size={14} className="animate-spin" /> : "Speichern"}
        </button>
      </div>
      <div>
        <p className="font-semibold text-[#1E1E1E] text-sm">Rhythmus pro Leistung</p>
        <p className="text-[11px] text-gb-textSecondary mb-2">Leer lassen = Standard ({settings.defaultWeeks} Wochen). Maßgeblich ist die Leistung des letzten Besuchs.</p>
        <ul className="divide-y divide-[#ECEBF2] max-h-80 overflow-y-auto pr-1">
          {settings.services.map((s) => (
            <li key={s.id} className="py-1.5 flex items-center gap-2">
              <span className={`flex-1 text-sm ${s.isActive ? "text-[#1E1E1E]" : "text-gb-textSecondary line-through"}`}>
                {s.name} <span className="text-[11px] text-gb-textSecondary">· {s.categoryName}</span>
              </span>
              <input type="number" min={1} max={104} defaultValue={s.intervalWeeks ?? ""} placeholder={String(settings.defaultWeeks)}
                onBlur={(e) => { if (e.target.value !== String(s.intervalWeeks ?? "")) void setServiceWeeks(s.id, e.target.value); }}
                className="w-20 border border-[#ECEBF2] rounded-lg px-2 py-1 text-sm text-[#1E1E1E]" />
              <span className="text-[11px] text-gb-textSecondary w-12">{savingService === s.id ? <Loader2 size={12} className="animate-spin" /> : "Wochen"}</span>
            </li>
          ))}
        </ul>
      </div>
    </div>
  );
}

function AutoSendCard() {
  const { confirm, dialog } = useConfirm();
  const [settings, setSettings] = useState<RecallSettings | null>(null);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);

  useEffect(() => {
    customerCareApi.getSettings().then(setSettings).catch(() => {});
  }, []);

  if (!settings) return null;

  async function toggle() {
    if (!settings) return;
    const next = !settings.autoSend;
    if (next) {
      const ok = await confirm({
        title: "Erinnerungen automatisch senden?",
        message: `Jeden Morgen bekommen alle Kunden eine Erinnerung, die laut Rhythmus fällig sind und eingewilligt haben – pro Besuch nur einmal, höchstens 200 pro Tag. Wer schon länger als ${settings.autoSendMaxOverdueDays} Tage überfällig ist, wird nicht automatisch angeschrieben.`,
        confirmLabel: "Einschalten",
        variant: "info",
      });
      if (!ok) return;
    }
    setBusy(true);
    setError(null);
    try {
      // Re-read first so rhythm/text edited meanwhile in the settings card aren't overwritten.
      const current = await customerCareApi.getSettings();
      const res = await customerCareApi.updateSettings(current.defaultWeeks, current.emailText, { autoSend: next });
      setSettings({ ...current, autoSend: res.autoSend });
    } catch (err) {
      setError(apiError(err));
    } finally {
      setBusy(false);
    }
  }

  return (
    <div className={`${card} flex flex-col sm:flex-row sm:items-center justify-between gap-3`}>
      {dialog}
      <div>
        <p className="font-semibold text-[#1E1E1E] text-sm flex items-center gap-2">
          Automatischer Versand
          <span className={`text-[10px] font-semibold px-2 py-0.5 rounded-full ${settings.autoSend ? "bg-[#17A398]/10 text-[#17A398]" : "bg-gray-100 text-gray-600"}`}>
            {settings.autoSend ? "an" : "aus"}
          </span>
        </p>
        <p className="text-xs text-gb-textSecondary mt-1 max-w-2xl">
          {settings.autoSend
            ? `Jeden Morgen werden fällige Kunden mit Einwilligung automatisch erinnert (pro Besuch einmal, max. ${settings.autoSendMaxOverdueDays} Tage überfällig). Sie können zusätzlich jederzeit manuell senden.`
            : "Ist er aus, senden Sie Erinnerungen nur manuell über die Liste unten."}
        </p>
        {error && <p className="text-xs text-red-600 mt-1">{error}</p>}
      </div>
      <button type="button" onClick={toggle} disabled={busy} role="switch" aria-checked={settings.autoSend}
        className={`relative shrink-0 w-12 h-7 rounded-full transition-colors disabled:opacity-50 ${settings.autoSend ? "bg-[#17A398]" : "bg-gray-300"}`}>
        <span className={`absolute top-1 left-1 w-5 h-5 rounded-full bg-white shadow transition-transform ${settings.autoSend ? "translate-x-5" : ""}`} />
      </button>
    </div>
  );
}

function AiPersonalizeCard() {
  const [settings, setSettings] = useState<RecallSettings | null>(null);
  const [busy, setBusy] = useState(false);
  const [preview, setPreview] = useState<RecallPreview | null>(null);
  const [previewing, setPreviewing] = useState(false);
  const [error, setError] = useState<string | null>(null);

  useEffect(() => {
    customerCareApi.getSettings().then(setSettings).catch(() => {});
  }, []);

  if (!settings) return null;

  async function toggle() {
    if (!settings) return;
    setBusy(true);
    setError(null);
    try {
      const current = await customerCareApi.getSettings();
      const res = await customerCareApi.updateSettings(current.defaultWeeks, current.emailText, { aiPersonalize: !current.aiPersonalize });
      setSettings({ ...current, aiPersonalize: res.aiPersonalize });
    } catch (err) {
      setError(apiError(err));
    } finally {
      setBusy(false);
    }
  }

  async function showPreview() {
    setPreviewing(true);
    setError(null);
    try {
      setPreview(await customerCareApi.previewRecall());
    } catch (err) {
      setError(apiError(err));
    } finally {
      setPreviewing(false);
    }
  }

  return (
    <div className={`${card} space-y-3`}>
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3">
        <div>
          <p className="font-semibold text-[#1E1E1E] text-sm flex items-center gap-2">
            <Sparkles size={15} className="text-[#6355E4]" /> Persönlich formuliert mit KI
            {settings.aiAvailable && (
              <span className={`text-[10px] font-semibold px-2 py-0.5 rounded-full ${settings.aiPersonalize ? "bg-[#17A398]/10 text-[#17A398]" : "bg-gray-100 text-gray-600"}`}>
                {settings.aiPersonalize ? "an" : "aus"}
              </span>
            )}
          </p>
          <p className="text-xs text-gb-textSecondary mt-1 max-w-2xl">
            {settings.aiAvailable
              ? "Statt des Standardtexts schreibt die KI Betreff und Einleitung jeder Erinnerung passend zur letzten Behandlung und zum Rhythmus. Die KI erhält dafür keine Namen, E-Mail-Adressen oder Behandlungsnotizen. Klappt es einmal nicht, wird der Standardtext verschickt."
              : "Persönliche KI-Erinnerungen sind in den Tarifen Pro und Agency enthalten."}
          </p>
          {error && <p className="text-xs text-red-600 mt-1">{error}</p>}
        </div>
        <div className="flex items-center gap-2 shrink-0">
          <button type="button" onClick={showPreview} disabled={previewing}
            className="flex items-center gap-1.5 px-3 py-2 rounded-lg text-xs font-semibold border border-[#ECEBF2] text-[#1E1E1E] hover:bg-[#F6F5FA] disabled:opacity-50">
            {previewing ? <Loader2 size={13} className="animate-spin" /> : <Eye size={13} />} Beispiel ansehen
          </button>
          {settings.aiAvailable && (
            <button type="button" onClick={toggle} disabled={busy} role="switch" aria-checked={settings.aiPersonalize}
              className={`relative w-12 h-7 rounded-full transition-colors disabled:opacity-50 ${settings.aiPersonalize ? "bg-[#17A398]" : "bg-gray-300"}`}>
              <span className={`absolute top-1 left-1 w-5 h-5 rounded-full bg-white shadow transition-transform ${settings.aiPersonalize ? "translate-x-5" : ""}`} />
            </button>
          )}
        </div>
      </div>

      {preview && (
        <div className="rounded-lg border border-[#ECEBF2] bg-[#F6F5FA] p-4 text-sm space-y-2">
          <p className="text-[11px] text-gb-textSecondary">
            Beispiel für {preview.customerName} · {preview.isAi ? "von der KI formuliert" : "Standardtext"} · nicht versendet
          </p>
          <p><span className="text-gb-textSecondary">Betreff:</span> <span className="font-semibold text-[#1E1E1E]">{preview.subject}</span></p>
          <div className="bg-white rounded-lg p-3 space-y-2 text-[#1E1E1E]">
            <p>{preview.greeting}</p>
            <p>{preview.intro}</p>
            {preview.studioText && <p className="whitespace-pre-line">{preview.studioText}</p>}
            <p className="text-[#6355E4] font-semibold">[Jetzt Termin buchen]</p>
          </div>
          {preview.isAi && (
            <button type="button" onClick={showPreview} disabled={previewing} className="text-xs font-semibold text-[#6355E4] hover:underline">
              Neue Variante erzeugen
            </button>
          )}
        </div>
      )}
    </div>
  );
}
