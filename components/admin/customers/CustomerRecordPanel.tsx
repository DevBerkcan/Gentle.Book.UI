// components/admin/customers/CustomerRecordPanel.tsx
// Kundenakte: every visit of the customer with a treatment note per appointment, the rhythm
// ("wann sollte sie wiederkommen?") and the consent for reminder emails.
"use client";

import { useCallback, useEffect, useState } from "react";
import { Loader2, Pencil, Save, X, Mail, MailCheck, MailX, Clock, NotebookPen } from "lucide-react";
import { customerCareApi, CONSENT_LABELS, RECALL_STATUS_LABELS, type CustomerRecord, type CustomerVisit } from "@/lib/api/customerCare";
import { useConfirm } from "@/components/ConfirmDialog";
import { formatPrice } from "@/lib/utils/currency";
import { DictationButton } from "@/components/admin/dictation/DictationButton";
import { RecordSummaryCard } from "@/components/admin/customers/RecordSummaryCard";

const STATUS: Record<string, { label: string; cls: string }> = {
  Completed: { label: "Abgeschlossen", cls: "bg-[#6355E4]/10 text-[#6355E4]" },
  Confirmed: { label: "Bestätigt", cls: "bg-[#17A398]/10 text-[#17A398]" },
  Pending: { label: "Offen", cls: "bg-amber-50 text-amber-700" },
  Cancelled: { label: "Storniert", cls: "bg-red-50 text-red-600" },
  NoShow: { label: "Nicht erschienen", cls: "bg-gray-100 text-gray-600" },
};

const fmtDate = (v: string | null | undefined) => {
  if (!v) return "–";
  const d = new Date(v.length === 10 ? `${v}T00:00:00` : v);
  return Number.isNaN(d.getTime()) ? v : d.toLocaleDateString("de-DE");
};

function apiError(err: any) {
  return err?.response?.data?.message ?? "Das hat leider nicht geklappt. Bitte erneut versuchen.";
}

export function CustomerRecordPanel({ customerId }: { customerId: string }) {
  const { confirm, dialog } = useConfirm();
  const [record, setRecord] = useState<CustomerRecord | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [showAll, setShowAll] = useState(false);
  const [consentBusy, setConsentBusy] = useState(false);

  const load = useCallback(() => {
    customerCareApi.getRecord(customerId).then(setRecord).catch((err) => setError(apiError(err)));
  }, [customerId]);
  useEffect(() => { load(); }, [load]);

  async function setConsent(given: boolean) {
    const ok = await confirm(given
      ? {
          title: "Einwilligung im Studio erfasst?",
          message: "Bitte nur bestätigen, wenn die Kundin / der Kunde ausdrücklich zugestimmt hat, per E-Mail an Termine erinnert zu werden – am besten schriftlich (z. B. unterschriebenes Formular), damit Sie es nachweisen können.",
          variant: "info",
        }
      : {
          title: "Einwilligung widerrufen?",
          message: "Die Kundin / der Kunde erhält danach keine Terminerinnerungen mehr per E-Mail.",
          variant: "danger",
        });
    if (!ok) return;
    setConsentBusy(true);
    try {
      await customerCareApi.setConsent(customerId, given);
      load();
    } catch (err) {
      setError(apiError(err));
    } finally {
      setConsentBusy(false);
    }
  }

  if (error && !record) return <p className="text-xs text-red-600">{error}</p>;
  if (!record) {
    return <div className="bg-[#F6F5FA] rounded-xl p-4 flex items-center gap-2 text-xs text-gb-textSecondary"><Loader2 size={14} className="animate-spin" /> Kundenakte wird geladen …</div>;
  }

  const { marketing, recall } = record;
  const visits = showAll ? record.visits : record.visits.slice(0, 8);
  const consentIcon = marketing.state === "Confirmed" ? <MailCheck size={14} className="text-[#17A398]" />
    : marketing.state === "OptedOut" ? <MailX size={14} className="text-red-500" />
    : <Mail size={14} className="text-gb-textSecondary" />;

  return (
    <div className="space-y-3">
      {dialog}

      {/* KI: "Kurz vor dem Termin" (Pro/Agency, vom Inhaber eingeschaltet) */}
      <RecordSummaryCard customerId={customerId} />

      {/* Rhythmus + Einwilligung ("Kunden erinnern" — Pro/Agency) */}
      {record.remindersAvailable && (
      <div className="bg-[#F6F5FA] rounded-xl p-4 border border-[#ECEBF2]/20 grid sm:grid-cols-2 gap-4">
        <div>
          <h3 className="font-semibold text-[#1E1E1E] text-sm mb-2 flex items-center gap-1.5"><Clock size={14} className="text-[#6355E4]" /> Rhythmus</h3>
          {record.completedVisits === 0 ? (
            <p className="text-xs text-gb-textSecondary">
              <span className="font-semibold text-[#17A398]">Neukunde</span> – noch kein abgeschlossener Besuch.
            </p>
          ) : (
            <div className="text-xs text-[#1E1E1E] space-y-0.5">
              <p>{record.completedVisits} {record.completedVisits === 1 ? "Besuch" : "Besuche"} · zuletzt {fmtDate(recall.lastVisit)}{recall.lastServiceName ? ` (${recall.lastServiceName})` : ""}</p>
              <p className="text-gb-textSecondary">Empfohlen alle {recall.intervalWeeks} Wochen · nächster Termin fällig ab {fmtDate(recall.dueOn)}</p>
              <p>
                <span className={`inline-block mt-1 text-[10px] font-semibold px-2 py-0.5 rounded-full ${
                  recall.status === "Due" ? "bg-amber-50 text-amber-700" : recall.status === "Upcoming" ? "bg-[#17A398]/10 text-[#17A398]" : "bg-white text-gb-textSecondary"}`}>
                  {RECALL_STATUS_LABELS[recall.status]}
                </span>
              </p>
            </div>
          )}
        </div>
        <div>
          <h3 className="font-semibold text-[#1E1E1E] text-sm mb-2 flex items-center gap-1.5">{consentIcon} Terminerinnerungen per E-Mail</h3>
          <p className="text-xs text-[#1E1E1E]">{CONSENT_LABELS[marketing.state]}</p>
          <p className="text-[11px] text-gb-textSecondary">
            {marketing.state === "Confirmed" && `${marketing.source ?? ""} · seit ${fmtDate(marketing.consentAt)}`}
            {marketing.state === "Pending" && `Bei der Buchung angekreuzt am ${fmtDate(marketing.requestedAt)} – Bestätigungslink noch nicht geklickt.`}
            {marketing.state === "OptedOut" && `Abgemeldet am ${fmtDate(marketing.optOutAt)}`}
            {marketing.lastRecallSentAt && ` · Letzte Erinnerung ${fmtDate(marketing.lastRecallSentAt)}`}
          </p>
          <div className="mt-2">
            {marketing.state === "Confirmed" ? (
              <button type="button" disabled={consentBusy} onClick={() => setConsent(false)}
                className="text-[11px] font-semibold text-red-600 hover:underline disabled:opacity-50">Einwilligung widerrufen</button>
            ) : marketing.hasEmail ? (
              <button type="button" disabled={consentBusy} onClick={() => setConsent(true)}
                className="text-[11px] font-semibold text-[#6355E4] hover:underline disabled:opacity-50">Einwilligung im Studio erfasst</button>
            ) : (
              <span className="text-[11px] text-gb-textSecondary">Keine E-Mail-Adresse hinterlegt.</span>
            )}
          </div>
        </div>
      </div>
      )}

      {error && <p className="text-xs text-red-600 bg-red-50 rounded-lg px-3 py-2">{error}</p>}

      {/* Akte */}
      <div className="bg-[#F6F5FA] rounded-xl p-4 border border-[#ECEBF2]/20">
        <h3 className="font-semibold text-[#1E1E1E] text-sm mb-1 flex items-center gap-1.5"><NotebookPen size={14} className="text-[#6355E4]" /> Kundenakte</h3>
        <p className="text-[11px] text-gb-textSecondary mb-3">Alle Termine mit Ihren Behandlungsnotizen. Notizen sind intern und für die Kundin / den Kunden nicht sichtbar.</p>
        {record.visits.length === 0 ? (
          <p className="text-xs text-gb-textSecondary">Noch keine Termine.</p>
        ) : (
          <div className="space-y-2">
            {visits.map((v) => <VisitRow key={v.id} customerId={customerId} visit={v} onSaved={(note) =>
              setRecord((r) => r && { ...r, visits: r.visits.map((x) => (x.id === v.id ? { ...x, adminNotes: note } : x)) })} />)}
            {record.visits.length > 8 && (
              <button type="button" onClick={() => setShowAll(!showAll)} className="text-xs font-semibold text-[#6355E4] hover:underline">
                {showAll ? "Weniger anzeigen" : `Alle ${record.visits.length} Termine anzeigen`}
              </button>
            )}
          </div>
        )}
      </div>
    </div>
  );
}

function VisitRow({ customerId, visit, onSaved }: { customerId: string; visit: CustomerVisit; onSaved: (note: string | null) => void }) {
  const [editing, setEditing] = useState(false);
  const [note, setNote] = useState(visit.adminNotes ?? "");
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const status = STATUS[visit.status] ?? { label: visit.status, cls: "bg-gray-100 text-gray-600" };

  async function save() {
    setBusy(true);
    setError(null);
    try {
      const res = await customerCareApi.updateNote(customerId, visit.id, note.trim() || null);
      onSaved(res.adminNotes);
      setEditing(false);
    } catch (err) {
      setError(apiError(err));
    } finally {
      setBusy(false);
    }
  }

  return (
    <div className="bg-white p-3 rounded-lg border border-[#ECEBF2]/20">
      <div className="flex flex-col sm:flex-row sm:justify-between sm:items-start gap-1">
        <div>
          <p className="font-semibold text-[#1E1E1E] text-sm">{visit.serviceName}</p>
          <p className="text-xs text-gb-textSecondary">
            {fmtDate(visit.date)} · {visit.startTime} – {visit.endTime}{visit.employeeName ? ` · ${visit.employeeName}` : ""}
          </p>
        </div>
        <div className="flex items-center gap-2">
          <span className={`text-[10px] font-semibold px-2 py-0.5 rounded-full ${status.cls}`}>{status.label}</span>
          <span className="text-xs font-semibold text-[#6355E4] whitespace-nowrap">{formatPrice(visit.price, visit.currency)}</span>
        </div>
      </div>
      {visit.customerNotes && (
        <p className="text-xs text-gb-textSecondary mt-2"><span className="font-semibold">Hinweis der Kundin / des Kunden:</span> {visit.customerNotes}</p>
      )}
      {editing ? (
        <div className="mt-2 space-y-1.5">
          <textarea value={note} onChange={(e) => setNote(e.target.value)} rows={3} maxLength={4000} autoFocus
            placeholder="z. B. verwendete Produkte, Hautreaktion, Farbe/Formel, Wünsche für das nächste Mal"
            className="w-full border border-[#ECEBF2] rounded-lg px-2.5 py-2 text-sm text-[#1E1E1E] bg-white" />
          {error && <p className="text-xs text-red-600">{error}</p>}
          <div className="flex gap-2 justify-end items-start">
            <span className="mr-auto">
              <DictationButton mode="note" onResult={(r) => {
                const text = r.note ?? r.transcript;
                if (text) setNote((n) => (n.trim() ? `${n.trim()}\n${text}` : text));
              }} />
            </span>
            <button type="button" onClick={() => { setEditing(false); setNote(visit.adminNotes ?? ""); }}
              className="px-3 py-1.5 rounded-lg text-xs font-semibold text-gb-textSecondary hover:bg-[#F6F5FA] flex items-center gap-1"><X size={12} /> Abbrechen</button>
            <button type="button" onClick={save} disabled={busy}
              className="px-3 py-1.5 rounded-lg text-xs font-semibold bg-[#6355E4] text-white hover:bg-[#5145c9] disabled:opacity-50 flex items-center gap-1">
              {busy ? <Loader2 size={12} className="animate-spin" /> : <Save size={12} />} Speichern
            </button>
          </div>
        </div>
      ) : visit.adminNotes ? (
        <div className="mt-2 flex items-start gap-2">
          <p className="text-xs text-[#1E1E1E] whitespace-pre-line flex-1 bg-[#F6F5FA] rounded-lg px-2.5 py-2">{visit.adminNotes}</p>
          <button type="button" title="Notiz bearbeiten" onClick={() => setEditing(true)} className="p-1 text-gb-textSecondary hover:text-[#1E1E1E]"><Pencil size={13} /></button>
        </div>
      ) : (
        <button type="button" onClick={() => setEditing(true)} className="mt-2 text-xs font-semibold text-[#6355E4] hover:underline flex items-center gap-1">
          <Pencil size={12} /> Behandlungsnotiz hinzufügen
        </button>
      )}
    </div>
  );
}
