'use client';

// Start page after login: one large tile per product the partner may sell.
import { useEffect, useState } from 'react';
import Link from 'next/link';
import { ArrowRight, FileText, Loader2, Wallet } from 'lucide-react';
import { partnerApi, partnerSession, PartnerMe, PartnerProductTile, PartnerStatement, eur } from '@/lib/api/partner';
import ReferralCard from '@/components/partner/ReferralCard';

export default function PartnerHomePage() {
  const [products, setProducts] = useState<PartnerProductTile[] | null>(null);
  const [statement, setStatement] = useState<PartnerStatement | null>(null);
  const [me, setMe] = useState<PartnerMe | null>(null);
  const name = partnerSession.getUser()?.name ?? '';

  useEffect(() => {
    partnerApi.products().then(setProducts).catch(() => setProducts([]));
    partnerApi.statement().then(setStatement).catch(() => {});
    partnerApi.me().then(setMe).catch(() => {});
  }, []);

  const current = statement?.months[0];

  return (
    <div className="space-y-8">
      <div className="flex items-end justify-between gap-4 flex-wrap">
        <div>
          <h1 className="text-2xl font-bold text-gray-900">Hallo {name.split(' ')[0]}</h1>
          <p className="text-gray-500 mt-1">Wähle ein Produkt, um Briefing, Preise und Unterlagen zu sehen.</p>
        </div>
        {statement && (
          <Link href="/partner/abrechnung" className="inline-flex items-center gap-3 bg-white border border-gray-100 rounded-xl px-4 py-3 shadow-sm hover:shadow">
            <Wallet size={18} className="text-[#6355E4]" />
            <span className="text-sm">
              <span className="block text-gray-500">Provision diesen Monat</span>
              <span className="block font-semibold text-gray-900">{eur(current?.commission ?? 0)}</span>
            </span>
            <span className="text-sm border-l border-gray-100 pl-3">
              <span className="block text-gray-500">Offen</span>
              <span className="block font-semibold text-gray-900">{eur(statement.openBalance)}</span>
            </span>
          </Link>
        )}
      </div>

      {products === null ? (
        <div className="py-16 flex justify-center"><Loader2 className="animate-spin text-gray-400" /></div>
      ) : products.length === 0 ? (
        <div className="bg-white rounded-2xl border border-gray-100 p-8 text-center text-gray-600">
          Für dich sind noch keine Produkte freigeschaltet. Wir melden uns, sobald es losgeht.
        </div>
      ) : (
        <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-5">
          {products.map(p => (
            <Link key={p.id} href={`/partner/produkte/${p.id}`}
              className="group relative overflow-hidden rounded-2xl p-6 min-h-[220px] flex flex-col justify-between text-white shadow-sm hover:shadow-lg transition-shadow focus:outline-none focus:ring-4 focus:ring-[#6355E4]/30"
              style={{ backgroundColor: p.tileColor }}>
              <span aria-hidden className="absolute -right-10 -top-10 w-40 h-40 rounded-full bg-white/10" />
              <span aria-hidden className="absolute -right-4 bottom-[-60px] w-32 h-32 rounded-full bg-black/10" />
              <div className="relative">
                <h2 className="text-2xl font-bold leading-tight">{p.name}</h2>
                {p.tagline && <p className="mt-2 text-white/85 text-sm leading-snug">{p.tagline}</p>}
              </div>
              <div className="relative flex items-end justify-between gap-3 mt-6">
                <div className="text-xs text-white/85 space-y-1">
                  {p.commissionInfo && <p className="font-medium text-white">{p.commissionInfo}</p>}
                  <p className="inline-flex items-center gap-1"><FileText size={13} /> {p.documentCount} {p.documentCount === 1 ? 'Unterlage' : 'Unterlagen'}</p>
                </div>
                <span className="w-10 h-10 rounded-full bg-white/20 flex items-center justify-center group-hover:bg-white/30">
                  <ArrowRight size={18} />
                </span>
              </div>
            </Link>
          ))}
        </div>
      )}

      {me?.referralUrl && me.referralCode && <ReferralCard url={me.referralUrl} code={me.referralCode} />}
    </div>
  );
}
