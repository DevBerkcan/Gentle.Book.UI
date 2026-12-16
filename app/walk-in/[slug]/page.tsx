'use client';

// Walk-in-Liste: customers without an appointment put themselves on today's list (online or on
// the shop's tablet — ?kiosk=1 keeps the form ready for the next person instead of opening the ticket).

import { useEffect, useState, Suspense } from 'react';
import { useParams, useRouter, useSearchParams } from 'next/navigation';
import { Loader2, Users, Clock, Scissors } from 'lucide-react';
import { walkInApi, type WalkInStatus } from '@/lib/api/walkIn';

function WalkInJoin() {
  const { slug } = useParams<{ slug: string }>();
  const router = useRouter();
  const kiosk = useSearchParams().get('kiosk') === '1';
  const [status, setStatus] = useState<WalkInStatus | null>(null);
  const [name, setName] = useState('');
  const [email, setEmail] = useState('');
  const [serviceId, setServiceId] = useState('');
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [kioskDone, setKioskDone] = useState<string | null>(null);

  const load = () => walkInApi.status(slug).then(setStatus).catch(() => setStatus({ enabled: false }));
  useEffect(() => { void load(); const t = setInterval(load, 30000); return () => clearInterval(t); }, [slug]); // eslint-disable-line react-hooks/exhaustive-deps

  async function join() {
    setBusy(true);
    setError(null);
    try {
      const { token } = await walkInApi.join(slug, { name, email: email || null, serviceId: serviceId || null });
      if (kiosk) {
        setKioskDone(name);
        setName(''); setEmail(''); setServiceId('');
        void load();
        setTimeout(() => setKioskDone(null), 6000);
      } else {
        router.push(`/walk-in/ticket/${token}`);
      }
    } catch (err: any) {
      setError(err?.response?.data?.message ?? 'Das hat leider nicht geklappt.');
    } finally {
      setBusy(false);
    }
  }

  if (!status) return <div className="min-h-screen flex items-center justify-center"><Loader2 className="animate-spin text-gray-400" /></div>;

  return (
    <div className="min-h-screen bg-[#14162B] flex items-center justify-center p-4">
      <div className="w-full max-w-md bg-white rounded-2xl shadow-xl overflow-hidden">
        <div className="bg-[#201F47] px-6 py-6 text-center">
          <Scissors className="mx-auto text-white mb-2" />
          <h1 className="text-white text-xl font-bold">{status.studioName ?? 'Walk-in'}</h1>
          <p className="text-white/70 text-sm">Ohne Termin? Setz dich auf die Liste.</p>
        </div>
        <div className="p-6 space-y-4">
          {!status.enabled ? (
            <p className="text-center text-gray-600">Die Walk-in-Liste ist gerade nicht aktiv.</p>
          ) : (
            <>
              <div className="grid grid-cols-2 gap-3 text-center">
                <div className="rounded-xl bg-gray-50 p-3"><Users className="mx-auto text-gray-500" size={18} /><p className="text-2xl font-bold">{status.waiting}</p><p className="text-xs text-gray-500">warten gerade</p></div>
                <div className="rounded-xl bg-gray-50 p-3"><Clock className="mx-auto text-gray-500" size={18} /><p className="text-2xl font-bold">ca. {status.estimatedMinutes}</p><p className="text-xs text-gray-500">Minuten Wartezeit</p></div>
              </div>
              {!status.open ? (
                <p className="text-center text-gray-600 text-sm">Der Laden ist gerade geschlossen.</p>
              ) : kioskDone ? (
                <p className="text-center text-emerald-700 font-semibold py-6">Danke {kioskDone}, du bist auf der Liste! Wir rufen dich auf.</p>
              ) : (
                <div className="space-y-3">
                  <input value={name} onChange={(e) => setName(e.target.value)} maxLength={100} placeholder="Dein Name *" className="w-full border border-gray-200 rounded-xl px-4 py-3" />
                  {status.services && status.services.length > 0 && (
                    <select value={serviceId} onChange={(e) => setServiceId(e.target.value)} className="w-full border border-gray-200 rounded-xl px-4 py-3 bg-white">
                      <option value="">Was soll es sein? (optional)</option>
                      {status.services.map((s) => <option key={s.id} value={s.id}>{s.name}</option>)}
                    </select>
                  )}
                  {!kiosk && (
                    <input value={email} onChange={(e) => setEmail(e.target.value)} type="email" placeholder="E-Mail (optional – wir schreiben dir, wenn du dran bist)" className="w-full border border-gray-200 rounded-xl px-4 py-3" />
                  )}
                  {error && <p className="text-sm text-red-600">{error}</p>}
                  <button type="button" onClick={join} disabled={busy || !name.trim()}
                    className="w-full py-3 rounded-xl font-semibold text-white bg-[#6355E4] disabled:opacity-40">
                    {busy ? <Loader2 className="mx-auto animate-spin" size={18} /> : 'Auf die Liste setzen'}
                  </button>
                </div>
              )}
            </>
          )}
        </div>
      </div>
    </div>
  );
}

export default function WalkInPage() {
  return <Suspense fallback={null}><WalkInJoin /></Suspense>;
}
