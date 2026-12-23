// app/superadmin/website-trials/page.tsx
'use client';

import { useEffect, useState } from 'react';
import Link from 'next/link';
import { Clock, Euro, Globe, MailQuestion, RefreshCw, Search, XCircle } from 'lucide-react';
import { superAdminApi, WebsiteTrials, WebsiteTrialItem } from '@/lib/api/superadmin';

const INDUSTRY_LABELS: Record<string, string> = {
  Hairdresser: 'Friseur', Beauty: 'Beauty', Massage: 'Massage', Nail: 'Nails',
  Barbershop: 'Barbershop', Tattoo: 'Tattoo', Physio: 'Physio', Other: 'Sonstige',
};

type Group = 'waiting' | 'inTrial' | 'paying' | 'ended';

const GROUPS: { key: Group; label: string; statuses: string[]; icon: React.ReactNode; accent: string }[] = [
  { key: 'waiting', label: 'E-Mail noch nicht bestätigt', statuses: ['PendingAcceptance', 'PendingActivation'], icon: <MailQuestion size={18} />, accent: '#3b82f6' },
  { key: 'inTrial', label: 'Im Test',                     statuses: ['Trial'],                                 icon: <Clock size={18} />,        accent: '#ca8a04' },
  { key: 'paying',  label: 'Zahlende Kunden',             statuses: ['Active', 'PastDue'],                     icon: <Euro size={18} />,         accent: '#16a34a' },
  { key: 'ended',   label: 'Beendet',                     statuses: ['Expired', 'Cancelled'],                  icon: <XCircle size={18} />,      accent: '#ef4444' },
];

const date = (value?: string | null) =>
  value ? new Date(value).toLocaleDateString('de-DE', { day: '2-digit', month: '2-digit', year: 'numeric' }) : '–';

function StatusPill({ item }: { item: WebsiteTrialItem }) {
  const group = GROUPS.find(g => g.statuses.includes(item.status)) ?? GROUPS[3];
  const label =
    group.key === 'waiting' ? 'Nicht bestätigt'
    : group.key === 'inTrial' ? `Test bis ${date(item.trialEndsAt)}`
    : group.key === 'paying' ? item.plan
    : item.status === 'Expired' ? 'Abgelaufen' : 'Gekündigt';
  return (
    <span className="inline-block whitespace-nowrap rounded-full px-2 py-0.5 text-xs font-medium" style={{ background: group.accent + '1a', color: group.accent }}>
      {label}
    </span>
  );
}

export default function WebsiteTrialsPage() {
  const [data, setData] = useState<WebsiteTrials | null>(null);
  const [error, setError] = useState('');
  const [loading, setLoading] = useState(true);
  const [group, setGroup] = useState<Group | null>(null);
  const [search, setSearch] = useState('');

  async function load() {
    setLoading(true);
    setError('');
    try {
      setData(await superAdminApi.getWebsiteTrials(500));
    } catch (err: any) {
      setError(err.response?.data?.message || 'Daten konnten nicht geladen werden');
    }
    setLoading(false);
  }

  useEffect(() => { load(); }, []);

  const statuses = GROUPS.find(g => g.key === group)?.statuses;
  const term = search.trim().toLowerCase();
  const items = (data?.items ?? []).filter(item =>
    (!statuses || statuses.includes(item.status)) &&
    (!term || [item.name, item.slug, item.contactName, item.contactEmail ?? ''].some(v => v.toLowerCase().includes(term))));

  return (
    <div className="min-h-screen bg-gradient-to-br from-slate-50 to-gray-100 -m-8 p-8 space-y-6">
      <div className="flex items-center justify-between gap-4">
        <div>
          <h1 className="text-2xl font-bold text-gray-900">Testzugänge über die Homepage</h1>
          <p className="text-gray-400 text-sm mt-0.5">Von Interessenten selbst angelegt, ohne Freigabe durch dich</p>
        </div>
        <button onClick={load} aria-label="Aktualisieren" className="p-2 text-gray-400 hover:text-gray-600 hover:bg-white rounded-lg transition-colors shadow-sm border border-gray-100">
          <RefreshCw size={16} className={loading ? 'animate-spin' : ''} />
        </button>
      </div>

      {error && <p role="alert" className="rounded-xl border border-red-200 bg-red-50 p-4 text-sm text-red-700">{error}</p>}

      <div className="grid grid-cols-2 lg:grid-cols-4 gap-3">
        {GROUPS.map(g => (
          <button
            key={g.key}
            onClick={() => setGroup(current => (current === g.key ? null : g.key))}
            aria-pressed={group === g.key}
            className={`bg-white rounded-xl border shadow-sm p-4 flex items-center gap-4 text-left transition-colors ${group === g.key ? 'border-[#6355E4]' : 'border-gray-100 hover:border-gray-300'}`}
          >
            <span className="w-10 h-10 rounded-lg flex items-center justify-center flex-shrink-0" style={{ background: g.accent + '20', color: g.accent }}>{g.icon}</span>
            <span>
              <span className="block text-2xl font-bold text-gray-900 leading-none">{data?.[g.key] ?? '–'}</span>
              <span className="block text-xs text-gray-500 mt-1">{g.label}</span>
            </span>
          </button>
        ))}
      </div>

      <div className="relative max-w-sm">
        <Search size={15} className="absolute left-3 top-1/2 -translate-y-1/2 text-gray-400" />
        <input
          value={search}
          onChange={e => setSearch(e.target.value)}
          placeholder="Studio, Name oder E-Mail suchen"
          aria-label="Studio, Name oder E-Mail suchen"
          className="w-full rounded-lg border border-gray-200 bg-white py-2 pl-9 pr-3 text-sm outline-none focus:border-[#6355E4]"
        />
      </div>

      {loading && !data ? (
        <div className="h-40 bg-white rounded-2xl animate-pulse border border-gray-100" />
      ) : items.length === 0 ? (
        <div className="text-center py-16 bg-white rounded-2xl border border-gray-100 shadow-sm">
          <Globe size={36} className="mx-auto text-gray-200 mb-3" />
          <p className="text-gray-500 font-medium">{group || term ? 'Keine Treffer' : 'Noch keine Testzugänge über die Homepage'}</p>
        </div>
      ) : (
        <div className="bg-white rounded-2xl border border-gray-100 shadow-sm overflow-x-auto">
          <table className="w-full text-sm">
            <thead>
              <tr className="border-b border-gray-100 text-left text-xs text-gray-500">
                <th className="px-4 py-3 font-medium">Studio</th>
                <th className="px-4 py-3 font-medium">Kontakt</th>
                <th className="px-4 py-3 font-medium">Branche</th>
                <th className="px-4 py-3 font-medium">Angemeldet</th>
                <th className="px-4 py-3 font-medium">Letzter Login</th>
                <th className="px-4 py-3 font-medium">Status</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-gray-50">
              {items.map(item => (
                <tr key={item.id} className="hover:bg-gray-50/70">
                  <td className="px-4 py-3">
                    <Link href={`/superadmin/tenants/${item.id}`} className="font-semibold text-gray-900 hover:text-[#6355E4]">{item.name}</Link>
                    <p className="text-xs text-gray-400">{item.slug}</p>
                  </td>
                  <td className="px-4 py-3">
                    <p className="text-gray-700">{item.contactName}</p>
                    {item.contactEmail && <a href={`mailto:${item.contactEmail}`} className="text-xs text-blue-600 hover:underline">{item.contactEmail}</a>}
                  </td>
                  <td className="px-4 py-3 text-gray-600">{INDUSTRY_LABELS[item.industryType] ?? item.industryType}</td>
                  <td className="px-4 py-3 text-gray-600 tabular-nums">{date(item.createdAt)}</td>
                  <td className="px-4 py-3 text-gray-600 tabular-nums">{date(item.lastLoginAt)}</td>
                  <td className="px-4 py-3"><StatusPill item={item} /></td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      )}

      <p className="text-xs text-gray-500">Anmeldungen, die 14 Tage lang nicht bestätigt werden, löscht GentleBook automatisch.</p>
    </div>
  );
}
