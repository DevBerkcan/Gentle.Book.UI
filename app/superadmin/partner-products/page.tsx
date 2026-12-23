'use client';

// SuperAdmin: the products sales partners see as tiles in the partner portal.
import { useEffect, useState } from 'react';
import Link from 'next/link';
import { useRouter } from 'next/navigation';
import { LayoutGrid, Plus, Loader2, FileText, Users, ExternalLink } from 'lucide-react';
import { superAdminApi, PartnerProductListItem } from '@/lib/api/superadmin';

export default function PartnerProductsPage() {
  const router = useRouter();
  const [products, setProducts] = useState<PartnerProductListItem[] | null>(null);
  const [creating, setCreating] = useState(false);

  useEffect(() => { superAdminApi.getPartnerProducts().then(setProducts).catch(() => setProducts([])); }, []);

  async function create() {
    setCreating(true);
    try {
      const { id } = await superAdminApi.createPartnerProduct({ name: 'Neues Produkt', isPublished: false });
      router.push(`/superadmin/partner-products/${id}`);
    } catch { setCreating(false); }
  }

  return (
    <div className="space-y-6 max-w-6xl">
      <div className="flex items-center justify-between gap-4 flex-wrap">
        <div className="flex items-center gap-3">
          <div className="w-10 h-10 rounded-xl bg-[#6355E4]/10 flex items-center justify-center"><LayoutGrid size={20} className="text-[#6355E4]" /></div>
          <div>
            <h1 className="text-xl font-bold text-gray-900">Partner-Produkte</h1>
            <p className="text-sm text-gray-500">Kacheln, Briefing, Preise und Unterlagen im Partnerportal</p>
          </div>
        </div>
        <div className="flex items-center gap-2">
          <a href="/partner/login" target="_blank" rel="noopener noreferrer" className="inline-flex items-center gap-1 px-3 py-2 rounded-lg text-sm text-gray-600 hover:bg-gray-100">
            Partnerportal <ExternalLink size={14} />
          </a>
          <button onClick={create} disabled={creating} className="inline-flex items-center gap-2 px-4 py-2 rounded-lg bg-[#6355E4] text-white text-sm font-medium disabled:opacity-60">
            {creating ? <Loader2 size={16} className="animate-spin" /> : <Plus size={16} />} Produkt anlegen
          </button>
        </div>
      </div>

      {products === null ? (
        <div className="py-12 flex justify-center"><Loader2 className="animate-spin text-gray-400" /></div>
      ) : products.length === 0 ? (
        <div className="bg-white rounded-xl border border-gray-100 p-8 text-center text-gray-600">
          Noch keine Produkte. Lege zuerst GentleBook an und markiere es als „GentleBook-Produkt“, damit die Provision automatisch dazu läuft.
        </div>
      ) : (
        <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-4">
          {products.map(p => (
            <Link key={p.id} href={`/superadmin/partner-products/${p.id}`} className="bg-white rounded-xl border border-gray-100 shadow-sm overflow-hidden hover:shadow-md">
              <div className="h-24 p-4 text-white flex flex-col justify-end" style={{ backgroundColor: p.tileColor }}>
                <span className="text-lg font-bold leading-tight">{p.name}</span>
              </div>
              <div className="p-4 space-y-2">
                {p.tagline && <p className="text-sm text-gray-600 line-clamp-2">{p.tagline}</p>}
                <div className="flex items-center gap-2 flex-wrap text-xs">
                  <span className={`px-2 py-0.5 rounded-full ${p.isPublished ? 'bg-green-50 text-green-700' : 'bg-gray-100 text-gray-600'}`}>{p.isPublished ? 'Veröffentlicht' : 'Entwurf'}</span>
                  {p.isGentleBook && <span className="px-2 py-0.5 rounded-full bg-[#6355E4]/10 text-[#6355E4]">Provision automatisch</span>}
                  <span className="inline-flex items-center gap-1 text-gray-500"><FileText size={12} /> {p.documentCount}</span>
                  <span className="inline-flex items-center gap-1 text-gray-500"><Users size={12} /> {p.partnerCount}</span>
                </div>
              </div>
            </Link>
          ))}
        </div>
      )}
    </div>
  );
}
