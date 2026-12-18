// components/booking/HealthQuestionsDialog.tsx
// Beauty: yes/no health questions before booking a treatment. Any "Ja" → contact the studio
// first instead of booking online. Answers are only sent along to be checked, not stored.
"use client";

import { useState } from "react";
import { HeartPulse, X, Phone } from "lucide-react";
import type { HealthQuestion } from "@/lib/api/healthQuestions";

export function HealthQuestionsDialog({ serviceName, questions, phone, primaryColor, onConfirm, onCancel }: {
  serviceName: string;
  questions: HealthQuestion[];
  phone: string | null;
  primaryColor: string;
  onConfirm: (answers: Record<string, boolean>) => void;
  onCancel: () => void;
}) {
  const [answers, setAnswers] = useState<Record<string, boolean>>({});
  const complete = questions.every((q) => q.key in answers);
  const anyYes = questions.some((q) => answers[q.key] === true);

  return (
    <div className="fixed inset-0 z-50 flex items-end sm:items-center justify-center bg-black/40 p-4" role="dialog" aria-modal="true">
      <div className="w-full max-w-lg bg-white rounded-2xl shadow-xl p-5 space-y-4 max-h-[90vh] overflow-y-auto">
        <div className="flex items-start justify-between gap-3">
          <div>
            <p className="text-lg font-bold text-[#14162B] flex items-center gap-2"><HeartPulse size={18} style={{ color: primaryColor }} /> Kurze Gesundheitsfragen</p>
            <p className="text-sm text-gray-500 mt-0.5">Vor „{serviceName}“ – zu Ihrer Sicherheit.</p>
          </div>
          <button type="button" onClick={onCancel} aria-label="Schließen" className="p-1 text-gray-400 hover:text-gray-700"><X size={18} /></button>
        </div>

        <div className="space-y-3">
          {questions.map((q) => (
            <div key={q.key} className="rounded-xl border border-gray-200 p-3">
              <p className="text-sm text-[#14162B]">{q.text}</p>
              <div className="flex gap-2 mt-2">
                {[false, true].map((v) => (
                  <button key={String(v)} type="button" onClick={() => setAnswers((a) => ({ ...a, [q.key]: v }))}
                    className={`px-4 py-1.5 rounded-lg text-sm font-semibold border-2 ${answers[q.key] === v ? "text-white" : "border-gray-200 text-gray-700"}`}
                    style={answers[q.key] === v ? { backgroundColor: primaryColor, borderColor: primaryColor } : undefined}>
                    {v ? "Ja" : "Nein"}
                  </button>
                ))}
              </div>
            </div>
          ))}
        </div>

        {anyYes ? (
          <div className="rounded-xl bg-amber-50 border border-amber-200 p-3 text-sm text-amber-900">
            Für diese Behandlung ist vorher eine kurze Rücksprache mit dem Studio nötig. Bitte melden Sie sich direkt beim Studio
            {phone ? <> – <a href={`tel:${phone}`} className="font-semibold underline inline-flex items-center gap-1"><Phone size={12} />{phone}</a></> : "."}
          </div>
        ) : (
          <button type="button" disabled={!complete} onClick={() => onConfirm(answers)}
            className="w-full py-3 rounded-xl font-semibold text-white disabled:opacity-40" style={{ backgroundColor: primaryColor }}>
            Weiter zur Terminwahl
          </button>
        )}
        <p className="text-[11px] text-gray-400">Ihre Antworten werden nur geprüft und nicht gespeichert.</p>
      </div>
    </div>
  );
}
