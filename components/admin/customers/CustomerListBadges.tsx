// components/admin/customers/CustomerListBadges.tsx
// Small hints in the customer list: never been here yet, due for the next appointment
// (rhythm), and whether reminder emails are allowed.
"use client";

import { MailCheck } from "lucide-react";
import type { CustomerListItem } from "@/lib/api/customers";

export function CustomerListBadges({ customer }: { customer: CustomerListItem }) {
  const due = customer.recallStatus === "Due";
  return (
    <>
      {customer.completedVisits === 0 && (
        <span title="Noch kein abgeschlossener Besuch" className="text-[10px] font-semibold px-2 py-0.5 rounded-full bg-[#17A398]/10 text-[#17A398] whitespace-nowrap">
          Neukunde
        </span>
      )}
      {due && (
        <span title={`Laut Rhythmus fällig seit ${customer.recallDueOn ? new Date(`${customer.recallDueOn}T00:00:00`).toLocaleDateString("de-DE") : "–"}`}
          className="text-[10px] font-semibold px-2 py-0.5 rounded-full bg-amber-50 text-amber-700 whitespace-nowrap">
          Termin fällig
        </span>
      )}
      {customer.marketingConsent === "Confirmed" && (
        <span title="Einwilligung in Terminerinnerungen per E-Mail liegt vor" className="text-[#17A398]">
          <MailCheck size={13} />
        </span>
      )}
    </>
  );
}
