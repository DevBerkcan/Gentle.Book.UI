"use client";

// "Kundenkarten zusammenführen": shows possible duplicate Kundenkarten above the customer list and
// lets the studio owner merge them. Hidden for employees / on any error (the API answers 403).
import { useCallback, useEffect, useState } from "react";
import { Copy, ChevronDown, ChevronUp, Loader2, Merge } from "lucide-react";
import moment from "moment";
import { toast } from "sonner";
import {
  getDuplicateCustomers,
  mergeCustomers,
  type DuplicateCustomerGroup,
  type DuplicateReason,
} from "@/lib/api/customerMerge";
import { useConfirm } from "@/components/ConfirmDialog";
import { useTranslation, fillTemplate } from "@/lib/i18n/LanguageContext";

export function DuplicateCustomersPanel({ onMerged }: { onMerged: () => void }) {
  const { t } = useTranslation();
  const s = t.admin.customersPage;
  const { confirm, dialog } = useConfirm();
  const [groups, setGroups] = useState<DuplicateCustomerGroup[] | null>(null);
  const [open, setOpen] = useState(false);
  const [keep, setKeep] = useState<Record<number, string>>({});
  const [busy, setBusy] = useState<number | null>(null);

  const load = useCallback(async () => {
    try {
      const data = await getDuplicateCustomers();
      setGroups(data);
      setKeep(Object.fromEntries(data.map((g, i) => [i, g.suggestedKeepId])));
    } catch {
      setGroups(null);
    }
  }, []);

  useEffect(() => { load(); }, [load]);

  if (!groups || groups.length === 0) return null;

  const reasonLabel = (r: DuplicateReason) =>
    r === "email" ? s.dupReasonEmail : r === "phone" ? s.dupReasonPhone : s.dupReasonName;

  const merge = async (index: number) => {
    const group = groups[index];
    const keepId = keep[index] ?? group.suggestedKeepId;
    const kept = group.customers.find((c) => c.id === keepId)!;
    const sources = group.customers.filter((c) => c.id !== keepId);
    const ok = await confirm({
      title: s.dupConfirmTitle,
      message: fillTemplate(s.dupConfirmTemplate, { count: sources.length, name: `${kept.firstName} ${kept.lastName}`.trim() }),
      confirmLabel: s.dupMerge,
    });
    if (!ok) return;
    setBusy(index);
    try {
      let bookings = 0, packages = 0;
      for (const src of sources) {
        const r = await mergeCustomers(keepId, src.id);
        bookings += r.movedBookings;
        packages += r.movedPackages;
      }
      toast.success(fillTemplate(s.dupDoneTemplate, { bookings, packages }));
      await load();
      onMerged();
    } catch (e: any) {
      toast.error(e?.response?.data?.message ?? s.dupError);
      await load();
    } finally {
      setBusy(null);
    }
  };

  return (
    <div className="mb-6 rounded-2xl border border-amber-200 bg-amber-50/60" data-testid="duplicate-customers">
      {dialog}
      <button
        type="button"
        onClick={() => setOpen((o) => !o)}
        className="flex w-full items-center gap-3 px-4 py-3 text-left"
        aria-expanded={open}
      >
        <Copy size={18} className="shrink-0 text-amber-600" />
        <span className="flex-1">
          <span className="block text-sm font-semibold text-[#1E1E1E]">
            {fillTemplate(s.dupTitleTemplate, { count: groups.length })}
          </span>
          <span className="block text-[12px] text-gb-textSecondary">{s.dupSubtitle}</span>
        </span>
        <span className="flex items-center gap-1 text-[12px] font-medium text-amber-700">
          {open ? s.dupHide : s.dupShow} {open ? <ChevronUp size={14} /> : <ChevronDown size={14} />}
        </span>
      </button>

      {open && (
        <div className="space-y-3 border-t border-amber-200 p-3 sm:p-4">
          {groups.map((group, i) => (
            <div key={group.customers.map((c) => c.id).join("-")} className="rounded-xl border border-[#ECEBF2] bg-white p-3">
              <div className="mb-2 flex flex-wrap gap-1.5">
                {group.reasons.map((r) => (
                  <span key={r} className={`rounded-full px-2 py-0.5 text-[11px] font-medium ${r === "name" ? "bg-gray-100 text-gray-600" : "bg-amber-100 text-amber-800"}`}>
                    {reasonLabel(r)}
                  </span>
                ))}
              </div>
              <div className="divide-y divide-[#F3F4F6]">
                {group.customers.map((c) => (
                  <label key={c.id} className="flex cursor-pointer items-center gap-3 py-2">
                    <input
                      type="radio"
                      name={`keep-${i}`}
                      checked={(keep[i] ?? group.suggestedKeepId) === c.id}
                      onChange={() => setKeep((k) => ({ ...k, [i]: c.id }))}
                      className="accent-[#6355E4]"
                      aria-label={`${s.dupKeep}: ${c.firstName} ${c.lastName}`}
                    />
                    <span className="min-w-0 flex-1">
                      <span className="block truncate text-sm font-medium text-[#1E1E1E]">{c.firstName} {c.lastName}</span>
                      <span className="block truncate text-[12px] text-gb-textSecondary">
                        {[c.email, c.phone].filter(Boolean).join(" · ") || "—"}
                      </span>
                    </span>
                    <span className="shrink-0 text-right text-[11px] text-gb-textSecondary">
                      {fillTemplate(s.dupBookingsTemplate, { count: c.bookingCount })}
                      <br />
                      {fillTemplate(s.dupSinceTemplate, { date: moment(c.createdAt).format("DD.MM.YYYY") })}
                    </span>
                    {(keep[i] ?? group.suggestedKeepId) === c.id && (
                      <span className="shrink-0 rounded-full bg-[#6355E4]/10 px-2 py-0.5 text-[11px] font-semibold text-[#6355E4]">{s.dupKeep}</span>
                    )}
                  </label>
                ))}
              </div>
              <div className="mt-2 flex justify-end">
                <button
                  type="button"
                  onClick={() => merge(i)}
                  disabled={busy !== null}
                  className="inline-flex items-center gap-1.5 rounded-lg bg-[#6355E4] px-3 py-1.5 text-[13px] font-semibold text-white disabled:opacity-60"
                >
                  {busy === i ? <Loader2 size={14} className="animate-spin" /> : <Merge size={14} />}
                  {s.dupMerge}
                </button>
              </div>
            </div>
          ))}
        </div>
      )}
    </div>
  );
}
