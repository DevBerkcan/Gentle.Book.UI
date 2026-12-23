'use client';

import { Suspense, useState } from 'react';
import { useRouter, useSearchParams } from 'next/navigation';
import Link from 'next/link';
import { Loader2 } from 'lucide-react';
import { partnerApi, partnerErrorMessage, partnerSession } from '@/lib/api/partner';

const MIN_LENGTH = 10;

function SetPasswordForm() {
  const router = useRouter();
  const token = useSearchParams().get('token') ?? '';
  const [password, setPassword] = useState('');
  const [repeat, setRepeat] = useState('');
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState('');

  async function submit(e: React.FormEvent) {
    e.preventDefault();
    if (password.length < MIN_LENGTH) { setError(`Das Passwort muss mindestens ${MIN_LENGTH} Zeichen lang sein.`); return; }
    if (password !== repeat) { setError('Die beiden Passwörter stimmen nicht überein.'); return; }
    setBusy(true);
    setError('');
    try {
      const result = await partnerApi.setPassword(token, password);
      partnerSession.set(result.token, result.partner);
      router.replace('/partner');
    } catch (err) {
      setError(partnerErrorMessage(err, 'Das hat nicht geklappt. Bitte versuche es noch einmal.'));
      setBusy(false);
    }
  }

  if (!token) {
    return (
      <p className="text-sm text-gray-600">
        Dieser Link ist unvollständig. Öffne den Link aus der E-Mail noch einmal oder <Link href="/partner/login" className="text-[#6355E4] hover:underline">fordere einen neuen an</Link>.
      </p>
    );
  }

  return (
    <form onSubmit={submit} className="space-y-4">
      <label className="block text-sm">
        <span className="text-gray-700">Neues Passwort</span>
        <input type="password" autoComplete="new-password" value={password} onChange={e => setPassword(e.target.value)}
          className="mt-1 w-full rounded-lg border border-gray-200 px-3 py-2.5" />
        <span className="text-xs text-gray-500">Mindestens {MIN_LENGTH} Zeichen.</span>
      </label>
      <label className="block text-sm">
        <span className="text-gray-700">Passwort wiederholen</span>
        <input type="password" autoComplete="new-password" value={repeat} onChange={e => setRepeat(e.target.value)}
          className="mt-1 w-full rounded-lg border border-gray-200 px-3 py-2.5" />
      </label>
      {error && <p className="text-sm text-red-600" role="alert">{error}</p>}
      <button type="submit" disabled={busy} className="w-full inline-flex justify-center items-center gap-2 rounded-lg bg-[#6355E4] text-white py-2.5 font-medium disabled:opacity-60">
        {busy && <Loader2 size={16} className="animate-spin" />} Passwort speichern und anmelden
      </button>
    </form>
  );
}

export default function PartnerSetPasswordPage() {
  return (
    <div className="min-h-screen flex items-center justify-center p-4">
      <div className="w-full max-w-sm">
        <div className="text-center mb-8">
          <span className="inline-flex w-12 h-12 rounded-xl bg-[#6355E4] text-white font-bold items-center justify-center text-lg">G</span>
          <h1 className="mt-4 text-xl font-bold text-gray-900">Partnerportal</h1>
          <p className="text-sm text-gray-500">Passwort festlegen</p>
        </div>
        <div className="bg-white rounded-2xl border border-gray-100 shadow-sm p-6">
          <Suspense fallback={null}><SetPasswordForm /></Suspense>
        </div>
      </div>
    </div>
  );
}
