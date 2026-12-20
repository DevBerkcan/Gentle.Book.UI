// components/pass/GoogleWalletButton.tsx
// "Zu Google Wallet hinzufügen" on the Studio-Pass — on non-Apple devices (Android, desktop) and
// only when the server has Google Wallet set up. The link goes through our API, which redirects
// to Google's save page with a freshly signed card.
"use client";

import { useEffect, useState } from "react";
import { Wallet } from "lucide-react";

const API = process.env.NEXT_PUBLIC_API_URL;

function isAppleDevice() {
  if (typeof navigator === "undefined") return true;
  return /iPhone|iPad|iPod|Macintosh/.test(navigator.userAgent);
}

/** kind "voucher": the Gutschein pass from /gutschein/{token} instead of the Kundenkarte. */
export function GoogleWalletButton({ token, lang, kind = "card" }: { token: string; lang: string; kind?: "card" | "voucher" }) {
  const [show, setShow] = useState(false);

  useEffect(() => {
    if (isAppleDevice()) return;
    fetch(`${API}/wallet/google/available`)
      .then((r) => (r.ok ? r.json() : null))
      .then((d) => setShow(d?.available === true))
      .catch(() => {});
  }, []);

  if (!show) return null;

  return (
    <a
      href={`${API}/wallet/google/${kind === "voucher" ? "voucher" : "save"}/${encodeURIComponent(token)}`}
      data-testid="pass-google-wallet"
      className="flex items-center justify-center gap-2 w-full rounded-xl bg-[#1F1F1F] text-white py-3 text-sm font-semibold shadow-sm active:opacity-80"
    >
      <Wallet size={18} />
      {lang === "en" ? "Add to Google Wallet" : "Zu Google Wallet hinzufügen"}
    </a>
  );
}
