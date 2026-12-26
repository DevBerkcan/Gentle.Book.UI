'use client';

// SuperAdmin: leads registered by sales partners. Approve (starts the protection period), reject
// with a reason the partner sees, renew an expired protection, or link the lead to a studio once
// it became a customer, which sets "Geworben von" and starts the commission.
import { useCallback, useEffect, useState } from 'react';
import { AlertTriangle, Check, Link2, Loader2, RefreshCw, Search, Target, X } from 'lucide-react';
import { superAdminApi, SalesLead } from '@/lib/api/superadmin';

const date = (s: string) => new Date(s).toLocaleDateString('de-DE', { day: '2-digit', month: '2-digit', year: 'numeric', timeZone: 'Europe/Berlin' });

const FILTERS: { key: string; label: string }[] = [
  { key: 'Pending', label: 'In Prüfung' },
  { key: 'Approved', label: 'Geschützt' },
  { key: 'Expired', label: 'Abgelaufen' },
  { key: 'Converted', label: 'Kunde' },
  { key: 'Rejected', label: 'Abgelehnt' },
  { key: '', label: 'Alle' },
];

const STATUS: Record<SalesLead['status'], { label: string; cls: string }> = {
  Pending: { label: 'In Prüfung', cls: 'bg-amber-50 text-amber-700' },
  Approved: { label: 'Geschützt', cls: 'bg-emerald-50 text-emerald-700' },
  Expired: { label: 'Abgelaufen', cls: 'bg-gray-100 text-gray-600' },
  Rejected: { label: 'Abgelehnt', cls: 'bg-red-50 text-red-700' },
  Converted: { label: 'Kunde', cls: 'bg-[#6355E4]/10 text-[#6355E4]' },
};

const errorMessage = (e: any, fallback: string) => e?.response?.data?.message ?? fallback;

function ConvertPanel({ lead, onDone, onCancel }: { lead: SalesLead; onDone: () => void; onCancel: () => void }) {
  const [q, setQ] = useState(lead.studioName);
  const [results, setResults] = useState<Awaited<ReturnType<typeof superAdminApi.searchTenantsForLead>>>([]);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);

  useEffect(() => {
    const t = setTimeout(() => {
      if (q.trim().length < 2) { setResults([]); return; }
      superAdminApi.searchTenantsForLead(q.trim()).then(setResults).catch(() => setResults([]));
    }, 250);
    return () => clearTimeout(t);
  }, [q]);

  const link = async (tenantId: string, name: string) => {
    if (!window.confirm(`„${lead.studioName}“ mit dem Studio „${name}“ verknüpfen? Das Studio wird ${lead.salesPartnerName} zugeordnet, die Provision zählt ab heute für bezahlte Rechnungen.`)) return;
    setBusy(true); setError(null);
    try { await superAdminApi.convertSalesLead(lead.id, tenantId); onDone(); }
    catch (e) { setError(errorMessage(e, 'Die Verknüpfung ist fehlgeschlagen.')); }
    setBusy(false);
  };

  return (
    <div className="mt-4 rounded-xl border border-gray-100 bg-gray-50 p-4 space-y-3">
      <div className="flex items-center gap-2">
        <Search size={15} className="text-gray-400" />
        <input autoFocus className="flex-1 rounded-lg border border-gray-200 px-3 py-1.5 text-sm" value={q} onChange={e => setQ(e.target.value)} placeholder="Studio suchen (Name oder Slug)" />
        <button type="button" onClick={onCancel} className="p-1 text-gray-400 hover:text-gray-700" aria-label="Abbrechen"><X size={16} /></button>
      </div>
      {results.length === 0 ? <p className="text-sm text-gray-500">Kein Studio gefunden.</p> : (
        <ul className="divide-y divide-gray-100 bg-white rounded-lg border border-gray-100">
          {results.map(r => (
            <li key={r.id} className="flex items-center justify-between gap-3 px-3 py-2 text-sm">
              <span className="min-w-0">
                <span className="font-medium text-gray-900">{r.name}</span>
                <span className="text-gray-500"> · {r.slug}{r.plan ? ` · ${r.plan}` : ''}</span>
                {r.salesPartnerName && <span className="block text-xs text-gray-500">Geworben von: {r.salesPartnerName}</span>}
              </span>
              <button type="button" disabled={busy} onClick={() => link(r.id, r.name)}
                className="shrink-0 inline-flex items-center gap-1 rounded-lg bg-[#6355E4] px-3 py-1.5 text-xs font-medium text-white hover:bg-[#5446d4] disabled:opacity-60">
                <Link2 size={13} /> Verknüpfen
              </button>
            </li>
          ))}
        </ul>
      )}
      {error && <p className="text-sm text-red-700">{error}</p>}
    </div>
  );
}

export default function SalesLeadsPage() {
  const [filter, setFilter] = useState('Pending');
  const [data, setData] = useState<{ protectionDays: number; leads: SalesLead[] } | null>(null);
  const [loading, setLoading] = useState(true);
  const [busyId, setBusyId] = useState<string | null>(null);
  const [converting, setConverting] = useState<string | null>(null);
  const [message, setMessage] = useState<{ ok: boolean; text: string } | null>(null);

  const load = useCallback(async (f: string) => {
    setLoading(true);
    try { setData(await superAdminApi.getSalesLeads(f || undefined)); } catch { setData({ protectionDays: 90, leads: [] }); }
    setLoading(false);
  }, []);
  useEffect(() => { load(filter); }, [filter, load]);

  const approve = async (lead: SalesLead) => {
    const renew = lead.status !== 'Pending';
    let force = false;
    if (lead.conflicts.length > 0) {
      if (!window.confirm(`Es gibt Überschneidungen:\n\n${lead.conflicts.join('\n')}\n\nTrotzdem freigeben?`)) return;
      force = true;
    }
    setBusyId(lead.id); setMessage(null);
    try {
      let r;
      try { r = await superAdminApi.approveSalesLead(lead.id, force); }
      catch (e: any) {
        // Conflicts can appear between loading the list and clicking (e.g. when renewing).
        const conflicts: string[] | undefined = e?.response?.data?.conflicts;
        if (e?.response?.status !== 409 || !conflicts) throw e;
        if (!window.confirm(`Es gibt Überschneidungen:\n\n${conflicts.join('\n')}\n\nTrotzdem freigeben?`)) { setBusyId(null); return; }
        r = await superAdminApi.approveSalesLead(lead.id, true);
      }
      setMessage({ ok: true, text: `„${lead.studioName}“ ${renew ? 'verlängert' : 'freigegeben'}, geschützt bis ${date(r.protectedUntil)}.` });
      load(filter);
    } catch (e) { setMessage({ ok: false, text: errorMessage(e, 'Die Freigabe ist fehlgeschlagen.') }); }
    setBusyId(null);
  };

  const reject = async (lead: SalesLead) => {
    const note = window.prompt(`Grund für die Ablehnung von „${lead.studioName}“ (sieht ${lead.salesPartnerName}):`, 'Studio ist bereits Kunde.');
    if (note === null) return;
    setBusyId(lead.id); setMessage(null);
    try { await superAdminApi.rejectSalesLead(lead.id, note); setMessage({ ok: true, text: `„${lead.studioName}“ abgelehnt.` }); load(filter); }
    catch (e) { setMessage({ ok: false, text: errorMessage(e, 'Die Ablehnung ist fehlgeschlagen.') }); }
    setBusyId(null);
  };

  const btn = 'inline-flex items-center gap-1.5 rounded-lg px-3 py-1.5 text-sm font-medium disabled:opacity-60';

  return (
    <div className="space-y-6 max-w-6xl">
      <div className="flex items-center gap-3">
        <div className="w-10 h-10 rounded-xl bg-[#6355E4]/10 flex items-center justify-center"><Target size={20} className="text-[#6355E4]" /></div>
        <div>
          <h1 className="text-xl font-bold text-gray-900">Leads der Vertriebspartner</h1>
          <p className="text-sm text-gray-500">
            Freigabe startet {data?.protectionDays ?? 90} Tage Kundenschutz. Verknüpfen mit einem Studio setzt „Geworben von“ und startet die Provision.
          </p>
        </div>
      </div>

      <div className="flex gap-1 flex-wrap rounded-xl bg-gray-100 p-1 w-fit">
        {FILTERS.map(f => (
          <button key={f.key} type="button" onClick={() => setFilter(f.key)}
            className={`px-3 py-1.5 rounded-lg text-sm font-medium ${filter === f.key ? 'bg-white text-gray-900 shadow-sm' : 'text-gray-600 hover:text-gray-900'}`}>
            {f.label}
          </button>
        ))}
      </div>

      {message && <div className={`rounded-xl text-sm px-4 py-3 ${message.ok ? 'bg-emerald-50 text-emerald-800' : 'bg-red-50 text-red-700'}`}>{message.text}</div>}

      {loading || !data ? (
        <div className="py-16 flex justify-center"><Loader2 className="animate-spin text-gray-400" /></div>
      ) : data.leads.length === 0 ? (
        <div className="bg-white rounded-xl border border-gray-100 p-8 text-center text-gray-500">Keine Leads in dieser Ansicht.</div>
      ) : (
        <div className="space-y-3">
          {data.leads.map(l => (
            <div key={l.id} className="bg-white rounded-xl border border-gray-100 shadow-sm p-5">
              <div className="flex flex-col lg:flex-row lg:items-start gap-4">
                <div className="flex-1 min-w-0">
                  <div className="flex items-center gap-2 flex-wrap">
                    <h3 className="font-semibold text-gray-900">{l.studioName}</h3>
                    <span className="text-sm text-gray-500">{l.city}{l.industry ? ` · ${l.industry}` : ''}</span>
                    <span className={`text-xs font-medium px-2 py-0.5 rounded-full ${STATUS[l.status].cls}`}>{STATUS[l.status].label}</span>
                  </div>
                  <p className="text-sm text-gray-700 mt-1">Von <span className="font-medium">{l.salesPartnerName}</span> · registriert am {date(l.createdAt)}</p>
                  <p className="text-sm text-gray-600 mt-1">{[l.contactName, l.phone, l.email].filter(Boolean).join(' · ') || 'Keine Kontaktdaten'}</p>
                  {l.note && <p className="text-sm text-gray-500 mt-1 whitespace-pre-line">{l.note}</p>}
                  <p className="text-xs text-gray-500 mt-2">
                    {l.protectedUntil && (l.status === 'Approved' || l.status === 'Expired') && <>Geschützt bis {date(l.protectedUntil)}</>}
                    {l.status === 'Converted' && <>Verknüpft mit {l.tenantName}{l.convertedAt ? ` am ${date(l.convertedAt)}` : ''}</>}
                    {l.status === 'Rejected' && <>Abgelehnt{l.reviewedAt ? ` am ${date(l.reviewedAt)}` : ''}: {l.reviewNote}</>}
                  </p>
                  {l.conflicts.length > 0 && (
                    <div className="mt-3 rounded-lg bg-amber-50 text-amber-800 text-sm px-3 py-2">
                      <p className="font-medium inline-flex items-center gap-1.5"><AlertTriangle size={15} /> Überschneidungen</p>
                      <ul className="list-disc pl-5 mt-1">{l.conflicts.map(c => <li key={c}>{c}</li>)}</ul>
                    </div>
                  )}
                </div>
                <div className="flex gap-2 flex-wrap lg:justify-end">
                  {l.status === 'Pending' && (
                    <button type="button" disabled={busyId === l.id} onClick={() => approve(l)} className={`${btn} bg-emerald-600 text-white hover:bg-emerald-700`}>
                      <Check size={15} /> Freigeben
                    </button>
                  )}
                  {(l.status === 'Approved' || l.status === 'Expired') && (
                    <>
                      <button type="button" onClick={() => setConverting(converting === l.id ? null : l.id)} className={`${btn} bg-[#6355E4] text-white hover:bg-[#5446d4]`}>
                        <Link2 size={15} /> Mit Studio verknüpfen
                      </button>
                      <button type="button" disabled={busyId === l.id} onClick={() => approve(l)} className={`${btn} bg-gray-100 text-gray-700 hover:bg-gray-200`}>
                        <RefreshCw size={15} /> Schutz {l.status === 'Expired' ? 'erneuern' : 'verlängern'}
                      </button>
                    </>
                  )}
                  {(l.status === 'Pending' || l.status === 'Approved' || l.status === 'Expired') && (
                    <button type="button" disabled={busyId === l.id} onClick={() => reject(l)} className={`${btn} bg-red-50 text-red-700 hover:bg-red-100`}>
                      <X size={15} /> Ablehnen
                    </button>
                  )}
                </div>
              </div>
              {converting === l.id && (
                <ConvertPanel lead={l} onCancel={() => setConverting(null)}
                  onDone={() => { setConverting(null); setMessage({ ok: true, text: `„${l.studioName}“ ist verknüpft, die Provision zählt ab heute für bezahlte Rechnungen.` }); load(filter); }} />
              )}
            </div>
          ))}
        </div>
      )}
    </div>
  );
}
