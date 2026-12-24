'use client';

// Follow-up templates for the GentleBook trial (day 7 and day 11–12). The partner fills in a few
// details once; every template is filled in live and can be copied or opened in WhatsApp or the
// mail app. Nothing entered here is stored.
import { useEffect, useMemo, useState } from 'react';
import { Check, Copy, Mail, MessageCircle } from 'lucide-react';
import { partnerApi } from '@/lib/api/partner';

type Plan = 'Starter' | 'Pro' | 'Agency';
const PLANS: Record<Plan, { month: string; year: string; reason: string }> = {
  Starter: { month: '29', year: '278', reason: '2 Mitarbeiter-Konten, 15 Leistungen und 200 Buchungen im Monat' },
  Pro: { month: '59', year: '566', reason: '10 Mitarbeiter-Konten, unbegrenzte Buchungen und Statistiken für dein Team' },
  Agency: { month: '99', year: '950', reason: 'alles unbegrenzt, dazu Stempelpass, Gutscheine, Bewertungen und eigene Domain' },
};

type Vars = { vorname: string; studio: string; ende: string; plan: Plan; name: string; phone: string };
type Template = { label: string; kind: 'whatsapp' | 'email'; subject?: string; text: string };
type Section = { title: string; when: string; templates: Template[]; notes: { title: string; items: string[] }; extra: Template[]; tips: string[] };

function build(v: Vars): Section[] {
  const f = (val: string, ph: string) => val.trim() || `[${ph}]`;
  const vorname = f(v.vorname, 'Vorname'), studio = f(v.studio, 'Studio'), name = f(v.name, 'Dein Name');
  const phone = f(v.phone, 'Telefon');
  const ende = v.ende ? new Date(v.ende + 'T12:00:00').toLocaleDateString('de-DE', { day: '2-digit', month: '2-digit', year: 'numeric' }) : '[Datum Testende]';
  const p = PLANS[v.plan];
  const sig = `Viele Grüße\n${name}\n${phone}`;
  return [
    {
      title: 'Tag 7: Zwischenstand',
      when: 'Läuft alles? Gibt es erste Online-Buchungen? Wo hakt es?',
      templates: [
        { label: 'WhatsApp', kind: 'whatsapp', text: `Hi ${vorname}, hier ist ${name} von GentleBook 👋 Eine Woche Test ist rum: Wie läuft's bei ${studio}? Sind schon erste Online-Buchungen reingekommen? Wenn irgendwo etwas hakt oder du eine Frage hast, schreib mir einfach. Gerne auch kurz telefonieren.` },
        {
          label: 'E-Mail', kind: 'email', subject: `Eine Woche GentleBook: wie läuft's bei ${studio}?`,
          text: `Hallo ${vorname},\n\ndu testest GentleBook jetzt seit einer Woche. Ich wollte kurz nachfragen, wie es bei ${studio} läuft:\n\n- Sind schon erste Online-Buchungen eingegangen?\n- Ist dein Buchungslink schon in der Instagram-Bio, im Google-Profil oder auf deiner Website?\n- Gibt es etwas, das noch nicht so funktioniert, wie du es dir vorstellst?\n\nWenn du magst, gehen wir die offenen Punkte in 15 Minuten gemeinsam durch, am Telefon oder per Video. Antworte einfach mit einem Zeitpunkt, der dir passt.\n\n${sig}`,
        },
      ],
      notes: {
        title: 'Gesprächsnotizen für den Anruf',
        items: [
          'Fragen: Wie viele Buchungen kamen online rein? Was sagen die Kundinnen und Kunden dazu?',
          'Einrichtung prüfen: Leistungen, Team, Öffnungszeiten, Logo und Farben gepflegt? Die Checkliste im Dashboard hilft.',
          'Buchungslink sichtbar? Instagram-Bio, Google-Profil, Website, QR-Code an der Theke.',
          'Hürden lösen: Was kannst du direkt erklären? Was gibst du an den Support weiter (Berk-Can)?',
          'Ausblick: Sag, dass du dich um Tag 11 noch einmal meldest, um gemeinsam das passende Paket zu finden.',
        ],
      },
      extra: [
        { label: 'Wenn der Test noch gar nicht richtig läuft', kind: 'whatsapp', text: `Hi ${vorname}, ich hab gesehen, dass bei ${studio} noch nicht alles eingerichtet ist. Völlig normal, im Alltag fehlt oft die Zeit 🙂 Sollen wir das zusammen machen? In 20–30 Minuten stehen Leistungen, Team und Öffnungszeiten, und dein Buchungslink ist startklar. Wann passt es dir diese Woche?` },
      ],
      tips: [],
    },
    {
      title: 'Tag 11 oder 12: Rückblick und Paketwahl',
      when: 'Rückblick und Paketentscheidung, damit es nach Tag 14 ohne Unterbrechung weitergeht.',
      templates: [
        { label: 'WhatsApp', kind: 'whatsapp', text: `Hi ${vorname}, hier ist ${name} 👋 Dein GentleBook-Test bei ${studio} läuft noch bis ${ende}. Wie fällt dein Fazit aus? Wenn du weitermachen möchtest, passt nach deinem Team und deinen Wünschen wohl ${v.plan} für ${p.month} € im Monat. Gebucht ist es im Adminbereich unter „Abonnement“, oder ich helfe dir kurz dabei. Und wenn GentleBook nicht das Richtige ist, sag's mir gerne ehrlich, auch das hilft mir.` },
        {
          label: 'E-Mail', kind: 'email', subject: `Dein GentleBook-Test endet am ${ende}`,
          text: `Hallo ${vorname},\n\ndein Test bei ${studio} läuft noch bis zum ${ende}. Zeit für einen kurzen Rückblick: Was hat dir gefallen, was fehlt dir noch?\n\nWenn du weitermachen möchtest, passt aus meiner Sicht dieses Paket:\n\n- ${v.plan}: ${p.month} € im Monat, ${p.reason}\n- Bei jährlicher Zahlung sind es ${p.year} € im Jahr, das ist rund 20 % günstiger.\n\nDu buchst es im GentleBook-Adminbereich unter „Abonnement“. Gern machen wir das auch zusammen am Telefon. Deine Einrichtung, deine Leistungen und deine Termine bleiben dabei einfach bestehen.\n\nGut zu wissen:\n- Ohne gebuchtes Paket wird der Adminbereich nach dem Test gesperrt.\n- Deine Daten bleiben danach noch 30 Tage gespeichert, anschließend werden sie gelöscht.\n- Der Test verlängert sich nicht automatisch in ein kostenpflichtiges Abo.\n\nHast du noch Fragen? Ich bin gerne für dich da.\n\n${sig}`,
        },
      ],
      notes: {
        title: 'Gesprächsnotizen für den Anruf',
        items: [
          'Fazit erfragen: Was hat sich durch die Online-Buchung verändert? Weniger Anrufe? Buchungen außerhalb der Öffnungszeiten?',
          'Starter, 29 € (278 € jährlich): 2 Mitarbeiter-Konten, 15 Leistungen, 200 Buchungen im Monat.',
          'Pro, 59 € (566 € jährlich): 10 Konten, 50 Leistungen, unbegrenzte Buchungen, Statistiken, Empfehlungen, NiSV. KI-Funktionen wie Diktat und KI-Texte mit monatlichem KI-Kontingent.',
          'Agency, 99 € (950 € jährlich): alles unbegrenzt, dazu Stempelpass, Gutscheine, Bewertungen, Anamnese, eigene Domain und weitere KI-Funktionen.',
          'Im Test war alles außer KI freigeschaltet. Sag dazu, welche genutzten Funktionen im gewählten Paket enthalten sind.',
          'Monatlich oder jährlich: Jährlich ist rund 20 % günstiger, monatlich flexibler. Die Wahl liegt beim Studio.',
          'Buchung: im Adminbereich unter „Abonnement“, oder gemeinsam am Telefon.',
          'Testende ehrlich erklären: Ohne Paket wird der Adminbereich gesperrt, Daten bleiben noch 30 Tage, dann werden sie gelöscht. Kein automatisches Abo. Nicht versprechen, dass Daten unbegrenzt erhalten bleiben.',
        ],
      },
      extra: [
        { label: 'Wenn das Studio noch unsicher ist', kind: 'whatsapp', text: 'Verstehe ich total. Was müsstest du noch sehen oder wissen, damit du dich entscheiden kannst? Wenn eine Funktion fehlt oder noch nicht passt, kläre ich das gern mit unserem Team.' },
        { label: 'Wenn sich das Studio gegen GentleBook entscheidet', kind: 'whatsapp', text: 'Danke dir für die ehrliche Rückmeldung und dass du GentleBook ausprobiert hast! Darf ich fragen, was den Ausschlag gegeben hat? Das hilft uns sehr. Wenn sich bei dir später etwas ändert, melde dich jederzeit gern.' },
      ],
      tips: [
        'Keine Verlängerung und keinen Rabatt zusagen. Wenn mehr Testzeit gewünscht ist, bitte mit Berk-Can klären.',
        'Nach einer Absage nicht weiter nachfassen.',
      ],
    },
  ];
}

function TemplateCard({ t }: { t: Template }) {
  const [copied, setCopied] = useState(false);
  const full = t.subject ? `Betreff: ${t.subject}\n\n${t.text}` : t.text;
  const copy = async () => {
    try { await navigator.clipboard.writeText(full); setCopied(true); setTimeout(() => setCopied(false), 1800); } catch { /* clipboard blocked */ }
  };
  const open = t.kind === 'whatsapp'
    ? `https://wa.me/?text=${encodeURIComponent(t.text)}`
    : `mailto:?subject=${encodeURIComponent(t.subject ?? '')}&body=${encodeURIComponent(t.text)}`;
  const btn = 'inline-flex items-center gap-1.5 rounded-lg px-3 py-1.5 text-sm font-medium';
  return (
    <div className="bg-white rounded-2xl border border-gray-100 shadow-sm p-5">
      <div className="flex items-center justify-between gap-3 flex-wrap">
        <h3 className="font-semibold text-gray-900">{t.label}</h3>
        <div className="flex gap-2">
          <button type="button" onClick={copy} className={`${btn} bg-gray-100 text-gray-700 hover:bg-gray-200`}>
            {copied ? <Check size={15} /> : <Copy size={15} />} {copied ? 'Kopiert' : 'Kopieren'}
          </button>
          <a href={open} target={t.kind === 'whatsapp' ? '_blank' : undefined} rel="noreferrer"
            className={`${btn} bg-[#6355E4]/10 text-[#6355E4] hover:bg-[#6355E4]/15`}>
            {t.kind === 'whatsapp' ? <MessageCircle size={15} /> : <Mail size={15} />} {t.kind === 'whatsapp' ? 'WhatsApp' : 'E-Mail-App'}
          </a>
        </div>
      </div>
      {t.subject && <p className="mt-3 text-sm"><span className="text-gray-500">Betreff: </span><span className="font-medium text-gray-900">{t.subject}</span></p>}
      <p className="mt-3 whitespace-pre-line text-sm leading-relaxed text-gray-800 bg-[#6355E4]/[0.05] rounded-xl p-4">{t.text}</p>
    </div>
  );
}

export default function PartnerFollowUpPage() {
  const [tab, setTab] = useState(0);
  const [v, setV] = useState<Vars>({ vorname: '', studio: '', ende: '', plan: 'Pro', name: '', phone: '' });
  const set = (k: keyof Vars) => (e: React.ChangeEvent<HTMLInputElement | HTMLSelectElement>) => setV(s => ({ ...s, [k]: e.target.value }));

  useEffect(() => { partnerApi.me().then(m => setV(s => (s.name ? s : { ...s, name: m.name }))).catch(() => {}); }, []);

  const sections = useMemo(() => build(v), [v]);
  const s = sections[tab];
  const input = 'mt-1 w-full rounded-lg border border-gray-200 px-3 py-2 text-sm';

  return (
    <div className="space-y-6">
      <div>
        <h1 className="text-2xl font-bold text-gray-900">Nachfassen im Test</h1>
        <p className="text-gray-500 mt-1 max-w-3xl">
          Der GentleBook-Test dauert 14 Tage. Melde dich an Tag 7 und an Tag 11 oder 12. Nimm den Kanal, den das Studio selbst nutzt,
          bleib freundlich und ohne Druck. Kommt keine Antwort, höchstens einmal nach zwei bis drei Tagen erinnern.
        </p>
      </div>

      <section className="bg-white rounded-2xl border border-gray-100 shadow-sm p-5">
        <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-4">
          <label className="block text-sm text-gray-700">Vorname Kundin / Kunde<input className={input} value={v.vorname} onChange={set('vorname')} maxLength={40} /></label>
          <label className="block text-sm text-gray-700">Studio<input className={input} value={v.studio} onChange={set('studio')} maxLength={60} /></label>
          <label className="block text-sm text-gray-700">Testende<input type="date" className={input} value={v.ende} onChange={set('ende')} /></label>
          <label className="block text-sm text-gray-700">Empfohlenes Paket
            <select className={input} value={v.plan} onChange={set('plan')}>
              {(Object.keys(PLANS) as Plan[]).map(p => <option key={p} value={p}>{p} – {PLANS[p].month} € / Monat</option>)}
            </select>
          </label>
          <label className="block text-sm text-gray-700">Dein Name<input className={input} value={v.name} onChange={set('name')} maxLength={60} /></label>
          <label className="block text-sm text-gray-700">Deine Telefonnummer<input className={input} value={v.phone} onChange={set('phone')} maxLength={30} inputMode="tel" /></label>
        </div>
        <p className="mt-3 text-xs text-gray-500">Die Angaben füllen nur die Vorlagen aus und werden nicht gespeichert. Leere Felder bleiben als [Platzhalter] stehen. Wenn ihr euch siezt, passe die Anrede an.</p>
      </section>

      <div role="tablist" className="inline-flex rounded-xl bg-gray-100 p-1">
        {sections.map((sec, i) => (
          <button key={sec.title} role="tab" aria-selected={tab === i} type="button" onClick={() => setTab(i)}
            className={`px-4 py-2 rounded-lg text-sm font-medium ${tab === i ? 'bg-white text-gray-900 shadow-sm' : 'text-gray-600 hover:text-gray-900'}`}>
            {i === 0 ? 'Tag 7' : 'Tag 11–12'}
          </button>
        ))}
      </div>

      <div className="space-y-5">
        <div>
          <h2 className="text-xl font-bold text-gray-900">{s.title}</h2>
          <p className="text-gray-500 mt-1">{s.when}</p>
        </div>
        <div className="grid grid-cols-1 xl:grid-cols-2 gap-5 items-start">
          {s.templates.map(t => <TemplateCard key={t.label} t={t} />)}
        </div>
        <div className="bg-white rounded-2xl border border-gray-100 shadow-sm p-5">
          <h3 className="font-semibold text-gray-900">{s.notes.title}</h3>
          <ul className="mt-3 space-y-2 text-sm text-gray-700 list-disc pl-5">
            {s.notes.items.map(n => <li key={n}>{n}</li>)}
          </ul>
        </div>
        <div className="grid grid-cols-1 xl:grid-cols-2 gap-5 items-start">
          {s.extra.map(t => <TemplateCard key={t.label} t={t} />)}
        </div>
        {s.tips.length > 0 && (
          <ul className="text-sm text-gray-600 space-y-1 list-disc pl-5">
            {s.tips.map(t => <li key={t}>{t}</li>)}
          </ul>
        )}
        <p className="text-xs text-gray-500">Alle Preise sind Endpreise. Gemäß § 19 UStG wird keine Umsatzsteuer ausgewiesen.</p>
      </div>
    </div>
  );
}
