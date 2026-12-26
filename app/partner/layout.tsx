'use client';

// Partner portal shell. Login and "Passwort festlegen" have no navigation; every other page
// needs a partner session and otherwise goes to /partner/login.
import { useEffect, useState } from 'react';
import Link from 'next/link';
import { usePathname, useRouter } from 'next/navigation';
import { LayoutGrid, MessageCircle, Target, Wallet, LogOut } from 'lucide-react';
import { partnerSession, PartnerUser } from '@/lib/api/partner';

const AUTH_PAGES = ['/partner/login', '/partner/passwort'];

export default function PartnerLayout({ children }: { children: React.ReactNode }) {
  const pathname = usePathname();
  const router = useRouter();
  const isAuthPage = AUTH_PAGES.some(p => pathname.startsWith(p));
  const [user, setUser] = useState<PartnerUser | null>(null);
  const [ready, setReady] = useState(false);

  useEffect(() => {
    if (isAuthPage) { setReady(true); return; }
    const u = partnerSession.getUser();
    if (!partnerSession.getToken() || !u) {
      router.replace('/partner/login');
      return;
    }
    setUser(u);
    setReady(true);
  }, [isAuthPage, pathname, router]);

  if (isAuthPage) return <div className="min-h-screen bg-gray-50">{children}</div>;
  if (!ready) return <div className="min-h-screen bg-gray-50" />;

  const nav = [
    { href: '/partner', label: 'Produkte', icon: LayoutGrid, active: pathname === '/partner' || pathname.startsWith('/partner/produkte') },
    { href: '/partner/leads', label: 'Leads', icon: Target, active: pathname.startsWith('/partner/leads') },
    { href: '/partner/nachfassen', label: 'Nachfassen', icon: MessageCircle, active: pathname.startsWith('/partner/nachfassen') },
    { href: '/partner/abrechnung', label: 'Abrechnung', icon: Wallet, active: pathname.startsWith('/partner/abrechnung') },
  ];

  const logout = () => {
    partnerSession.clear();
    router.replace('/partner/login');
  };

  return (
    <div className="min-h-screen bg-gray-50">
      <header className="bg-white border-b border-gray-100 sticky top-0 z-20">
        <div className="max-w-6xl mx-auto px-4 sm:px-6 h-16 flex items-center justify-between gap-4">
          <Link href="/partner" className="flex items-center gap-2 min-w-0">
            <span className="w-8 h-8 rounded-lg bg-[#6355E4] text-white font-bold flex items-center justify-center text-sm">G</span>
            <span className="min-w-0">
              <span className="block text-sm font-semibold text-gray-900 leading-tight">Gentle Group</span>
              <span className="block text-xs text-gray-500 leading-tight">Partnerportal</span>
            </span>
          </Link>
          <nav className="flex items-center gap-1">
            {nav.map(item => (
              <Link key={item.href} href={item.href}
                className={`inline-flex items-center gap-2 px-3 py-2 rounded-lg text-sm font-medium ${item.active ? 'bg-[#6355E4]/10 text-[#6355E4]' : 'text-gray-600 hover:bg-gray-100'}`}>
                <item.icon size={16} /> <span className="hidden sm:inline">{item.label}</span>
              </Link>
            ))}
            <button onClick={logout} className="inline-flex items-center gap-2 px-3 py-2 rounded-lg text-sm text-gray-600 hover:bg-gray-100" aria-label="Abmelden">
              <LogOut size={16} /> <span className="hidden md:inline">Abmelden</span>
            </button>
          </nav>
        </div>
      </header>
      <main className="max-w-6xl mx-auto px-4 sm:px-6 py-8">
        {user && pathname === '/partner' && <p className="sr-only">Angemeldet als {user.name}</p>}
        {children}
      </main>
    </div>
  );
}
