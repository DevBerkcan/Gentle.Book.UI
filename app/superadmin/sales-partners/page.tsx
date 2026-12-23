'use client';

// SuperAdmin: sales partners ("Vertriebspartner") and their monthly commission.
// The commission is computed by the API from the paid subscription invoices of the studios
// a partner brought in ("Geworben von" on the studio): monthly customers count every month,
// yearly customers once a year, trials and AI packages never, and a cancelled studio stops
// counting once it stops paying.
import { useCallback, useEffect, useMemo, useState } from 'react';
import Link from 'next/link';
import { Handshake, Plus, Download, Loader2, Pencil, X, ChevronLeft, ChevronRight, Info } from 'lucide-react';
import {
  superAdminApi, SalesPartner, SalesPartnerInput, SalesCommissionReport,
} from '@/lib/api/superadmin';

const eur = (n: number) => n.toLocaleString('de-DE', { style: 'currency', currency: 'EUR' });
// Commission months and assignment dates are German calendar days (the API works in Europe/Berlin).
const date = (s: string) => new Date(s).toLocaleDateString('de-DE', { day: '2-digit', month: '2-digit', year: 'numeric', timeZone: 'Europe/Berlin' });

function currentMonth() {
  const now = new Date();
  return `${now.getFullYear()}-${String(now.getMonth() + 1).padStart(2, '0')}`;
}

function shiftMonth(month: string, delta: number) {
  const [y, m] = month.split('-').map(Number);
  const d = new Date(y, m - 1 + delta, 1);
  return `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}`;
}

function monthLabel(month: string) {
  const [y, m] = month.split('-').map(Number);
  return new Date(y, m - 1, 1).toLocaleDateString('de-DE', { month: 'long', year: 'numeric' });
}

const STATUS_LABEL: Record<string, string> = {
  Trial: 'Test', Active: 'Aktiv', PastDue: 'Zahlung offen', Cancelled: 'Gekündigt', Expired: 'Abgelaufen',
  PendingAcceptance: 'Wartet auf Zustimmung', PendingActivation: 'Wartet auf Freischaltung',
};

type Editing = { id: string | null; form: { name: string; email: string; commissionPercent: string; notes: string; isActive: boolean } };

export default function SalesPartnersPage() {
  const [partners, setPartners] = useState<SalesPartner[]>([]);
  const [report, setReport] = useState<SalesCommissionReport | null>(null);
  const [month, setMonth] = useState(currentMonth());
  const [loading, setLoading] = useState(true);
  const [reportLoading, setReportLoading] = useState(true);
  const [editing, setEditing] = useState<Editing | null>(null);
  const [saving, setSaving] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [downloading, setDownloading] = useState(false);

  const loadPartners = useCallback(async () => {
    setLoading(true);
    try { setPartners(await superAdminApi.getSalesPartners()); } catch { /* silent */ }
    setLoading(false);
  }, []);

  const loadReport = useCallback(async (m: string) => {
    setReportLoading(true);
    try { setReport(await superAdminApi.getSalesCommissions(m)); } catch { setReport(null); }
    setReportLoading(false);
  }, []);

  useEffect(() => { void loadPartners(); }, [loadPartners]);
  useEffect(() => { void loadReport(month); }, [loadReport, month]);

  const linesByPartner = useMemo(() => {
    const map = new Map<string, SalesCommissionReport['lines']>();
    for (const l of report?.lines ?? []) {
      map.set(l.salesPartnerId, [...(map.get(l.salesPartnerId) ?? []), l]);
    }
    return map;
  }, [report]);

  function openNew() {
    setError(null);
    setEditing({ id: null, form: { name: '', email: '', commissionPercent: '20', notes: '', isActive: true } });
  }

  function openEdit(p: SalesPartner) {
    setError(null);
    setEditing({ id: p.id, form: { name: p.name, email: p.email ?? '', commissionPercent: String(p.commissionPercent), notes: p.notes ?? '', isActive: p.isActive } });
  }

  async function save() {
    if (!editing) return;
    const percent = parseFloat(editing.form.commissionPercent.replace(',', '.'));
    if (!editing.form.name.trim()) { setError('Bitte einen Namen angeben.'); return; }
    if (isNaN(percent) || percent < 0 || percent > 100) { setError('Die Provision muss zwischen 0 und 100 % liegen.'); return; }
    const payload: SalesPartnerInput = {
      name: editing.form.name.trim(),
      email: editing.form.email.trim() || null,
      commissionPercent: percent,
      notes: editing.form.notes.trim() || null,
      isActive: editing.form.isActive,
    };
    setSaving(true);
    setError(null);
    try {
      if (editing.id) await superAdminApi.updateSalesPartner(editing.id, payload);
      else await superAdminApi.createSalesPartner(payload);
      setEditing(null);
      await Promise.all([loadPartners(), loadReport(month)]);
    } catch (e: any) {
      setError(e?.response?.data?.message ?? 'Speichern fehlgeschlagen.');
    }
    setSaving(false);
  }

  async function downloadCsv() {
    setDownloading(true);
    try {
      const blob = await superAdminApi.downloadSalesCommissionsCsv(month);
      const url = URL.createObjectURL(blob);
      const a = document.createElement('a');
      a.href = url;
      a.download = `provision-${month}.csv`;
      a.click();
      URL.revokeObjectURL(url);
    } catch { /* silent */ }
    setDownloading(false);
  }

  return (
    <div className="space-y-6 max-w-6xl">
      <div className="flex items-center justify-between gap-4 flex-wrap">
        <div className="flex items-center gap-3">
          <div className="w-10 h-10 rounded-xl bg-[#6355E4]/10 flex items-center justify-center">
            <Handshake size={20} className="text-[#6355E4]" />
          </div>
          <div>
            <h1 className="text-xl font-bold text-gray-900">Vertriebspartner</h1>
            <p className="text-sm text-gray-500">Geworbene Studios und monatliche Provision</p>
          </div>
        </div>
        <button onClick={openNew} className="inline-flex items-center gap-2 px-4 py-2 rounded-lg bg-[#6355E4] text-white text-sm font-medium hover:bg-[#5446d4]">
          <Plus size={16} /> Vertriebspartner anlegen
        </button>
      </div>

      {/* Monthly report */}
      <div className="bg-white rounded-xl border border-gray-100 shadow-sm p-6 space-y-4">
        <div className="flex items-center justify-between gap-4 flex-wrap">
          <div className="flex items-center gap-2">
            <button aria-label="Vorheriger Monat" onClick={() => setMonth(shiftMonth(month, -1))} className="p-1.5 rounded-lg hover:bg-gray-100"><ChevronLeft size={18} /></button>
            <h2 className="font-semibold text-gray-900 min-w-[150px] text-center">Provision {monthLabel(month)}</h2>
            <button aria-label="Nächster Monat" onClick={() => setMonth(shiftMonth(month, 1))} disabled={month >= currentMonth()} className="p-1.5 rounded-lg hover:bg-gray-100 disabled:opacity-30"><ChevronRight size={18} /></button>
          </div>
          <button onClick={downloadCsv} disabled={downloading || !report || report.lines.length === 0}
            className="inline-flex items-center gap-2 px-3 py-1.5 rounded-lg border border-gray-200 text-sm text-gray-700 hover:bg-gray-50 disabled:opacity-40">
            {downloading ? <Loader2 size={14} className="animate-spin" /> : <Download size={14} />} CSV für die Buchhaltung
          </button>
        </div>

        {reportLoading ? (
          <div className="py-8 flex justify-center"><Loader2 className="animate-spin text-gray-400" /></div>
        ) : !report || report.partners.length === 0 ? (
          <p className="text-sm text-gray-500 py-4">Noch keine Vertriebspartner angelegt.</p>
        ) : (
          <>
            <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
              <div className="rounded-lg bg-gray-50 p-4">
                <p className="text-xs text-gray-500">Umsatz der geworbenen Kunden</p>
                <p className="text-2xl font-bold text-gray-900">{eur(report.totalInvoiceAmount)}</p>
              </div>
              <div className="rounded-lg bg-[#6355E4]/5 p-4">
                <p className="text-xs text-gray-500">Provision gesamt</p>
                <p className="text-2xl font-bold text-[#6355E4]">{eur(report.totalCommission)}</p>
              </div>
            </div>

            <div className="space-y-4">
              {report.partners.map(p => {
                const lines = linesByPartner.get(p.salesPartnerId) ?? [];
                return (
                  <div key={p.salesPartnerId} className="border border-gray-100 rounded-lg">
                    <div className="flex items-center justify-between gap-3 px-4 py-3 bg-gray-50 rounded-t-lg flex-wrap">
                      <div>
                        <span className="font-medium text-gray-900">{p.name}</span>
                        {!p.isActive && <span className="ml-2 text-xs text-gray-500">(inaktiv)</span>}
                        <span className="ml-2 text-xs text-gray-500">{p.commissionPercent.toLocaleString('de-DE')} % · {p.assignedStudios} {p.assignedStudios === 1 ? 'Studio' : 'Studios'}</span>
                      </div>
                      <div className="text-sm text-gray-700">
                        {p.paymentCount} {p.paymentCount === 1 ? 'Zahlung' : 'Zahlungen'} · <span className="font-semibold text-gray-900">{eur(p.commission)}</span>
                      </div>
                    </div>
                    {lines.length > 0 ? (
                      <div className="overflow-x-auto">
                        <table className="w-full text-sm">
                          <thead>
                            <tr className="text-left text-xs text-gray-500 border-b border-gray-100">
                              <th className="px-4 py-2 font-medium">Produkt</th>
                              <th className="px-4 py-2 font-medium">Kunde</th>
                              <th className="px-4 py-2 font-medium">Bezahlt am</th>
                              <th className="px-4 py-2 font-medium">Paket</th>
                              <th className="px-4 py-2 font-medium">Rhythmus</th>
                              <th className="px-4 py-2 font-medium text-right">Betrag</th>
                              <th className="px-4 py-2 font-medium text-right">Provision</th>
                            </tr>
                          </thead>
                          <tbody>
                            {lines.map(l => (
                              <tr key={l.entryId ?? l.invoiceNumber} className="border-b border-gray-50 last:border-0">
                                <td className="px-4 py-2 text-gray-600">{l.productName}</td>
                                <td className="px-4 py-2">{l.tenantId ? <Link href={`/superadmin/tenants/${l.tenantId}`} className="text-[#6355E4] hover:underline">{l.studioName}</Link> : l.studioName}</td>
                                <td className="px-4 py-2 text-gray-600">{l.source === 'manual' ? 'manuell' : date(l.issueDate)}</td>
                                <td className="px-4 py-2 text-gray-600">{l.planName}</td>
                                <td className="px-4 py-2 text-gray-600">{l.interval}</td>
                                <td className="px-4 py-2 text-right text-gray-900">{eur(l.invoiceAmount)}</td>
                                <td className="px-4 py-2 text-right font-medium text-gray-900">{eur(l.commission)}</td>
                              </tr>
                            ))}
                          </tbody>
                        </table>
                      </div>
                    ) : (
                      <p className="px-4 py-3 text-sm text-gray-500">Keine Zahlungen in diesem Monat.</p>
                    )}
                  </div>
                );
              })}
            </div>
          </>
        )}

        <p className="flex items-start gap-2 text-xs text-gray-500">
          <Info size={14} className="mt-0.5 shrink-0" />
          GentleBook: Grundlage sind die bezahlten Abo-Rechnungen der geworbenen Studios ab dem Tag der Zuordnung: Monatskunden zählen jeden Monat,
          Jahreskunden einmal im Monat der Jahreszahlung. Testphasen und KI-Zusatzpakete zählen nicht; nach einer Kündigung endet die Provision mit der letzten Zahlung.
          Zugeordnet wird im Studio im Reiter „Abo“ unter „Geworben von“. Umsätze anderer Produkte und Auszahlungen erfasst du beim jeweiligen Vertriebspartner.
        </p>
      </div>

      {/* Partner list */}
      <div className="bg-white rounded-xl border border-gray-100 shadow-sm p-6 space-y-4">
        <h2 className="font-semibold text-gray-900">Alle Vertriebspartner</h2>
        {loading ? (
          <div className="py-8 flex justify-center"><Loader2 className="animate-spin text-gray-400" /></div>
        ) : partners.length === 0 ? (
          <p className="text-sm text-gray-500">Noch keine Vertriebspartner. Lege den ersten mit „Vertriebspartner anlegen“ an.</p>
        ) : (
          <div className="divide-y divide-gray-100">
            {partners.map(p => (
              <div key={p.id} className="py-4 flex items-start justify-between gap-4">
                <div className="min-w-0">
                  <div className="flex items-center gap-2 flex-wrap">
                    <Link href={`/superadmin/sales-partners/${p.id}`} className="font-medium text-gray-900 hover:text-[#6355E4] hover:underline">{p.name}</Link>
                    {p.hasPortalAccess
                      ? <span className="text-xs px-2 py-0.5 rounded-full bg-green-50 text-green-700">Portal aktiv</span>
                      : p.invitedAt ? <span className="text-xs px-2 py-0.5 rounded-full bg-amber-50 text-amber-700">eingeladen</span> : null}
                    <span className="text-xs px-2 py-0.5 rounded-full bg-[#6355E4]/10 text-[#6355E4]">{p.commissionPercent.toLocaleString('de-DE')} %</span>
                    {!p.isActive && <span className="text-xs px-2 py-0.5 rounded-full bg-gray-100 text-gray-600">inaktiv</span>}
                  </div>
                  {p.email && <p className="text-sm text-gray-500">{p.email}</p>}
                  {p.notes && <p className="text-xs text-gray-500 mt-1">{p.notes}</p>}
                  {(p.studios?.length ?? 0) > 0 ? (
                    <ul className="mt-2 space-y-1">
                      {p.studios!.map(s => (
                        <li key={s.tenantId} className="text-sm text-gray-700">
                          <Link href={`/superadmin/tenants/${s.tenantId}`} className="text-[#6355E4] hover:underline">{s.name}</Link>
                          <span className="text-gray-500"> · {s.plan ?? '–'}{s.status ? ` · ${STATUS_LABEL[s.status] ?? s.status}` : ''}{s.interval === 'Yearly' ? ' · jährlich' : s.interval === 'Monthly' ? ' · monatlich' : ''}{s.salesPartnerAssignedAt ? ` · seit ${date(s.salesPartnerAssignedAt)}` : ''}</span>
                        </li>
                      ))}
                    </ul>
                  ) : (
                    <p className="text-xs text-gray-400 mt-2">Noch keine Studios zugeordnet.</p>
                  )}
                </div>
                <button onClick={() => openEdit(p)} aria-label={`${p.name} bearbeiten`} className="p-2 rounded-lg hover:bg-gray-100 text-gray-500"><Pencil size={16} /></button>
              </div>
            ))}
          </div>
        )}
      </div>

      {editing && (
        <div className="fixed inset-0 z-50 bg-black/40 flex items-center justify-center p-4" onClick={() => !saving && setEditing(null)}>
          <div className="bg-white rounded-xl shadow-xl w-full max-w-md p-6 space-y-4" onClick={e => e.stopPropagation()}>
            <div className="flex items-center justify-between">
              <h3 className="font-semibold text-gray-900">{editing.id ? 'Vertriebspartner bearbeiten' : 'Vertriebspartner anlegen'}</h3>
              <button aria-label="Schließen" onClick={() => setEditing(null)} className="p-1 rounded hover:bg-gray-100"><X size={18} /></button>
            </div>
            <label className="block text-sm">
              <span className="text-gray-700">Name</span>
              <input value={editing.form.name} onChange={e => setEditing({ ...editing, form: { ...editing.form, name: e.target.value } })}
                className="mt-1 w-full rounded-lg border border-gray-200 px-3 py-2" />
            </label>
            <label className="block text-sm">
              <span className="text-gray-700">E-Mail (optional)</span>
              <input type="email" value={editing.form.email} onChange={e => setEditing({ ...editing, form: { ...editing.form, email: e.target.value } })}
                className="mt-1 w-full rounded-lg border border-gray-200 px-3 py-2" />
            </label>
            <label className="block text-sm">
              <span className="text-gray-700">Provision in %</span>
              <input inputMode="decimal" value={editing.form.commissionPercent} onChange={e => setEditing({ ...editing, form: { ...editing.form, commissionPercent: e.target.value } })}
                className="mt-1 w-full rounded-lg border border-gray-200 px-3 py-2" />
              {editing.id && <span className="text-xs text-gray-500">Eine Änderung gilt auch für Berichte früherer Monate, wenn du sie erneut abrufst.</span>}
            </label>
            <label className="block text-sm">
              <span className="text-gray-700">Notiz (optional)</span>
              <textarea rows={2} value={editing.form.notes} onChange={e => setEditing({ ...editing, form: { ...editing.form, notes: e.target.value } })}
                className="mt-1 w-full rounded-lg border border-gray-200 px-3 py-2" />
            </label>
            {editing.id && (
              <label className="flex items-center gap-2 text-sm text-gray-700">
                <input type="checkbox" checked={editing.form.isActive} onChange={e => setEditing({ ...editing, form: { ...editing.form, isActive: e.target.checked } })} />
                Aktiv (inaktive Partner können keinen neuen Studios zugeordnet werden)
              </label>
            )}
            {error && <p className="text-sm text-red-600">{error}</p>}
            <div className="flex justify-end gap-2">
              <button onClick={() => setEditing(null)} className="px-4 py-2 rounded-lg text-sm text-gray-700 hover:bg-gray-100">Abbrechen</button>
              <button onClick={save} disabled={saving} className="inline-flex items-center gap-2 px-4 py-2 rounded-lg bg-[#6355E4] text-white text-sm font-medium disabled:opacity-50">
                {saving && <Loader2 size={14} className="animate-spin" />} Speichern
              </button>
            </div>
          </div>
        </div>
      )}
    </div>
  );
}
