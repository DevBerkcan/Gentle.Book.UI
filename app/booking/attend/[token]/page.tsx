'use client';

// "Ich komme" from the reminder email (No-Show-Schutz). Confirming needs a click on purpose:
// mail clients' link scanners open links, they don't press buttons.
import { useEffect, useState } from 'react';
import { useParams } from 'next/navigation';
import { AlertTriangle, Calendar, CheckCircle, Clock } from 'lucide-react';
import { noShowProtectionApi, type AttendanceView } from '@/lib/api/noShowProtection';

type State = 'loading' | 'preview' | 'saving' | 'confirmed' | 'error';

function formatDate(iso?: string) {
  if (!iso) return '';
  const [y, m, d] = iso.split('-').map(Number);
  return new Date(y, m - 1, d).toLocaleDateString('de-DE', { weekday: 'long', day: '2-digit', month: 'long', year: 'numeric' });
}

export default function AttendPage() {
  const { token } = useParams<{ token: string }>();
  const [state, setState] = useState<State>('loading');
  const [view, setView] = useState<AttendanceView | null>(null);
  const [message, setMessage] = useState('');

  useEffect(() => {
    if (!token) return;
    noShowProtectionApi.previewAttendance(token)
      .then((v) => {
        setView(v);
        if (v.message) { setMessage(v.message); setState('error'); }
        else setState(v.confirmed ? 'confirmed' : 'preview');
      })
      .catch((e: unknown) => { setMessage(errorText(e, 'Dieser Link ist ungültig.')); setState('error'); });
  }, [token]);

  const confirm = async () => {
    setState('saving');
    try {
      setView(await noShowProtectionApi.confirmAttendance(token));
      setState('confirmed');
    } catch (e: unknown) {
      setMessage(errorText(e, 'Das hat leider nicht geklappt. Bitte versuche es später erneut.'));
      setState('error');
    }
  };

  return (
    <div className="min-h-screen bg-gradient-to-b from-[#F6F5FA] to-white flex items-center justify-center p-5">
      <div className="bg-white rounded-3xl shadow-2xl max-w-md w-full p-8 text-center">
        {state === 'loading' && <div className="w-10 h-10 rounded-full border-4 border-[#ECEBF2] border-t-transparent animate-spin mx-auto" />}

        {state === 'error' && (
          <>
            <div className="w-16 h-16 bg-amber-100 rounded-2xl flex items-center justify-center mx-auto mb-4">
              <AlertTriangle size={28} className="text-amber-600" />
            </div>
            <h1 className="text-xl font-bold text-[#14162B] mb-2">Nicht möglich</h1>
            <p className="text-gb-textSecondary text-sm">{message}</p>
          </>
        )}

        {(state === 'preview' || state === 'saving' || state === 'confirmed') && view && (
          <>
            <div className={`w-16 h-16 rounded-2xl flex items-center justify-center mx-auto mb-4 ${state === 'confirmed' ? 'bg-emerald-100' : 'bg-[#F6F5FA]'}`}>
              {state === 'confirmed' ? <CheckCircle size={28} className="text-emerald-600" /> : <Calendar size={28} className="text-[#14162B]" />}
            </div>
            <h1 className="text-xl font-bold text-[#14162B] mb-1">
              {state === 'confirmed' ? 'Danke, bis bald!' : 'Kommst du zu deinem Termin?'}
            </h1>
            {view.studioName && <p className="text-sm text-gb-textSecondary mb-5">{view.studioName}</p>}

            <div className="bg-[#F6F5FA] rounded-2xl p-4 text-left space-y-2 mb-6">
              {view.serviceName && <p className="font-semibold text-[#14162B]">{view.serviceName}</p>}
              <p className="flex items-center gap-2 text-sm text-[#4B4B5C]"><Calendar size={14} /> {formatDate(view.bookingDate)}</p>
              <p className="flex items-center gap-2 text-sm text-[#4B4B5C]"><Clock size={14} /> {view.startTime} Uhr</p>
            </div>

            {state === 'confirmed' ? (
              <p className="text-sm text-gb-textSecondary">Das Studio sieht jetzt, dass du kommst. Falls doch etwas dazwischenkommt, sag bitte über den Link in deiner E-Mail ab.</p>
            ) : (
              <button
                onClick={confirm}
                disabled={state === 'saving'}
                className="w-full bg-[#14162B] text-white px-6 py-3 rounded-xl font-semibold text-sm hover:bg-[#333] transition-colors disabled:opacity-60"
              >
                {state === 'saving' ? 'Wird gespeichert …' : 'Ja, ich komme'}
              </button>
            )}
          </>
        )}
      </div>
    </div>
  );
}

function errorText(e: unknown, fallback: string): string {
  const msg = (e as { response?: { data?: { message?: string } } })?.response?.data?.message;
  return msg || fallback;
}
