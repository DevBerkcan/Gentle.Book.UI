'use client';

// Target of the links in reminder emails: confirm the double opt-in, or unsubscribe.
// The action only happens on a button click (POST) — mail scanners that prefetch links
// must not confirm or unsubscribe on the customer's behalf.

import { useEffect, useState, Suspense } from 'react';
import { useSearchParams } from 'next/navigation';
import { CheckCircle, XCircle, Loader2, BellRing, BellOff } from 'lucide-react';

const API_BASE = (process.env.NEXT_PUBLIC_API_URL ?? '').replace(/\/api$/, '');

type State = 'Confirmed' | 'Pending' | 'OptedOut' | 'None';

function EmailPreferencesContent() {
  const params = useSearchParams();
  const token = params.get('token') ?? '';
  const action = params.get('action') === 'unsubscribe' ? 'unsubscribe' : 'confirm';
  const [studio, setStudio] = useState('');
  const [state, setState] = useState<State | null>(null);
  const [phase, setPhase] = useState<'loading' | 'ready' | 'busy' | 'done' | 'error'>('loading');
  const [message, setMessage] = useState('');

  useEffect(() => {
    if (!token) { setPhase('error'); setMessage('Der Link ist unvollständig.'); return; }
    fetch(`${API_BASE}/api/public/email-preferences?token=${encodeURIComponent(token)}`)
      .then(async (res) => {
        const data = await res.json().catch(() => ({}));
        if (!res.ok) { setPhase('error'); setMessage(data.message ?? 'Link ungültig oder nicht mehr gültig.'); return; }
        setStudio(data.studioName ?? '');
        setState(data.state);
        setPhase('ready');
      })
      .catch(() => { setPhase('error'); setMessage('Ein Fehler ist aufgetreten. Bitte versuchen Sie es später erneut.'); });
  }, [token]);

  async function submit() {
    setPhase('busy');
    try {
      const res = await fetch(`${API_BASE}/api/public/email-preferences/${action}`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ token }),
      });
      const data = await res.json().catch(() => ({}));
      if (!res.ok) { setPhase('error'); setMessage(data.message ?? 'Das hat leider nicht geklappt.'); return; }
      setState(data.state);
      setPhase('done');
    } catch {
      setPhase('error');
      setMessage('Ein Fehler ist aufgetreten. Bitte versuchen Sie es später erneut.');
    }
  }

  const studioName = studio || 'das Studio';
  const alreadyDone = phase === 'ready' && ((action === 'confirm' && state === 'Confirmed') || (action === 'unsubscribe' && state === 'OptedOut'));

  return (
    <div className="min-h-screen flex items-center justify-center bg-[#f5f5f5] p-4">
      <div className="max-w-md w-full bg-white rounded-2xl shadow-lg overflow-hidden">
        <div className="bg-gradient-to-br from-[#14162B] via-[#201F47] to-[#14162B] px-8 py-10 text-center border-b-4 border-[#6355E4]">
          {action === 'confirm' ? <BellRing className="mx-auto text-[#6355E4] mb-3" size={40} /> : <BellOff className="mx-auto text-[#6355E4] mb-3" size={40} />}
          <h1 className="text-white text-xl font-semibold">{action === 'confirm' ? 'Terminerinnerungen bestätigen' : 'Terminerinnerungen abbestellen'}</h1>
          {studio && <p className="text-[#a3a3a3] text-sm mt-1">{studio}</p>}
        </div>

        <div className="p-8 text-center space-y-4">
          {phase === 'loading' && <Loader2 className="mx-auto text-[#6355E4] animate-spin" size={40} />}

          {phase === 'error' && (
            <>
              <XCircle className="mx-auto text-red-500" size={44} />
              <p className="text-slate-600">{message}</p>
            </>
          )}

          {(phase === 'done' || alreadyDone) && (
            <>
              <CheckCircle className="mx-auto text-[#17A398]" size={44} />
              <p className="text-slate-700">
                {action === 'confirm'
                  ? `Vielen Dank! ${studioName} darf Sie jetzt per E-Mail an Ihren nächsten Termin erinnern. Abmelden können Sie sich jederzeit über den Link in jeder Erinnerung.`
                  : `Sie erhalten keine Terminerinnerungen mehr von ${studioName}. Buchungsbestätigungen für gebuchte Termine bekommen Sie weiterhin.`}
              </p>
            </>
          )}

          {(phase === 'ready' || phase === 'busy') && !alreadyDone && (
            <>
              <p className="text-slate-600">
                {action === 'confirm'
                  ? `Möchten Sie, dass ${studioName} Sie per E-Mail erinnert, wenn Ihr nächster Termin fällig ist?`
                  : `Möchten Sie keine Terminerinnerungen mehr von ${studioName} per E-Mail erhalten?`}
              </p>
              <button type="button" onClick={submit} disabled={phase === 'busy'}
                className="w-full py-3 rounded-full font-semibold text-white bg-[#6355E4] hover:bg-[#5145c9] disabled:opacity-50">
                {phase === 'busy' ? <Loader2 className="mx-auto animate-spin" size={18} /> : action === 'confirm' ? 'Ja, Erinnerungen erhalten' : 'Abbestellen'}
              </button>
            </>
          )}
        </div>
      </div>
    </div>
  );
}

export default function EmailPreferencesPage() {
  return (
    <Suspense fallback={null}>
      <EmailPreferencesContent />
    </Suspense>
  );
}
