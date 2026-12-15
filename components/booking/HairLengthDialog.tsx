// components/booking/HairLengthDialog.tsx
// Friseur: after choosing a service priced by hair length, the customer picks her length —
// duration (free slots) and price follow from it.
"use client";

import { Scissors, X } from "lucide-react";
import type { HairLengthOption, HairLengthKey } from "@/lib/api/hairLength";
import { formatPrice } from "@/lib/utils/currency";

export function HairLengthDialog({ serviceName, options, currency, primaryColor, onSelect, onCancel }: {
  serviceName: string;
  options: HairLengthOption[];
  currency: string;
  primaryColor: string;
  onSelect: (key: HairLengthKey) => void;
  onCancel: () => void;
}) {
  return (
    <div className="fixed inset-0 z-50 flex items-end sm:items-center justify-center bg-black/40 p-4" role="dialog" aria-modal="true">
      <div className="w-full max-w-md bg-white rounded-2xl shadow-xl p-5 space-y-4">
        <div className="flex items-start justify-between gap-3">
          <div>
            <p className="text-lg font-bold text-[#14162B] flex items-center gap-2"><Scissors size={18} style={{ color: primaryColor }} /> Wie lang sind deine Haare?</p>
            <p className="text-sm text-gray-500 mt-0.5">{serviceName} – Dauer und Preis richten sich nach der Haarlänge.</p>
          </div>
          <button type="button" onClick={onCancel} aria-label="Schließen" className="p-1 text-gray-400 hover:text-gray-700"><X size={18} /></button>
        </div>
        <div className="space-y-2">
          {options.map((o) => (
            <button key={o.key} type="button" onClick={() => onSelect(o.key)}
              className="w-full flex items-center justify-between gap-3 px-4 py-3 rounded-xl border-2 border-gray-200 hover:border-current text-left transition-colors"
              style={{ color: primaryColor }}>
              <span>
                <span className="block font-semibold text-[#14162B]">{o.label}</span>
                <span className="block text-xs text-gray-500">
                  {o.key === "Short" ? "bis Kinn / Nacken" : o.key === "Medium" ? "bis Schulter" : "über die Schulter"} · {o.durationMinutes} Min.
                </span>
              </span>
              <span className="font-bold">{formatPrice(o.price, currency)}</span>
            </button>
          ))}
        </div>
      </div>
    </div>
  );
}
