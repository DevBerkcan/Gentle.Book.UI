'use client';

// Printable A5 flyer with the partner's personal referral QR code. Name, e-mail and phone are
// only used for this printout and never stored. "Drucken" prints just the flyer (or saves a PDF).
import { useEffect, useState } from 'react';
import Link from 'next/link';
import QRCodeSVG from 'react-qr-code';
import { ArrowLeft, Check, Loader2, Printer } from 'lucide-react';
import { partnerApi, PartnerMe } from '@/lib/api/partner';

const VIOLET = '#6355E4';
const TEAL = '#17A398';
const INK = '#14162B';

const BENEFITS = [
  'Kund:innen buchen rund um die Uhr auf deiner eigenen Buchungsseite – mit deinem Logo und deinen Farben',
  'Erinnerung per E-Mail am Tag vor dem Termin',
  'Fester Monatspreis, keine Provision pro Buchung',
  'Branchenfunktionen wie Walk-in-Liste, Tattoo-Anfragen oder Preise nach Haarlänge',
];

const PLANS = [
  { name: 'Starter', price: '29 €', note: '2 Mitarbeiter-Konten' },
  { name: 'Pro', price: '59 €', note: '10 Mitarbeiter-Konten' },
  { name: 'Agency', price: '99 €', note: 'alles unbegrenzt' },
];

function Mark({ size }: { size: number }) {
  return (
    <svg width={size} height={size} viewBox="0 0 48 48" fill="none" aria-hidden>
      <circle cx="24" cy="19" r="11.5" stroke={VIOLET} strokeWidth="5" />
      <path d="M35.5 19 V29.5 a11.5 11.5 0 0 1 -19 8.6" stroke={VIOLET} strokeWidth="5" strokeLinecap="round" />
      <circle cx="34.6" cy="10.4" r="3.1" fill={TEAL} />
    </svg>
  );
}

function Flyer({ url, name, email, phone }: { url: string; name: string; email: string; phone: string }) {
  const display = url.replace(/^https?:\/\//, '');
  return (
    <div id="partner-flyer" style={{ width: '148mm', height: '210mm', color: INK, fontFamily: 'inherit' }}
      className="bg-white relative overflow-hidden flex flex-col">
      <div aria-hidden className="absolute rounded-full" style={{ width: '120mm', height: '120mm', right: '-50mm', top: '-55mm', background: `${VIOLET}14` }} />
      <div aria-hidden className="absolute rounded-full" style={{ width: '60mm', height: '60mm', left: '-28mm', bottom: '38mm', background: `${TEAL}12` }} />

      <div className="relative flex flex-col h-full" style={{ padding: '11mm 11mm 8mm' }}>
        <div className="flex items-center" style={{ gap: '2mm' }}>
          <Mark size={30} />
          <span style={{ fontSize: '17pt', fontWeight: 700, letterSpacing: '-0.02em' }}>gentlebook</span>
        </div>

        <h1 style={{ fontSize: '22pt', fontWeight: 800, lineHeight: 1.12, marginTop: '9mm', letterSpacing: '-0.02em' }}>
          Online-Buchung für dein Studio – <span style={{ color: VIOLET }}>mit deiner Marke.</span>
        </h1>
        <p style={{ fontSize: '10.5pt', marginTop: '3mm', color: '#4B5065' }}>
          Für Friseur-, Barber-, Beauty- und Tattoo-Studios
        </p>

        <ul style={{ marginTop: '7mm', display: 'grid', gap: '3mm' }}>
          {BENEFITS.map(b => (
            <li key={b} className="flex items-start" style={{ gap: '2.5mm', fontSize: '10pt', lineHeight: 1.35 }}>
              <span className="shrink-0 rounded-full flex items-center justify-center"
                style={{ width: '5mm', height: '5mm', background: TEAL, marginTop: '0.3mm' }}>
                <Check size={11} color="#fff" strokeWidth={3} />
              </span>
              {b}
            </li>
          ))}
        </ul>

        <div className="grid grid-cols-3" style={{ gap: '2.5mm', marginTop: '7mm' }}>
          {PLANS.map(p => (
            <div key={p.name} className="rounded-xl" style={{ border: '0.3mm solid #E4E5EE', padding: '2.5mm 3mm', background: '#fff' }}>
              <div style={{ fontSize: '8.5pt', fontWeight: 700, color: VIOLET }}>{p.name}</div>
              <div style={{ fontSize: '14pt', fontWeight: 800 }}>{p.price}<span style={{ fontSize: '7.5pt', fontWeight: 500, color: '#6B7080' }}> / Monat</span></div>
              <div style={{ fontSize: '7.5pt', color: '#6B7080' }}>{p.note}</div>
            </div>
          ))}
        </div>
        <p style={{ fontSize: '7pt', color: '#6B7080', marginTop: '1.5mm' }}>
          Jährlich rund 20 % günstiger. Endpreise gemäß § 19 UStG, keine Umsatzsteuer ausgewiesen.
        </p>

        <div className="flex items-center rounded-2xl" style={{ marginTop: 'auto', gap: '5mm', padding: '4.5mm', background: VIOLET, color: '#fff' }}>
          <div className="shrink-0 bg-white rounded-lg" style={{ padding: '2mm' }}>
            <QRCodeSVG value={url} size={104} fgColor={INK} bgColor="#ffffff" level="M" />
          </div>
          <div className="min-w-0">
            <div style={{ fontSize: '15pt', fontWeight: 800, lineHeight: 1.15 }}>14 Tage kostenlos testen</div>
            <div style={{ fontSize: '9pt', marginTop: '1.5mm', opacity: 0.9 }}>Keine Kreditkarte, kein automatisches Abo.</div>
            <div style={{ fontSize: '9pt', marginTop: '2.5mm', fontWeight: 600 }}>QR-Code scannen oder öffnen:</div>
            <div style={{ fontSize: '8pt', marginTop: '0.5mm', wordBreak: 'break-all', opacity: 0.95 }}>{display}</div>
          </div>
        </div>

        {(name || email || phone) && (
          <div style={{ marginTop: '4mm', fontSize: '9pt', lineHeight: 1.4 }}>
            <div>
              <span style={{ color: '#6B7080' }}>Dein persönlicher Kontakt: </span>
              <span style={{ fontWeight: 700 }}>{name}</span>
            </div>
            {(phone || email) && <div>{[phone, email].filter(Boolean).join(' · ')}</div>}
          </div>
        )}
        <div style={{ marginTop: '2.5mm', fontSize: '7pt', color: '#8A8FA0' }}>
          GentleBook · Gentle Group Studios, Wuppertal · www.gentlebook.de
        </div>
      </div>
    </div>
  );
}

export default function PartnerFlyerPage() {
  const [me, setMe] = useState<PartnerMe | null>(null);
  const [failed, setFailed] = useState(false);
  const [name, setName] = useState('');
  const [email, setEmail] = useState('');
  const [phone, setPhone] = useState('');

  useEffect(() => {
    partnerApi.me().then(m => { setMe(m); setName(m.name); setEmail(m.email ?? ''); }).catch(() => setFailed(true));
  }, []);

  if (failed) return <p className="text-gray-600">Der Flyer konnte nicht geladen werden. Bitte versuch es später erneut.</p>;
  if (!me) return <div className="py-16 flex justify-center"><Loader2 className="animate-spin text-gray-400" /></div>;
  if (!me.referralUrl) return <p className="text-gray-600">Für dich ist noch kein Empfehlungslink hinterlegt. Bitte wende dich an Berk-Can.</p>;

  const input = 'w-full rounded-lg border border-gray-200 px-3 py-2 text-sm';
  return (
    <div className="space-y-6">
      {/* Print only the flyer, on one A5 page. */}
      <style>{`
        @page { size: A5 portrait; margin: 0; }
        @media print {
          body * { visibility: hidden !important; }
          #partner-flyer, #partner-flyer * { visibility: visible !important; }
          #partner-flyer { position: fixed; left: 0; top: 0; transform: none !important; }
          html, body { background: #fff !important; -webkit-print-color-adjust: exact; print-color-adjust: exact; }
        }
      `}</style>

      <Link href="/partner" className="inline-flex items-center gap-1.5 text-sm text-gray-500 hover:text-gray-800">
        <ArrowLeft size={15} /> Zurück
      </Link>

      <div className="grid grid-cols-1 lg:grid-cols-[320px_1fr] gap-8 items-start">
        <section className="bg-white rounded-2xl border border-gray-100 shadow-sm p-6 space-y-4">
          <div>
            <h1 className="text-xl font-bold text-gray-900">Dein Flyer</h1>
            <p className="text-sm text-gray-500 mt-1">
              A5 mit deinem persönlichen QR-Code. Studios, die darüber den Test starten, werden dir automatisch zugeordnet.
            </p>
          </div>
          <label className="block text-sm">
            <span className="text-gray-700">Name</span>
            <input className={input} value={name} onChange={e => setName(e.target.value)} maxLength={60} />
          </label>
          <label className="block text-sm">
            <span className="text-gray-700">Telefon (optional)</span>
            <input className={input} value={phone} onChange={e => setPhone(e.target.value)} maxLength={30} inputMode="tel" placeholder="z. B. 0170 1234567" />
          </label>
          <label className="block text-sm">
            <span className="text-gray-700">E-Mail (optional)</span>
            <input className={input} value={email} onChange={e => setEmail(e.target.value)} maxLength={80} inputMode="email" />
          </label>
          <p className="text-xs text-gray-500">Die Angaben stehen nur auf dem Flyer und werden nicht gespeichert.</p>
          <button type="button" onClick={() => window.print()}
            className="w-full inline-flex items-center justify-center gap-2 rounded-lg bg-[#6355E4] px-4 py-2.5 text-sm font-medium text-white hover:bg-[#5446d4]">
            <Printer size={16} /> Drucken oder als PDF speichern
          </button>
          <p className="text-xs text-gray-500">
            Im Druckdialog „A5“ und „Hintergrundgrafiken“ wählen. Für A4 einfach „An Seite anpassen“ nutzen.
          </p>
        </section>

        <div className="overflow-x-auto">
          <div className="inline-block shadow-xl rounded-sm ring-1 ring-gray-200">
            <Flyer url={me.referralUrl} name={name.trim()} email={email.trim()} phone={phone.trim()} />
          </div>
        </div>
      </div>
    </div>
  );
}
