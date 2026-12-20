"use client";

// Public Gutschein page — e.g. a gift voucher for someone without a customer account. Reached via
// the QR code on the voucher PDF or the link the studio sends. Shows what is left right now and
// offers the voucher as an Apple / Google Wallet pass (which then updates itself after redemption).
import { useEffect, useState } from "react";
import { useParams } from "next/navigation";
import { Gift, Loader2, MapPin, Phone, CalendarDays, Copy, Check } from "lucide-react";
import { LanguageProvider, useTranslation } from "@/lib/i18n/LanguageContext";
import { getPublicVoucher, type PublicVoucher } from "@/lib/api/publicVoucher";
import { copyToClipboard } from "@/lib/api/treatmentPackages";
import { resolveLogoUrl } from "@/lib/utils/logo";
import { AppleWalletButton } from "@/components/pass/AppleWalletButton";
import { GoogleWalletButton } from "@/components/pass/GoogleWalletButton";

export default function GutscheinPage() {
  return (
    <LanguageProvider>
      <GutscheinInner />
    </LanguageProvider>
  );
}

const LABELS_EN: Record<string, string> = {
  GUTHABEN: "Balance", BEHANDLUNG: "Treatment", BEHANDLUNGEN: "Treatments", RABATT: "Discount",
};
const VOID_EN: Record<string, string> = {
  "Eingelöst": "Redeemed", "Abgelaufen": "Expired", "Storniert": "Cancelled", "Nicht mehr gültig": "No longer valid",
};

function GutscheinInner() {
  const { token } = useParams<{ token: string }>();
  const { lang } = useTranslation();
  const en = lang === "en";
  const [data, setData] = useState<PublicVoucher | null>(null);
  const [state, setState] = useState<"loading" | "ok" | "missing">("loading");
  const [copied, setCopied] = useState(false);

  useEffect(() => {
    if (!token) return;
    getPublicVoucher(token)
      .then((d) => { setData(d); setState(d ? "ok" : "missing"); })
      .catch(() => setState("missing"));
  }, [token]);

  if (state === "loading") {
    return (
      <main className="min-h-screen flex items-center justify-center bg-[#F7F7F8] text-sm text-gray-500 gap-2">
        <Loader2 size={16} className="animate-spin" /> {en ? "Loading voucher…" : "Gutschein wird geladen…"}
      </main>
    );
  }
  if (state === "missing" || !data) {
    return (
      <main className="min-h-screen flex items-center justify-center bg-[#F7F7F8] px-4">
        <p className="max-w-sm text-center text-sm text-gray-600" data-testid="voucher-not-found">
          {en ? "This voucher link is not valid." : "Dieser Gutschein-Link ist ungültig."}
        </p>
      </main>
    );
  }

  const color = data.primaryColor || "#6355E4";
  const logo = resolveLogoUrl(data.logoUrl);
  const label = en ? (LABELS_EN[data.valueLabel] ?? data.valueLabel) : data.valueLabel.charAt(0) + data.valueLabel.slice(1).toLowerCase();
  const validUntil = data.validUntil
    ? new Date(`${data.validUntil}T12:00:00`).toLocaleDateString(en ? "en-GB" : "de-DE", { day: "2-digit", month: "2-digit", year: "numeric" })
    : (en ? "Unlimited" : "Unbegrenzt");
  const usable = data.voidReason == null;
  const card = "bg-white rounded-2xl border border-black/5 shadow-sm p-5";

  async function copyCode() {
    if (await copyToClipboard(data!.code)) {
      setCopied(true);
      setTimeout(() => setCopied(false), 2000);
    }
  }

  return (
    <main className="min-h-screen bg-[#F7F7F8] pb-12" data-testid="gift-voucher">
      <div style={{ background: `linear-gradient(135deg, ${color} 0%, ${color}cc 100%)` }} className="px-4 pt-8 pb-16 text-white">
        <div className="max-w-md mx-auto">
          <div className="flex items-center gap-3">
            {logo ? (
              // eslint-disable-next-line @next/next/no-img-element
              <img src={logo} alt={data.studioName} className="h-10 w-10 rounded-xl bg-white object-contain p-1" />
            ) : (
              <div className="h-10 w-10 rounded-xl bg-white/20 flex items-center justify-center font-bold">{data.studioName.charAt(0)}</div>
            )}
            <div className="min-w-0">
              <p className="text-xs uppercase tracking-wider opacity-80">{en ? "Voucher" : "Gutschein"}</p>
              <p className="font-semibold truncate">{data.studioName}</p>
            </div>
          </div>
          <h1 className="mt-6 text-2xl font-bold">
            {data.recipientFirstName
              ? (en ? `A voucher for you, ${data.recipientFirstName}` : `Ein Gutschein für dich, ${data.recipientFirstName}`)
              : (en ? "A voucher for you" : "Ein Gutschein für dich")}
          </h1>
        </div>
      </div>

      <div className="max-w-md mx-auto px-4 -mt-10 space-y-4">
        <section className={card} data-testid="gift-voucher-value">
          <h2 className="text-xs font-semibold uppercase tracking-wider text-gray-500 flex items-center gap-1.5">
            <Gift size={14} style={{ color }} /> {usable ? label : (en ? "Voucher" : "Gutschein")}
          </h2>
          {usable ? (
            <p className="mt-2 text-4xl font-bold" style={{ color }}>{data.value}</p>
          ) : (
            <p className="mt-2 text-2xl font-bold text-gray-500" data-testid="gift-voucher-void">{en ? (VOID_EN[data.voidReason!] ?? data.voidReason) : data.voidReason}</p>
          )}
          {data.note && <p className="mt-3 text-sm italic text-gray-600">„{data.note}“</p>}

          <div className="mt-5 rounded-xl border-2 border-dashed p-4 text-center" style={{ borderColor: `${color}66` }}>
            <p className="text-[10px] font-semibold uppercase tracking-wider text-gray-500">{en ? "Voucher code" : "Gutschein-Code"}</p>
            <p className="mt-1 font-mono text-2xl font-bold tracking-wide text-gray-900">{data.code}</p>
            <button onClick={copyCode} className="mt-2 inline-flex items-center gap-1 text-xs font-semibold" style={{ color }}>
              {copied ? <Check size={13} /> : <Copy size={13} />} {copied ? (en ? "Copied" : "Kopiert") : (en ? "Copy code" : "Code kopieren")}
            </button>
          </div>

          <p className="mt-4 text-xs text-gray-500">{en ? "Valid until" : "Gültig bis"}: <span className="font-semibold text-gray-700">{validUntil}</span></p>
        </section>

        {usable && (
          <>
            <AppleWalletButton token={token} lang={lang} kind="voucher" />
            <GoogleWalletButton token={token} lang={lang} kind="voucher" />

            <section className={card}>
              <h2 className="text-xs font-semibold uppercase tracking-wider text-gray-500">{en ? "How to redeem" : "So löst du ihn ein"}</h2>
              <p className="mt-2 text-sm text-gray-700">
                {en
                  ? "Mention the code when booking or at the studio, or show this voucher."
                  : "Nenne den Code bei der Buchung oder im Studio, oder zeig diesen Gutschein vor."}
              </p>
              {data.bookingUrl && (
                <a href={data.bookingUrl} className="mt-4 flex items-center justify-center gap-2 w-full rounded-xl py-3 text-sm font-semibold text-white" style={{ background: color }}>
                  <CalendarDays size={16} /> {en ? "Book an appointment" : "Termin buchen"}
                </a>
              )}
            </section>
          </>
        )}

        {(data.address || data.phone) && (
          <section className={`${card} space-y-2 text-sm text-gray-700`}>
            {data.address && <p className="flex items-start gap-2"><MapPin size={15} className="mt-0.5 text-gray-400" /> {data.address}</p>}
            {data.phone && (
              <a href={`tel:${data.phone.replace(/\s/g, "")}`} className="flex items-center gap-2"><Phone size={15} className="text-gray-400" /> {data.phone}</a>
            )}
          </section>
        )}
      </div>
    </main>
  );
}
