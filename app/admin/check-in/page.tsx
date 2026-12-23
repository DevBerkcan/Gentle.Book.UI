// app/admin/check-in/page.tsx
// Wallet-Check-in at the front desk: scan the QR code on the customer's Apple/Google Wallet card
// with the camera (jsQR — iOS Safari has no BarcodeDetector), or use a handheld scanner / type the
// code, then mark today's appointment as "angekommen".
"use client";

import { useCallback, useEffect, useRef, useState } from "react";
import Link from "next/link";
import { ScanLine, Camera, CameraOff, Loader2, Check, RotateCcw, UserRound, Ticket, Stamp, Clock } from "lucide-react";
import { checkInApi, type CheckInLookup, type CheckInBooking } from "@/lib/api/checkIn";

const card = "bg-white rounded-xl border border-[#ECEBF2] p-5";
const fmtTime = (v: string) => new Date(v).toLocaleTimeString("de-DE", { hour: "2-digit", minute: "2-digit" });
const euro = (v: number) => v.toLocaleString("de-DE", { style: "currency", currency: "EUR" });

function voucherText(v: CheckInLookup["vouchers"][number]) {
  if (v.remainingSessions != null) return `${v.remainingSessions} Sitzung(en) übrig`;
  if (v.percentageValue != null) return `${v.percentageValue} % Rabatt`;
  if (v.remainingAmount != null) return `${euro(v.remainingAmount)} Guthaben`;
  return v.type;
}

export default function CheckInPage() {
  const videoRef = useRef<HTMLVideoElement>(null);
  const canvasRef = useRef<HTMLCanvasElement | null>(null);
  const streamRef = useRef<MediaStream | null>(null);
  const rafRef = useRef<number | null>(null);
  const busyRef = useRef(false);
  const inputRef = useRef<HTMLInputElement>(null);

  const [scanning, setScanning] = useState(false);
  const [cameraError, setCameraError] = useState<string | null>(null);
  const [code, setCode] = useState("");
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [result, setResult] = useState<CheckInLookup | null>(null);
  const [busyBooking, setBusyBooking] = useState<string | null>(null);

  const stopCamera = useCallback(() => {
    if (rafRef.current != null) cancelAnimationFrame(rafRef.current);
    rafRef.current = null;
    streamRef.current?.getTracks().forEach((t) => t.stop());
    streamRef.current = null;
    if (videoRef.current) videoRef.current.srcObject = null;
    setScanning(false);
  }, []);

  useEffect(() => stopCamera, [stopCamera]);

  const lookup = useCallback(async (value: string) => {
    if (!value.trim() || busyRef.current) return;
    busyRef.current = true;
    setLoading(true);
    setError(null);
    try {
      setResult(await checkInApi.lookup(value));
      setCode("");
    } catch (err: any) {
      setResult(null);
      setError(err?.response?.data?.message ?? "Die Karte konnte nicht geprüft werden.");
    } finally {
      setLoading(false);
      busyRef.current = false;
    }
  }, []);

  async function startCamera() {
    setCameraError(null);
    setError(null);
    if (!navigator.mediaDevices?.getUserMedia) {
      setCameraError("Dieses Gerät oder dieser Browser erlaubt keinen Kamerazugriff. Bitte den Code eintippen oder einen Handscanner nutzen.");
      return;
    }
    try {
      const stream = await navigator.mediaDevices.getUserMedia({ video: { facingMode: { ideal: "environment" } }, audio: false });
      streamRef.current = stream;
      const video = videoRef.current!;
      video.srcObject = stream;
      video.setAttribute("playsinline", "true");
      await video.play();
      setScanning(true);

      const jsQR = (await import("jsqr")).default;
      const canvas = canvasRef.current ?? (canvasRef.current = document.createElement("canvas"));
      const ctx = canvas.getContext("2d", { willReadFrequently: true })!;
      let last = 0;

      const tick = (now: number) => {
        if (!streamRef.current) return;
        rafRef.current = requestAnimationFrame(tick);
        if (now - last < 150 || video.readyState < 2 || busyRef.current) return;
        last = now;
        const scale = Math.min(1, 640 / Math.max(video.videoWidth, video.videoHeight));
        canvas.width = Math.round(video.videoWidth * scale);
        canvas.height = Math.round(video.videoHeight * scale);
        ctx.drawImage(video, 0, 0, canvas.width, canvas.height);
        const img = ctx.getImageData(0, 0, canvas.width, canvas.height);
        const hit = jsQR(img.data, img.width, img.height, { inversionAttempts: "dontInvert" });
        if (hit?.data) {
          stopCamera();
          if (navigator.vibrate) navigator.vibrate(60);
          lookup(hit.data);
        }
      };
      rafRef.current = requestAnimationFrame(tick);
    } catch (err: any) {
      stopCamera();
      setCameraError(err?.name === "NotAllowedError"
        ? "Kamerazugriff wurde nicht erlaubt. Bitte in den Browser-Einstellungen freigeben oder den Code eintippen."
        : "Die Kamera konnte nicht gestartet werden. Bitte den Code eintippen oder einen Handscanner nutzen.");
    }
  }

  async function setCheckedIn(b: CheckInBooking, value: boolean) {
    setBusyBooking(b.id);
    setError(null);
    try {
      const r = value ? await checkInApi.checkIn(b.id) : await checkInApi.undo(b.id);
      setResult((prev) => prev && { ...prev, bookings: prev.bookings.map((x) => (x.id === b.id ? { ...x, checkedInAt: r.checkedInAt } : x)) });
    } catch (err: any) {
      setError(err?.response?.data?.message ?? "Das hat nicht geklappt.");
    } finally {
      setBusyBooking(null);
    }
  }

  function next() {
    setResult(null);
    setError(null);
    inputRef.current?.focus();
  }

  return (
    <div className="p-4 md:p-8 max-w-3xl mx-auto space-y-5">
      <div>
        <h1 className="text-2xl font-bold text-[#1E1E1E] flex items-center gap-2"><ScanLine className="text-[#6355E4]" /> Check-in</h1>
        <p className="text-sm text-gb-textSecondary mt-1">
          QR-Code der Kundenkarte aus Apple Wallet oder Google Wallet scannen und den heutigen Termin als angekommen markieren.
        </p>
      </div>

      <div className={card + " space-y-4"}>
        <div hidden={!scanning} className="relative overflow-hidden rounded-lg bg-[#111] aspect-[4/3]">
          <video ref={videoRef} muted playsInline className="absolute inset-0 w-full h-full object-cover" />
          <div className="absolute inset-0 flex items-center justify-center pointer-events-none">
            <div className="w-1/2 aspect-square rounded-2xl border-4 border-white/80 shadow-[0_0_0_9999px_rgba(0,0,0,0.35)]" />
          </div>
        </div>

        <div className="flex flex-wrap gap-2">
          {scanning ? (
            <button onClick={stopCamera} className="inline-flex items-center gap-2 rounded-lg border border-[#ECEBF2] px-4 py-2.5 text-sm font-semibold text-[#1E1E1E] hover:bg-[#F6F5FA]">
              <CameraOff size={16} /> Kamera beenden
            </button>
          ) : (
            <button onClick={startCamera} className="inline-flex items-center gap-2 rounded-lg bg-[#6355E4] px-4 py-2.5 text-sm font-semibold text-white hover:bg-[#5446d4]">
              <Camera size={16} /> Karte scannen
            </button>
          )}
        </div>
        {cameraError && <p className="text-sm text-[#B45309]">{cameraError}</p>}

        <form onSubmit={(e) => { e.preventDefault(); lookup(code); }} className="flex gap-2">
          <input
            ref={inputRef}
            value={code}
            onChange={(e) => setCode(e.target.value)}
            placeholder="Code oder Link der Karte (auch per Handscanner)"
            autoComplete="off"
            className="flex-1 min-w-0 rounded-lg border border-[#ECEBF2] px-3 py-2.5 text-sm focus:outline-none focus:ring-2 focus:ring-[#6355E4]/30"
          />
          <button type="submit" disabled={loading || !code.trim()} className="rounded-lg border border-[#ECEBF2] px-4 py-2.5 text-sm font-semibold text-[#1E1E1E] hover:bg-[#F6F5FA] disabled:opacity-50">
            Prüfen
          </button>
        </form>
      </div>

      {loading && <div className="flex items-center gap-2 text-sm text-gb-textSecondary"><Loader2 size={16} className="animate-spin" /> Karte wird geprüft …</div>}
      {error && <div className="rounded-lg border border-[#FECACA] bg-[#FEF2F2] px-4 py-3 text-sm text-[#B91C1C]">{error}</div>}

      {result && (
        <div className={card + " space-y-4"}>
          <div className="flex items-start justify-between gap-3">
            <div className="flex items-center gap-3">
              <div className="h-11 w-11 rounded-full bg-[#EFEDFC] flex items-center justify-center text-[#6355E4]"><UserRound size={22} /></div>
              <div>
                <div className="text-lg font-bold text-[#1E1E1E]">{result.customer.firstName} {result.customer.lastName}</div>
                {result.customer.phone && <div className="text-sm text-gb-textSecondary">{result.customer.phone}</div>}
              </div>
            </div>
            <Link href={`/admin/customers?customer=${result.customer.id}`} className="text-sm font-semibold text-[#6355E4] hover:underline whitespace-nowrap">
              Kundenakte
            </Link>
          </div>

          <div className="space-y-2">
            <div className="text-xs font-semibold uppercase tracking-wide text-gb-textSecondary">Termine heute</div>
            {result.bookings.length === 0 ? (
              <p className="text-sm text-gb-textSecondary">Für heute ist kein Termin eingetragen, den du sehen darfst.</p>
            ) : (
              result.bookings.map((b) => {
                const open = b.status === "Pending" || b.status === "Confirmed";
                return (
                  <div key={b.id} className={`rounded-lg border p-3 flex flex-wrap items-center justify-between gap-3 ${b.checkedInAt ? "border-[#A7F3D0] bg-[#ECFDF5]" : "border-[#ECEBF2]"}`}>
                    <div>
                      <div className="font-semibold text-[#1E1E1E] flex items-center gap-1.5"><Clock size={14} className="text-gb-textSecondary" /> {b.startTime}–{b.endTime} · {b.serviceName}</div>
                      <div className="text-sm text-gb-textSecondary">
                        {b.employeeName ? `bei ${b.employeeName}` : "ohne feste Zuordnung"}
                        {b.status === "Pending" && " · noch unbestätigt"}
                        {b.status === "Completed" && " · abgeschlossen"}
                        {b.status === "NoShow" && " · als nicht erschienen markiert"}
                      </div>
                      {b.customerNotes && <div className="text-sm text-[#1E1E1E] mt-1">„{b.customerNotes}“</div>}
                    </div>
                    {b.checkedInAt ? (
                      <div className="flex items-center gap-3">
                        <span className="inline-flex items-center gap-1 text-sm font-semibold text-[#047857]"><Check size={16} /> angekommen {fmtTime(b.checkedInAt)}</span>
                        <button onClick={() => setCheckedIn(b, false)} disabled={busyBooking === b.id} title="Check-in zurücknehmen" className="text-gb-textSecondary hover:text-[#1E1E1E] disabled:opacity-50">
                          <RotateCcw size={16} />
                        </button>
                      </div>
                    ) : open ? (
                      <button onClick={() => setCheckedIn(b, true)} disabled={busyBooking === b.id} className="inline-flex items-center gap-2 rounded-lg bg-[#047857] px-4 py-2.5 text-sm font-semibold text-white hover:bg-[#065f46] disabled:opacity-60">
                        {busyBooking === b.id ? <Loader2 size={16} className="animate-spin" /> : <Check size={16} />} Als angekommen markieren
                      </button>
                    ) : null}
                  </div>
                );
              })
            )}
          </div>

          {(result.stamps || result.vouchers.length > 0) && (
            <div className="grid gap-2 sm:grid-cols-2">
              {result.stamps && (
                <div className="rounded-lg bg-[#F6F5FA] p-3 text-sm">
                  <div className="font-semibold text-[#1E1E1E] flex items-center gap-1.5"><Stamp size={15} /> Stempelkarte {result.stamps.current}/{result.stamps.target}</div>
                  <div className="text-gb-textSecondary">Belohnung: {result.stamps.rewardLabel}</div>
                </div>
              )}
              {result.vouchers.map((v) => (
                <div key={v.code} className="rounded-lg bg-[#F6F5FA] p-3 text-sm">
                  <div className="font-semibold text-[#1E1E1E] flex items-center gap-1.5"><Ticket size={15} /> Gutschein {v.code}</div>
                  <div className="text-gb-textSecondary">{voucherText(v)}{v.expiresAt ? ` · gültig bis ${new Date(v.expiresAt).toLocaleDateString("de-DE")}` : ""}</div>
                </div>
              ))}
            </div>
          )}

          <button onClick={next} className="text-sm font-semibold text-[#6355E4] hover:underline">Nächste Karte</button>
        </div>
      )}
    </div>
  );
}
