'use client';

// Walk-in ticket: live position and estimated wait; refreshes itself and shows "Du bist dran!".

import { useEffect, useState } from 'react';
import { useParams } from 'next/navigation';
import { Loader2, BellRing, CheckCircle, XCircle } from 'lucide-react';
import { walkInApi, type WalkInTicket } from '@/lib/api/walkIn';

export default function WalkInTicketPage() {
  const { token } = useParams<{ token: string }>();
  const [ticket, setTicket] = useState<WalkInTicket | null>(null);
  const [error, setError] = useState<string | null>(null);

  const load = () => walkInApi.ticket(token).then(setTicket).catch((err) => setError(err?.response?.data?.message ?? 'Ticket nicht gefunden.'));
  useEffect(() => { void load(); const t = setInterval(load, 20000); return () => clearInterval(t); }, [token]); // eslint-disable-line react-hooks/exhaustive-deps

  useEffect(() => {
    if (ticket?.status === 'Called' && typeof navigator !== 'undefined' && 'vibrate' in navigator) navigator.vibrate?.([300, 100, 300]);
  }, [ticket?.status]);

  async function leave() {
    await walkInApi.leave(token).catch(() => {});
    void load();
  }

  return (
    <div className="min-h-screen bg-[#14162B] flex items-center justify-center p-4">
      <div className="w-full max-w-md bg-white rounded-2xl shadow-xl p-6 text-center space-y-4">
        {error ? <p className="text-gray-600">{error}</p> : !ticket ? <Loader2 className="mx-auto animate-spin text-gray-400" /> : (
          <>
            <p className="text-sm text-gray-500">{ticket.studioName}</p>
            <p className="text-lg font-semibold text-[#14162B]">Hallo {ticket.name}</p>
            {ticket.status === 'Waiting' && (
              <>
                <p className="text-6xl font-extrabold text-[#6355E4]">{ticket.position}</p>
                <p className="text-gray-600">{ticket.position === 1 ? 'Du bist als Nächstes dran.' : `Noch ${ticket.position - 1} vor dir`} · ca. {ticket.estimatedMinutes} Min.</p>
                <p className="text-xs text-gray-400">Diese Seite aktualisiert sich automatisch.</p>
                <button type="button" onClick={leave} className="text-sm text-red-600 underline">Ich komme doch nicht</button>
              </>
            )}
            {ticket.status === 'Called' && (
              <div className="py-4 space-y-2">
                <BellRing className="mx-auto text-emerald-600" size={48} />
                <p className="text-2xl font-bold text-emerald-700">Du bist dran!</p>
                <p className="text-gray-600">Bitte komm jetzt in den Laden.</p>
              </div>
            )}
            {ticket.status === 'Done' && <div className="py-4"><CheckCircle className="mx-auto text-emerald-600" size={40} /><p className="mt-2 text-gray-600">Danke für deinen Besuch!</p></div>}
            {ticket.status === 'Left' && <div className="py-4"><XCircle className="mx-auto text-gray-400" size={40} /><p className="mt-2 text-gray-600">Du bist nicht mehr auf der Liste.</p></div>}
          </>
        )}
      </div>
    </div>
  );
}
