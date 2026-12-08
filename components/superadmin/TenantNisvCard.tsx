// components/superadmin/TenantNisvCard.tsx
// SuperAdmin switch for a tenant's NiSV module (same switch the studio owner has under /admin/nisv).
'use client';

import { useEffect, useState } from 'react';
import { superAdminApi, type TenantNisvStatus } from '@/lib/api/superadmin';

export function TenantNisvCard({ tenantId }: { tenantId: string }) {
  const [status, setStatus] = useState<TenantNisvStatus | null>(null);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);

  useEffect(() => {
    superAdminApi.getTenantNisv(tenantId).then(setStatus).catch(() => setError('NiSV-Status konnte nicht geladen werden.'));
  }, [tenantId]);

  async function toggle() {
    if (!status) return;
    setBusy(true);
    setError(null);
    try {
      setStatus(await superAdminApi.setTenantNisv(tenantId, !status.switchedOn));
    } catch (err: any) {
      setError(err?.response?.data?.message ?? 'Das hat nicht geklappt.');
    } finally {
      setBusy(false);
    }
  }

  return (
    <div className="bg-white rounded-xl border border-gray-100 shadow-sm p-6 space-y-3">
      <div className="flex items-start justify-between gap-4">
        <div>
          <h2 className="font-semibold text-gray-900">NiSV-Dokumentation</h2>
          <p className="text-sm text-gray-500 mt-1">
            Fachkunde, Gerätebuch, Beratungs- und Behandlungsprotokolle für Laser/IPL, HF, Ultraschall und EMS.
            Nur Branche Beauty, ab Tarif Professional.
          </p>
        </div>
        {status && (status.available || status.switchedOn) && (
          <button
            type="button"
            onClick={toggle}
            disabled={busy}
            className={`shrink-0 px-4 py-2 rounded-lg text-sm font-semibold disabled:opacity-50 ${
              status.switchedOn ? 'border border-gray-200 text-gray-700 hover:bg-gray-50' : 'bg-indigo-600 text-white hover:bg-indigo-700'
            }`}
          >
            {busy ? '…' : status.switchedOn ? 'Ausschalten' : 'Einschalten'}
          </button>
        )}
      </div>
      {status && (
        <p className="text-sm">
          {status.enabled ? (
            <span className="text-emerald-700">
              Aktiv{status.enabledAt ? ` seit ${new Date(status.enabledAt).toLocaleDateString('de-DE')}` : ''}
            </span>
          ) : status.switchedOn ? (
            <span className="text-amber-700">Eingeschaltet, aber nicht verfügbar: {status.unavailableReason}</span>
          ) : status.available ? (
            <span className="text-gray-500">Aus</span>
          ) : (
            <span className="text-gray-500">Nicht verfügbar: {status.unavailableReason}</span>
          )}
        </p>
      )}
      {error && <p className="text-sm text-red-600">{error}</p>}
    </div>
  );
}
