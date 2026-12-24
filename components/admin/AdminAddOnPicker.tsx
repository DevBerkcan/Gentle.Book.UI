"use client";

import { useEffect, useRef, useState } from "react";
import { Check, Plus } from "lucide-react";
import { getServiceAddOns, type AdminAddOn } from "@/lib/api/admin";
import { formatPrice } from "@/lib/utils/currency";

interface AdminAddOnPickerProps {
  serviceId: string;
  employeeId: string;
  value: string[];
  onChange: (ids: string[]) => void;
  disabled?: boolean;
}

/**
 * Kombi-Termin in the calendar: further services right after the main one, same person.
 * Lists only extras the chosen person also offers; the studio's "online" switch doesn't apply here.
 */
export function AdminAddOnPicker({ serviceId, employeeId, value, onChange, disabled }: AdminAddOnPickerProps) {
  const [addOns, setAddOns] = useState<AdminAddOn[]>([]);
  const [maxExtras, setMaxExtras] = useState(0);
  const onChangeRef = useRef(onChange);
  onChangeRef.current = onChange;

  useEffect(() => {
    onChangeRef.current([]);
    setAddOns([]);
    if (!serviceId) return;
    let cancelled = false;
    getServiceAddOns(serviceId).then((data) => {
      if (cancelled) return;
      setAddOns(data.services);
      setMaxExtras(data.maxExtras);
    });
    return () => { cancelled = true; };
  }, [serviceId]);

  const offered = addOns.filter((a) => !employeeId || a.employeeIds.includes(employeeId));

  // A different person may not offer everything that was picked.
  const valueKey = value.join(",");
  const offeredKey = offered.map((a) => a.id).join(",");
  useEffect(() => {
    if (!valueKey) return;
    const kept = valueKey.split(",").filter((id) => offeredKey.split(",").includes(id));
    if (kept.length !== valueKey.split(",").length) onChangeRef.current(kept);
  }, [valueKey, offeredKey]);

  if (offered.length === 0 || maxExtras <= 0) return null;

  const chosen = offered.filter((a) => value.includes(a.id));
  const full = value.length >= maxExtras;
  const toggle = (id: string) => {
    if (value.includes(id)) onChange(value.filter((x) => x !== id));
    else if (!full) onChange([...value, id]);
  };

  return (
    <div className="bg-[#F6F5FA] rounded-xl p-4 border border-[#ECEBF2]/20" data-testid="admin-add-ons">
      <p className="font-semibold text-[#1E1E1E] text-sm">Weitere Leistungen im selben Termin</p>
      <p className="text-xs text-gb-textSecondary mb-3">Direkt im Anschluss, gleiche Person – bis zu {maxExtras}.</p>
      <div className="flex flex-wrap gap-2">
        {offered.map((a) => {
          const checked = value.includes(a.id);
          return (
            <button
              key={a.id}
              type="button"
              role="checkbox"
              aria-checked={checked}
              disabled={disabled || (!checked && full)}
              onClick={() => toggle(a.id)}
              className={`flex items-center gap-1.5 rounded-lg border px-2.5 py-1.5 text-xs transition-colors disabled:opacity-50 disabled:cursor-not-allowed ${
                checked ? "border-[#6355E4] bg-[#6355E4]/5 text-[#1E1E1E]" : "border-[#ECEBF2] bg-white text-[#1E1E1E] hover:border-[#6355E4]/40"
              }`}
            >
              {checked ? <Check size={12} className="text-[#6355E4]" /> : <Plus size={12} className="text-gb-textSecondary" />}
              <span className="font-medium">{a.name}</span>
              <span className="text-gb-textSecondary tabular-nums">+{a.durationMinutes} Min. · {formatPrice(a.price, a.currency)}</span>
            </button>
          );
        })}
      </div>
      {chosen.length > 0 && (
        <p className="mt-2 text-xs text-[#6355E4] font-medium">
          Zusätzlich {chosen.reduce((s, a) => s + a.durationMinutes, 0)} Min. · {formatPrice(chosen.reduce((s, a) => s + a.price, 0), chosen[0].currency)}
        </p>
      )}
    </div>
  );
}
