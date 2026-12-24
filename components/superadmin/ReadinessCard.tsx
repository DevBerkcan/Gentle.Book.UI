'use client';

// SuperAdmin "Startklar-Check": is the live server configuration complete (mail, payments,
// secrets, background jobs, wallet certificates, CRM, AI)? Shows only set/not set, never values.
import { useCallback, useEffect, useState } from 'react';
import { CheckCircle2, AlertTriangle, XCircle, ClipboardCheck, RefreshCw, PlugZap } from 'lucide-react';
import { superAdminApi, type ReadinessResponse, type ReadinessLevel, type CrmConnectionTestResponse } from '@/lib/api/superadmin';

const LEVEL: Record<ReadinessLevel, { icon: typeof CheckCircle2; className: string; label: string }> = {
  ok: { icon: CheckCircle2, className: 'text-green-600', label: 'In Ordnung' },
  warning: { icon: AlertTriangle, className: 'text-amber-500', label: 'Hinweis' },
  error: { icon: XCircle, className: 'text-red-600', label: 'Fehler' },
};

export function ReadinessCard() {
  const [data, setData] = useState<ReadinessResponse | null>(null);
  const [failed, setFailed] = useState(false);
  const [loading, setLoading] = useState(true);

  const load = useCallback(async () => {
    setLoading(true);
    try {
      setData(await superAdminApi.getReadiness());
      setFailed(false);
    } catch {
      setFailed(true);
    }
    setLoading(false);
  }, []);

  useEffect(() => { void load(); }, [load]);

  const [crmTest, setCrmTest] = useState<CrmConnectionTestResponse | null>(null);
  const [crmTesting, setCrmTesting] = useState(false);
  const testCrm = useCallback(async () => {
    setCrmTesting(true);
    try {
      setCrmTest(await superAdminApi.testCrmConnection());
    } catch {
      setCrmTest({ ok: false, message: 'Der Test konnte nicht ausgeführt werden. Bitte später erneut versuchen.', checkedAt: new Date().toISOString() });
    }
    setCrmTesting(false);
  }, []);

  const errors = data?.checks.filter((c) => c.level === 'error').length ?? 0;
  const warnings = data?.checks.filter((c) => c.level === 'warning').length ?? 0;
  const summary = !data ? '' : errors > 0
    ? `${errors} ${errors === 1 ? 'Fehler muss' : 'Fehler müssen'} vor dem Start behoben werden${warnings ? `, ${warnings} ${warnings === 1 ? 'Hinweis' : 'Hinweise'}` : ''}.`
    : warnings > 0 ? `Startklar, ${warnings} ${warnings === 1 ? 'Hinweis' : 'Hinweise'}.` : 'Alles startklar.';

  return (
    <div className="overflow-hidden rounded-xl border border-gray-100 bg-white shadow-sm" data-testid="readiness-card">
      <div className="flex items-center justify-between gap-3 border-b border-gray-100 px-5 py-3">
        <div>
          <p className="flex items-center gap-2 text-sm font-semibold text-gray-900"><ClipboardCheck size={16} /> Startklar-Check</p>
          {data && <p className={`mt-0.5 text-xs ${errors ? 'text-red-700' : 'text-gray-500'}`} data-testid="readiness-summary">{summary}</p>}
        </div>
        <button onClick={() => void load()} className="inline-flex items-center gap-1.5 rounded-lg border border-gray-200 px-2.5 py-1.5 text-xs text-gray-700 hover:bg-gray-50" aria-label="Startklar-Check neu laden">
          <RefreshCw size={12} className={loading ? 'animate-spin' : ''} /> Prüfen
        </button>
      </div>
      {failed && <p className="px-5 py-4 text-sm text-red-700">Der Check konnte nicht geladen werden.</p>}
      {data && (
        <ul className="divide-y divide-gray-50">
          {data.checks.map((c) => {
            const l = LEVEL[c.level] ?? LEVEL.warning;
            const Icon = l.icon;
            return (
              <li key={c.key} className="flex items-start gap-3 px-5 py-3 text-sm" data-testid={`readiness-${c.key}`} data-level={c.level}>
                <Icon size={18} className={`mt-0.5 shrink-0 ${l.className}`} aria-label={l.label} />
                <div className="min-w-0">
                  <p className="font-medium text-gray-900">{c.label}</p>
                  <p className="text-gray-600">{c.detail}</p>
                  {c.key === 'crm' && (
                    <div className="mt-2">
                      <button
                        onClick={() => void testCrm()}
                        disabled={crmTesting}
                        className="inline-flex items-center gap-1.5 rounded-lg border border-gray-200 px-2.5 py-1.5 text-xs text-gray-700 hover:bg-gray-50 disabled:opacity-60"
                        data-testid="crm-test-button"
                      >
                        <PlugZap size={12} className={crmTesting ? 'animate-pulse' : ''} />
                        {crmTesting ? 'Teste Verbindung …' : 'CRM-Verbindung testen'}
                      </button>
                      {crmTest && (
                        <p
                          role="status"
                          className={`mt-1.5 flex items-start gap-1.5 text-xs ${crmTest.ok ? 'text-green-700' : 'text-red-700'}`}
                          data-testid="crm-test-result"
                          data-ok={crmTest.ok}
                        >
                          {crmTest.ok ? <CheckCircle2 size={14} className="mt-px shrink-0" /> : <XCircle size={14} className="mt-px shrink-0" />}
                          <span>{crmTest.message}</span>
                        </p>
                      )}
                    </div>
                  )}
                </div>
              </li>
            );
          })}
        </ul>
      )}
    </div>
  );
}
