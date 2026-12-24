'use client';

// Einstellungen → Zwei-Faktor-Anmeldung: opt-in for studio admins (authenticator app + recovery codes).
import { useCallback, useEffect, useState } from 'react';
import QRCodeSVG from 'react-qr-code';
import { ShieldCheck, ShieldAlert, Copy, Download, KeyRound, AlertTriangle } from 'lucide-react';
import { twoFactorApi } from '@/lib/api/auth';
import { useTranslation, fillTemplate } from '@/lib/i18n/LanguageContext';

type Status = { enabled: boolean; enabledAt: string | null; recoveryCodesLeft: number };

const inputCls = 'w-full rounded-xl border border-[#E5E7EB] px-3.5 py-2.5 text-sm focus:border-[#6355E4] focus:outline-none focus:ring-2 focus:ring-[#6355E4]/15';
const primaryCls = 'inline-flex items-center gap-1.5 rounded-xl bg-[#6355E4] px-5 py-2.5 text-sm font-semibold text-white hover:bg-[#4338CA] disabled:opacity-50';
const secondaryCls = 'inline-flex items-center gap-1.5 rounded-xl border border-[#E5E7EB] bg-white px-4 py-2 text-sm text-[#374151] hover:border-[#C7D2FE] hover:text-[#6355E4]';

function apiMessage(err: unknown, fallback: string) {
  const e = err as { response?: { data?: { message?: string } } };
  return e?.response?.data?.message ?? fallback;
}

export function TwoFactorPanel({ lowCodesHint = false }: { lowCodesHint?: boolean }) {
  const { t, lang } = useTranslation();
  const s = t.twoFactor;
  const [status, setStatus] = useState<Status | null>(null);
  const [loadFailed, setLoadFailed] = useState(false);
  const [setup, setSetup] = useState<{ secret: string; otpauthUri: string } | null>(null);
  const [codes, setCodes] = useState<string[] | null>(null);
  const [copied, setCopied] = useState(false);
  const [code, setCode] = useState('');
  const [password, setPassword] = useState('');
  const [mode, setMode] = useState<'none' | 'disable' | 'renew'>('none');
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState('');

  const load = useCallback(async () => {
    try {
      setStatus(await twoFactorApi.status());
      setLoadFailed(false);
    } catch {
      setLoadFailed(true);
    }
  }, []);
  useEffect(() => { void load(); }, [load]);

  const run = async (fn: () => Promise<void>) => {
    setBusy(true);
    setError('');
    try { await fn(); } catch (err) { setError(apiMessage(err, s.errGeneric)); }
    setBusy(false);
  };

  const showCodes = (list: string[]) => { setCodes(list); setCopied(false); };

  const download = () => {
    if (!codes) return;
    const blob = new Blob([`${s.downloadHeader}\n\n${codes.join('\n')}\n`], { type: 'text/plain' });
    const a = document.createElement('a');
    a.href = URL.createObjectURL(blob);
    a.download = 'gentlebook-wiederherstellungscodes.txt';
    a.click();
    URL.revokeObjectURL(a.href);
  };

  if (loadFailed) return <p className="text-sm text-[#991B1B]">{s.loadError}</p>;
  if (!status) return <div className="h-10 animate-pulse rounded-xl bg-[#F3F4F6]" />;

  return (
    <div className="space-y-4" data-testid="two-factor-panel" data-enabled={status.enabled}>
      {lowCodesHint && status.enabled && (
        <div className="flex items-start gap-2 rounded-xl border border-[#FDE68A] bg-[#FFFBEB] px-3.5 py-3 text-sm text-[#92400E]" role="status">
          <AlertTriangle size={14} className="mt-0.5 shrink-0" /> {s.lowCodesHint}
        </div>
      )}

      {codes && (
        <div className="space-y-3 rounded-xl border border-[#FDE68A] bg-[#FFFBEB] p-4" data-testid="two-factor-codes">
          <p className="text-sm font-semibold text-[#92400E]">{s.codesTitle}</p>
          <p className="text-sm text-[#92400E]">{s.codesDesc}</p>
          <ul className="grid grid-cols-2 gap-2 font-mono text-sm text-[#111318] sm:grid-cols-5">
            {codes.map((c) => <li key={c} className="rounded-lg bg-white px-2 py-1 text-center">{c}</li>)}
          </ul>
          <div className="flex flex-wrap gap-2">
            <button type="button" className={secondaryCls} onClick={() => { void navigator.clipboard.writeText(codes.join('\n')); setCopied(true); }}>
              <Copy size={13} /> {copied ? s.copied : s.copyBtn}
            </button>
            <button type="button" className={secondaryCls} onClick={download}><Download size={13} /> {s.downloadBtn}</button>
            <button type="button" className={primaryCls} onClick={() => setCodes(null)} data-testid="two-factor-codes-done">{s.savedBtn}</button>
          </div>
        </div>
      )}

      <div className="flex items-start gap-3">
        {status.enabled
          ? <ShieldCheck size={20} className="mt-0.5 shrink-0 text-[#059669]" aria-hidden />
          : <ShieldAlert size={20} className="mt-0.5 shrink-0 text-[#9CA3AF]" aria-hidden />}
        <div>
          <p className="text-sm font-semibold text-[#111318]">{status.enabled ? s.statusOn : s.statusOff}</p>
          <p className="text-sm text-[#6B7280]">
            {status.enabled
              ? fillTemplate(s.statusOnDesc, {
                  date: status.enabledAt ? new Date(status.enabledAt).toLocaleDateString(lang === 'de' ? 'de-DE' : 'en-GB') : '–',
                  left: String(status.recoveryCodesLeft),
                })
              : s.statusOffDesc}
          </p>
        </div>
      </div>

      {!status.enabled && !setup && (
        <button type="button" className={primaryCls} disabled={busy} data-testid="two-factor-start"
          onClick={() => void run(async () => { setSetup(await twoFactorApi.setup()); setCode(''); })}>
          <ShieldCheck size={14} /> {s.startBtn}
        </button>
      )}

      {!status.enabled && setup && (
        <form
          className="space-y-4 border-t border-[#F3F4F6] pt-4"
          data-testid="two-factor-setup"
          onSubmit={(e) => {
            e.preventDefault();
            void run(async () => {
              const r = await twoFactorApi.enable(code);
              showCodes(r.recoveryCodes);
              setSetup(null);
              setCode('');
              await load();
            });
          }}
        >
          <p className="text-sm text-[#374151]"><strong>1.</strong> {s.step1}</p>
          <div className="inline-block rounded-xl border border-[#F3F4F6] bg-white p-3">
            <QRCodeSVG value={setup.otpauthUri} size={168} />
          </div>
          <p className="text-xs text-[#6B7280]">
            {s.manualKey}{' '}
            <code className="break-all rounded bg-[#F3F4F6] px-1.5 py-0.5 font-mono text-[#111318]" data-testid="two-factor-secret">{setup.secret}</code>
          </p>
          <div className="max-w-[14rem]">
            <label htmlFor="two-factor-setup-code" className="mb-1.5 block text-sm text-[#374151]"><strong>2.</strong> {s.step2}</label>
            <input id="two-factor-setup-code" className={`${inputCls} tracking-widest`} value={code} onChange={(e) => setCode(e.target.value)}
              inputMode="numeric" autoComplete="one-time-code" maxLength={7} required placeholder="123456" />
          </div>
          <div className="flex flex-wrap gap-2">
            <button type="submit" className={primaryCls} disabled={busy}>{s.confirmBtn}</button>
            <button type="button" className={secondaryCls} onClick={() => { setSetup(null); setError(''); }}>{s.cancelBtn}</button>
          </div>
        </form>
      )}

      {status.enabled && mode === 'none' && (
        <div className="flex flex-wrap gap-2 border-t border-[#F3F4F6] pt-4">
          <button type="button" className={secondaryCls} onClick={() => { setMode('renew'); setCode(''); setError(''); }}><KeyRound size={13} /> {s.renewBtn}</button>
          <button type="button" className={secondaryCls} onClick={() => { setMode('disable'); setCode(''); setPassword(''); setError(''); }}>{s.disableBtn}</button>
        </div>
      )}

      {status.enabled && mode === 'renew' && (
        <form className="space-y-3 border-t border-[#F3F4F6] pt-4" onSubmit={(e) => {
          e.preventDefault();
          void run(async () => {
            const r = await twoFactorApi.renewRecoveryCodes(code);
            showCodes(r.recoveryCodes);
            setMode('none');
            setCode('');
            await load();
          });
        }}>
          <p className="text-sm text-[#374151]">{s.renewDesc}</p>
          <input aria-label={s.codePlaceholder} className={`${inputCls} max-w-[14rem] tracking-widest`} value={code} onChange={(e) => setCode(e.target.value)}
            autoComplete="one-time-code" required placeholder={s.codePlaceholder} />
          <div className="flex flex-wrap gap-2">
            <button type="submit" className={primaryCls} disabled={busy}>{s.renewConfirmBtn}</button>
            <button type="button" className={secondaryCls} onClick={() => setMode('none')}>{s.cancelBtn}</button>
          </div>
        </form>
      )}

      {status.enabled && mode === 'disable' && (
        <form className="space-y-3 border-t border-[#F3F4F6] pt-4" onSubmit={(e) => {
          e.preventDefault();
          void run(async () => {
            await twoFactorApi.disable(password, code);
            setMode('none');
            setPassword('');
            setCode('');
            await load();
          });
        }}>
          <p className="text-sm text-[#374151]">{s.disableDesc}</p>
          <input aria-label={s.passwordPlaceholder} type="password" className={`${inputCls} max-w-xs`} value={password} onChange={(e) => setPassword(e.target.value)}
            autoComplete="current-password" required placeholder={s.passwordPlaceholder} />
          <input aria-label={s.codePlaceholder} className={`${inputCls} max-w-[14rem] tracking-widest`} value={code} onChange={(e) => setCode(e.target.value)}
            autoComplete="one-time-code" required placeholder={s.codePlaceholder} />
          <div className="flex flex-wrap gap-2">
            <button type="submit" className="inline-flex items-center gap-1.5 rounded-xl bg-[#DC2626] px-5 py-2.5 text-sm font-semibold text-white hover:opacity-90 disabled:opacity-50" disabled={busy}>{s.disableBtn}</button>
            <button type="button" className={secondaryCls} onClick={() => setMode('none')}>{s.cancelBtn}</button>
          </div>
        </form>
      )}

      {error && (
        <div className="flex items-center gap-2 rounded-xl border border-[#FECACA] bg-[#FEE2E2] px-3.5 py-3 text-sm text-[#991B1B]" role="alert">
          <AlertTriangle size={13} className="shrink-0" />{error}
        </div>
      )}
    </div>
  );
}
