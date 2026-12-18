'use client';

// Tattoo: Anfrage mit Referenzbildern statt Direktbuchung. The studio answers by email with a
// price range and a booking link. Lives under /booking/… so it also works on custom domains.

import { useEffect, useState } from 'react';
import { useParams } from 'next/navigation';
import Link from 'next/link';
import { Loader2, ImagePlus, X, CheckCircle, PenTool } from 'lucide-react';
import { bookingRequestsApi, type PublicRequestInfo } from '@/lib/api/bookingRequests';

export default function RequestPage() {
  const { slug } = useParams<{ slug: string }>();
  const [info, setInfo] = useState<PublicRequestInfo | null>(null);
  const [f, setF] = useState({ name: '', email: '', phone: '', description: '', placement: '', size: '', style: '', preferredEmployeeId: '' });
  const [files, setFiles] = useState<File[]>([]);
  const [age, setAge] = useState(false);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [sent, setSent] = useState(false);

  useEffect(() => { bookingRequestsApi.publicInfo(slug).then(setInfo).catch(() => setInfo({ enabled: false })); }, [slug]);

  const set = (k: keyof typeof f) => (e: React.ChangeEvent<HTMLInputElement | HTMLTextAreaElement | HTMLSelectElement>) => setF((x) => ({ ...x, [k]: e.target.value }));
  const maxFiles = info?.maxFiles ?? 5;
  const maxMb = info?.maxMb ?? 8;

  function addFiles(list: FileList | null) {
    if (!list) return;
    const next = [...files, ...Array.from(list)].slice(0, maxFiles);
    const tooBig = next.find((x) => x.size > maxMb * 1024 * 1024);
    if (tooBig) { setError(`„${tooBig.name}“ ist größer als ${maxMb} MB.`); return; }
    setError(null);
    setFiles(next);
  }

  async function send() {
    setBusy(true);
    setError(null);
    try {
      const form = new FormData();
      Object.entries(f).forEach(([k, v]) => { if (v) form.append(k, v); });
      form.append('ageConfirmed', String(age));
      files.forEach((x) => form.append('images', x));
      await bookingRequestsApi.send(slug, form);
      setSent(true);
    } catch (err: any) {
      setError(err?.response?.data?.message ?? 'Das hat leider nicht geklappt.');
    } finally {
      setBusy(false);
    }
  }

  const input = 'w-full border border-gray-200 rounded-xl px-4 py-2.5 text-sm';

  return (
    <div className="min-h-screen bg-[#F6F5FA] py-8 px-4">
      <div className="max-w-xl mx-auto bg-white rounded-2xl shadow-sm p-6 space-y-4">
        {!info ? <Loader2 className="animate-spin text-gray-400 mx-auto" /> : !info.enabled ? (
          <p className="text-gray-600 text-center">Dieses Studio nimmt gerade keine Anfragen an. <Link href={`/booking/${slug}`} className="underline">Zur Buchungsseite</Link></p>
        ) : sent ? (
          <div className="text-center space-y-2 py-6">
            <CheckCircle className="mx-auto text-emerald-600" size={44} />
            <p className="text-lg font-semibold">Danke für deine Anfrage!</p>
            <p className="text-gray-600 text-sm">{info.studioName} meldet sich per E-Mail mit einem Preisrahmen und Terminvorschlägen.</p>
          </div>
        ) : (
          <>
            <div>
              <h1 className="text-xl font-bold text-[#14162B] flex items-center gap-2"><PenTool size={20} /> Anfrage an {info.studioName}</h1>
              <p className="text-sm text-gray-500 mt-1">Beschreib deine Idee – das Studio meldet sich mit Preisrahmen und Terminvorschlägen.</p>
            </div>
            <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
              <input value={f.name} onChange={set('name')} maxLength={200} placeholder="Name *" className={input} />
              <input value={f.email} onChange={set('email')} type="email" maxLength={255} placeholder="E-Mail *" className={input} />
              <input value={f.phone} onChange={set('phone')} maxLength={50} placeholder="Telefon (optional)" className={input} />
              <input value={f.placement} onChange={set('placement')} maxLength={200} placeholder="Körperstelle, z. B. Unterarm" className={input} />
              <input value={f.size} onChange={set('size')} maxLength={100} placeholder="Größe, z. B. 10 × 6 cm" className={input} />
              <input value={f.style} onChange={set('style')} maxLength={100} placeholder="Stil, z. B. Fineline, Farbe" className={input} />
            </div>
            {info.artists && info.artists.length > 1 && (
              <select value={f.preferredEmployeeId} onChange={set('preferredEmployeeId')} className={`${input} bg-white`}>
                <option value="">Wunsch-Artist (optional)</option>
                {info.artists.map((a) => <option key={a.id} value={a.id}>{a.name}</option>)}
              </select>
            )}
            <textarea value={f.description} onChange={set('description')} rows={5} maxLength={4000} placeholder="Deine Idee *" className={input} />
            <div>
              <div className="flex flex-wrap gap-2">
                {files.map((x, i) => (
                  <span key={i} className="inline-flex items-center gap-1 text-xs bg-gray-100 rounded-lg px-2 py-1">
                    {x.name.slice(0, 24)}
                    <button type="button" onClick={() => setFiles(files.filter((_, j) => j !== i))} aria-label="Entfernen"><X size={12} /></button>
                  </span>
                ))}
              </div>
              {files.length < maxFiles && (
                <label className="mt-2 inline-flex items-center gap-1.5 text-sm font-semibold text-[#6355E4] cursor-pointer">
                  <ImagePlus size={16} /> Referenzbilder hinzufügen ({files.length}/{maxFiles}, max. {maxMb} MB)
                  <input type="file" accept="image/jpeg,image/png,image/webp" multiple className="hidden" onChange={(e) => addFiles(e.target.files)} />
                </label>
              )}
            </div>
            <label className="flex items-start gap-2 text-sm text-gray-700">
              <input type="checkbox" checked={age} onChange={(e) => setAge(e.target.checked)} className="mt-1" />
              Ich bin mindestens 18 Jahre alt. *
            </label>
            <p className="text-[11px] text-gray-400">Deine Bilder sieht nur das Studio. Abgeschlossene Anfragen werden nach spätestens 6 Monaten gelöscht.</p>
            {error && <p className="text-sm text-red-600">{error}</p>}
            <button type="button" onClick={send} disabled={busy || !f.name.trim() || !f.email.trim() || !f.description.trim() || !age}
              className="w-full py-3 rounded-xl font-semibold text-white bg-[#6355E4] disabled:opacity-40">
              {busy ? <Loader2 className="mx-auto animate-spin" size={18} /> : 'Anfrage senden'}
            </button>
          </>
        )}
      </div>
    </div>
  );
}
