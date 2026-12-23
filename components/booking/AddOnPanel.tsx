"use client";

import { Check, Plus } from "lucide-react";
import type { AddOnService } from "@/lib/api/booking";
import { formatPrice } from "@/lib/utils/currency";
import { useTranslation } from "@/lib/i18n/LanguageContext";

interface AddOnPanelProps {
  addOns: AddOnService[];
  maxExtras: number;
  selectedIds: string[];
  onChange: (ids: string[]) => void;
  primaryColor: string;
  showPrices: boolean;
  isDark: boolean;
}

/** Kombi-Termin: further services booked right after the main one, with the same person. */
export function AddOnPanel({ addOns, maxExtras, selectedIds, onChange, primaryColor, showPrices, isDark }: AddOnPanelProps) {
  const { t } = useTranslation();
  if (addOns.length === 0 || maxExtras <= 0) return null;

  const full = selectedIds.length >= maxExtras;
  const toggle = (id: string) => {
    if (selectedIds.includes(id)) onChange(selectedIds.filter((x) => x !== id));
    else if (!full) onChange([...selectedIds, id]);
  };

  return (
    <section
      data-testid="add-on-panel"
      className={`mb-6 rounded-2xl border p-4 sm:p-5 ${isDark ? "border-white/15 bg-white/5" : "border-gray-200 bg-gray-50/60"}`}
    >
      <h3 className={`text-base font-semibold ${isDark ? "text-white" : "text-[#14162B]"}`}>{t.booking.addOnsTitle}</h3>
      <p className={`mt-0.5 text-xs ${isDark ? "text-white/60" : "text-gb-textSecondary"}`}>
        {t.booking.addOnsHint.replace("{max}", String(maxExtras))}
      </p>
      <ul className="mt-3 flex flex-col gap-2">
        {addOns.map((a) => {
          const checked = selectedIds.includes(a.id);
          const disabled = !checked && full;
          return (
            <li key={a.id}>
              <button
                type="button"
                role="checkbox"
                aria-checked={checked}
                disabled={disabled}
                onClick={() => toggle(a.id)}
                className={`flex w-full items-center gap-3 rounded-xl border px-3 py-2.5 text-left transition-colors disabled:cursor-not-allowed disabled:opacity-50 ${
                  isDark ? "border-white/15 bg-white/5 hover:bg-white/10" : "border-gray-200 bg-white hover:bg-gray-50"
                }`}
                style={checked ? { borderColor: primaryColor, boxShadow: `0 0 0 1px ${primaryColor}` } : undefined}
              >
                <span
                  className="flex h-5 w-5 flex-shrink-0 items-center justify-center rounded-md border"
                  style={checked ? { backgroundColor: primaryColor, borderColor: primaryColor } : { borderColor: isDark ? "rgba(255,255,255,0.35)" : "#CBD5E1" }}
                >
                  {checked ? <Check size={14} className="text-white" /> : <Plus size={12} className={isDark ? "text-white/50" : "text-gray-400"} />}
                </span>
                <span className="min-w-0 flex-1">
                  <span className={`block truncate text-sm font-medium ${isDark ? "text-white" : "text-[#14162B]"}`}>{a.name}</span>
                  {a.description && (
                    <span className={`block truncate text-xs ${isDark ? "text-white/50" : "text-gb-textSecondary"}`}>{a.description}</span>
                  )}
                </span>
                <span className={`flex-shrink-0 text-right text-xs tabular-nums ${isDark ? "text-white/70" : "text-gray-600"}`}>
                  +{a.durationMinutes} {t.booking.minutes}
                  {showPrices && <span className="block font-semibold">+{formatPrice(a.price, a.currency)}</span>}
                </span>
              </button>
            </li>
          );
        })}
      </ul>
    </section>
  );
}
