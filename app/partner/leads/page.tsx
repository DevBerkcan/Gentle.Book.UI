'use client';

// Lead registration: the partner registers studios they are talking to. After the review by
// GentleBook a studio is protected for them for a fixed period (Kundenschutz); when it becomes a
// customer, GentleBook links it and the commission starts.
import { useCallback, useEffect, useState } from 'react';
import { Loader2, Plus, ShieldCheck, Trash2, X } from 'lucide-react';
import { partnerApi, partnerErrorMessage, PartnerLead, PartnerLeadStatus, berlinDate } from '@/lib/api/partner';

const STATUS: Record<PartnerLeadStatus, { label: string; cls: string }> = {
  Pending: { label: 'In Prüfung', cls: 'bg-amber-50 text-amber-700' },
  Approved: { label: 'Geschützt', cls: 'bg-emerald-50 text-emerald-700' },
  Expired: { label: 'Schutz abgelaufen', cls: 'bg-gray-100 text-gray-600' },
  Rejected: { label: 'Abgelehnt', cls: 'bg-red-50 text-red-700' },
  Converted: { label: 'Kunde', cls: 'bg-[#6355E4]/10 text-[#6355E4]' },
};

const EMPTY = { studioName: '', city: '', industry: '', contactName: '', email: '', phone: '', note: '' };

function daysLeft(until: string) {
  return Math.max(0, Math.ceil((new Date(until).getTime() - Date.now()) / 86_400_000));
}

export default function PartnerLeadsPage() {
  const [data, setData] = useState<{ protectionDays: number; industries: string[]; leads: PartnerLead[] } | null>(null);
  const [failed, setFailed] = useState(false);
  const [open, setOpen] = useState(false);
  const [form, setForm] = useState(EMPTY);
  const [saving, setSaving] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [done, setDone] = useState<string | null>(null);

  const load = useCallback(() => {
    partnerApi.leads().then(setData).catch(() => setFailed(true));
  }, []);
  useEffect(() => { load(); }, [load]);

  const set = (k: keyof typeof EMPTY) => (e: React.ChangeEvent<HTMLInputElement | HTMLSelectElement | HTMLTextAreaElement>) =>
    setForm(f => ({ ...f, [k]: e.target.value }));

  const submit = async (e: React.FormEvent) => {
    e.preventDefault();
    setSaving(true); setError(null); setDone(null);
    try {
      const lead = await partnerApi.createLead({
        studioName: form.studioName, city: form.city,
        industry: form.industry || undefined, contactName: form.contactName || undefined,
        email: form.email || undefined, phone: form.phone || undefined, note: form.note || undefined,
      });
      setDone(`„${lead.studioName}“ ist registriert und wartet auf die Prüfung.`);
      setForm(EMPTY); setOpen(false); load();
    } catch (err) {
      setError(partnerErrorMessage(err, 'Der Lead konnte nicht gespeichert werden.'));
    }
    setSaving(false);
  };

  const remove = async (lead: PartnerLead) => {
    const warn = lead.status === 'Approved' ? ' Der Kundenschutz für dieses Studio endet damit.' : '';
    if (!window.confirm(`„${lead.studioName}“ wirklich entfernen?${warn}`)) return;
    try { await partnerApi.deleteLead(lead.id); load(); }
    catch (err) { window.alert(partnerErrorMessage(err, 'Der Lead konnte nicht entfernt werden.')); }
  };

  if (failed) return <p className="text-gray-600">Die Leads konnten nicht geladen werden. Bitte versuch es später erneut.</p>;
  if (!data) return <div className="py-16 flex justify-center"><Loader2 className="animate-spin text-gray-400" /></div>;

  const input = 'mt-1 w-full rounded-lg border border-gray-200 px-3 py-2 text-sm';
  return (
    <div className="space-y-6">
      <div className="flex items-end justify-between gap-4 flex-wrap">
        <div>
          <h1 className="text-2xl font-bold text-gray-900">Leads</h1>
          <p className="text-gray-500 mt-1 max-w-3xl">
            Registriere Studios, mit denen du im Gespräch bist. Nach der Prüfung durch GentleBook ist das Studio
            {' '}{data.protectionDays} Tage für dich geschützt. Wird es Kunde, ordnen wir es dir zu und deine Provision startet.
          </p>
        </div>
        {!open && (
          <button type="button" onClick={() => { setOpen(true); setDone(null); }}
            className="inline-flex items-center gap-2 rounded-lg bg-[#6355E4] px-4 py-2.5 text-sm font-medium text-white hover:bg-[#5446d4]">
            <Plus size={16} /> Lead registrieren
          </button>
        )}
      </div>

      {done && <div className="rounded-xl bg-emerald-50 text-emerald-800 text-sm px-4 py-3">{done}</div>}

      {open && (
        <form onSubmit={submit} className="bg-white rounded-2xl border border-gray-100 shadow-sm p-5 space-y-4">
          <div className="flex items-center justify-between">
            <h2 className="font-semibold text-gray-900">Neuen Lead registrieren</h2>
            <button type="button" onClick={() => { setOpen(false); setError(null); }} className="p-1 text-gray-400 hover:text-gray-700" aria-label="Schließen"><X size={18} /></button>
          </div>
          <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
            <label className="block text-sm text-gray-700">Name des Studios *<input required className={input} value={form.studioName} onChange={set('studioName')} maxLength={200} /></label>
            <label className="block text-sm text-gray-700">Ort *<input required className={input} value={form.city} onChange={set('city')} maxLength={100} /></label>
            <label className="block text-sm text-gray-700">Branche
              <select className={input} value={form.industry} onChange={set('industry')}>
                <option value="">Bitte wählen</option>
                {data.industries.map(i => <option key={i} value={i}>{i}</option>)}
              </select>
            </label>
            <label className="block text-sm text-gray-700">Ansprechperson<input className={input} value={form.contactName} onChange={set('contactName')} maxLength={120} /></label>
            <label className="block text-sm text-gray-700">E-Mail<input type="email" className={input} value={form.email} onChange={set('email')} maxLength={256} /></label>
            <label className="block text-sm text-gray-700">Telefon<input className={input} value={form.phone} onChange={set('phone')} maxLength={40} inputMode="tel" /></label>
          </div>
          <label className="block text-sm text-gray-700">Notiz (z. B. Stand des Gesprächs, nächster Termin)
            <textarea className={`${input} min-h-[80px]`} value={form.note} onChange={set('note')} maxLength={1000} />
          </label>
          <p className="text-xs text-gray-500">
            Registriere nur Studios, mit denen du tatsächlich Kontakt hast. Kontaktdaten bitte nur eintragen, wenn das Studio sie dir für das Angebot gegeben hat.
            Wir prüfen, ob das Studio schon Kunde ist oder von jemand anderem registriert wurde.
          </p>
          {error && <div className="rounded-lg bg-red-50 text-red-700 text-sm px-3 py-2">{error}</div>}
          <button type="submit" disabled={saving}
            className="inline-flex items-center gap-2 rounded-lg bg-[#6355E4] px-4 py-2.5 text-sm font-medium text-white hover:bg-[#5446d4] disabled:opacity-60">
            {saving ? <Loader2 size={16} className="animate-spin" /> : <ShieldCheck size={16} />} Zur Prüfung einreichen
          </button>
        </form>
      )}

      {data.leads.length === 0 ? (
        <div className="bg-white rounded-2xl border border-gray-100 p-8 text-center text-gray-600">Du hast noch keine Leads registriert.</div>
      ) : (
        <div className="space-y-3">
          {data.leads.map(l => (
            <div key={l.id} className="bg-white rounded-2xl border border-gray-100 shadow-sm p-5 flex flex-col sm:flex-row sm:items-start gap-4">
              <div className="flex-1 min-w-0">
                <div className="flex items-center gap-2 flex-wrap">
                  <h3 className="font-semibold text-gray-900">{l.studioName}</h3>
                  <span className="text-sm text-gray-500">{l.city}{l.industry ? ` · ${l.industry}` : ''}</span>
                  <span className={`text-xs font-medium px-2 py-0.5 rounded-full ${STATUS[l.status].cls}`}>{STATUS[l.status].label}</span>
                </div>
                <p className="text-sm text-gray-600 mt-1">
                  {[l.contactName, l.phone, l.email].filter(Boolean).join(' · ') || 'Keine Kontaktdaten'}
                </p>
                {l.note && <p className="text-sm text-gray-500 mt-1 whitespace-pre-line">{l.note}</p>}
                <p className="text-xs text-gray-500 mt-2">
                  Registriert am {berlinDate(l.createdAt)}
                  {l.status === 'Approved' && l.protectedUntil && <> · geschützt bis {berlinDate(l.protectedUntil)} (noch {daysLeft(l.protectedUntil)} Tage)</>}
                  {l.status === 'Expired' && l.protectedUntil && <> · Schutz endete am {berlinDate(l.protectedUntil)}. Sprich Berk-Can an, wenn du noch im Gespräch bist.</>}
                  {l.status === 'Converted' && l.convertedAt && <> · Kunde seit {berlinDate(l.convertedAt)}, deine Provision zählt ab dann für jede bezahlte Rechnung</>}
                  {l.status === 'Pending' && <> · wird von GentleBook geprüft</>}
                </p>
                {l.status === 'Rejected' && l.reviewNote && <p className="text-sm text-red-700 mt-2">Grund: {l.reviewNote}</p>}
              </div>
              {l.status !== 'Converted' && (
                <button type="button" onClick={() => remove(l)}
                  className="self-start inline-flex items-center gap-1.5 rounded-lg px-3 py-1.5 text-sm text-gray-500 hover:bg-gray-100 hover:text-gray-800">
                  <Trash2 size={15} /> Entfernen
                </button>
              )}
            </div>
          ))}
        </div>
      )}
    </div>
  );
}
