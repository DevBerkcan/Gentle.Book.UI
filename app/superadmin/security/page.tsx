'use client';

// SuperAdmin "Sicherheit": two-factor sign-in with an authenticator app plus one-time recovery codes.
import { Suspense, useCallback, useEffect, useState } from 'react';
import { useSearchParams } from 'next/navigation';
import QRCodeSVG from 'react-qr-code';
import { ShieldCheck, ShieldAlert, Copy, Download, KeyRound } from 'lucide-react';
import { superAdminTwoFactorApi } from '@/lib/api/superadmin';

type Status = { enabled: boolean; enabledAt: string | null; recoveryCodesLeft: number };

function apiMessage(err: unknown, fallback: string) {
  const e = err as { response?: { data?: { message?: string } } };
  return e?.response?.data?.message ?? fallback;
}

const input = 'w-full rounded-lg border border-gray-200 px-3 py-2 text-sm focus:border-[#6355E4] focus:outline-none focus:ring-2 focus:ring-[#6355E4]/20';
const primary = 'rounded-lg bg-[#6355E4] px-4 py-2 text-sm font-medium text-white hover:opacity-90 disabled:opacity-50';
const secondary = 'inline-flex items-center gap-1.5 rounded-lg border border-gray-200 px-3 py-1.5 text-xs text-gray-700 hover:bg-gray-50';

function RecoveryCodes({ codes, onDone }: { codes: string[]; onDone: () => void }) {
  const [copied, setCopied] = useState(false);
  const text = codes.join('\n');
  const download = () => {
    const blob = new Blob([`GentleBook Superadmin – Wiederherstellungscodes\nJeder Code funktioniert genau einmal.\n\n${text}\n`], { type: 'text/plain' });
    const a = document.createElement('a');
    a.href = URL.createObjectURL(blob);
    a.download = 'gentlebook-superadmin-wiederherstellungscodes.txt';
    a.click();
    URL.revokeObjectURL(a.href);
  };
  return (
    <div className="space-y-3 rounded-xl border border-amber-200 bg-amber-50 p-5" data-testid="recovery-codes">
      <p className="text-sm font-semibold text-amber-900">Wiederherstellungscodes – jetzt sicher aufbewahren</p>
      <p className="text-sm text-amber-900">
        Damit kommst du rein, wenn das Handy weg ist. Jeder Code funktioniert genau einmal. Sie werden nur jetzt angezeigt.
        Bewahre sie getrennt vom Handy auf, z. B. im Passwort-Manager.
      </p>
      <ul className="grid grid-cols-2 gap-2 font-mono text-sm text-gray-900 sm:grid-cols-5">
        {codes.map((c) => <li key={c} className="rounded bg-white px-2 py-1 text-center">{c}</li>)}
      </ul>
      <div className="flex flex-wrap gap-2">
        <button className={secondary} onClick={() => { void navigator.clipboard.writeText(text); setCopied(true); }}>
          <Copy size={12} /> {copied ? 'Kopiert' : 'Kopieren'}
        </button>
        <button className={secondary} onClick={download}><Download size={12} /> Als Datei speichern</button>
        <button className={primary} onClick={onDone} data-testid="recovery-codes-done">Ich habe sie gespeichert</button>
      </div>
    </div>
  );
}

function SecurityContent() {
  const params = useSearchParams();
  const [status, setStatus] = useState<Status | null>(null);
  const [loadFailed, setLoadFailed] = useState(false);
  const [setup, setSetup] = useState<{ secret: string; otpauthUri: string } | null>(null);
  const [code, setCode] = useState('');
  const [password, setPassword] = useState('');
  const [codes, setCodes] = useState<string[] | null>(null);
  const [error, setError] = useState('');
  const [busy, setBusy] = useState(false);
  const [mode, setMode] = useState<'none' | 'disable' | 'renew'>('none');

  const load = useCallback(async () => {
    try {
      setStatus(await superAdminTwoFactorApi.status());
      setLoadFailed(false);
    } catch {
      setLoadFailed(true);
    }
  }, []);
  useEffect(() => { void load(); }, [load]);

  const run = async (fn: () => Promise<void>, fallback: string) => {
    setBusy(true);
    setError('');
    try { await fn(); } catch (err) { setError(apiMessage(err, fallback)); }
    setBusy(false);
  };

  const startSetup = () => run(async () => { setSetup(await superAdminTwoFactorApi.setup()); setCode(''); }, 'Die Einrichtung konnte nicht gestartet werden.');
  const confirmSetup = (e: React.FormEvent) => {
    e.preventDefault();
    void run(async () => {
      const r = await superAdminTwoFactorApi.enable(code);
      setCodes(r.recoveryCodes);
      setSetup(null);
      setCode('');
      await load();
    }, 'Der Code konnte nicht geprüft werden.');
  };
  const disable = (e: React.FormEvent) => {
    e.preventDefault();
    void run(async () => {
      await superAdminTwoFactorApi.disable(password, code);
      setMode('none'); setPassword(''); setCode('');
      await load();
    }, 'Ausschalten fehlgeschlagen.');
  };
  const renew = (e: React.FormEvent) => {
    e.preventDefault();
    void run(async () => {
      const r = await superAdminTwoFactorApi.renewRecoveryCodes(code);
      setCodes(r.recoveryCodes);
      setMode('none'); setCode('');
      await load();
    }, 'Neue Codes konnten nicht erstellt werden.');
  };

  return (
    <div className="mx-auto max-w-3xl space-y-6 p-6">
      <div>
        <h1 className="text-2xl font-bold text-gray-900">Sicherheit</h1>
        <p className="mt-1 text-sm text-gray-500">Zwei-Faktor-Anmeldung für dein Superadmin-Konto.</p>
      </div>

      {params.get('recovery') === '1' && status?.enabled && (
        <p className="rounded-lg border border-amber-200 bg-amber-50 px-4 py-3 text-sm text-amber-900" role="status">
          Du hast einen Wiederherstellungscode benutzt oder nur noch wenige übrig. Erstelle unten neue Codes.
        </p>
      )}

      {codes && <RecoveryCodes codes={codes} onDone={() => setCodes(null)} />}

      {loadFailed && <p className="text-sm text-red-700">Der Status konnte nicht geladen werden.</p>}

      {status && (
        <div className="space-y-4 rounded-xl border border-gray-100 bg-white p-5 shadow-sm" data-testid="twofactor-card" data-enabled={status.enabled}>
          <div className="flex items-start gap-3">
            {status.enabled
              ? <ShieldCheck className="mt-0.5 shrink-0 text-green-600" size={22} aria-hidden />
              : <ShieldAlert className="mt-0.5 shrink-0 text-amber-500" size={22} aria-hidden />}
            <div>
              <p className="font-semibold text-gray-900">
                {status.enabled ? 'Zwei-Faktor-Anmeldung ist eingeschaltet' : 'Zwei-Faktor-Anmeldung ist aus'}
              </p>
              <p className="text-sm text-gray-600">
                {status.enabled
                  ? `Seit ${status.enabledAt ? new Date(status.enabledAt).toLocaleDateString('de-DE') : '–'}. Noch ${status.recoveryCodesLeft} von 10 Wiederherstellungscodes übrig.`
                  : 'Wer dein Passwort kennt, kommt in alle Kundensysteme. Mit einem Code aus einer Authenticator-App (z. B. Google Authenticator, Microsoft Authenticator, 1Password) reicht das Passwort allein nicht mehr.'}
              </p>
            </div>
          </div>

          {!status.enabled && !setup && (
            <button className={primary} onClick={() => void startSetup()} disabled={busy} data-testid="twofactor-start">
              Jetzt einrichten
            </button>
          )}

          {!status.enabled && setup && (
            <form onSubmit={confirmSetup} className="space-y-4 border-t border-gray-100 pt-4" data-testid="twofactor-setup">
              <p className="text-sm text-gray-700"><strong>1.</strong> Scanne den QR-Code mit deiner Authenticator-App.</p>
              <div className="inline-block rounded-lg border border-gray-100 bg-white p-3">
                <QRCodeSVG value={setup.otpauthUri} size={176} />
              </div>
              <p className="text-xs text-gray-500">
                Scannen klappt nicht? Schlüssel manuell eingeben:{' '}
                <code className="break-all rounded bg-gray-100 px-1.5 py-0.5 font-mono text-gray-800" data-testid="twofactor-secret">{setup.secret}</code>
              </p>
              <div>
                <label htmlFor="setup-code" className="mb-1 block text-sm text-gray-700"><strong>2.</strong> Gib den 6-stelligen Code aus der App ein.</label>
                <input id="setup-code" className={`${input} max-w-[12rem] tracking-widest`} value={code} onChange={(e) => setCode(e.target.value)}
                  inputMode="numeric" autoComplete="one-time-code" maxLength={7} required placeholder="123456" />
              </div>
              <button className={primary} disabled={busy} type="submit">Bestätigen und einschalten</button>
            </form>
          )}

          {status.enabled && mode === 'none' && (
            <div className="flex flex-wrap gap-2 border-t border-gray-100 pt-4">
              <button className={secondary} onClick={() => { setMode('renew'); setError(''); setCode(''); }}><KeyRound size={12} /> Neue Wiederherstellungscodes</button>
              <button className={secondary} onClick={() => { setMode('disable'); setError(''); setCode(''); }}>Ausschalten</button>
            </div>
          )}

          {status.enabled && mode === 'renew' && (
            <form onSubmit={renew} className="space-y-3 border-t border-gray-100 pt-4">
              <p className="text-sm text-gray-700">Die bisherigen Wiederherstellungscodes werden dabei ungültig.</p>
              <input aria-label="Code aus der App" className={`${input} max-w-[12rem] tracking-widest`} value={code} onChange={(e) => setCode(e.target.value)}
                autoComplete="one-time-code" required placeholder="Code aus der App" />
              <div className="flex gap-2">
                <button className={primary} disabled={busy} type="submit">Neue Codes erstellen</button>
                <button className={secondary} type="button" onClick={() => setMode('none')}>Abbrechen</button>
              </div>
            </form>
          )}

          {status.enabled && mode === 'disable' && (
            <form onSubmit={disable} className="space-y-3 border-t border-gray-100 pt-4">
              <p className="text-sm text-gray-700">Zum Ausschalten brauchst du dein Passwort und einen aktuellen Code (oder einen Wiederherstellungscode).</p>
              <input aria-label="Passwort" type="password" className={`${input} max-w-xs`} value={password} onChange={(e) => setPassword(e.target.value)}
                autoComplete="current-password" required placeholder="Passwort" />
              <input aria-label="Code" className={`${input} max-w-[12rem] tracking-widest`} value={code} onChange={(e) => setCode(e.target.value)}
                autoComplete="one-time-code" required placeholder="Code" />
              <div className="flex gap-2">
                <button className="rounded-lg bg-red-600 px-4 py-2 text-sm font-medium text-white hover:opacity-90 disabled:opacity-50" disabled={busy} type="submit">Ausschalten</button>
                <button className={secondary} type="button" onClick={() => setMode('none')}>Abbrechen</button>
              </div>
            </form>
          )}

          {error && <p className="rounded-lg border border-red-200 bg-red-50 px-3 py-2 text-sm text-red-700" role="alert">{error}</p>}
        </div>
      )}
    </div>
  );
}

export default function SuperAdminSecurityPage() {
  return (
    <Suspense fallback={null}>
      <SecurityContent />
    </Suspense>
  );
}
