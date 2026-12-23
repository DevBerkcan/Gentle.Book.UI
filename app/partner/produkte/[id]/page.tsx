'use client';

import { useEffect, useState } from 'react';
import Link from 'next/link';
import { useParams } from 'next/navigation';
import { ArrowLeft, Download, ExternalLink, FileText, Loader2, Euro, BookOpen, HandCoins } from 'lucide-react';
import { partnerApi, partnerErrorMessage, PartnerProductDetail, PartnerDocument, berlinDate, fileSize } from '@/lib/api/partner';
import RichText from '@/components/partner/RichText';

export default function PartnerProductPage() {
  const { id } = useParams<{ id: string }>();
  const [product, setProduct] = useState<PartnerProductDetail | null>(null);
  const [error, setError] = useState('');
  const [downloading, setDownloading] = useState<string | null>(null);

  useEffect(() => {
    partnerApi.product(id).then(setProduct).catch(e => setError(partnerErrorMessage(e, 'Produkt konnte nicht geladen werden.')));
  }, [id]);

  async function download(doc: PartnerDocument) {
    setDownloading(doc.id);
    try { await partnerApi.downloadDocument(id, doc); } catch { /* 401 handled globally */ }
    setDownloading(null);
  }

  if (error) return <p className="text-gray-600">{error} <Link href="/partner" className="text-[#6355E4] hover:underline">Zur Übersicht</Link></p>;
  if (!product) return <div className="py-16 flex justify-center"><Loader2 className="animate-spin text-gray-400" /></div>;

  return (
    <div className="space-y-6">
      <Link href="/partner" className="inline-flex items-center gap-1 text-sm text-gray-500 hover:text-gray-800"><ArrowLeft size={16} /> Alle Produkte</Link>

      <div className="relative overflow-hidden rounded-2xl p-8 text-white" style={{ backgroundColor: product.tileColor }}>
        <span aria-hidden className="absolute -right-16 -top-16 w-64 h-64 rounded-full bg-white/10" />
        <div className="relative flex items-end justify-between gap-6 flex-wrap">
          <div>
            <h1 className="text-3xl font-bold">{product.name}</h1>
            {product.tagline && <p className="mt-2 text-white/85 max-w-2xl">{product.tagline}</p>}
          </div>
          {product.websiteUrl && (
            <a href={product.websiteUrl} target="_blank" rel="noopener noreferrer"
              className="inline-flex items-center gap-2 rounded-lg bg-white/20 hover:bg-white/30 px-4 py-2 text-sm font-medium">
              Website <ExternalLink size={14} />
            </a>
          )}
        </div>
      </div>

      <div className="grid grid-cols-1 lg:grid-cols-3 gap-6 items-start">
        <div className="lg:col-span-2 space-y-6">
          <section className="bg-white rounded-2xl border border-gray-100 shadow-sm p-6">
            <h2 className="flex items-center gap-2 font-semibold text-gray-900 mb-4"><BookOpen size={18} className="text-[#6355E4]" /> Briefing</h2>
            {product.briefing ? <RichText text={product.briefing} /> : <p className="text-sm text-gray-500">Das Briefing folgt in Kürze.</p>}
          </section>
          <section className="bg-white rounded-2xl border border-gray-100 shadow-sm p-6">
            <h2 className="flex items-center gap-2 font-semibold text-gray-900 mb-4"><Euro size={18} className="text-[#6355E4]" /> Preise</h2>
            {product.pricing ? <RichText text={product.pricing} /> : <p className="text-sm text-gray-500">Die Preise folgen in Kürze.</p>}
          </section>
        </div>

        <div className="space-y-6">
          {product.commissionInfo && (
            <section className="bg-[#6355E4]/5 rounded-2xl border border-[#6355E4]/10 p-6">
              <h2 className="flex items-center gap-2 font-semibold text-gray-900 mb-2"><HandCoins size={18} className="text-[#6355E4]" /> Deine Provision</h2>
              <p className="text-gray-700">{product.commissionInfo}</p>
            </section>
          )}
          <section className="bg-white rounded-2xl border border-gray-100 shadow-sm p-6">
            <h2 className="flex items-center gap-2 font-semibold text-gray-900 mb-4"><FileText size={18} className="text-[#6355E4]" /> Unterlagen</h2>
            {product.documents.length === 0 ? (
              <p className="text-sm text-gray-500">Noch keine Unterlagen hinterlegt.</p>
            ) : (
              <ul className="space-y-2">
                {product.documents.map(doc => (
                  <li key={doc.id}>
                    <button onClick={() => download(doc)} disabled={downloading === doc.id}
                      className="w-full flex items-center gap-3 rounded-xl border border-gray-100 px-3 py-3 text-left hover:bg-gray-50 disabled:opacity-60">
                      <span className="w-9 h-9 rounded-lg bg-gray-100 flex items-center justify-center shrink-0 text-[10px] font-semibold text-gray-600 uppercase">
                        {doc.fileName.split('.').pop()}
                      </span>
                      <span className="min-w-0 flex-1">
                        <span className="block text-sm font-medium text-gray-900 truncate">{doc.title}</span>
                        <span className="block text-xs text-gray-500">{fileSize(doc.sizeBytes)} · {berlinDate(doc.uploadedAt)}</span>
                      </span>
                      {downloading === doc.id ? <Loader2 size={16} className="animate-spin text-gray-400" /> : <Download size={16} className="text-gray-400" />}
                    </button>
                  </li>
                ))}
              </ul>
            )}
          </section>
          <p className="text-xs text-gray-400">Stand: {berlinDate(product.updatedAt)}</p>
        </div>
      </div>
    </div>
  );
}
