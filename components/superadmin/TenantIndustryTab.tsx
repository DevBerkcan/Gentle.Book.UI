// components/superadmin/TenantIndustryTab.tsx
// SuperAdmin tenant detail → "Branche": change the studio's industry and see / switch the
// industry extras ("Branchenfunktionen", API Configuration/IndustryFeatures.cs).
'use client';

import { useCallback, useEffect, useState } from 'react';
import { Loader2, CheckCircle2, AlertTriangle } from 'lucide-react';
import { superAdminApi, type TenantIndustryFeatures, type IndustryFeatureInfo } from '@/lib/api/superadmin';
import { INDUSTRIES, industryLabel } from '@/lib/industries';
import { useConfirm } from '@/components/ConfirmDialog';

const apiError = (err: any) => err?.response?.data?.message ?? 'Das hat nicht geklappt.';

export function TenantIndustryTab({ tenantId, onIndustryChanged }: { tenantId: string; onIndustryChanged: (industry: string) => void }) {
  const { confirm, dialog } = useConfirm();
  const [data, setData] = useState<TenantIndustryFeatures | null>(null);
  const [selected, setSelected] = useState('');
  const [saving, setSaving] = useState(false);
  const [busyKey, setBusyKey] = useState<string | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [message, setMessage] = useState<string | null>(null);

  const load = useCallback(async () => {
    try {
      const d = await superAdminApi.getIndustryFeatures(tenantId);
      setData(d);
      setSelected(d.industry);
    } catch (err) {
      setError(apiError(err));
    }
  }, [tenantId]);

  useEffect(() => { void load(); }, [load]);

  if (!data) {
    return error
      ? <p className="text-sm text-red-600">{error}</p>
      : <div className="flex items-center gap-2 text-sm text-gray-400"><Loader2 size={14} className="animate-spin" /> Wird geladen …</div>;
  }

  // What changes if the industry is switched to `selected`.
  const lost = data.features.filter((f) => f.appliesToIndustry && !f.industries.includes(selected));
  const gained = data.features.filter((f) => !f.appliesToIndustry && f.industries.includes(selected));

  async function saveIndustry() {
    if (!data || selected === data.industry) return;
    const lines = [
      `Branche von „${industryLabel(data.industry)}“ auf „${industryLabel(selected)}“ ändern?`,
      lost.length ? `Nicht mehr verfügbar: ${lost.map((f) => f.label).join(', ')}. Vorhandene Daten bleiben gespeichert und sind wieder da, wenn die Branche zurückgestellt wird.` : '',
      gained.length ? `Neu verfügbar: ${gained.map((f) => f.label).join(', ')}.` : '',
      'Auch Vorlagen (z. B. Anamnesebögen) und KI-Texte richten sich nach der Branche.',
    ].filter(Boolean).join('\n\n');
    if (!(await confirm({ title: 'Branche ändern', message: lines, confirmLabel: 'Branche ändern', variant: lost.length ? 'warning' : 'info' }))) return;

    setSaving(true);
    setError(null);
    setMessage(null);
    try {
      await superAdminApi.updateTenant(tenantId, { industryType: selected });
      onIndustryChanged(selected);
      await load();
      setMessage('Branche gespeichert.');
    } catch (err) {
      setError(apiError(err));
    } finally {
      setSaving(false);
    }
  }

  async function toggle(f: IndustryFeatureInfo) {
    setBusyKey(f.key);
    setError(null);
    setMessage(null);
    try {
      setData(await superAdminApi.setIndustryFeature(tenantId, f.key, !f.switchedOn));
    } catch (err) {
      setError(apiError(err));
    } finally {
      setBusyKey(null);
    }
  }

  const ownFeatures = data.features.filter((f) => f.appliesToIndustry);
  const otherFeatures = data.features.filter((f) => !f.appliesToIndustry);

  return (
    <div className="space-y-4">
      {dialog}

      <div className="bg-white rounded-xl border border-gray-100 shadow-sm p-6 space-y-4">
        <div>
          <h2 className="font-semibold text-gray-900">Branche</h2>
          <p className="text-sm text-gray-400 mt-1">Die Branche bestimmt, welche Branchenfunktionen das Studio sieht, sowie Vorlagen und KI-Texte.</p>
        </div>
        <div className="grid grid-cols-2 sm:grid-cols-4 gap-2">
          {INDUSTRIES.map(({ value, label, emoji }) => (
            <button key={value} type="button" onClick={() => setSelected(value)}
              className={`flex items-center gap-2 px-3 py-2.5 rounded-lg border text-sm text-left transition-colors ${
                selected === value ? 'border-[#6355E4] bg-[#EEEBFC] ring-1 ring-[#6355E4]' : 'border-gray-200 hover:border-gray-300'}`}>
              <span>{emoji}</span><span className="font-medium text-gray-800">{label}</span>
            </button>
          ))}
        </div>
        {selected !== data.industry && (
          <div className="text-xs space-y-1">
            {lost.length > 0 && (
              <p className="text-amber-700 flex items-start gap-1.5"><AlertTriangle size={13} className="shrink-0 mt-0.5" />
                Nicht mehr verfügbar: {lost.map((f) => f.label).join(', ')} (Daten bleiben gespeichert)</p>
            )}
            {gained.length > 0 && <p className="text-emerald-700">Neu verfügbar: {gained.map((f) => f.label).join(', ')}</p>}
          </div>
        )}
        <div className="flex items-center gap-3">
          <button type="button" onClick={saveIndustry} disabled={saving || selected === data.industry}
            className="px-4 py-2 rounded-lg text-sm font-semibold bg-indigo-600 text-white hover:bg-indigo-700 disabled:opacity-40">
            {saving ? <Loader2 size={14} className="animate-spin" /> : 'Branche speichern'}
          </button>
          {message && <span className="text-sm text-emerald-700">{message}</span>}
        </div>
      </div>

      <div className="bg-white rounded-xl border border-gray-100 shadow-sm p-6 space-y-4">
        <div>
          <h2 className="font-semibold text-gray-900">Branchenfunktionen · {industryLabel(data.industry)}</h2>
          <p className="text-sm text-gray-400 mt-1">Extras, die es nur für diese Branche gibt. Tarif aktuell: {data.plan}.</p>
        </div>
        {error && <p className="text-sm text-red-600">{error}</p>}
        {ownFeatures.length === 0 ? (
          <p className="text-sm text-gray-400">Für diese Branche gibt es noch keine eigenen Funktionen.</p>
        ) : (
          <ul className="divide-y divide-gray-100">
            {ownFeatures.map((f) => (
              <li key={f.key} className="py-3 flex flex-col sm:flex-row sm:items-center gap-3">
                <div className="flex-1">
                  <p className="text-sm font-semibold text-gray-900 flex items-center gap-2">
                    {f.label}
                    {f.active
                      ? <span className="text-[11px] font-semibold px-2 py-0.5 rounded-full bg-emerald-50 text-emerald-700 inline-flex items-center gap-1"><CheckCircle2 size={11} /> aktiv</span>
                      : <span className="text-[11px] font-semibold px-2 py-0.5 rounded-full bg-gray-100 text-gray-600">nicht aktiv</span>}
                  </p>
                  <p className="text-xs text-gray-500 mt-0.5">{f.description}</p>
                  <p className="text-xs mt-0.5">
                    <span className="text-gray-400">Tarife: {f.planLabel}</span>
                    {!f.planAllowed && <span className="text-amber-700"> · im aktuellen Tarif nicht enthalten</span>}
                    {!f.hasSwitch && f.planAllowed && <span className="text-gray-400"> · automatisch verfügbar</span>}
                  </p>
                </div>
                {f.hasSwitch && (
                  <button type="button" onClick={() => toggle(f)} disabled={busyKey === f.key || (!f.switchedOn && !f.planAllowed)}
                    role="switch" aria-checked={!!f.switchedOn}
                    className={`relative shrink-0 w-12 h-7 rounded-full transition-colors disabled:opacity-40 ${f.switchedOn ? 'bg-emerald-500' : 'bg-gray-300'}`}>
                    <span className={`absolute top-1 left-1 w-5 h-5 rounded-full bg-white shadow transition-transform ${f.switchedOn ? 'translate-x-5' : ''}`} />
                  </button>
                )}
              </li>
            ))}
          </ul>
        )}
        {otherFeatures.length > 0 && (
          <div className="pt-3 border-t border-gray-100">
            <p className="text-xs font-semibold text-gray-500 mb-1">Funktionen anderer Branchen</p>
            <ul className="space-y-0.5">
              {otherFeatures.map((f) => (
                <li key={f.key} className="text-xs text-gray-400">
                  {f.label} – nur {f.industries.map(industryLabel).join(', ')}
                  {f.switchedOn ? ' (Schalter noch an, Daten bleiben erhalten)' : ''}
                </li>
              ))}
            </ul>
          </div>
        )}
      </div>
    </div>
  );
}
