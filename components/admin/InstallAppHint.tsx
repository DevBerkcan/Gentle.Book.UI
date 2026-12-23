'use client';

// "GentleBook als App": offers installing the admin area as a home-screen web app
// (manifest: /admin.webmanifest). Android / desktop Chrome & Edge get a real "Installieren"
// button (beforeinstallprompt); iPhone / iPad get the two-tap instructions, since Safari has no
// install API. Hidden when already running as an installed app or after "Nicht mehr anzeigen".
import { useEffect, useState } from 'react';
import { Download, Share, X } from 'lucide-react';
import { useTranslation } from '@/lib/i18n/LanguageContext';

interface BeforeInstallPromptEvent extends Event {
  prompt: () => Promise<void>;
  userChoice: Promise<{ outcome: 'accepted' | 'dismissed' }>;
}

const DISMISSED_KEY = 'gb-install-app-dismissed';

function isStandalone(): boolean {
  if (typeof window === 'undefined') return false;
  return window.matchMedia('(display-mode: standalone)').matches
    || (window.navigator as Navigator & { standalone?: boolean }).standalone === true;
}

function isIos(): boolean {
  const ua = window.navigator.userAgent;
  // iPadOS reports itself as a Mac — touch support gives it away.
  return /iPhone|iPad|iPod/.test(ua) || (ua.includes('Macintosh') && navigator.maxTouchPoints > 1);
}

export function InstallAppHint() {
  const { t } = useTranslation();
  const [promptEvent, setPromptEvent] = useState<BeforeInstallPromptEvent | null>(null);
  const [showIos, setShowIos] = useState(false);
  const [hidden, setHidden] = useState(true);

  useEffect(() => {
    if (isStandalone()) return;
    try { if (localStorage.getItem(DISMISSED_KEY)) return; } catch { /* private mode */ }

    setHidden(false);
    if (isIos()) setShowIos(true);

    const onPrompt = (e: Event) => {
      e.preventDefault(); // show our own card instead of the browser's mini-infobar
      setPromptEvent(e as BeforeInstallPromptEvent);
    };
    const onInstalled = () => setHidden(true);
    window.addEventListener('beforeinstallprompt', onPrompt);
    window.addEventListener('appinstalled', onInstalled);
    return () => {
      window.removeEventListener('beforeinstallprompt', onPrompt);
      window.removeEventListener('appinstalled', onInstalled);
    };
  }, []);

  const dismiss = () => {
    try { localStorage.setItem(DISMISSED_KEY, new Date().toISOString()); } catch { /* private mode */ }
    setHidden(true);
  };

  const install = async () => {
    if (!promptEvent) return;
    await promptEvent.prompt();
    const { outcome } = await promptEvent.userChoice;
    setPromptEvent(null);
    if (outcome === 'accepted') setHidden(true);
  };

  // Nothing to offer on this browser (e.g. Firefox desktop): stay invisible.
  if (hidden || (!promptEvent && !showIos)) return null;

  return (
    <div role="dialog" aria-label={t.admin.installApp.title}
      className="fixed z-40 bottom-4 left-4 right-24 sm:right-auto sm:w-[340px] lg:left-[calc(var(--admin-sidebar-width,230px)+16px)] rounded-2xl bg-white shadow-2xl border border-gray-100 p-4">
      <button type="button" onClick={dismiss} aria-label={t.admin.installApp.dismiss}
        className="absolute top-2.5 right-2.5 w-7 h-7 rounded-full flex items-center justify-center text-gray-400 hover:text-gray-700 hover:bg-gray-100">
        <X size={15} />
      </button>
      <div className="flex gap-3 pr-6">
        {/* eslint-disable-next-line @next/next/no-img-element */}
        <img src="/pwa/icon-192.png" alt="" width={44} height={44} className="w-11 h-11 rounded-xl flex-shrink-0 border border-gray-100" />
        <div className="min-w-0">
          <p className="text-sm font-semibold text-[#14162B]">{t.admin.installApp.title}</p>
          <p className="text-xs text-gb-textSecondary mt-0.5">
            {promptEvent ? t.admin.installApp.text : t.admin.installApp.iosText}
          </p>
        </div>
      </div>
      <div className="flex items-center justify-between gap-2 mt-3">
        <button type="button" onClick={dismiss} className="text-xs text-gb-textSecondary hover:text-[#14162B]">
          {t.admin.installApp.dismiss}
        </button>
        {promptEvent ? (
          <button type="button" onClick={install}
            className="inline-flex items-center gap-1.5 bg-[#6355E4] hover:bg-[#5446d4] text-white text-sm font-semibold px-4 py-2 rounded-xl">
            <Download size={15} /> {t.admin.installApp.button}
          </button>
        ) : (
          <Share size={18} className="text-[#6355E4]" aria-hidden />
        )}
      </div>
    </div>
  );
}
