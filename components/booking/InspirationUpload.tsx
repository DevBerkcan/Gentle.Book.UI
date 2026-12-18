// components/booking/InspirationUpload.tsx
// Nails: right after booking online the customer may add up to 3 photos of her wish design.
"use client";

import { useEffect, useState } from "react";
import { ImagePlus, Loader2, CheckCircle } from "lucide-react";
import { inspirationApi } from "@/lib/api/inspiration";

export function InspirationUpload({ bookingId, color }: { bookingId: string; color: string }) {
  const [status, setStatus] = useState<{ canUpload: boolean; uploaded: number; maxFiles: number } | null>(null);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);

  useEffect(() => { inspirationApi.publicStatus(bookingId).then(setStatus).catch(() => setStatus(null)); }, [bookingId]);

  if (!status || (!status.canUpload && status.uploaded === 0)) return null;

  async function upload(list: FileList | null) {
    if (!list || !status) return;
    const files = Array.from(list).slice(0, status.maxFiles - status.uploaded);
    if (files.some((f) => f.size > 8 * 1024 * 1024)) { setError("Ein Bild darf höchstens 8 MB groß sein."); return; }
    setBusy(true);
    setError(null);
    try {
      const r = await inspirationApi.upload(bookingId, files);
      setStatus({ ...status, uploaded: r.uploaded, canUpload: r.uploaded < status.maxFiles });
    } catch (err: any) {
      setError(err?.response?.data?.message ?? "Das Hochladen hat nicht geklappt.");
    } finally {
      setBusy(false);
    }
  }

  return (
    <div className="p-4 rounded-2xl border-2 border-dashed" style={{ borderColor: color }}>
      <p className="font-semibold text-[#14162B] text-sm">Wunschdesign zeigen?</p>
      <p className="text-xs text-gray-500 mt-0.5">Lade bis zu {status.maxFiles} Inspirationsbilder hoch – das Studio sieht sie vor deinem Termin.</p>
      {status.uploaded > 0 && <p className="text-xs text-emerald-700 mt-2 flex items-center gap-1"><CheckCircle size={13} /> {status.uploaded} Bild{status.uploaded === 1 ? "" : "er"} hochgeladen</p>}
      {status.canUpload && (
        <label className="mt-2 inline-flex items-center gap-1.5 text-sm font-semibold cursor-pointer" style={{ color }}>
          {busy ? <Loader2 size={15} className="animate-spin" /> : <ImagePlus size={15} />} Bilder auswählen
          <input type="file" accept="image/jpeg,image/png,image/webp" multiple className="hidden" disabled={busy} onChange={(e) => upload(e.target.files)} />
        </label>
      )}
      {error && <p className="text-xs text-red-600 mt-1">{error}</p>}
    </div>
  );
}
