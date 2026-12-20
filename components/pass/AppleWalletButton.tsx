// components/pass/AppleWalletButton.tsx
// "Zu Apple Wallet hinzufügen" on the Studio-Pass — only on Apple devices and only when the
// server has Apple Wallet set up (GET /wallet/apple/available). The link downloads the signed
// .pkpass; Safari opens the Wallet dialog directly.
"use client";

import { useEffect, useState } from "react";
import { Wallet } from "lucide-react";

const API = process.env.NEXT_PUBLIC_API_URL;

function isAppleDevice() {
  if (typeof navigator === "undefined") return false;
  const ua = navigator.userAgent;
  return /iPhone|iPad|iPod|Macintosh/.test(ua);
}

/** kind "voucher": the Gutschein pass from /gutschein/{token} instead of the Kundenkarte. */
export function AppleWalletButton({ token, lang, kind = "card" }: { token: string; lang: string; kind?: "card" | "voucher" }) {
  const [show, setShow] = useState(false);

  useEffect(() => {
    if (!isAppleDevice()) return;
    fetch(`${API}/wallet/apple/available`)
      .then((r) => (r.ok ? r.json() : null))
      .then((d) => setShow(d?.available === true))
      .catch(() => {});
  }, []);

  if (!show) return null;

  return (
    <a
      href={`${API}/wallet/apple/${kind === "voucher" ? "voucher" : "card"}/${encodeURIComponent(token)}`}
      data-testid="pass-apple-wallet"
      className="flex items-center justify-center gap-2 w-full rounded-xl bg-black text-white py-3 text-sm font-semibold shadow-sm active:opacity-80"
    >
      <Wallet size={18} />
      {lang === "en" ? "Add to Apple Wallet" : "Zu Apple Wallet hinzufügen"}
    </a>
  );
}
