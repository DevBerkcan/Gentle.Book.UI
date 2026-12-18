// components/admin/services/ResourcesCard.tsx
// Massage / Beauty / Physio: rooms & beds a service needs (any one must be free), and — Massage —
// Partnermassage (two therapists at once). Renders nothing for other industries.
"use client";

import { useCallback, useEffect, useState } from "react";
import { DoorOpen, ChevronDown, ChevronUp, Loader2, Plus, Trash2, Users } from "lucide-react";
import { resourcesApi, type ResourceOverview } from "@/lib/api/resources";
import { industryFeaturesApi } from "@/lib/api/industryFeatures";

export function ResourcesCard() {
  const [available, setAvailable] = useState(false);
  const [open, setOpen] = useState(false);
  const [data, setData] = useState<ResourceOverview | null>(null);
  const [name, setName] = useState("");
  const [error, setError] = useState<string | null>(null);

  useEffect(() => {
    Promise.all([industryFeaturesApi.isAvailable("resources"), industryFeaturesApi.isAvailable("partner_booking")])
      .then(([a, b]) => setAvailable(a || b));
  }, []);

  const load = useCallback(() => { resourcesApi.get().then(setData).catch(() => setData(null)); }, []);
  useEffect(() => { if (open && !data) load(); }, [open, data, load]);

  if (!available) return null;

  const fail = (err: any) => setError(err?.response?.data?.message ?? "Das hat nicht geklappt.");

  async function add() {
    if (!name.trim()) return;
    try { await resourcesApi.create(name.trim()); setName(""); load(); } catch (err) { fail(err); }
  }

  async function toggleRoom(serviceId: string, roomId: string, current: string[]) {
    const next = current.includes(roomId) ? current.filter((x) => x !== roomId) : [...current, roomId];
    setData((d) => d && { ...d, services: d.services.map((s) => (s.id === serviceId ? { ...s, resourceIds: next } : s)) });
    try { await resourcesApi.setService(serviceId, { resourceIds: next }); } catch (err) { fail(err); load(); }
  }

  async function togglePartner(serviceId: string, partner: boolean) {
    setData((d) => d && { ...d, services: d.services.map((s) => (s.id === serviceId ? { ...s, requiredStaff: partner ? 2 : 1 } : s)) });
    try { await resourcesApi.setService(serviceId, { requiredStaff: partner ? 2 : 1 }); } catch (err) { fail(err); load(); }
  }

  const activeRooms = data?.resources.filter((r) => r.isActive) ?? [];

  return (
    <div className="mb-6 bg-white rounded-xl border border-[#ECEBF2]/60 shadow-sm">
      <button type="button" onClick={() => setOpen(!open)} className="w-full flex items-center justify-between gap-3 p-4 text-left">
        <span>
          <span className="font-semibold text-[#1E1E1E] text-sm flex items-center gap-2"><DoorOpen size={15} className="text-[#6355E4]" /> Räume & Liegen{data?.partnerAvailable ? " · Partnermassage" : ""}</span>
          <span className="block text-xs text-gb-textSecondary mt-0.5">
            Leistungen brauchen einen freien Raum bzw. eine Liege – freie Zeiten berücksichtigen das automatisch, der Raum wird beim Buchen zugeteilt.
          </span>
        </span>
        {open ? <ChevronUp size={18} className="text-gb-textSecondary" /> : <ChevronDown size={18} className="text-gb-textSecondary" />}
      </button>
      {open && (
        <div className="px-4 pb-4 space-y-4">
          {error && <p className="text-xs text-red-600">{error}</p>}
          {!data ? <Loader2 size={16} className="animate-spin text-gb-textSecondary" /> : (
            <>
              {data.roomsAvailable && (
                <div>
                  <p className="text-xs font-semibold text-[#1E1E1E] mb-1.5">Räume / Liegen</p>
                  <div className="flex flex-wrap gap-2 items-center">
                    {data.resources.map((r) => (
                      <span key={r.id} className={`inline-flex items-center gap-1 px-2.5 py-1 rounded-lg text-xs border ${r.isActive ? "border-[#ECEBF2]" : "border-dashed border-[#ECEBF2] text-gb-textSecondary"}`}>
                        {r.name}{!r.isActive && " (inaktiv)"}
                        <button type="button" title="Entfernen" onClick={() => resourcesApi.remove(r.id).then(load).catch(fail)} className="text-gb-textSecondary hover:text-red-600"><Trash2 size={11} /></button>
                      </span>
                    ))}
                    <input value={name} onChange={(e) => setName(e.target.value)} onKeyDown={(e) => e.key === "Enter" && add()} maxLength={100}
                      placeholder="z. B. Raum 1, Liege 2" className="border border-[#ECEBF2] rounded-lg px-2.5 py-1 text-sm w-40" />
                    <button type="button" onClick={add} disabled={!name.trim()} className="px-2.5 py-1 rounded-lg text-xs font-semibold bg-[#6355E4] text-white disabled:opacity-40 inline-flex items-center gap-1"><Plus size={11} /> Hinzufügen</button>
                  </div>
                </div>
              )}
              <ul className="divide-y divide-[#ECEBF2]">
                {data.services.map((s) => (
                  <li key={s.id} className={`py-2 flex flex-col sm:flex-row sm:items-center gap-2 ${s.isActive ? "" : "opacity-60"}`}>
                    <span className="flex-1 min-w-0">
                      <span className="text-sm font-medium text-[#1E1E1E]">{s.name}</span>
                      <span className="block text-[11px] text-gb-textSecondary">{s.categoryName}{s.resourceIds.length === 0 ? " · kein Raum nötig" : ""}</span>
                    </span>
                    {data.roomsAvailable && activeRooms.length > 0 && (
                      <span className="flex flex-wrap gap-1">
                        {activeRooms.map((r) => {
                          const on = s.resourceIds.includes(r.id);
                          return (
                            <button key={r.id} type="button" onClick={() => toggleRoom(s.id, r.id, s.resourceIds)}
                              className={`px-2 py-0.5 rounded-md text-[11px] font-semibold border ${on ? "border-[#6355E4] text-[#6355E4] bg-[#6355E4]/5" : "border-[#ECEBF2] text-gb-textSecondary"}`}>
                              {r.name}
                            </button>
                          );
                        })}
                      </span>
                    )}
                    {data.partnerAvailable && (
                      <label className="flex items-center gap-1 text-[11px] text-gb-textSecondary whitespace-nowrap">
                        <input type="checkbox" checked={s.requiredStaff === 2} onChange={(e) => togglePartner(s.id, e.target.checked)} />
                        <Users size={12} /> 2 Personen
                      </label>
                    )}
                  </li>
                ))}
              </ul>
              <p className="text-[11px] text-gb-textSecondary">Mehrere Räume bei einer Leistung = einer davon muss frei sein. „2 Personen“ = Partnermassage: eine zweite Therapeut:in wird automatisch zugeteilt und ist für den Termin belegt.</p>
            </>
          )}
        </div>
      )}
    </div>
  );
}
