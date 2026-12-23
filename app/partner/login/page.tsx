'use client';

import { useState } from 'react';
import { useRouter } from 'next/navigation';
import { Loader2 } from 'lucide-react';
import { partnerApi, partnerErrorMessage, partnerSession } from '@/lib/api/partner';

export default function PartnerLoginPage() {
  const router = useRouter();
  const [mode, setMode] = useState<'login' | 'forgot'>('login');
  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState('');
  const [info, setInfo] = useState('');

  async function submit(e: React.FormEvent) {
    e.preventDefault();
    setBusy(true);
    setError('');
    setInfo('');
    try {
      if (mode === 'login') {
        const result = await partnerApi.login(email, password);
        partnerSession.set(result.token, result.partner);
        router.replace('/partner');
      } else {
        const result = await partnerApi.forgotPassword(email);
        setInfo(result.message);
      }
    } catch (err) {
      setError(partnerErrorMessage(err, mode === 'login' ? 'Anmeldung fehlgeschlagen.' : 'Das hat nicht geklappt. Bitte versuche es noch einmal.'));
    }
    setBusy(false);
  }

  return (
    <div className="min-h-screen flex items-center justify-center p-4">
      <div className="w-full max-w-sm">
        <div className="text-center mb-8">
          <span className="inline-flex w-12 h-12 rounded-xl bg-[#6355E4] text-white font-bold items-center justify-center text-lg">G</span>
          <h1 className="mt-4 text-xl font-bold text-gray-900">Partnerportal</h1>
          <p className="text-sm text-gray-500">Gentle Group · Vertrieb</p>
        </div>
        <form onSubmit={submit} className="bg-white rounded-2xl border border-gray-100 shadow-sm p-6 space-y-4">
          <h2 className="font-semibold text-gray-900">{mode === 'login' ? 'Anmelden' : 'Passwort vergessen'}</h2>
          <label className="block text-sm">
            <span className="text-gray-700">E-Mail</span>
            <input type="email" required autoComplete="username" value={email} onChange={e => setEmail(e.target.value)}
              className="mt-1 w-full rounded-lg border border-gray-200 px-3 py-2.5 focus:outline-none focus:ring-2 focus:ring-[#6355E4]/30" />
          </label>
          {mode === 'login' && (
            <label className="block text-sm">
              <span className="text-gray-700">Passwort</span>
              <input type="password" required autoComplete="current-password" value={password} onChange={e => setPassword(e.target.value)}
                className="mt-1 w-full rounded-lg border border-gray-200 px-3 py-2.5 focus:outline-none focus:ring-2 focus:ring-[#6355E4]/30" />
            </label>
          )}
          {error && <p className="text-sm text-red-600" role="alert">{error}</p>}
          {info && <p className="text-sm text-green-700" role="status">{info}</p>}
          <button type="submit" disabled={busy}
            className="w-full inline-flex justify-center items-center gap-2 rounded-lg bg-[#6355E4] text-white py-2.5 font-medium disabled:opacity-60">
            {busy && <Loader2 size={16} className="animate-spin" />}
            {mode === 'login' ? 'Anmelden' : 'Link zum Zurücksetzen senden'}
          </button>
          <button type="button" onClick={() => { setMode(mode === 'login' ? 'forgot' : 'login'); setError(''); setInfo(''); }}
            className="w-full text-sm text-[#6355E4] hover:underline">
            {mode === 'login' ? 'Passwort vergessen?' : 'Zurück zur Anmeldung'}
          </button>
        </form>
        <p className="text-xs text-gray-400 text-center mt-6">Noch kein Zugang? Du bekommst ihn per E-Mail von uns.</p>
      </div>
    </div>
  );
}
