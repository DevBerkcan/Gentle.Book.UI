'use client';

// SuperAdmin: does Apple Wallet work on the server (config, certificate, signing)?
import { useEffect, useState } from 'react';
import { Wallet } from 'lucide-react';
import api from '@/lib/api/client';

interface AppleWalletStatus {
  configured: boolean;
  certificateLoaded: boolean;
  loadMode: string | null;
  certificateError: string | null;
  certificateSubject: string | null;
  certificateExpires: string | null;
  signingWorks: boolean;
  signingError: string | null;
  cards: number;
  devices: number;
}

interface GoogleWalletStatus {
  configured: boolean;
  issuerId?: string;
  serviceAccount?: string | null;
  keyError?: string | null;
  accessWorks?: boolean;
  accessError?: string | null;
  cards?: number;
}

export function GoogleWalletStatusCard() {
  const [s, setS] = useState<GoogleWalletStatus | null>(null);

  useEffect(() => {
    api.get('/superadmin/wallet/google-status').then((r) => setS(r.data)).catch(() => {});
  }, []);

  if (!s) return null;
  const ok = s.configured && s.accessWorks;

  return (
    <div className={`rounded-xl border p-5 text-sm ${ok ? 'border-green-200 bg-green-50' : 'border-gray-200 bg-white'}`} data-testid="google-wallet-status">
      <p className="flex items-center gap-2 font-semibold text-gray-900"><Wallet size={16} /> Google Wallet</p>
      {!s.configured ? (
        <p className="mt-1 text-gray-600">Nicht eingerichtet – der Abschnitt „GoogleWallet“ fehlt in der Server-Konfiguration. Der Button ist für Kundinnen ausgeblendet.</p>
      ) : (
        <ul className="mt-2 space-y-1 text-gray-700">
          <li>Issuer-ID: {s.issuerId}</li>
          <li className="break-all">Dienstkonto: {s.serviceAccount ?? <span className="text-red-700">{s.keyError}</span>}</li>
          <li>Zugriff auf Google: {s.accessWorks ? 'funktioniert' : <span className="text-red-700">{s.accessError ?? s.keyError ?? 'nicht möglich'}</span>}</li>
          <li>Karten: {s.cards ?? 0}</li>
        </ul>
      )}
    </div>
  );
}

export function AppleWalletStatusCard() {
  const [s, setS] = useState<AppleWalletStatus | null>(null);

  useEffect(() => {
    api.get('/superadmin/wallet/apple-status').then((r) => setS(r.data)).catch(() => {});
  }, []);

  if (!s) return null;
  const ok = s.configured && s.certificateLoaded && s.signingWorks;

  return (
    <div className={`rounded-xl border p-5 text-sm ${ok ? 'border-green-200 bg-green-50' : 'border-gray-200 bg-white'}`} data-testid="apple-wallet-status">
      <p className="flex items-center gap-2 font-semibold text-gray-900"><Wallet size={16} /> Apple Wallet</p>
      {!s.configured ? (
        <p className="mt-1 text-gray-600">Nicht eingerichtet – der Abschnitt „AppleWallet“ fehlt in der Server-Konfiguration. Der Button ist für Kundinnen ausgeblendet.</p>
      ) : (
        <ul className="mt-2 space-y-1 text-gray-700">
          <li>Zertifikat: {s.certificateLoaded ? `geladen (${s.loadMode})` : <span className="text-red-700">{s.certificateError}</span>}</li>
          {s.certificateSubject && <li className="break-all">Inhaber: {s.certificateSubject}</li>}
          {s.certificateExpires && <li>Gültig bis: {new Date(s.certificateExpires).toLocaleDateString('de-DE')}</li>}
          <li>Signieren: {s.signingWorks ? 'funktioniert' : <span className="text-red-700">{s.signingError ?? 'nicht möglich'}</span>}</li>
          <li>Karten: {s.cards} · Geräte mit Karte: {s.devices}</li>
        </ul>
      )}
    </div>
  );
}
