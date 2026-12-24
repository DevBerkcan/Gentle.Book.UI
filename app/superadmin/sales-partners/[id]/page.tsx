'use client';

// SuperAdmin: one sales partner — portal access, released products, statement with manual
// revenue entries and payouts.
import { Fragment, useCallback, useEffect, useState } from 'react';
import Link from 'next/link';
import { useParams } from 'next/navigation';
import { ArrowLeft, Loader2, Mail, ChevronDown, ChevronRight, Trash2, Plus, CheckCircle2, Clock, Link2, RefreshCw } from 'lucide-react';
import {
  superAdminApi, SalesPartner, PartnerProductListItem, PartnerStatementSummary, SalesCommissionLine,
} from '@/lib/api/superadmin';

const eur = (n: number) => n.toLocaleString('de-DE', { style: 'currency', currency: 'EUR' });
const date = (s: string) => new Date(s).toLocaleDateString('de-DE', { day: '2-digit', month: '2-digit', year: 'numeric', timeZone: 'Europe/Berlin' });
const dateTime = (s: string) => new Date(s).toLocaleString('de-DE', { day: '2-digit', month: '2-digit', year: 'numeric', hour: '2-digit', minute: '2-digit', timeZone: 'Europe/Berlin' });
function monthLabel(month: string) {
  const [y, m] = month.split('-').map(Number);
  return new Date(y, m - 1, 1).toLocaleDateString('de-DE', { month: 'long', year: 'numeric' });
}
function thisMonth() {
  const d = new Date();
  return `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}`;
}
const parseAmount = (s: string) => parseFloat(s.replace(/\./g, '').replace(',', '.'));

export default function SalesPartnerDetailPage() {
  const { id } = useParams<{ id: string }>();
  const [partner, setPartner] = useState<SalesPartner | null>(null);
  const [products, setProducts] = useState<PartnerProductListItem[]>([]);
  const [selected, setSelected] = useState<string[]>([]);
  const [statement, setStatement] = useState<PartnerStatementSummary | null>(null);
  const [openMonth, setOpenMonth] = useState<string | null>(null);
  const [lines, setLines] = useState<Record<string, SalesCommissionLine[]>>({});
  const [msg, setMsg] = useState<Record<string, { ok: boolean; text: string } | null>>({});
  const [busy, setBusy] = useState<string | null>(null);
  const [entry, setEntry] = useState({ month: thisMonth(), productId: '', customerName: '', description: '', revenue: '', commission: '' });
  const [payout, setPayout] = useState({ amount: '', paidAt: new Date().toISOString().slice(0, 10), note: '' });

  const loadPartner = useCallback(async () => {
    const all = await superAdminApi.getSalesPartners();
    const p = all.find(x => x.id === id) ?? null;
    setPartner(p);
    setSelected(p?.productIds ?? []);
  }, [id]);

  const loadStatement = useCallback(async () => {
    setStatement(await superAdminApi.getSalesPartnerStatement(id));
    setLines({});
  }, [id]);

  useEffect(() => {
    void loadPartner();
    void loadStatement();
    superAdminApi.getPartnerProducts().then(setProducts).catch(() => {});
  }, [loadPartner, loadStatement]);

  const note = (key: string, ok: boolean, text: string) => setMsg(m => ({ ...m, [key]: { ok, text } }));
  const err = (e: any, fallback: string) => e?.response?.data?.message ?? fallback;

  async function invite() {
    setBusy('invite');
    try {
      const r = await superAdminApi.inviteSalesPartner(id);
      note('invite', true, r.message);
      await loadPartner();
    } catch (e) { note('invite', false, err(e, 'Senden fehlgeschlagen.')); }
    setBusy(null);
  }

  async function renewReferral() {
    if (!confirm('Neuen Empfehlungslink erzeugen? Der bisherige Link und QR-Code ordnen danach keine neuen Anmeldungen mehr zu. Bereits zugeordnete Studios bleiben beim Partner.')) return;
    setBusy('referral');
    try {
      await superAdminApi.renewSalesPartnerReferralCode(id);
      note('referral', true, 'Neuer Link erzeugt. Der Partner sieht ihn im Partnerportal.');
      await loadPartner();
    } catch (e) { note('referral', false, err(e, 'Fehlgeschlagen.')); }
    setBusy(null);
  }

  async function saveProducts() {
    setBusy('products');
    try {
      await superAdminApi.setSalesPartnerProducts(id, selected);
      note('products', true, 'Gespeichert.');
      await loadPartner();
    } catch (e) { note('products', false, err(e, 'Speichern fehlgeschlagen.')); }
    setBusy(null);
  }

  async function toggleMonth(month: string) {
    if (openMonth === month) { setOpenMonth(null); return; }
    setOpenMonth(month);
    if (!lines[month]) {
      const data = await superAdminApi.getSalesPartnerStatementMonth(id, month);
      setLines(l => ({ ...l, [month]: data }));
    }
  }

  async function addEntry(e: React.FormEvent) {
    e.preventDefault();
    const revenue = parseAmount(entry.revenue);
    const commission = entry.commission.trim() ? parseAmount(entry.commission) : null;
    if (!entry.customerName.trim() || isNaN(revenue) || (commission !== null && isNaN(commission))) {
      note('entry', false, 'Bitte Kunde und Umsatz angeben.');
      return;
    }
    setBusy('entry');
    try {
      const r = await superAdminApi.addSalesCommissionEntry(id, {
        month: entry.month, productId: entry.productId || null, customerName: entry.customerName,
        description: entry.description || null, revenue, commission,
      });
      note('entry', true, `Erfasst, Provision ${eur(r.commission)}.`);
      setEntry(x => ({ ...x, customerName: '', description: '', revenue: '', commission: '' }));
      await loadStatement();
    } catch (e) { note('entry', false, err(e, 'Speichern fehlgeschlagen.')); }
    setBusy(null);
  }

  async function deleteEntry(entryId: string) {
    if (!confirm('Eintrag löschen?')) return;
    await superAdminApi.deleteSalesCommissionEntry(id, entryId);
    await loadStatement();
  }

  async function addPayout(e: React.FormEvent) {
    e.preventDefault();
    const amount = parseAmount(payout.amount);
    if (isNaN(amount) || amount <= 0) { note('payout', false, 'Bitte einen Betrag angeben.'); return; }
    setBusy('payout');
    try {
      await superAdminApi.addSalesCommissionPayout(id, { amount, paidAt: payout.paidAt || null, note: payout.note || null });
      note('payout', true, 'Auszahlung erfasst.');
      setPayout(x => ({ ...x, amount: '', note: '' }));
      await loadStatement();
    } catch (e) { note('payout', false, err(e, 'Speichern fehlgeschlagen.')); }
    setBusy(null);
  }

  async function deletePayout(payoutId: string) {
    if (!confirm('Auszahlung löschen?')) return;
    await superAdminApi.deleteSalesCommissionPayout(id, payoutId);
    await loadStatement();
  }

  if (!partner) return <div className="py-12 flex justify-center"><Loader2 className="animate-spin text-gray-400" /></div>;

  const manualProducts = products.filter(p => !p.isGentleBook);
  const input = 'mt-1 w-full rounded-lg border border-gray-200 px-3 py-2 text-sm';
  const Msg = ({ k }: { k: string }) => msg[k] ? <p className={`text-sm ${msg[k]!.ok ? 'text-green-600' : 'text-red-600'}`}>{msg[k]!.text}</p> : null;

  return (
    <div className="space-y-6 max-w-6xl">
      <Link href="/superadmin/sales-partners" className="inline-flex items-center gap-1 text-sm text-gray-500 hover:text-gray-800"><ArrowLeft size={16} /> Alle Vertriebspartner</Link>

      <div className="flex items-center gap-3 flex-wrap">
        <h1 className="text-xl font-bold text-gray-900">{partner.name}</h1>
        <span className="text-xs px-2 py-0.5 rounded-full bg-[#6355E4]/10 text-[#6355E4]">{partner.commissionPercent.toLocaleString('de-DE')} % GentleBook</span>
        {!partner.isActive && <span className="text-xs px-2 py-0.5 rounded-full bg-gray-100 text-gray-600">inaktiv</span>}
        {partner.email && <span className="text-sm text-gray-500">{partner.email}</span>}
      </div>

      <div className="grid grid-cols-1 lg:grid-cols-2 gap-6 items-start">
        <section className="bg-white rounded-xl border border-gray-100 shadow-sm p-6 space-y-3">
          <h2 className="font-semibold text-gray-900">Zugang zum Partnerportal</h2>
          {partner.hasPortalAccess ? (
            <p className="flex items-center gap-2 text-sm text-green-700"><CheckCircle2 size={16} /> Zugang aktiv{partner.lastLoginAt ? ` · zuletzt angemeldet ${dateTime(partner.lastLoginAt)}` : ''}</p>
          ) : partner.invitedAt ? (
            <p className="flex items-center gap-2 text-sm text-amber-700"><Clock size={16} /> Eingeladen am {dateTime(partner.invitedAt)}, Passwort noch nicht festgelegt</p>
          ) : (
            <p className="text-sm text-gray-500">Noch nicht eingeladen.</p>
          )}
          <button onClick={invite} disabled={busy === 'invite' || !partner.email || !partner.isActive}
            className="inline-flex items-center gap-2 px-4 py-2 rounded-lg bg-[#6355E4] text-white text-sm font-medium disabled:opacity-50">
            {busy === 'invite' ? <Loader2 size={14} className="animate-spin" /> : <Mail size={14} />}
            {partner.hasPortalAccess || partner.invitedAt ? 'Neuen Link senden' : 'Einladung senden'}
          </button>
          {!partner.email && <p className="text-xs text-gray-500">Für die Einladung braucht der Partner eine E-Mail-Adresse.</p>}
          <p className="text-xs text-gray-500">Der Link ist 7 Tage gültig. Ein neuer Link macht ältere ungültig.</p>
          <Msg k="invite" />
        </section>

        <section className="bg-white rounded-xl border border-gray-100 shadow-sm p-6 space-y-3 lg:col-span-2 lg:order-last">
          <h2 className="font-semibold text-gray-900 inline-flex items-center gap-2"><Link2 size={16} className="text-[#6355E4]" /> Empfehlungslink</h2>
          {partner.referralUrl ? (
            <p className="text-sm font-mono break-all text-gray-800 bg-gray-50 rounded-lg px-3 py-2">{partner.referralUrl}</p>
          ) : (
            <p className="text-sm text-gray-500">Noch kein Link.</p>
          )}
          <p className="text-xs text-gray-500">
            Studios, die ihren Test über diesen Link anfragen, werden diesem Partner automatisch zugeordnet („Geworben von“).
            Bereits zugeordnete Studios werden nie umgehängt. Bei deaktivierten Partnern ordnet der Link nichts mehr zu.
          </p>
          <button onClick={renewReferral} disabled={busy === 'referral'}
            className="inline-flex items-center gap-2 px-3 py-1.5 rounded-lg border border-gray-200 text-sm text-gray-700 hover:bg-gray-50 disabled:opacity-50">
            {busy === 'referral' ? <Loader2 size={14} className="animate-spin" /> : <RefreshCw size={14} />} Neuen Link erzeugen
          </button>
          <Msg k="referral" />
        </section>

        <section className="bg-white rounded-xl border border-gray-100 shadow-sm p-6 space-y-3">
          <h2 className="font-semibold text-gray-900">Freigeschaltete Produkte</h2>
          {products.length === 0 ? (
            <p className="text-sm text-gray-500">Noch keine Produkte. <Link href="/superadmin/partner-products" className="text-[#6355E4] hover:underline">Produkte anlegen</Link></p>
          ) : (
            <div className="space-y-2">
              {products.map(p => (
                <label key={p.id} className="flex items-center gap-3 text-sm">
                  <input type="checkbox" checked={selected.includes(p.id)}
                    onChange={e => setSelected(s => e.target.checked ? [...s, p.id] : s.filter(x => x !== p.id))} />
                  <span className="w-3 h-3 rounded-full" style={{ backgroundColor: p.tileColor }} />
                  <span className="text-gray-900">{p.name}</span>
                  {!p.isPublished && <span className="text-xs text-gray-500">(Entwurf, noch nicht sichtbar)</span>}
                </label>
              ))}
              <button onClick={saveProducts} disabled={busy === 'products'} className="mt-2 px-4 py-2 rounded-lg bg-[#6355E4] text-white text-sm font-medium disabled:opacity-50">Speichern</button>
              <Msg k="products" />
            </div>
          )}
        </section>
      </div>

      <section className="bg-white rounded-xl border border-gray-100 shadow-sm p-6 space-y-4">
        <h2 className="font-semibold text-gray-900">Abrechnung</h2>
        {!statement ? <Loader2 className="animate-spin text-gray-400" /> : (
          <>
            <div className="grid grid-cols-1 sm:grid-cols-3 gap-3">
              <div className="rounded-lg bg-gray-50 p-4"><p className="text-xs text-gray-500">Provision gesamt</p><p className="text-xl font-bold text-gray-900">{eur(statement.totalCommission)}</p></div>
              <div className="rounded-lg bg-gray-50 p-4"><p className="text-xs text-gray-500">Ausgezahlt</p><p className="text-xl font-bold text-gray-900">{eur(statement.totalPaidOut)}</p></div>
              <div className="rounded-lg bg-[#6355E4]/5 p-4"><p className="text-xs text-gray-500">Offen</p><p className="text-xl font-bold text-[#6355E4]">{eur(statement.openBalance)}</p></div>
            </div>
            <div className="divide-y divide-gray-100 border border-gray-100 rounded-lg">
              {statement.months.map(m => (
                <Fragment key={m.month}>
                  <button onClick={() => m.count > 0 && toggleMonth(m.month)} disabled={m.count === 0}
                    className="w-full flex items-center justify-between px-4 py-2.5 text-left text-sm hover:bg-gray-50 disabled:hover:bg-transparent">
                    <span className="flex items-center gap-2">{m.count > 0 ? (openMonth === m.month ? <ChevronDown size={15} /> : <ChevronRight size={15} />) : <span className="w-[15px]" />}{monthLabel(m.month)}</span>
                    <span className="text-gray-500">{m.count} · {eur(m.revenue)} Umsatz · <span className="font-semibold text-gray-900">{eur(m.commission)}</span></span>
                  </button>
                  {openMonth === m.month && (
                    <div className="px-4 pb-3 overflow-x-auto">
                      {!lines[m.month] ? <Loader2 size={16} className="animate-spin text-gray-400 my-2" /> : (
                        <table className="w-full text-sm">
                          <thead><tr className="text-left text-xs text-gray-500 border-b border-gray-100">
                            <th className="py-2 pr-3 font-medium">Produkt</th><th className="py-2 pr-3 font-medium">Kunde</th><th className="py-2 pr-3 font-medium">Paket / Beschreibung</th>
                            <th className="py-2 pr-3 font-medium text-right">Umsatz</th><th className="py-2 pr-3 font-medium text-right">Provision</th><th className="py-2 font-medium" />
                          </tr></thead>
                          <tbody>
                            {lines[m.month].map((l, i) => (
                              <tr key={i} className="border-b border-gray-50 last:border-0">
                                <td className="py-2 pr-3">{l.productName}<span className="ml-1 text-xs text-gray-400">{l.source === 'manual' ? 'manuell' : 'automatisch'}</span></td>
                                <td className="py-2 pr-3">{l.tenantId ? <Link href={`/superadmin/tenants/${l.tenantId}`} className="text-[#6355E4] hover:underline">{l.studioName}</Link> : l.studioName}</td>
                                <td className="py-2 pr-3 text-gray-600">{l.planName}{l.interval && l.interval !== '–' ? ` · ${l.interval}` : ''}</td>
                                <td className="py-2 pr-3 text-right">{eur(l.invoiceAmount)}</td>
                                <td className="py-2 pr-3 text-right font-medium">{eur(l.commission)}</td>
                                <td className="py-2 text-right">{l.source === 'manual' && l.entryId && (
                                  <button aria-label="Eintrag löschen" onClick={() => deleteEntry(l.entryId!)} className="p-1 rounded text-red-500 hover:bg-red-50"><Trash2 size={14} /></button>
                                )}</td>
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
          </>
        )}
      </section>

      <div className="grid grid-cols-1 lg:grid-cols-2 gap-6 items-start">
        <form onSubmit={addEntry} className="bg-white rounded-xl border border-gray-100 shadow-sm p-6 space-y-3">
          <h2 className="font-semibold text-gray-900">Umsatz erfassen</h2>
          <p className="text-xs text-gray-500">Für Produkte außerhalb von GentleBook. GentleBook-Provision läuft automatisch.</p>
          <div className="grid grid-cols-2 gap-3">
            <label className="block text-sm"><span className="text-gray-700">Monat</span>
              <input type="month" className={input} value={entry.month} onChange={e => setEntry({ ...entry, month: e.target.value })} /></label>
            <label className="block text-sm"><span className="text-gray-700">Produkt</span>
              <select className={input} value={entry.productId} onChange={e => setEntry({ ...entry, productId: e.target.value })}>
                <option value="">Sonstiges</option>
                {manualProducts.map(p => <option key={p.id} value={p.id}>{p.name}</option>)}
              </select></label>
          </div>
          <label className="block text-sm"><span className="text-gray-700">Kunde</span>
            <input className={input} value={entry.customerName} onChange={e => setEntry({ ...entry, customerName: e.target.value })} /></label>
          <label className="block text-sm"><span className="text-gray-700">Beschreibung (optional)</span>
            <input className={input} value={entry.description} onChange={e => setEntry({ ...entry, description: e.target.value })} /></label>
          <div className="grid grid-cols-2 gap-3">
            <label className="block text-sm"><span className="text-gray-700">Umsatz (€)</span>
              <input inputMode="decimal" className={input} value={entry.revenue} onChange={e => setEntry({ ...entry, revenue: e.target.value })} /></label>
            <label className="block text-sm"><span className="text-gray-700">Provision (€)</span>
              <input inputMode="decimal" className={input} placeholder={`leer = ${partner.commissionPercent.toLocaleString('de-DE')} %`} value={entry.commission} onChange={e => setEntry({ ...entry, commission: e.target.value })} /></label>
          </div>
          <button type="submit" disabled={busy === 'entry'} className="inline-flex items-center gap-2 px-4 py-2 rounded-lg bg-[#6355E4] text-white text-sm font-medium disabled:opacity-50"><Plus size={14} /> Erfassen</button>
          <Msg k="entry" />
        </form>

        <div className="bg-white rounded-xl border border-gray-100 shadow-sm p-6 space-y-3">
          <h2 className="font-semibold text-gray-900">Auszahlungen</h2>
          <form onSubmit={addPayout} className="grid grid-cols-2 gap-3">
            <label className="block text-sm"><span className="text-gray-700">Betrag (€)</span>
              <input inputMode="decimal" className={input} placeholder={statement ? eur(statement.openBalance) : ''} value={payout.amount} onChange={e => setPayout({ ...payout, amount: e.target.value })} /></label>
            <label className="block text-sm"><span className="text-gray-700">Ausgezahlt am</span>
              <input type="date" className={input} value={payout.paidAt} onChange={e => setPayout({ ...payout, paidAt: e.target.value })} /></label>
            <label className="block text-sm col-span-2"><span className="text-gray-700">Notiz (optional)</span>
              <input className={input} placeholder="z. B. Provision November" value={payout.note} onChange={e => setPayout({ ...payout, note: e.target.value })} /></label>
            <div className="col-span-2"><button type="submit" disabled={busy === 'payout'} className="inline-flex items-center gap-2 px-4 py-2 rounded-lg bg-[#6355E4] text-white text-sm font-medium disabled:opacity-50"><Plus size={14} /> Auszahlung erfassen</button></div>
          </form>
          <Msg k="payout" />
          {statement && statement.payouts.length > 0 && (
            <ul className="divide-y divide-gray-100 pt-2">
              {statement.payouts.map(p => (
                <li key={p.id} className="py-2 flex items-center justify-between gap-2 text-sm">
                  <span className="text-gray-700">{date(p.paidAt)}{p.note ? ` · ${p.note}` : ''}</span>
                  <span className="flex items-center gap-2"><span className="font-medium">{eur(p.amount)}</span>
                    <button aria-label="Auszahlung löschen" onClick={() => deletePayout(p.id)} className="p-1 rounded text-red-500 hover:bg-red-50"><Trash2 size={14} /></button></span>
                </li>
              ))}
            </ul>
          )}
        </div>
      </div>
    </div>
  );
}
