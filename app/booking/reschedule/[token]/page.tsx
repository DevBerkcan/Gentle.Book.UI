'use client';

// "Termin verschieben": the customer picks a new day and time for her existing appointment
// (same service, same employee). Reached from "Termin verwalten" in the e-mails / Studio-Pass.
import { useCallback, useEffect, useMemo, useState } from 'react';
import Link from 'next/link';
import { useParams } from 'next/navigation';
import { AlertTriangle, ArrowLeft, Calendar, CalendarClock, CheckCircle, ChevronLeft, ChevronRight, Clock, Phone } from 'lucide-react';

interface RescheduleInfo {
  canReschedule: boolean;
  reason?: string | null;
  studioName: string;
  primaryColor?: string | null;
  studioPhone?: string | null;
  serviceName: string;
  employeeName?: string | null;
  bookingDate: string;
  startTime: string;
  endTime: string;
  durationMinutes: number;
  minDate: string;
  maxDate: string;
  remainingReschedules: number;
}

type Phase = 'loading' | 'error' | 'blocked' | 'pick' | 'saving' | 'done';

const DAYS_PER_PAGE = 7;
const WEEKDAYS = ['So', 'Mo', 'Di', 'Mi', 'Do', 'Fr', 'Sa'];

/** "2027-01-14" → Date at local noon (no timezone day shifts). */
function parseDay(iso: string): Date {
  const [y, m, d] = iso.split('-').map(Number);
  return new Date(y, m - 1, d, 12);
}

function toIso(date: Date): string {
  const m = String(date.getMonth() + 1).padStart(2, '0');
  const d = String(date.getDate()).padStart(2, '0');
  return `${date.getFullYear()}-${m}-${d}`;
}

function formatLong(iso: string): string {
  return parseDay(iso).toLocaleDateString('de-DE', { weekday: 'long', day: '2-digit', month: 'long', year: 'numeric' });
}

function Card({ children }: { children: React.ReactNode }) {
  return (
    <div className="min-h-screen bg-gradient-to-b from-[#F6F5FA] to-white flex items-start sm:items-center justify-center p-4 sm:p-5">
      <div className="bg-white rounded-3xl shadow-2xl max-w-lg w-full overflow-hidden">{children}</div>
    </div>
  );
}

export default function RescheduleBookingPage() {
  const { token } = useParams<{ token: string }>();
  const apiBase = process.env.NEXT_PUBLIC_API_URL;

  const [phase, setPhase] = useState<Phase>('loading');
  const [info, setInfo] = useState<RescheduleInfo | null>(null);
  const [message, setMessage] = useState('');
  const [pageStart, setPageStart] = useState<string | null>(null);
  const [selectedDay, setSelectedDay] = useState<string | null>(null);
  const [times, setTimes] = useState<string[] | null>(null);
  const [timesError, setTimesError] = useState('');
  const [selectedTime, setSelectedTime] = useState<string | null>(null);
  const [result, setResult] = useState<{ bookingDate: string; startTime: string; endTime: string } | null>(null);

  const accent = info?.primaryColor || '#14162B';

  useEffect(() => {
    if (!token) return;
    fetch(`${apiBase}/bookings/reschedule/${token}`)
      .then(async (res) => {
        const data = await res.json().catch(() => ({}));
        if (!res.ok) {
          setMessage(data.message ?? 'Dieser Link ist ungültig oder abgelaufen.');
          setPhase('error');
          return;
        }
        setInfo(data);
        setPageStart(data.minDate);
        setPhase(data.canReschedule ? 'pick' : 'blocked');
      })
      .catch(() => {
        setMessage('Verbindungsfehler. Bitte versuche es erneut.');
        setPhase('error');
      });
  }, [token, apiBase]);

  const days = useMemo(() => {
    if (!info || !pageStart) return [];
    const start = parseDay(pageStart);
    const max = parseDay(info.maxDate);
    const list: string[] = [];
    for (let i = 0; i < DAYS_PER_PAGE; i++) {
      const d = new Date(start);
      d.setDate(start.getDate() + i);
      if (d > max) break;
      list.push(toIso(d));
    }
    return list;
  }, [info, pageStart]);

  const shiftPage = (direction: 1 | -1) => {
    if (!info || !pageStart) return;
    const d = parseDay(pageStart);
    d.setDate(d.getDate() + direction * DAYS_PER_PAGE);
    const min = parseDay(info.minDate);
    setPageStart(toIso(d < min ? min : d));
  };

  const loadTimes = useCallback(async (day: string) => {
    setSelectedDay(day);
    setSelectedTime(null);
    setTimes(null);
    setTimesError('');
    try {
      const res = await fetch(`${apiBase}/bookings/reschedule/${token}/slots?date=${day}`);
      const data = await res.json().catch(() => ({}));
      if (!res.ok) {
        setTimesError(data.message ?? 'Die freien Zeiten konnten nicht geladen werden.');
        setTimes([]);
        return;
      }
      setTimes(data.times ?? []);
    } catch {
      setTimesError('Verbindungsfehler. Bitte versuche es erneut.');
      setTimes([]);
    }
  }, [apiBase, token]);

  const confirm = async () => {
    if (!selectedDay || !selectedTime) return;
    setPhase('saving');
    setTimesError('');
    try {
      const res = await fetch(`${apiBase}/bookings/reschedule/${token}`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ date: selectedDay, startTime: selectedTime }),
      });
      const data = await res.json().catch(() => ({}));
      if (!res.ok) {
        setTimesError(data.message ?? 'Der Termin konnte nicht verschoben werden.');
        setPhase('pick');
        // The slot may just have been taken — refresh the list.
        loadTimes(selectedDay);
        return;
      }
      setResult(data);
      setPhase('done');
    } catch {
      setTimesError('Verbindungsfehler. Bitte versuche es erneut.');
      setPhase('pick');
    }
  };

  if (phase === 'loading') {
    return (
      <div className="min-h-screen bg-gradient-to-b from-[#F6F5FA] to-white flex items-center justify-center">
        <div className="w-10 h-10 rounded-full border-4 border-[#ECEBF2] border-t-[#14162B] animate-spin" />
      </div>
    );
  }

  if (phase === 'error' || !info) {
    return (
      <Card>
        <div className="p-8 text-center">
          <div className="w-16 h-16 bg-red-100 rounded-2xl flex items-center justify-center mx-auto mb-4">
            <AlertTriangle size={28} className="text-red-500" />
          </div>
          <h1 className="text-xl font-bold text-[#14162B] mb-2">Link ungültig</h1>
          <p className="text-gb-textSecondary text-sm">{message}</p>
        </div>
      </Card>
    );
  }

  const header = (
    <div className="px-6 sm:px-8 pt-7 pb-6 text-white" style={{ background: accent }}>
      <p className="text-white/70 text-xs font-medium uppercase tracking-wide">{info.studioName}</p>
      <h1 className="text-2xl font-bold mt-1 flex items-center gap-2">
        <CalendarClock size={22} /> {phase === 'done' ? 'Termin verschoben' : 'Termin verschieben'}
      </h1>
    </div>
  );

  const current = (
    <div className="bg-[#F6F5FA] rounded-2xl p-4 text-sm">
      <p className="text-xs text-gb-textSecondary mb-1">Bisheriger Termin</p>
      <p className="font-semibold text-[#14162B]">{info.serviceName}{info.employeeName ? ` · bei ${info.employeeName}` : ''}</p>
      <p className="text-[#14162B] mt-0.5">{formatLong(info.bookingDate)}, {info.startTime} – {info.endTime} Uhr</p>
    </div>
  );

  if (phase === 'blocked') {
    return (
      <Card>
        {header}
        <div className="p-6 sm:p-8 space-y-4">
          {current}
          <div className="flex gap-3 rounded-2xl border border-amber-200 bg-amber-50 p-4 text-sm text-amber-900">
            <AlertTriangle size={18} className="flex-shrink-0 mt-0.5" />
            <p>{info.reason}</p>
          </div>
          {info.studioPhone && (
            <a href={`tel:${info.studioPhone.replace(/\s/g, '')}`}
              className="w-full flex items-center justify-center gap-2 bg-[#14162B] text-white px-6 py-3.5 rounded-2xl font-semibold text-sm">
              <Phone size={16} /> Studio anrufen
            </a>
          )}
        </div>
      </Card>
    );
  }

  if (phase === 'done' && result) {
    return (
      <Card>
        {header}
        <div className="p-6 sm:p-8 space-y-4 text-center">
          <div className="w-16 h-16 bg-green-100 rounded-full flex items-center justify-center mx-auto">
            <CheckCircle size={32} className="text-green-600" />
          </div>
          <div>
            <p className="text-sm text-gb-textSecondary">Dein neuer Termin</p>
            <p className="text-lg font-bold text-[#14162B] mt-1">{formatLong(result.bookingDate)}</p>
            <p className="text-[#14162B]">{result.startTime} – {result.endTime} Uhr · {info.serviceName}</p>
          </div>
          <p className="text-xs text-gb-textSecondary">Du erhältst gleich eine Bestätigung per E-Mail. Deine Kundenkarte in Apple Wallet oder Google Wallet aktualisiert sich automatisch.</p>
        </div>
      </Card>
    );
  }

  const atFirstPage = pageStart === info.minDate;
  const lastDay = days[days.length - 1];
  const atLastPage = !lastDay || lastDay >= info.maxDate;

  return (
    <Card>
      {header}
      <div className="p-5 sm:p-8 space-y-5">
        {current}

        <div>
          <div className="flex items-center justify-between mb-2">
            <p className="text-sm font-semibold text-[#14162B] flex items-center gap-1.5"><Calendar size={15} /> Neuer Tag</p>
            <div className="flex gap-1">
              <button type="button" onClick={() => shiftPage(-1)} disabled={atFirstPage} aria-label="Frühere Tage"
                className="w-8 h-8 rounded-full border border-gray-200 flex items-center justify-center disabled:opacity-30">
                <ChevronLeft size={16} />
              </button>
              <button type="button" onClick={() => shiftPage(1)} disabled={atLastPage} aria-label="Spätere Tage"
                className="w-8 h-8 rounded-full border border-gray-200 flex items-center justify-center disabled:opacity-30">
                <ChevronRight size={16} />
              </button>
            </div>
          </div>
          <div className="grid grid-cols-7 gap-1.5">
            {days.map((day) => {
              const d = parseDay(day);
              const active = day === selectedDay;
              return (
                <button key={day} type="button" onClick={() => loadTimes(day)}
                  className={`rounded-xl py-2 text-center border transition-colors ${active ? 'text-white border-transparent' : 'border-gray-200 text-[#14162B] hover:border-gray-400'}`}
                  style={active ? { background: accent } : undefined}>
                  <span className="block text-[11px] opacity-75">{WEEKDAYS[d.getDay()]}</span>
                  <span className="block text-sm font-semibold">{d.getDate()}.</span>
                </button>
              );
            })}
          </div>
          {days[0] && (
            <p className="text-xs text-gb-textSecondary mt-1.5">
              {parseDay(days[0]).toLocaleDateString('de-DE', { month: 'long', year: 'numeric' })}
            </p>
          )}
        </div>

        {selectedDay && (
          <div>
            <p className="text-sm font-semibold text-[#14162B] flex items-center gap-1.5 mb-2"><Clock size={15} /> Neue Uhrzeit</p>
            {times === null ? (
              <div className="flex justify-center py-4">
                <div className="w-6 h-6 rounded-full border-2 border-[#ECEBF2] border-t-[#14162B] animate-spin" />
              </div>
            ) : times.length === 0 ? (
              <p className="text-sm text-gb-textSecondary bg-[#F6F5FA] rounded-xl p-3">
                {timesError || 'An diesem Tag ist leider nichts mehr frei. Bitte wähle einen anderen Tag.'}
              </p>
            ) : (
              <div className="grid grid-cols-4 sm:grid-cols-5 gap-1.5">
                {times.map((t) => {
                  const active = t === selectedTime;
                  return (
                    <button key={t} type="button" onClick={() => setSelectedTime(t)}
                      className={`rounded-xl py-2 text-sm font-medium border transition-colors ${active ? 'text-white border-transparent' : 'border-gray-200 text-[#14162B] hover:border-gray-400'}`}
                      style={active ? { background: accent } : undefined}>
                      {t}
                    </button>
                  );
                })}
              </div>
            )}
          </div>
        )}

        {timesError && times !== null && times.length > 0 && (
          <p className="text-sm text-red-600">{timesError}</p>
        )}

        <div className="flex flex-col gap-2 pt-1">
          <button type="button" onClick={confirm} disabled={!selectedDay || !selectedTime || phase === 'saving'}
            className="w-full flex items-center justify-center gap-2 text-white px-6 py-3.5 rounded-2xl font-semibold text-sm disabled:opacity-40 transition-opacity"
            style={{ background: accent }}>
            {phase === 'saving' ? (
              <><span className="w-4 h-4 rounded-full border-2 border-white/30 border-t-white animate-spin" /> Wird verschoben…</>
            ) : selectedDay && selectedTime ? (
              <>Auf {parseDay(selectedDay).toLocaleDateString('de-DE', { weekday: 'short', day: '2-digit', month: '2-digit' })}, {selectedTime} Uhr verschieben</>
            ) : (
              'Tag und Uhrzeit wählen'
            )}
          </button>
          <Link href={`/booking/cancel/${token}`}
            className="w-full flex items-center justify-center gap-1.5 text-sm text-gb-textSecondary hover:text-[#14162B] transition-colors py-2">
            <ArrowLeft size={14} /> Zurück
          </Link>
          {info.remainingReschedules < 3 && (
            <p className="text-center text-xs text-gb-textSecondary">
              {info.remainingReschedules === 1 ? 'Du kannst diesen Termin noch einmal online verschieben.' : `Du kannst diesen Termin noch ${info.remainingReschedules}-mal online verschieben.`}
            </p>
          )}
        </div>
      </div>
    </Card>
  );
}
