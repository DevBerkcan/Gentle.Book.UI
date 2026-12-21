// components/pass/GoogleWalletButton.tsx
// "Zu Google Wallet hinzufügen" on the Studio-Pass — on non-Apple devices (Android, desktop) and
// only when the server has Google Wallet set up. The link goes through our API, which redirects
// to Google's save page with a freshly signed card.
"use client";

import { useEffect, useState } from "react";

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

  // Official "Zu Google Wallet hinzufügen" button (Google Wallet brand guidelines: unchanged
  // artwork, at least 48 px high, centered). Files from Google's add-to-wallet-svg.zip.
  const de = lang !== "en";
  return (
    <a
      href={`${API}/wallet/google/${kind === "voucher" ? "voucher" : "save"}/${encodeURIComponent(token)}`}
      data-testid="pass-google-wallet"
      className="flex justify-center active:opacity-80"
    >
      {/* eslint-disable-next-line @next/next/no-img-element */}
      <img
        src={de ? "/wallet/google-wallet-de.svg" : "/wallet/google-wallet-en.svg"}
        alt={de ? "Zu Google Wallet hinzufügen" : "Add to Google Wallet"}
        className="h-12 w-auto max-w-full"
      />
    </a>
  );
}
