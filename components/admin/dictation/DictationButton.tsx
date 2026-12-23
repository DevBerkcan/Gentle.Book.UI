// components/admin/dictation/DictationButton.tsx
// Mikrofon-Knopf: records in the browser (MediaRecorder), sends the audio to the API, hands the
// tidied text back. Renders nothing unless the studio has dictation switched on (Beauty, Pro/Agency).
"use client";

import { useEffect, useRef, useState } from "react";
import { Mic, Square, Loader2 } from "lucide-react";
import { dictationApi, type DictationMode, type DictationResult } from "@/lib/api/dictation";

function pickMimeType(): string | undefined {
  if (typeof MediaRecorder === "undefined") return undefined;
  for (const t of ["audio/webm;codecs=opus", "audio/webm", "audio/mp4", "audio/ogg;codecs=opus"]) {
    if (MediaRecorder.isTypeSupported?.(t)) return t;
  }
  return undefined;
}

export function DictationButton({ mode, onResult, label = "Diktieren" }: {
  mode: DictationMode;
  onResult: (result: DictationResult) => void;
  label?: string;
}) {
  const [enabled, setEnabled] = useState(false);
  const [maxSeconds, setMaxSeconds] = useState(180);
  const [phase, setPhase] = useState<"idle" | "recording" | "processing">("idle");
  const [seconds, setSeconds] = useState(0);
  const [error, setError] = useState<string | null>(null);
  // Monthly AI allowance used up: a pause, not a fault — shown as a calm notice, not in red.
  const [budgetExhausted, setBudgetExhausted] = useState(false);
  const recorder = useRef<MediaRecorder | null>(null);
  const chunks = useRef<Blob[]>([]);
  const startedAt = useRef(0);
  const timer = useRef<ReturnType<typeof setInterval> | null>(null);

  useEffect(() => {
    let alive = true;
    dictationApi.getSettingsCached().then((s) => {
      if (!alive || !s) return;
      setEnabled(s.enabled && typeof window !== "undefined" && !!navigator.mediaDevices?.getUserMedia && typeof MediaRecorder !== "undefined");
      setMaxSeconds(s.maxSeconds);
    });
    return () => {
      alive = false;
      if (timer.current) clearInterval(timer.current);
      recorder.current?.stream.getTracks().forEach((t) => t.stop());
    };
  }, []);

  useEffect(() => {
    if (phase === "recording" && seconds >= maxSeconds) stop();
  }, [seconds, maxSeconds, phase]); // eslint-disable-line react-hooks/exhaustive-deps

  if (!enabled) return null;

  async function start() {
    setError(null);
    try {
      const stream = await navigator.mediaDevices.getUserMedia({ audio: true });
      const mimeType = pickMimeType();
      const rec = new MediaRecorder(stream, mimeType ? { mimeType } : undefined);
      chunks.current = [];
      rec.ondataavailable = (e) => { if (e.data.size > 0) chunks.current.push(e.data); };
      rec.onstop = () => void upload(rec.mimeType || mimeType || "audio/webm");
      recorder.current = rec;
      rec.start();
      startedAt.current = Date.now();
      setSeconds(0);
      timer.current = setInterval(() => setSeconds(Math.floor((Date.now() - startedAt.current) / 1000)), 500);
      setPhase("recording");
    } catch {
      setError("Kein Zugriff auf das Mikrofon. Bitte im Browser erlauben.");
    }
  }

  function stop() {
    if (timer.current) clearInterval(timer.current);
    const rec = recorder.current;
    if (rec && rec.state !== "inactive") rec.stop();
    rec?.stream.getTracks().forEach((t) => t.stop());
    setPhase("processing");
  }

  async function upload(type: string) {
    const blob = new Blob(chunks.current, { type });
    const duration = (Date.now() - startedAt.current) / 1000;
    if (blob.size === 0 || duration < 1) {
      setPhase("idle");
      setError("Die Aufnahme war zu kurz.");
      return;
    }
    try {
      setBudgetExhausted(false);
      onResult(await dictationApi.transcribe(blob, duration, mode));
    } catch (err: any) {
      setBudgetExhausted(err?.response?.data?.budgetExhausted === true);
      setError(err?.response?.data?.message ?? "Die Aufnahme konnte nicht verarbeitet werden. Bitte erneut versuchen.");
    } finally {
      setPhase("idle");
    }
  }

  const mmss = `${Math.floor(seconds / 60)}:${String(seconds % 60).padStart(2, "0")}`;

  return (
    <span className="inline-flex flex-col items-start gap-1">
      {phase === "idle" && (
        <button type="button" onClick={start} title="Per Sprache diktieren – der Text wird von der KI aufbereitet, bitte vor dem Speichern prüfen"
          className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg text-xs font-semibold border border-[#ECEBF2] text-[#6355E4] bg-white hover:bg-[#F6F5FA]">
          <Mic size={13} /> {label}
        </button>
      )}
      {phase === "recording" && (
        <button type="button" onClick={stop}
          className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg text-xs font-semibold bg-red-600 text-white hover:bg-red-700">
          <span className="w-2 h-2 rounded-full bg-white animate-pulse" /> <Square size={11} /> Stopp · {mmss}
        </button>
      )}
      {phase === "processing" && (
        <span className="inline-flex items-center gap-1.5 px-3 py-1.5 text-xs text-gb-textSecondary">
          <Loader2 size={13} className="animate-spin" /> Wird verschriftlicht …
        </span>
      )}
      {error && <span className={`text-[11px] ${budgetExhausted ? "text-amber-700" : "text-red-600"}`}>{error}</span>}
    </span>
  );
}
