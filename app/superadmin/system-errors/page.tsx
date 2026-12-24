'use client';

// SuperAdmin "Systemfehler": unhandled API errors since the API process last started
// (kept in memory by ApiErrorMonitor; every new error type is also e-mailed, throttled).
import { useCallback, useEffect, useState } from 'react';
import { Bug, RefreshCw, CheckCircle2 } from 'lucide-react';
import { superAdminApi, type SystemErrorsResponse } from '@/lib/api/superadmin';
import { AppleWalletStatusCard, GoogleWalletStatusCard } from '@/components/superadmin/AppleWalletStatusCard';
import { ReadinessCard } from '@/components/superadmin/ReadinessCard';

function formatDate(s: string) {
  return new Date(s).toLocaleString('de-DE', { day: '2-digit', month: '2-digit', year: 'numeric', hour: '2-digit', minute: '2-digit', second: '2-digit' });
}

export default function SystemErrorsPage() {
  const [data, setData] = useState<SystemErrorsResponse | null>(null);
  const [loading, setLoading] = useState(true);
  const [failed, setFailed] = useState(false);

  const load = useCallback(async () => {
    setLoading(true);
    try {
      setData(await superAdminApi.getSystemErrors());
      setFailed(false);
    } catch {
      setFailed(true);
    }
    setLoading(false);
  }, []);

  useEffect(() => { void load(); }, [load]);

  return (
    <div className="space-y-6">
      <div className="flex items-start justify-between gap-4">
        <div>
          <h1 className="flex items-center gap-2 text-2xl font-bold text-gray-900"><Bug size={22} /> Systemstatus</h1>
          <p className="mt-1 text-sm text-gray-500">
            Unbehandelte API-Fehler{data ? ` seit dem letzten Neustart der API (${formatDate(data.since)})` : ''}. Jede neue Fehlerart kommt zusätzlich per E-Mail (höchstens alle 30 Minuten pro Fehlerart).
          </p>
        </div>
        <button onClick={() => void load()} className="inline-flex items-center gap-1.5 rounded-lg border border-gray-200 bg-white px-3 py-2 text-sm text-gray-700 hover:bg-gray-50">
          <RefreshCw size={14} className={loading ? 'animate-spin' : ''} /> Aktualisieren
        </button>
      </div>

      <ReadinessCard />

      <AppleWalletStatusCard />
      <GoogleWalletStatusCard />

      {failed && <div className="rounded-xl border border-red-200 bg-red-50 p-4 text-sm text-red-700">Fehlerliste konnte nicht geladen werden.</div>}

      {data && data.recent.length === 0 && (
        <div className="flex items-center gap-3 rounded-xl border border-green-200 bg-green-50 p-5 text-sm text-green-800" data-testid="system-errors-empty">
          <CheckCircle2 size={18} /> Keine Fehler seit dem letzten Neustart.
        </div>
      )}

      {data && data.signatures.length > 0 && (
        <div className="overflow-hidden rounded-xl border border-gray-100 bg-white shadow-sm">
          <div className="border-b border-gray-100 px-5 py-3 text-sm font-semibold text-gray-900">Fehlerarten</div>
          <table className="w-full text-sm">
            <tbody className="divide-y divide-gray-50">
              {data.signatures.map((s) => (
                <tr key={s.signature}>
                  <td className="px-5 py-2.5 font-mono text-xs text-gray-800 break-all">{s.signature}</td>
                  <td className="px-5 py-2.5 text-right font-semibold text-red-600 tabular-nums">{s.count}×</td>
                  <td className="whitespace-nowrap px-5 py-2.5 text-right text-xs text-gray-500">{formatDate(s.lastOccurredAt)}</td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      )}

      {data && data.recent.length > 0 && (
        <div className="overflow-hidden rounded-xl border border-gray-100 bg-white shadow-sm">
          <div className="border-b border-gray-100 px-5 py-3 text-sm font-semibold text-gray-900">Letzte Fehler ({data.recent.length})</div>
          <div className="divide-y divide-gray-50">
            {data.recent.map((e) => (
              <div key={e.traceId + e.occurredAt} className="px-5 py-3">
                <div className="flex flex-wrap items-center gap-2 text-xs">
                  <span className="rounded bg-gray-100 px-1.5 py-0.5 font-mono font-semibold text-gray-700">{e.method}</span>
                  <span className="font-mono text-gray-800 break-all">{e.path}</span>
                  <span className="ml-auto whitespace-nowrap text-gray-500">{formatDate(e.occurredAt)}</span>
                </div>
                <p className="mt-1 text-sm text-red-700 break-words"><span className="font-semibold">{e.exceptionType}:</span> {e.message}</p>
                <p className="mt-0.5 text-[11px] text-gray-400">Trace-ID {e.traceId}{e.tenantId ? ` · Studio ${e.tenantId}` : ''}</p>
              </div>
            ))}
          </div>
        </div>
      )}
    </div>
  );
}
