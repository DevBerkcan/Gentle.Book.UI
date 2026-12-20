// lib/api/publicVoucher.ts
// Public Gutschein page (/gutschein/{token}) — see Gentle.Book.API/Controllers/PublicVoucherController.cs.
const API = process.env.NEXT_PUBLIC_API_URL;

export interface PublicVoucher {
  studioName: string;
  primaryColor: string | null;
  logoUrl: string | null;
  /** What is left, e.g. "35,00 €", "3", "10 %". */
  value: string;
  /** "GUTHABEN" | "BEHANDLUNG" | "BEHANDLUNGEN" | "RABATT" */
  valueLabel: string;
  code: string;
  validUntil: string | null;
  recipientFirstName: string | null;
  note: string | null;
  bookingUrl: string | null;
  address: string | null;
  phone: string | null;
  /** Set when no longer usable: "Eingelöst" | "Abgelaufen" | "Storniert" | "Nicht mehr gültig". */
  voidReason: string | null;
}

export async function getPublicVoucher(token: string): Promise<PublicVoucher | null> {
  const res = await fetch(`${API}/voucher/${encodeURIComponent(token)}`, { cache: "no-store" });
  if (!res.ok) return null;
  return (await res.json()) as PublicVoucher;
}
