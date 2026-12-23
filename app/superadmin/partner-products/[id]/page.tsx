'use client';

import { useCallback, useEffect, useRef, useState } from 'react';
import Link from 'next/link';
import { useParams, useRouter } from 'next/navigation';
import { ArrowLeft, Loader2, Upload, Trash2, Download, Info, ArrowRight, FileText } from 'lucide-react';
import { superAdminApi, PartnerProductDetail, PartnerProductInput } from '@/lib/api/superadmin';
import RichText from '@/components/partner/RichText';

const COLORS = ['#6355E4', '#1E2761', '#0F766E', '#B45309', '#BE185D', '#334155', '#7C3AED', '#0369A1'];

function size(bytes: number) {
  return bytes < 1024 * 1024 ? `${Math.max(1, Math.round(bytes / 1024))} KB` : `${(bytes / 1024 / 1024).toLocaleString('de-DE', { maximumFractionDigits: 1 })} MB`;
}

export default function PartnerProductEditPage() {
  const { id } = useParams<{ id: string }>();
  const router = useRouter();
  const [product, setProduct] = useState<PartnerProductDetail | null>(null);
  const [form, setForm] = useState<PartnerProductInput>({ name: '' });
  const [saving, setSaving] = useState(false);
  const [message, setMessage] = useState<{ ok: boolean; text: string } | null>(null);
  const [preview, setPreview] = useState<'briefing' | 'pricing' | null>(null);
  const [uploading, setUploading] = useState(false);
  const [docTitle, setDocTitle] = useState('');
  const fileRef = useRef<HTMLInputElement>(null);

  const load = useCallback(async () => {
    const p = await superAdminApi.getPartnerProduct(id);
    setProduct(p);
    setForm({
      name: p.name, tagline: p.tagline, tileColor: p.tileColor, briefing: p.briefing, pricing: p.pricing,
      commissionInfo: p.commissionInfo, websiteUrl: p.websiteUrl, isGentleBook: p.isGentleBook, isPublished: p.isPublished, sortOrder: p.sortOrder,
    });
  }, [id]);

  useEffect(() => { load().catch(() => setMessage({ ok: false, text: 'Produkt konnte nicht geladen werden.' })); }, [load]);

  const set = (patch: Partial<PartnerProductInput>) => { setForm(f => ({ ...f, ...patch })); setMessage(null); };

  async function save() {
    setSaving(true);
    setMessage(null);
    try {
      await superAdminApi.updatePartnerProduct(id, form);
      await load();
      setMessage({ ok: true, text: 'Gespeichert.' });
    } catch (e: any) {
      setMessage({ ok: false, text: e?.response?.data?.message ?? 'Speichern fehlgeschlagen.' });
    }
    setSaving(false);
  }

  async function remove() {
    if (!confirm('Produkt mit allen Unterlagen löschen? Partner sehen es danach nicht mehr.')) return;
    try {
      await superAdminApi.deletePartnerProduct(id);
      router.push('/superadmin/partner-products');
    } catch (e: any) {
      setMessage({ ok: false, text: e?.response?.data?.message ?? 'Löschen fehlgeschlagen.' });
    }
  }

  // Refresh only the document list, so unsaved text in the form stays.
  async function refreshDocuments() {
    const p = await superAdminApi.getPartnerProduct(id);
    setProduct(p);
  }

  async function upload(file: File) {
    setUploading(true);
    setMessage(null);
    try {
      await superAdminApi.uploadPartnerProductDocument(id, file, docTitle.trim() || undefined);
      setDocTitle('');
      await refreshDocuments();
    } catch (e: any) {
      setMessage({ ok: false, text: e?.response?.status === 413 ? 'Die Datei ist zu groß (max. 25 MB).' : e?.response?.data?.message ?? 'Hochladen fehlgeschlagen.' });
    }
    setUploading(false);
    if (fileRef.current) fileRef.current.value = '';
  }

  async function removeDoc(docId: string, title: string) {
    if (!confirm(`„${title}“ löschen?`)) return;
    await superAdminApi.deletePartnerProductDocument(id, docId);
    await refreshDocuments();
  }

  if (!product) return <div className="py-12 flex justify-center"><Loader2 className="animate-spin text-gray-400" /></div>;

  const input = 'mt-1 w-full rounded-lg border border-gray-200 px-3 py-2 text-sm';

  return (
    <div className="space-y-6 max-w-6xl">
      <Link href="/superadmin/partner-products" className="inline-flex items-center gap-1 text-sm text-gray-500 hover:text-gray-800"><ArrowLeft size={16} /> Alle Produkte</Link>

      <div className="grid grid-cols-1 lg:grid-cols-3 gap-6 items-start">
        <div className="lg:col-span-2 space-y-6">
          <section className="bg-white rounded-xl border border-gray-100 shadow-sm p-6 space-y-4">
            <h2 className="font-semibold text-gray-900">Kachel</h2>
            <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
              <label className="block text-sm"><span className="text-gray-700">Name</span>
                <input className={input} value={form.name} onChange={e => set({ name: e.target.value })} /></label>
              <label className="block text-sm"><span className="text-gray-700">Website (optional)</span>
                <input className={input} placeholder="https://…" value={form.websiteUrl ?? ''} onChange={e => set({ websiteUrl: e.target.value })} /></label>
            </div>
            <label className="block text-sm"><span className="text-gray-700">Untertitel auf der Kachel</span>
              <input className={input} maxLength={200} value={form.tagline ?? ''} onChange={e => set({ tagline: e.target.value })} /></label>
            <label className="block text-sm"><span className="text-gray-700">Provisionshinweis für den Partner</span>
              <input className={input} maxLength={300} placeholder="z. B. 20 % wiederkehrend, solange der Kunde zahlt" value={form.commissionInfo ?? ''} onChange={e => set({ commissionInfo: e.target.value })} /></label>
            <div className="text-sm">
              <span className="text-gray-700">Farbe</span>
              <div className="mt-1 flex items-center gap-2 flex-wrap">
                {COLORS.map(c => (
                  <button key={c} type="button" aria-label={`Farbe ${c}`} onClick={() => set({ tileColor: c })}
                    className={`w-8 h-8 rounded-full border-2 ${form.tileColor?.toLowerCase() === c.toLowerCase() ? 'border-gray-900' : 'border-white shadow'}`} style={{ backgroundColor: c }} />
                ))}
                <input className="w-28 rounded-lg border border-gray-200 px-2 py-1.5 text-sm font-mono" value={form.tileColor ?? ''} onChange={e => set({ tileColor: e.target.value })} />
              </div>
            </div>
          </section>

          {(['briefing', 'pricing'] as const).map(field => (
            <section key={field} className="bg-white rounded-xl border border-gray-100 shadow-sm p-6 space-y-3">
              <div className="flex items-center justify-between">
                <h2 className="font-semibold text-gray-900">{field === 'briefing' ? 'Briefing' : 'Preise'}</h2>
                <button type="button" onClick={() => setPreview(preview === field ? null : field)} className="text-sm text-[#6355E4] hover:underline">
                  {preview === field ? 'Bearbeiten' : 'Vorschau'}
                </button>
              </div>
              {preview === field ? (
                <div className="rounded-lg border border-gray-100 p-4 min-h-[120px]"><RichText text={form[field]} /></div>
              ) : (
                <textarea rows={field === 'briefing' ? 14 : 8} value={form[field] ?? ''} onChange={e => set({ [field]: e.target.value })}
                  className="w-full rounded-lg border border-gray-200 px-3 py-2 text-sm font-mono leading-relaxed"
                  placeholder={field === 'briefing'
                    ? '## Was ist das Produkt?\nKurze Beschreibung …\n\n## Für wen?\n- Friseure\n- Barbershops\n\n## Die drei wichtigsten Argumente\n- **Online-Buchung** rund um die Uhr\n- …'
                    : '## Pakete\n- **Starter**: 29 € im Monat\n- **Pro**: 59 € im Monat\n\nAlle Preise zzgl. … / ohne USt. (§ 19 UStG)'} />
              )}
              <p className="flex items-start gap-1.5 text-xs text-gray-500"><Info size={13} className="mt-0.5 shrink-0" />
                Leerzeile = neuer Absatz · „## “ = Überschrift · „- “ = Aufzählung · **fett**</p>
            </section>
          ))}
        </div>

        <div className="space-y-6">
          <section className="bg-white rounded-xl border border-gray-100 shadow-sm p-6 space-y-3">
            <h2 className="font-semibold text-gray-900">Vorschau</h2>
            <div className="relative overflow-hidden rounded-2xl p-5 min-h-[170px] flex flex-col justify-between text-white" style={{ backgroundColor: /^#[0-9a-f]{6}$/i.test(form.tileColor ?? '') ? form.tileColor! : '#6355E4' }}>
              <span aria-hidden className="absolute -right-10 -top-10 w-32 h-32 rounded-full bg-white/10" />
              <div className="relative">
                <p className="text-xl font-bold leading-tight">{form.name || 'Produktname'}</p>
                {form.tagline && <p className="mt-1 text-sm text-white/85">{form.tagline}</p>}
              </div>
              <div className="relative flex items-end justify-between text-xs text-white/85">
                <span>{form.commissionInfo}<br /><span className="inline-flex items-center gap-1"><FileText size={12} /> {product.documents.length} Unterlagen</span></span>
                <span className="w-8 h-8 rounded-full bg-white/20 flex items-center justify-center"><ArrowRight size={15} /></span>
              </div>
            </div>
          </section>

          <section className="bg-white rounded-xl border border-gray-100 shadow-sm p-6 space-y-3">
            <h2 className="font-semibold text-gray-900">Einstellungen</h2>
            <label className="flex items-start gap-2 text-sm text-gray-700">
              <input type="checkbox" className="mt-1" checked={!!form.isPublished} onChange={e => set({ isPublished: e.target.checked })} />
              <span>Veröffentlicht<span className="block text-xs text-gray-500">Nur veröffentlichte Produkte sehen freigeschaltete Partner.</span></span>
            </label>
            <label className="flex items-start gap-2 text-sm text-gray-700">
              <input type="checkbox" className="mt-1" checked={!!form.isGentleBook} onChange={e => set({ isGentleBook: e.target.checked })} />
              <span>GentleBook-Produkt<span className="block text-xs text-gray-500">Provision läuft automatisch aus den bezahlten GentleBook-Rechnungen. Nur ein Produkt kann das sein.</span></span>
            </label>
            <label className="block text-sm"><span className="text-gray-700">Reihenfolge</span>
              <input type="number" className={input} value={form.sortOrder ?? 0} onChange={e => set({ sortOrder: Number(e.target.value) })} /></label>
            <p className="text-xs text-gray-500">Freigeschaltet für {product.partnerIds.length} {product.partnerIds.length === 1 ? 'Partner' : 'Partner'} – das stellst du beim jeweiligen Vertriebspartner ein.</p>
            {message && <p className={`text-sm ${message.ok ? 'text-green-600' : 'text-red-600'}`}>{message.text}</p>}
            <div className="flex items-center justify-between gap-2 pt-1">
              <button onClick={remove} className="inline-flex items-center gap-1 text-sm text-red-600 hover:underline"><Trash2 size={14} /> Löschen</button>
              <button onClick={save} disabled={saving} className="inline-flex items-center gap-2 px-4 py-2 rounded-lg bg-[#6355E4] text-white text-sm font-medium disabled:opacity-60">
                {saving && <Loader2 size={14} className="animate-spin" />} Speichern
              </button>
            </div>
          </section>

          <section className="bg-white rounded-xl border border-gray-100 shadow-sm p-6 space-y-3">
            <h2 className="font-semibold text-gray-900">Unterlagen</h2>
            {product.documents.length === 0 ? <p className="text-sm text-gray-500">Noch keine Unterlagen.</p> : (
              <ul className="space-y-2">
                {product.documents.map(d => (
                  <li key={d.id} className="flex items-center gap-2 rounded-lg border border-gray-100 px-3 py-2">
                    <span className="min-w-0 flex-1">
                      <span className="block text-sm text-gray-900 truncate">{d.title}</span>
                      <span className="block text-xs text-gray-500 truncate">{d.fileName} · {size(d.sizeBytes)}</span>
                    </span>
                    <button aria-label={`${d.title} herunterladen`} onClick={() => superAdminApi.downloadPartnerProductDocument(id, d)} className="p-1.5 rounded hover:bg-gray-100 text-gray-500"><Download size={15} /></button>
                    <button aria-label={`${d.title} löschen`} onClick={() => removeDoc(d.id, d.title)} className="p-1.5 rounded hover:bg-red-50 text-red-500"><Trash2 size={15} /></button>
                  </li>
                ))}
              </ul>
            )}
            <div className="space-y-2 pt-2 border-t border-gray-100">
              <input className={input} placeholder="Titel (optional, sonst Dateiname)" value={docTitle} onChange={e => setDocTitle(e.target.value)} />
              <input ref={fileRef} type="file" className="hidden" accept=".pdf,.pptx,.ppt,.docx,.xlsx,.zip,.png,.jpg,.jpeg,.mp4,.txt,.md"
                onChange={e => { const f = e.target.files?.[0]; if (f) void upload(f); }} />
              <button onClick={() => fileRef.current?.click()} disabled={uploading}
                className="w-full inline-flex justify-center items-center gap-2 px-3 py-2 rounded-lg border border-dashed border-gray-300 text-sm text-gray-700 hover:bg-gray-50 disabled:opacity-60">
                {uploading ? <Loader2 size={15} className="animate-spin" /> : <Upload size={15} />} Datei hochladen (max. 25 MB)
              </button>
              <p className="text-xs text-gray-500">PDF, PowerPoint, Word, Excel, ZIP, PNG/JPG, MP4 oder Text.</p>
            </div>
          </section>
        </div>
      </div>
    </div>
  );
}
