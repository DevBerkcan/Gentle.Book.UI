// components/admin/customers/CustomerHistoryChip.tsx
// "Neukunde" / "3. Besuch" hint next to a customer's name on a booking, so the admin knows
// at a glance whether someone is new to the studio.
"use client";

export function CustomerHistoryChip({ isNew, previousVisits }: { isNew?: boolean | null; previousVisits?: number | null }) {
  if (isNew) {
    return (
      <span title="Diese Kundin / dieser Kunde war vor dieser Buchung noch nicht im System"
        className="text-[10px] font-semibold px-2 py-0.5 rounded-full bg-[#17A398]/10 text-[#17A398] whitespace-nowrap">
        Neukunde
      </span>
    );
  }
  if (previousVisits == null) return null;
  if (previousVisits === 0) {
    return (
      <span title="Bereits im System, aber noch kein abgeschlossener Besuch"
        className="text-[10px] font-semibold px-2 py-0.5 rounded-full bg-amber-50 text-amber-700 whitespace-nowrap">
        1. Besuch
      </span>
    );
  }
  return (
    <span title={`${previousVisits} abgeschlossene Besuche vor diesem Termin`}
      className="text-[10px] font-semibold px-2 py-0.5 rounded-full bg-[#6355E4]/10 text-[#6355E4] whitespace-nowrap">
      {previousVisits + 1}. Besuch
    </span>
  );
}
