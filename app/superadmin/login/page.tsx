// app/superadmin/login/page.tsx
'use client';

import { useState } from 'react';
import { useRouter } from 'next/navigation';
import { superAdminLogin, superAdminLoginTwoFactor, type SuperAdminSessionUser } from '@/lib/api/superadmin';
import { setSuperAdminToken, setSuperAdminUser } from '@/lib/auth/storage';
import { GentleBookMark } from '@/components/admin/GentleBookLogo';

export default function SuperAdminLoginPage() {
  const router = useRouter();
  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState('');
  // Set after a correct password when two-factor is on: the code step follows.
  const [challenge, setChallenge] = useState<string | null>(null);
  const [code, setCode] = useState('');

  const finish = (token: string, user: SuperAdminSessionUser, recoveryCodesLeft?: number | null, usedRecoveryCode?: boolean) => {
    setSuperAdminToken(token);
    setSuperAdminUser(JSON.stringify(user));
    // Running low on recovery codes, or just used one: go straight to the security page.
    const lowOnCodes = usedRecoveryCode || (typeof recoveryCodesLeft === 'number' && recoveryCodesLeft <= 3);
    router.push(lowOnCodes ? '/superadmin/security?recovery=1' : '/superadmin/tenants');
  };

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setLoading(true);
    setError('');

    try {
      const result = await superAdminLogin(email, password);
      if (result.twoFactorRequired) {
        setChallenge(result.challengeToken);
        setCode('');
      } else {
        finish(result.token, result.user, result.recoveryCodesLeft, result.usedRecoveryCode);
      }
    } catch (err: any) {
      setError(err.message ?? 'Login fehlgeschlagen');
    } finally {
      setLoading(false);
    }
  };

  const handleCode = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!challenge) return;
    setLoading(true);
    setError('');
    try {
      const result = await superAdminLoginTwoFactor(challenge, code);
      finish(result.token, result.user, result.recoveryCodesLeft, result.usedRecoveryCode);
    } catch (err: any) {
      if (err.expired) {
        setChallenge(null);
        setPassword('');
      }
      setError(err.message ?? 'Anmeldung fehlgeschlagen');
    } finally {
      setLoading(false);
    }
  };

  const inputClass = 'w-full px-4 py-2.5 rounded-lg bg-white/5 border border-white/10 text-white placeholder-gray-500 focus:outline-none focus:ring-2 focus:ring-[#6355E4]/40 focus:border-[#6355E4]/60';

  return (
    <div className="min-h-screen bg-[#1a1a2e] flex items-center justify-center p-4">
      <div className="w-full max-w-md">
        <div className="text-center mb-8 flex flex-col items-center">
          <GentleBookMark size={40} className="mb-3" />
          <h1 className="text-2xl font-bold text-white">gentlebook</h1>
          <p className="text-gray-400 mt-1 text-sm">Super Admin Portal</p>
        </div>

        {challenge ? (
        <form
          onSubmit={handleCode}
          className="bg-white/5 border border-white/10 rounded-2xl p-8 shadow-xl space-y-5"
          data-testid="superadmin-2fa-form"
        >
          <div>
            <label htmlFor="sa-2fa-code" className="block text-sm font-medium text-gray-300 mb-1.5">
              Code aus der Authenticator-App
            </label>
            <input
              id="sa-2fa-code"
              value={code}
              onChange={(e) => setCode(e.target.value)}
              required
              autoFocus
              autoComplete="one-time-code"
              inputMode="text"
              maxLength={11}
              className={`${inputClass} tracking-widest text-center text-lg`}
              placeholder="123456"
            />
            <p className="mt-2 text-xs text-gray-400">
              Kein Zugriff auf die App? Gib stattdessen einen deiner Wiederherstellungscodes ein (z. B. ABCDE-FGHJK). Jeder funktioniert nur einmal.
            </p>
          </div>

          {error && (
            <p className="text-red-400 text-sm bg-red-900/20 border border-red-800 rounded-lg px-4 py-2.5" role="alert">
              {error}
            </p>
          )}

          <button
            type="submit"
            disabled={loading}
            className="w-full py-2.5 rounded-lg bg-gradient-to-r from-[#6355E4] to-[#17A398] text-white font-semibold text-sm hover:opacity-90 transition-opacity disabled:opacity-50"
          >
            {loading ? 'Prüfe Code...' : 'Bestätigen'}
          </button>
          <button
            type="button"
            onClick={() => { setChallenge(null); setError(''); setPassword(''); }}
            className="w-full text-xs text-gray-400 hover:text-gray-200"
          >
            Zurück zur Anmeldung
          </button>
        </form>
        ) : (
        <form
          onSubmit={handleSubmit}
          className="bg-white/5 border border-white/10 rounded-2xl p-8 shadow-xl space-y-5"
        >
          <div>
            <label className="block text-sm font-medium text-gray-300 mb-1.5">
              E-Mail
            </label>
            <input
              type="email"
              value={email}
              onChange={(e) => setEmail(e.target.value)}
              required
              autoFocus
              className="w-full px-4 py-2.5 rounded-lg bg-white/5 border border-white/10 text-white placeholder-gray-500 focus:outline-none focus:ring-2 focus:ring-[#6355E4]/40 focus:border-[#6355E4]/60"
              placeholder="admin@deinedomain.de"
            />
          </div>

          <div>
            <label className="block text-sm font-medium text-gray-300 mb-1.5">
              Passwort
            </label>
            <input
              type="password"
              value={password}
              onChange={(e) => setPassword(e.target.value)}
              required
              className="w-full px-4 py-2.5 rounded-lg bg-white/5 border border-white/10 text-white placeholder-gray-500 focus:outline-none focus:ring-2 focus:ring-[#6355E4]/40 focus:border-[#6355E4]/60"
              placeholder="••••••••"
            />
          </div>

          {error && (
            <p className="text-red-400 text-sm bg-red-900/20 border border-red-800 rounded-lg px-4 py-2.5">
              {error}
            </p>
          )}

          <button
            type="submit"
            disabled={loading}
            className="w-full py-2.5 rounded-lg bg-gradient-to-r from-[#6355E4] to-[#17A398] text-white font-semibold text-sm hover:opacity-90 transition-opacity disabled:opacity-50"
          >
            {loading ? 'Anmelden...' : 'Anmelden'}
          </button>
        </form>
        )}
      </div>
    </div>
  );
}
