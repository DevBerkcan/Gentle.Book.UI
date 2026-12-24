'use client';

// The partner's own commission statement: totals, month by month (with the single payments
// on demand), payouts and the studios they brought in.
import { Fragment, useEffect, useState } from 'react';
import { ChevronDown, ChevronRight, Loader2, Info } from 'lucide-react';
import {
  partnerApi, PartnerStatement, PartnerStatementLine, PartnerCustomer, eur, berlinDate, monthLabel,
} from '@/lib/api/partner';

const STATUS: Record<string, string> = {
  Trial: 'Testphase', Active: 'Aktiv', PastDue: 'Zahlung offen', Cancelled: 'Gekündigt', Expired: 'Beendet',
  PendingAcceptance: 'Startet bald', PendingActivation: 'Startet bald',
};

export default function PartnerStatementPage() {
  const [statement, setStatement] = useState<PartnerStatement | null>(null);
  const [customers, setCustomers] = useState<PartnerCustomer[] | null>(null);
  const [open, setOpen] = useState<string | null>(null);
  const [lines, setLines] = useState<Record<string, PartnerStatementLine[]>>({});

  useEffect(() => {
    partnerApi.statement().then(s => { setStatement(s); if (s.months[0]?.count) toggle(s.months[0].month); }).catch(() => {});
    partnerApi.customers().then(setCustomers).catch(() => setCustomers([]));
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  async function toggle(month: string) {
    if (open === month) { setOpen(null); return; }
    setOpen(month);
    if (!lines[month]) {
      try {
        const data = await partnerApi.statementMonth(month);
        setLines(prev => ({ ...prev, [month]: data }));
      } catch { /* ignore */ }
    }
  }

  if (!statement) return <div className="py-16 flex justify-center"><Loader2 className="animate-spin text-gray-400" /></div>;

  return (
    <div className="space-y-6">
      <h1 className="text-2xl font-bold text-gray-900">Abrechnung</h1>

      <div className="grid grid-cols-1 sm:grid-cols-3 gap-4">
        <div className="bg-white rounded-2xl border border-gray-100 shadow-sm p-5">
          <p className="text-sm text-gray-500">Provision gesamt</p>
          <p className="text-2xl font-bold text-gray-900 mt-1">{eur(statement.totalCommission)}</p>
          <p className="text-xs text-gray-500 mt-1">aus {eur(statement.totalRevenue)} Umsatz</p>
        </div>
        <div className="bg-white rounded-2xl border border-gray-100 shadow-sm p-5">
          <p className="text-sm text-gray-500">Ausgezahlt</p>
          <p className="text-2xl font-bold text-gray-900 mt-1">{eur(statement.totalPaidOut)}</p>
        </div>
        <div className="bg-[#6355E4] text-white rounded-2xl shadow-sm p-5">
          <p className="text-sm text-white/80">Offen</p>
          <p className="text-2xl font-bold mt-1">{eur(statement.openBalance)}</p>
        </div>
      </div>

      <section className="bg-white rounded-2xl border border-gray-100 shadow-sm">
        <h2 className="font-semibold text-gray-900 px-6 pt-5 pb-3">Monate</h2>
        <div className="divide-y divide-gray-100">
          {statement.months.map(m => (
            <Fragment key={m.month}>
              <button onClick={() => m.count > 0 && toggle(m.month)} disabled={m.count === 0}
                className="w-full flex items-center justify-between gap-4 px-6 py-3 text-left hover:bg-gray-50 disabled:hover:bg-transparent">
                <span className="flex items-center gap-2 text-gray-900">
                  {m.count > 0 ? (open === m.month ? <ChevronDown size={16} /> : <ChevronRight size={16} />) : <span className="w-4" />}
                  {monthLabel(m.month)}
                </span>
                <span className="text-sm text-gray-500">
                  {m.count} {m.count === 1 ? 'Zahlung' : 'Zahlungen'} · <span className="font-semibold text-gray-900">{eur(m.commission)}</span>
                </span>
              </button>
              {open === m.month && (
                <div className="px-6 pb-4 overflow-x-auto">
                  {!lines[m.month] ? (
                    <Loader2 className="animate-spin text-gray-400 my-2" size={18} />
                  ) : (
                    <table className="w-full text-sm">
                      <thead>
                        <tr className="text-left text-xs text-gray-500 border-b border-gray-100">
                          <th className="py-2 pr-3 font-medium">Produkt</th>
                          <th className="py-2 pr-3 font-medium">Kunde</th>
                          <th className="py-2 pr-3 font-medium">Datum</th>
                          <th className="py-2 pr-3 font-medium">Paket</th>
                          <th className="py-2 pr-3 font-medium text-right">Umsatz</th>
                          <th className="py-2 font-medium text-right">Provision</th>
                        </tr>
                      </thead>
                      <tbody>
                        {lines[m.month].map((l, i) => (
                          <tr key={i} className="border-b border-gray-50 last:border-0">
                            <td className="py-2 pr-3 text-gray-700">{l.productName}</td>
                            <td className="py-2 pr-3 text-gray-900">{l.customer}</td>
                            <td className="py-2 pr-3 text-gray-600">{l.source === 'auto' ? berlinDate(l.issueDate) : monthLabel(l.month)}</td>
                            <td className="py-2 pr-3 text-gray-600">{l.plan}{l.interval && l.interval !== '–' ? ` · ${l.interval}` : ''}</td>
                            <td className="py-2 pr-3 text-right text-gray-900">{eur(l.revenue)}</td>
                            <td className="py-2 text-right font-medium text-gray-900">{eur(l.commission)}</td>
                          </tr>
                        ))}
                      </tbody>
                    </table>
                  )}
                </div>
              )}
            </Fragment>
          ))}
        </div>
      </section>

      <div className="grid grid-cols-1 lg:grid-cols-2 gap-6 items-start">
        <section className="bg-white rounded-2xl border border-gray-100 shadow-sm p-6">
          <h2 className="font-semibold text-gray-900 mb-3">Auszahlungen</h2>
          {statement.payouts.length === 0 ? (
            <p className="text-sm text-gray-500">Noch keine Auszahlungen.</p>
          ) : (
            <ul className="divide-y divide-gray-100">
              {statement.payouts.map(p => (
                <li key={p.id} className="py-2 flex items-center justify-between gap-3 text-sm">
                  <span className="text-gray-700">{berlinDate(p.paidAt)}{p.note ? ` · ${p.note}` : ''}</span>
                  <span className="font-medium text-gray-900">{eur(p.amount)}</span>
                </li>
              ))}
            </ul>
          )}
        </section>
        <section className="bg-white rounded-2xl border border-gray-100 shadow-sm p-6">
          <h2 className="font-semibold text-gray-900 mb-3">Deine GentleBook-Kunden</h2>
          {customers === null ? (
            <Loader2 className="animate-spin text-gray-400" size={18} />
          ) : customers.length === 0 ? (
            <p className="text-sm text-gray-500">Noch keine Studios zugeordnet.</p>
          ) : (
            <ul className="divide-y divide-gray-100">
              {customers.map((c, i) => (
                <li key={i} className="py-2 text-sm flex items-center justify-between gap-3">
                  <span className="text-gray-900">{c.name}</span>
                  <span className="text-gray-500 text-right">
                    {c.plan === 'Trial' ? 'Test' : c.plan ?? '–'}{c.plan === 'Trial' ? '' : c.interval === 'Yearly' ? ' · jährlich' : c.interval === 'Monthly' ? ' · monatlich' : ''} · {STATUS[c.status ?? ''] ?? c.status ?? '–'}
                  </span>
                </li>
              ))}
            </ul>
          )}
        </section>
      </div>

      <p className="flex items-start gap-2 text-xs text-gray-500">
        <Info size={14} className="mt-0.5 shrink-0" />
        GentleBook-Provision entsteht automatisch, sobald ein von dir geworbenes Studio bezahlt: monatlich oder einmal im Jahr, je nachdem, wie das Studio zahlt.
        Testphasen zählen nicht, nach einer Kündigung endet die Provision mit der letzten Zahlung. Umsätze anderer Produkte tragen wir für dich ein.
      </p>
    </div>
  );
}
