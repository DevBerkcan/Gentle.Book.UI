// components/admin/nisv/NisvShared.tsx
// Shared building blocks of the NiSV module: signature pad, printable protocol, small UI atoms.
"use client";

import { useEffect, useRef, useState } from "react";
import { Eraser } from "lucide-react";
import { NISV_TECH_LABELS, type NisvConsultation, type NisvTreatment } from "@/lib/api/nisv";

export const inputCls = "mt-1 w-full border border-[#ECEBF2] rounded-lg px-2.5 py-2 text-sm text-[#1E1E1E] bg-white";
export const labelCls = "block text-xs font-medium text-gb-textSecondary";
export const primaryBtn = "px-3 py-1.5 rounded-lg text-xs font-semibold bg-[#6355E4] text-white hover:bg-[#5145c9] disabled:opacity-40";
export const ghostBtn = "px-3 py-1.5 rounded-lg text-xs font-semibold text-gb-textSecondary hover:bg-[#F6F5FA]";

export function formatDate(value: string | null | undefined): string {
  if (!value) return "–";
  const d = new Date(value.length === 10 ? `${value}T00:00:00` : value);
  return Number.isNaN(d.getTime()) ? value : d.toLocaleDateString("de-DE");
}

export function formatDateTime(value: string | null | undefined): string {
  if (!value) return "–";
  const d = new Date(value);
  return Number.isNaN(d.getTime()) ? value : d.toLocaleString("de-DE", { dateStyle: "medium", timeStyle: "short" });
}

/** Today as yyyy-MM-dd in local time (for <input type="date"> defaults/max). */
export function todayIso(): string {
  const d = new Date();
  return `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, "0")}-${String(d.getDate()).padStart(2, "0")}`;
}

/** Handwritten signature on a tablet/phone/mouse. Calls onChange with a PNG data URL, or null when cleared. */
export function SignaturePad({ onChange }: { onChange: (dataUrl: string | null) => void }) {
  const canvasRef = useRef<HTMLCanvasElement>(null);
  const drawing = useRef(false);
  const [empty, setEmpty] = useState(true);

  useEffect(() => {
    const canvas = canvasRef.current;
    if (!canvas) return;
    const ctx = canvas.getContext("2d");
    if (!ctx) return;
    ctx.lineWidth = 2.2;
    ctx.lineCap = "round";
    ctx.lineJoin = "round";
    ctx.strokeStyle = "#14162B";
  }, []);

  const point = (e: React.PointerEvent<HTMLCanvasElement>) => {
    const canvas = canvasRef.current!;
    const rect = canvas.getBoundingClientRect();
    return { x: ((e.clientX - rect.left) / rect.width) * canvas.width, y: ((e.clientY - rect.top) / rect.height) * canvas.height };
  };

  const start = (e: React.PointerEvent<HTMLCanvasElement>) => {
    const ctx = canvasRef.current?.getContext("2d");
    if (!ctx) return;
    e.currentTarget.setPointerCapture(e.pointerId);
    drawing.current = true;
    const p = point(e);
    ctx.beginPath();
    ctx.moveTo(p.x, p.y);
  };

  const move = (e: React.PointerEvent<HTMLCanvasElement>) => {
    if (!drawing.current) return;
    const ctx = canvasRef.current?.getContext("2d");
    if (!ctx) return;
    const p = point(e);
    ctx.lineTo(p.x, p.y);
    ctx.stroke();
  };

  const end = () => {
    if (!drawing.current) return;
    drawing.current = false;
    setEmpty(false);
    onChange(canvasRef.current?.toDataURL("image/png") ?? null);
  };

  const clear = () => {
    const canvas = canvasRef.current;
    canvas?.getContext("2d")?.clearRect(0, 0, canvas.width, canvas.height);
    setEmpty(true);
    onChange(null);
  };

  return (
    <div>
      <div className="relative rounded-lg border-2 border-dashed border-[#ECEBF2] bg-white">
        <canvas
          ref={canvasRef}
          width={600}
          height={180}
          className="w-full h-[140px] touch-none cursor-crosshair"
          onPointerDown={start}
          onPointerMove={move}
          onPointerUp={end}
          onPointerLeave={end}
          aria-label="Unterschriftenfeld"
        />
        {empty && (
          <span className="pointer-events-none absolute inset-0 flex items-center justify-center text-xs text-gb-textSecondary">
            Hier unterschreiben (Finger, Stift oder Maus)
          </span>
        )}
      </div>
      <button type="button" onClick={clear} className="mt-1 flex items-center gap-1 text-[11px] font-semibold text-gb-textSecondary hover:text-[#1E1E1E]">
        <Eraser size={12} /> Unterschrift löschen
      </button>
    </div>
  );
}

const esc = (v: string | null | undefined) =>
  (v ?? "").replace(/&/g, "&amp;").replace(/</g, "&lt;").replace(/>/g, "&gt;").replace(/"/g, "&quot;");

const row = (label: string, value: string | null | undefined) =>
  `<tr><th>${esc(label)}</th><td>${esc(value) || "–"}</td></tr>`;

const yesNo = (b: boolean) => (b ? "Ja" : "Nein");

function openPrintWindow(title: string, body: string, studioName?: string | null) {
  const w = window.open("", "_blank", "width=900,height=1000");
  if (!w) return false;
  w.document.write(`<!DOCTYPE html><html lang="de"><head><meta charset="utf-8"><title>${esc(title)}</title>
<style>
  body{font-family:Arial,Helvetica,sans-serif;color:#14162B;margin:32px;font-size:12.5px}
  h1{font-size:18px;margin:0 0 4px} h2{font-size:14px;margin:22px 0 6px;border-bottom:1px solid #ccc;padding-bottom:3px}
  .meta{color:#555;margin-bottom:16px} table{width:100%;border-collapse:collapse}
  th{width:36%;text-align:left;vertical-align:top;padding:4px 8px 4px 0;color:#444;font-weight:600}
  td{padding:4px 0;white-space:pre-wrap} .void{border:2px solid #c00;color:#c00;padding:8px;margin:12px 0;font-weight:bold}
  .sig{margin-top:8px;border-bottom:1px solid #333;height:110px} .sig img{max-height:110px}
  .foot{margin-top:28px;color:#777;font-size:11px}
  @media print{body{margin:12mm}.noprint{display:none}}
</style></head><body>
<p class="noprint"><button onclick="window.print()">Drucken / als PDF speichern</button></p>
${studioName ? `<div class="meta">${esc(studioName)}</div>` : ""}
${body}
<p class="foot">Erstellt mit GentleBook · Aufbewahrung gemäß § 3 Abs. 2 NiSV</p>
</body></html>`);
  w.document.close();
  w.focus();
  return true;
}

export function printConsultation(c: NisvConsultation, studioName?: string | null) {
  const body = `
<h1>Beratungsprotokoll und Einverständniserklärung</h1>
<div class="meta">nach § 3 Abs. 1 Nr. 6 und Abs. 2 NiSV · ${esc(NISV_TECH_LABELS[c.technology])}</div>
${c.voidedAt ? `<div class="void">STORNIERT am ${esc(formatDateTime(c.voidedAt))}: ${esc(c.voidReason)}</div>` : ""}
<h2>Angaben</h2><table>
${row("Kundin / Kunde", c.customerName)}
${row("Geburtsdatum", c.customerBirthDate ? formatDate(c.customerBirthDate) : null)}
${row("Behandlung", c.serviceName ?? NISV_TECH_LABELS[c.technology])}
${row("Beratung durch", c.consultantName)}
${row("Datum der Beratung", formatDateTime(c.consultedAt))}
</table>
<h2>Aufklärung (§ 3 Abs. 1 Nr. 6 NiSV)</h2><table>
${row("a) Anwendung und Wirkungen erklärt", yesNo(c.explainedProcedure))}
${row("b) Risiken und Nebenwirkungen erklärt", yesNo(c.explainedRisks))}
${row("c) Alternativen erklärt", yesNo(c.explainedAlternatives))}
${row("d) Individueller Behandlungsplan", c.treatmentPlan)}
${row("e) Vorherige ärztliche Abklärung empfohlen", yesNo(c.medicalClarificationAdvised) + (c.medicalClarificationNote ? ` – ${c.medicalClarificationNote}` : ""))}
${row("Ausschlusskriterien / Kontraindikationen", c.contraindicationNotes)}
${row("Weitere Notizen", c.notes)}
</table>
<h2>Einverständniserklärung</h2>
<p>Ich wurde wie oben dokumentiert beraten und aufgeklärt, hatte Gelegenheit, Fragen zu stellen, und bin mit der Anwendung einverstanden.</p>
<table>${row("Name", c.consentSignerName)}${row("Datum", formatDateTime(c.consultedAt))}</table>
<div class="sig">${c.signatureDataUrl ? `<img src="${esc(c.signatureDataUrl)}" alt="Unterschrift">` : ""}</div>
<div>Unterschrift Kundin / Kunde</div>
<div class="foot">Aufzubewahren bis ${esc(formatDate(c.deleteAfter))} (10 Jahre ab Dokumentation, Löschung zum Jahresende).</div>`;
  return openPrintWindow(`Beratungsprotokoll ${c.customerName}`, body, studioName);
}

export function printTreatment(r: NisvTreatment, studioName?: string | null) {
  const body = `
<h1>Behandlungsprotokoll</h1>
<div class="meta">${esc(NISV_TECH_LABELS[r.technology])}</div>
${r.voidedAt ? `<div class="void">STORNIERT am ${esc(formatDateTime(r.voidedAt))}: ${esc(r.voidReason)}</div>` : ""}
<table>
${row("Kundin / Kunde", r.customerName)}
${row("Behandlung", r.serviceName)}
${row("Datum / Uhrzeit", formatDateTime(r.treatedAt))}
${row("Behandelnde Person", r.operatorName)}
${row("Gerät", r.deviceName)}
${row("Behandlungsareal", r.bodyArea)}
${row("Hauttyp", r.skinType)}
${row("Geräteparameter", r.parameters)}
${row("Funktions-/Zustandsprüfung des Geräts", yesNo(r.deviceCheckDone))}
${row("Ausschlusskriterien geprüft", yesNo(r.contraindicationsChecked))}
${row("Probebehandlung / Testareal", yesNo(r.testPatch))}
${row("Hautreaktion / Verlauf", r.skinReaction)}
${row("Notizen", r.notes)}
</table>
<div class="foot">Aufzubewahren bis ${esc(formatDate(r.deleteAfter))}.</div>`;
  return openPrintWindow(`Behandlungsprotokoll ${r.customerName}`, body, studioName);
}

export function StatusChip({ tone, children }: { tone: "ok" | "warn" | "bad" | "muted"; children: React.ReactNode }) {
  const cls = {
    ok: "bg-[#17A398]/10 text-[#17A398]",
    warn: "bg-amber-50 text-amber-700",
    bad: "bg-red-50 text-red-600",
    muted: "bg-gray-100 text-gray-600",
  }[tone];
  return <span className={`text-[10px] font-semibold px-2 py-0.5 rounded-full whitespace-nowrap ${cls}`}>{children}</span>;
}
