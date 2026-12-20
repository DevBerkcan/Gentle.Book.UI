// components/admin/bookings/NoShowProtectionInfo.tsx
// No-Show-Schutz in the booking detail: "Kommt" (confirmed from the reminder), accepted
// cancellation rule, and — for a no-show set by the automatic job — confirming it so it counts
// towards the online-booking block.
"use client";

import { useState } from "react";
import { CheckCircle2, FileCheck2, Loader2, UserX } from "lucide-react";
import { updateBookingStatus, type BookingListItem } from "@/lib/api/admin";

const fmt = (iso: string) =>
  new Date(iso).toLocaleString("de-DE", { day: "2-digit", month: "2-digit", hour: "2-digit", minute: "2-digit" });

export function NoShowProtectionInfo({ booking, onChanged }: { booking: BookingListItem; onChanged?: (b: BookingListItem) => void }) {
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);

  const autoNoShow = booking.status === "NoShow" && booking.noShowMarkedByStudio === false;
  if (!booking.attendanceConfirmedAt && !booking.policyAcceptedAt && !autoNoShow) return null;

  async function confirmNoShow() {
    setBusy(true);
    setError(null);
    try {
      const updated = await updateBookingStatus(booking.id, { status: "NoShow" });
      onChanged?.({ ...booking, ...updated });
    } catch (err: any) {
      setError(err?.response?.data?.message ?? "Das hat leider nicht geklappt.");
    } finally {
      setBusy(false);
    }
  }

  return (
    <div className="bg-[#F6F5FA] rounded-xl p-4 border border-[#ECEBF2]/20 space-y-2 text-sm">
      {booking.attendanceConfirmedAt && (
        <p className="flex items-center gap-2 text-[#047857]">
          <CheckCircle2 size={15} /> Kommt – bestätigt am {fmt(booking.attendanceConfirmedAt)}
        </p>
      )}
      {booking.policyAcceptedAt && (
        <p className="flex items-center gap-2 text-[#374151]">
          <FileCheck2 size={15} /> Storno- und Ausfallregel bei der Buchung bestätigt
        </p>
      )}
      {autoNoShow && (
        <div className="space-y-1.5">
          <p className="flex items-center gap-2 text-[#374151]">
            <UserX size={15} /> Automatisch als „Nicht erschienen“ markiert
          </p>
          <p className="text-xs text-gb-textSecondary">Zählt erst für die Sperre der Online-Buchung, wenn Sie es bestätigen.</p>
          <button type="button" onClick={confirmNoShow} disabled={busy}
            className="px-3 py-1.5 rounded-lg text-xs font-semibold bg-white border border-[#E5E7EB] text-[#374151] hover:bg-[#ECEBF2] disabled:opacity-50">
            {busy ? <Loader2 size={12} className="animate-spin" /> : "Nichterscheinen bestätigen"}
          </button>
          {error && <p className="text-xs text-red-600">{error}</p>}
        </div>
      )}
    </div>
  );
}
