// app/admin/requests/page.tsx
// Tattoo: Anfragen mit Referenzbildern — read, look at the images, answer with a price range and
// booking link, set the status. The owner switches the feature on.
"use client";

import { useCallback, useEffect, useState } from "react";
import { Inbox, Loader2, ExternalLink, Send, Trash2 } from "lucide-react";
import { bookingRequestsApi, type BookingRequestItem, type RequestSettings } from "@/lib/api/bookingRequests";
import { useConfirm } from "@/components/ConfirmDialog";
import { useAuth } from "@/lib/contexts/AuthContext";

const card = "bg-white rounded-xl border border-[#ECEBF2] p-5";
const STATUS: Record<string, { label: string; cls: string }> = {
  New: { label: "Neu", cls: "bg-[#6355E4]/10 text-[#6355E4]" },
  Answered: { label: "Beantwortet", cls: "bg-amber-50 text-amber-700" },
  Accepted: { label: "Angenommen", cls: "bg-emerald-50 text-emerald-700" },
  Declined: { label: "Abgelehnt", cls: "bg-red-50 text-red-600" },
  Archived: { label: "Archiviert", cls: "bg-gray-100 text-gray-600" },
};

export default function RequestsPage() {
  const { isEmployee } = useAuth();
  const { confirm, dialog } = useConfirm();
  const [settings, setSettings] = useState<RequestSettings | null>(null);
  const [filter, setFilter] = useState("open");
  const [items, setItems] = useState<BookingRequestItem[] | null>(null);
  const [selected, setSelected] = useState<BookingRequestItem | null>(null);
  const [error, setError] = useState<string | null>(null);

  const load = useCallback(() => {
    bookingRequestsApi.list(filter).then((d) => setItems(d.items)).catch((err) => setError(err?.response?.data?.message ?? "Laden fehlgeschlagen."));
  }, [filter]);

  useEffect(() => { bookingRequestsApi.settings().then(setSettings).catch(() => setSettings(null)); }, []);
  useEffect(() => { if (settings?.enabled) load(); }, [settings?.enabled, load]);

  async function toggle() {
    if (!settings) return;
    setSettings(await bookingRequestsApi.updateSettings(!settings.enabled));
  }

  if (!settings) return <div className="p-8 text-sm text-gb-textSecondary">Anfragen gibt es nur für Tattoostudios.</div>;
  const publicUrl = typeof window !== "undefined" ? `${window.location.origin}/booking/${settings.slug}/anfrage` : "";

  return (
    <div className="p-4 md:p-8 max-w-5xl mx-auto space-y-5">
      {dialog}
      <div>
        <h1 className="text-2xl font-bold text-[#1E1E1E] flex items-center gap-2"><Inbox className="text-[#6355E4]" /> Anfragen</h1>
        <p className="text-sm text-gb-textSecondary mt-1">Kundinnen schicken Idee, Körperstelle, Größe und Referenzbilder – du antwortest mit Preisrahmen und Buchungslink.</p>
      </div>

      <div className={`${card} flex flex-col sm:flex-row sm:items-center justify-between gap-3`}>
        <div className="text-sm">
          <p className="font-semibold">Anfrageformular {settings.enabled ? "aktiv" : "aus"}</p>
          {settings.enabled && <a href={publicUrl} target="_blank" rel="noreferrer" className="text-xs text-[#6355E4] font-semibold inline-flex items-center gap-1 break-all"><ExternalLink size={12} /> {publicUrl}</a>}
        </div>
        {settings.canToggle && (
          <button type="button" onClick={toggle} className={settings.enabled ? "px-4 py-2 rounded-lg text-sm font-semibold border border-[#ECEBF2]" : "px-4 py-2 rounded-lg text-sm font-semibold bg-[#6355E4] text-white"}>
            {settings.enabled ? "Ausschalten" : "Einschalten"}
          </button>
        )}
      </div>
      {error && <p className="text-sm text-red-600">{error}</p>}

      {settings.enabled && (
        <div className="grid md:grid-cols-5 gap-4">
          <div className={`${card} md:col-span-2 p-3`}>
            <div className="flex gap-1 mb-2">
              {[["open", "Offen"], ["Accepted", "Angenommen"], ["all", "Alle"]].map(([k, l]) => (
                <button key={k} type="button" onClick={() => { setFilter(k); setSelected(null); }}
                  className={`px-2.5 py-1 rounded-lg text-xs font-semibold ${filter === k ? "bg-[#6355E4] text-white" : "text-gb-textSecondary hover:bg-[#F6F5FA]"}`}>{l}</button>
              ))}
            </div>
            {!items ? <Loader2 className="animate-spin text-gb-textSecondary" size={16} /> : items.length === 0 ? <p className="text-sm text-gb-textSecondary p-2">Keine Anfragen.</p> : (
              <ul className="divide-y divide-[#ECEBF2]">
                {items.map((r) => (
                  <li key={r.id}>
                    <button type="button" onClick={() => setSelected(r)} className={`w-full text-left px-2 py-2 rounded-lg ${selected?.id === r.id ? "bg-[#F6F5FA]" : ""}`}>
                      <span className="flex items-center justify-between gap-2">
                        <span className="text-sm font-medium truncate">{r.name}</span>
                        <span className={`text-[10px] font-semibold px-2 py-0.5 rounded-full ${STATUS[r.status]?.cls}`}>{STATUS[r.status]?.label ?? r.status}</span>
                      </span>
                      <span className="block text-[11px] text-gb-textSecondary truncate">{new Date(r.createdAt).toLocaleDateString("de-DE")} · {r.placement ?? r.description.slice(0, 40)}</span>
                    </button>
                  </li>
                ))}
              </ul>
            )}
          </div>
          <div className="md:col-span-3">
            {selected ? (
              <RequestDetail key={selected.id} r={selected} canDelete={!isEmployee}
                onChanged={() => { load(); setSelected(null); }}
                confirmDelete={() => confirm({ title: "Anfrage löschen?", message: "Die Anfrage und alle Referenzbilder werden endgültig gelöscht.", variant: "danger" })} />
            ) : <div className={`${card} text-sm text-gb-textSecondary`}>Anfrage links auswählen.</div>}
          </div>
        </div>
      )}
    </div>
  );
}

function RequestDetail({ r, canDelete, onChanged, confirmDelete }: { r: BookingRequestItem; canDelete: boolean; onChanged: () => void; confirmDelete: () => Promise<boolean> }) {
  const [images, setImages] = useState<string[]>([]);
  const [reply, setReply] = useState(r.reply ?? "");
  const [from, setFrom] = useState(r.priceFrom != null ? String(r.priceFrom) : "");
  const [to, setTo] = useState(r.priceTo != null ? String(r.priceTo) : "");
  const [link, setLink] = useState(true);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);

  useEffect(() => {
    let urls: string[] = [];
    Promise.all(r.images.map((f) => bookingRequestsApi.imageUrl(r.id, f).catch(() => ""))).then((u) => { urls = u; setImages(u.filter(Boolean)); });
    return () => urls.forEach((u) => u && URL.revokeObjectURL(u));
  }, [r.id, r.images]);

  async function send() {
    setBusy(true);
    setError(null);
    try {
      await bookingRequestsApi.reply(r.id, { reply, priceFrom: from ? Number(from.replace(",", ".")) : null, priceTo: to ? Number(to.replace(",", ".")) : null, includeBookingLink: link });
      onChanged();
    } catch (err: any) {
      setError(err?.response?.data?.message ?? "Senden fehlgeschlagen.");
    } finally {
      setBusy(false);
    }
  }

  async function status(s: string) {
    await bookingRequestsApi.setStatus(r.id, s).catch(() => {});
    onChanged();
  }

  async function remove() {
    if (!(await confirmDelete())) return;
    await bookingRequestsApi.remove(r.id).catch(() => {});
    onChanged();
  }

  return (
    <div className={`${card} space-y-3`}>
      <div className="flex items-start justify-between gap-2">
        <div>
          <p className="font-semibold text-[#1E1E1E]">{r.name}</p>
          <p className="text-xs text-gb-textSecondary"><a href={`mailto:${r.email}`} className="underline">{r.email}</a>{r.phone ? ` · ${r.phone}` : ""} · {new Date(r.createdAt).toLocaleString("de-DE")}</p>
        </div>
        {canDelete && <button type="button" onClick={remove} title="Löschen" className="p-1 text-gb-textSecondary hover:text-red-600"><Trash2 size={15} /></button>}
      </div>
      <p className="text-xs text-gb-textSecondary">{[r.placement && `Stelle: ${r.placement}`, r.size && `Größe: ${r.size}`, r.style && `Stil: ${r.style}`, r.preferredEmployee && `Wunsch: ${r.preferredEmployee}`].filter(Boolean).join(" · ")}</p>
      <p className="text-sm whitespace-pre-line text-[#1E1E1E]">{r.description}</p>
      {images.length > 0 && (
        <div className="grid grid-cols-3 gap-2">
          {images.map((u, i) => <a key={i} href={u} target="_blank" rel="noreferrer"><img src={u} alt={`Referenzbild ${i + 1}`} className="w-full h-28 object-cover rounded-lg border border-[#ECEBF2]" /></a>)}
        </div>
      )}
      <div className="border-t border-[#ECEBF2] pt-3 space-y-2">
        <textarea value={reply} onChange={(e) => setReply(e.target.value)} rows={4} maxLength={4000} placeholder="Antwort, z. B. Dauer, nächste freie Termine, Hinweise zur Vorbereitung"
          className="w-full border border-[#ECEBF2] rounded-lg px-2.5 py-2 text-sm" />
        <div className="flex flex-wrap items-center gap-2 text-sm">
          <span className="text-xs text-gb-textSecondary">Preis von</span>
          <input value={from} onChange={(e) => setFrom(e.target.value)} inputMode="decimal" className="w-20 border border-[#ECEBF2] rounded-lg px-2 py-1" />
          <span className="text-xs text-gb-textSecondary">bis</span>
          <input value={to} onChange={(e) => setTo(e.target.value)} inputMode="decimal" className="w-20 border border-[#ECEBF2] rounded-lg px-2 py-1" />
          <label className="flex items-center gap-1 text-xs text-gb-textSecondary"><input type="checkbox" checked={link} onChange={(e) => setLink(e.target.checked)} /> Buchungslink mitschicken</label>
        </div>
        {error && <p className="text-xs text-red-600">{error}</p>}
        <div className="flex flex-wrap gap-2 justify-between">
          <div className="flex gap-1">
            {["Accepted", "Declined", "Archived"].map((s) => (
              <button key={s} type="button" onClick={() => status(s)} className="px-2.5 py-1 rounded-lg text-xs font-semibold border border-[#ECEBF2] hover:bg-[#F6F5FA]">{STATUS[s].label}</button>
            ))}
          </div>
          <button type="button" onClick={send} disabled={busy || !reply.trim()}
            className="px-3 py-1.5 rounded-lg text-xs font-semibold bg-[#6355E4] text-white disabled:opacity-40 inline-flex items-center gap-1">
            {busy ? <Loader2 size={12} className="animate-spin" /> : <Send size={12} />} Antwort senden
          </button>
        </div>
      </div>
    </div>
  );
}
