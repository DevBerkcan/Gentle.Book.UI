// app/admin/insights/page.tsx
// Studio-Auswertung: how the studio is doing by appointment date — held appointments, revenue,
// cancel / no-show rates, new vs. returning customers, 12-month trend, top services, team,
// busy weekdays/hours and approximate utilization. Definitions: StudioInsightsService (API).
// Charts are single-series columns in the accent color (no legend needed), with a hover
// tooltip and a table view; two measures are never put on one axis — the trend toggles.
"use client";

import { useEffect, useMemo, useState } from "react";
import { useRouter } from "next/navigation";
import { BarChart3, TrendingUp, TrendingDown, Loader2, AlertTriangle, Info, Table2 } from "lucide-react";
import { useAuth } from "@/lib/contexts/AuthContext";
import { insightsApi, type StudioInsights } from "@/lib/api/insights";
import { formatPrice } from "@/lib/utils/currency";

const ACCENT = "#6355E4";
const card = "bg-white rounded-2xl border border-[#E5E7EB] shadow-sm p-5";
const WEEKDAYS = ["So", "Mo", "Di", "Mi", "Do", "Fr", "Sa"];
const MONTHS = ["Jan", "Feb", "Mär", "Apr", "Mai", "Jun", "Jul", "Aug", "Sep", "Okt", "Nov", "Dez"];
const PERIODS = [
  { days: 30, label: "30 Tage" },
  { days: 90, label: "90 Tage" },
  { days: 365, label: "12 Monate" },
];

const pct = (v: number | null) => (v == null ? "–" : `${v.toLocaleString("de-DE", { maximumFractionDigits: 1 })} %`);
const monthLabel = (m: string) => {
  const [y, mo] = m.split("-").map(Number);
  return `${MONTHS[mo - 1]} ${String(y).slice(2)}`;
};

function Change({ value }: { value: number | null }) {
  if (value == null) return null;
  const up = value >= 0;
  const Icon = up ? TrendingUp : TrendingDown;
  return (
    <span className={`inline-flex items-center gap-0.5 text-[11px] font-semibold ${up ? "text-[#047857]" : "text-[#B91C1C]"}`}>
      <Icon size={12} /> {up ? "+" : ""}{value.toLocaleString("de-DE")} % zur Vorperiode
    </span>
  );
}

function Kpi({ label, value, hint, children }: { label: string; value: string; hint?: string; children?: React.ReactNode }) {
  return (
    <div className={card + " !p-4"}>
      <div className="text-xs font-medium text-[#6B7280] flex items-center gap-1">
        {label}
        {hint && <span title={hint} className="text-[#9CA3AF] cursor-help"><Info size={12} /></span>}
      </div>
      <div className="mt-1 text-[24px] font-bold leading-tight text-[#111318] tabular-nums">{value}</div>
      {children && <div className="mt-1">{children}</div>}
    </div>
  );
}

/** Single-series column chart: thin columns from one baseline, 4px rounded tops, hover tooltip. */
function Columns({ data, format, height = 160 }: { data: { label: string; value: number; tip: string }[]; format: (n: number) => string; height?: number }) {
  const [hover, setHover] = useState<number | null>(null);
  const max = Math.max(1, ...data.map((d) => d.value));
  const peak = data.reduce((best, d, i) => (d.value > data[best].value ? i : best), 0);
  return (
    <div className="relative">
      <div className="flex items-end gap-[2px] border-b border-[#E5E7EB]" style={{ height }}>
        {data.map((d, i) => {
          const h = d.value > 0 ? Math.max(3, (d.value / max) * (height - 18)) : 0;
          return (
            <div
              key={d.label}
              className="relative flex-1 h-full flex flex-col justify-end items-center cursor-default"
              onMouseEnter={() => setHover(i)}
              onMouseLeave={() => setHover(null)}
              tabIndex={0}
              onFocus={() => setHover(i)}
              onBlur={() => setHover(null)}
              aria-label={d.tip}
            >
              {i === peak && d.value > 0 && hover == null && (
                <span className="mb-1 text-[10px] font-semibold text-[#374151] tabular-nums whitespace-nowrap">{format(d.value)}</span>
              )}
              <div
                className="w-full max-w-[24px] rounded-t-[4px] transition-opacity"
                style={{ height: h, background: ACCENT, opacity: hover == null || hover === i ? 1 : 0.45 }}
              />
              {hover === i && (
                <div className="absolute bottom-full mb-1 z-10 whitespace-nowrap rounded-lg bg-[#111318] px-2.5 py-1.5 text-[11px] font-medium text-white shadow-lg pointer-events-none">
                  {d.tip}
                </div>
              )}
            </div>
          );
        })}
      </div>
      <div className="flex gap-[2px] mt-1.5">
        {data.map((d) => (
          <div key={d.label} className="flex-1 text-center text-[10px] text-[#6B7280] truncate">{d.label}</div>
        ))}
      </div>
    </div>
  );
}

/** Horizontal bar inside a table row (value is printed in its own column). */
function InlineBar({ value, max }: { value: number; max: number }) {
  return (
    <div className="h-2 w-full rounded-full bg-[#F3F4F6]">
      <div className="h-2 rounded-full" style={{ width: `${max > 0 ? Math.max(2, (value / max) * 100) : 0}%`, background: ACCENT }} />
    </div>
  );
}

export default function InsightsPage() {
  const { isEmployee } = useAuth();
  const router = useRouter();
  useEffect(() => { if (isEmployee) router.replace("/admin/calendar"); }, [isEmployee, router]);

  const [days, setDays] = useState(30);
  const [data, setData] = useState<StudioInsights | null>(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);
  const [upgrade, setUpgrade] = useState<{ message?: string } | null>(null);
  const [trendMetric, setTrendMetric] = useState<"revenue" | "appointments">("revenue");
  const [showTable, setShowTable] = useState(false);

  useEffect(() => {
    let cancelled = false;
    setLoading(true);
    setError(null);
    insightsApi.get(days)
      .then((d) => { if (!cancelled) setData(d); })
      .catch((err: any) => {
        if (cancelled) return;
        if (err?.response?.status === 402) setUpgrade({ message: err.response.data?.message });
        else setError(err?.response?.data?.message ?? "Die Auswertung konnte nicht geladen werden.");
      })
      .finally(() => { if (!cancelled) setLoading(false); });
    return () => { cancelled = true; };
  }, [days]);

  const money = useMemo(() => (n: number) => formatPrice(n, data?.currency ?? "EUR"), [data?.currency]);

  if (upgrade) {
    return (
      <div className="min-h-screen bg-[#F7F7F8] flex items-center justify-center p-4">
        <div className={card + " text-center max-w-md !p-8"}>
          <div className="w-12 h-12 bg-[#EEEBFC] rounded-2xl flex items-center justify-center mx-auto mb-4"><BarChart3 size={20} className="text-[#6355E4]" /></div>
          <h2 className="text-lg font-bold text-[#111318] mb-2">Auswertung freischalten</h2>
          <p className="text-sm text-[#6B7280] mb-6">{upgrade.message ?? "Die Studio-Auswertung ist in deinem Tarif nicht enthalten."}</p>
          <a href="/admin/subscription" className="inline-flex items-center gap-2 px-5 py-2.5 rounded-xl bg-[#6355E4] text-white text-sm font-semibold hover:bg-[#4338CA]">
            <TrendingUp size={15} /> Tarif ansehen
          </a>
        </div>
      </div>
    );
  }

  const k = data?.kpis;
  const maxService = Math.max(0, ...(data?.services.map((s) => s.revenue) ?? [0]));
  const maxTeam = Math.max(0, ...(data?.team.map((s) => s.revenue) ?? [0]));

  return (
    <div className="min-h-screen bg-[#F7F7F8] p-4 sm:p-6 lg:p-8">
      <div className="max-w-6xl mx-auto space-y-5">
        <div className="flex flex-wrap items-end justify-between gap-3">
          <div>
            <h1 className="text-[22px] font-bold text-[#111318] tracking-tight">Auswertung</h1>
            <p className="text-sm text-[#6B7280] mt-0.5">
              Nach Termindatum. Umsatz zählt nur stattgefundene Termine (bestätigt oder abgeschlossen).
            </p>
          </div>
          <div className="inline-flex rounded-xl border border-[#E5E7EB] bg-white p-1" role="tablist" aria-label="Zeitraum">
            {PERIODS.map((p) => (
              <button
                key={p.days}
                role="tab"
                aria-selected={days === p.days}
                onClick={() => setDays(p.days)}
                className={`px-3 py-1.5 rounded-lg text-sm font-semibold transition-colors ${days === p.days ? "bg-[#6355E4] text-white" : "text-[#374151] hover:bg-[#F3F4F6]"}`}
              >
                {p.label}
              </button>
            ))}
          </div>
        </div>

        {loading && !data ? (
          <div className="flex justify-center py-20"><Loader2 className="animate-spin text-[#6355E4]" /></div>
        ) : error || !data || !k ? (
          <div className={card + " flex items-center gap-2 text-sm text-[#991B1B]"}><AlertTriangle size={16} /> {error ?? "Keine Daten."}</div>
        ) : (
          <div className={`space-y-5 transition-opacity ${loading ? "opacity-60" : ""}`}>
            {data.otherCurrencies && (
              <p className="text-xs text-[#92400E]">Hinweis: Einige Leistungen haben eine andere Währung als {data.currency}. Beträge zeigen nur {data.currency}.</p>
            )}

            <div className="grid grid-cols-2 lg:grid-cols-4 gap-3">
              <Kpi label="Umsatz" value={money(k.revenue)} hint="Summe der stattgefundenen Termine im Zeitraum (Preis bzw. individueller Preis)."><Change value={k.revenueChange} /></Kpi>
              <Kpi label="Stattgefundene Termine" value={k.appointments.toLocaleString("de-DE")}><Change value={k.appointmentsChange} /></Kpi>
              <Kpi label="Ø pro Termin" value={money(k.averageValue)} />
              <Kpi label="Auslastung (ca.)" value={pct(k.utilization)} hint="Gebuchte Minuten im Verhältnis zur Arbeitszeit aller aktiven Mitarbeiter (Arbeitszeiten bzw. Öffnungszeiten, ohne Abwesenheiten). Pausen und blockierte Zeiten sind nicht abgezogen." />
              <Kpi label="Neukunden" value={k.newCustomers.toLocaleString("de-DE")} hint="Kundinnen und Kunden, deren erster Termin überhaupt im Zeitraum lag." />
              <Kpi label="Stammkunden-Anteil" value={pct(k.returningShare)} hint="Anteil der Termine von Kundschaft, die schon vorher einmal da war." />
              <Kpi label="Stornoquote" value={pct(k.cancelRate)} hint="Stornierte Termine im Verhältnis zu allen Terminen im Zeitraum." />
              <Kpi label="Nicht erschienen" value={pct(k.noShowRate)} hint="Nicht erschienene im Verhältnis zu stattgefundenen plus nicht erschienenen Terminen.">
                <span className="text-[11px] text-[#6B7280]">{k.noShows} Termin{k.noShows === 1 ? "" : "e"}</span>
              </Kpi>
            </div>

            <div className={card + " !p-4 flex flex-wrap items-center justify-between gap-2"}>
              <span className="text-sm text-[#374151]"><span className="font-semibold text-[#111318]">Nächste 30 Tage:</span> {k.upcomingAppointments} gebuchte Termine</span>
              <span className="text-sm font-semibold text-[#111318] tabular-nums">{money(k.upcomingRevenue)} erwartet</span>
            </div>

            <div className={card}>
              <div className="flex flex-wrap items-center justify-between gap-2 mb-4">
                <div>
                  <h2 className="font-semibold text-[#111318]">Entwicklung der letzten 12 Monate</h2>
                  <p className="text-xs text-[#6B7280]">{trendMetric === "revenue" ? `Umsatz in ${data.currency}` : "Stattgefundene Termine"} je Monat</p>
                </div>
                <div className="flex items-center gap-2">
                  <div className="inline-flex rounded-lg border border-[#E5E7EB] p-0.5">
                    {(["revenue", "appointments"] as const).map((m) => (
                      <button key={m} onClick={() => setTrendMetric(m)} className={`px-2.5 py-1 rounded-md text-xs font-semibold ${trendMetric === m ? "bg-[#EEEBFC] text-[#4338CA]" : "text-[#6B7280]"}`}>
                        {m === "revenue" ? "Umsatz" : "Termine"}
                      </button>
                    ))}
                  </div>
                  <button onClick={() => setShowTable((v) => !v)} className="inline-flex items-center gap-1 text-xs font-semibold text-[#6B7280] hover:text-[#111318]">
                    <Table2 size={13} /> {showTable ? "Diagramm" : "Tabelle"}
                  </button>
                </div>
              </div>
              {showTable ? (
                <table className="w-full text-sm">
                  <thead><tr className="text-left text-xs text-[#6B7280]"><th className="py-1 font-medium">Monat</th><th className="py-1 font-medium text-right">Termine</th><th className="py-1 font-medium text-right">Umsatz</th></tr></thead>
                  <tbody>
                    {data.trend.map((m) => (
                      <tr key={m.month} className="border-t border-[#F3F4F6]"><td className="py-1.5">{monthLabel(m.month)}</td><td className="py-1.5 text-right tabular-nums">{m.appointments}</td><td className="py-1.5 text-right tabular-nums">{money(m.revenue)}</td></tr>
                    ))}
                  </tbody>
                </table>
              ) : (
                <Columns
                  data={data.trend.map((m) => ({
                    label: MONTHS[Number(m.month.slice(5)) - 1],
                    value: trendMetric === "revenue" ? m.revenue : m.appointments,
                    tip: `${monthLabel(m.month)}: ${m.appointments} Termine · ${money(m.revenue)}`,
                  }))}
                  format={trendMetric === "revenue" ? money : (n) => n.toLocaleString("de-DE")}
                />
              )}
            </div>

            <div className="grid gap-5 lg:grid-cols-2">
              <div className={card}>
                <h2 className="font-semibold text-[#111318] mb-3">Leistungen nach Umsatz</h2>
                {data.services.length === 0 ? <p className="text-sm text-[#6B7280]">Noch keine stattgefundenen Termine im Zeitraum.</p> : (
                  <table className="w-full text-sm table-fixed">
                    <tbody>
                      {data.services.map((s) => (
                        <tr key={s.name} className="border-t border-[#F3F4F6] first:border-0">
                          <td className="py-2 pr-3">
                            <div className="text-[#111318] truncate" title={s.name}>{s.name}</div>
                            <div className="mt-1"><InlineBar value={s.revenue} max={maxService} /></div>
                          </td>
                          <td className="py-2 pr-3 text-right tabular-nums text-[#6B7280] whitespace-nowrap w-12">{s.appointments}×</td>
                          <td className="py-2 text-right tabular-nums font-semibold text-[#111318] whitespace-nowrap w-24">{money(s.revenue)}</td>
                        </tr>
                      ))}
                    </tbody>
                  </table>
                )}
              </div>

              <div className={card}>
                <h2 className="font-semibold text-[#111318] mb-3">Team</h2>
                {data.team.length === 0 ? <p className="text-sm text-[#6B7280]">Keine aktiven Mitarbeiter.</p> : (
                  <table className="w-full text-sm">
                    <thead><tr className="text-left text-xs text-[#6B7280]"><th className="pb-1 font-medium">Name</th><th className="pb-1 font-medium text-right">Termine</th><th className="pb-1 font-medium text-right">Auslastung</th><th className="pb-1 font-medium text-right">Umsatz</th></tr></thead>
                    <tbody>
                      {data.team.map((m) => (
                        <tr key={m.name} className="border-t border-[#F3F4F6]">
                          <td className="py-2 pr-2">
                            <div className="text-[#111318]">{m.name}</div>
                            <div className="mt-1 max-w-[160px]"><InlineBar value={m.revenue} max={maxTeam} /></div>
                          </td>
                          <td className="py-2 text-right tabular-nums">{m.appointments}{m.noShows > 0 && <span className="block text-[10px] text-[#B91C1C]">{m.noShows} nicht erschienen</span>}</td>
                          <td className="py-2 text-right tabular-nums">{pct(m.utilization)}</td>
                          <td className="py-2 text-right tabular-nums font-semibold text-[#111318] whitespace-nowrap">{money(m.revenue)}</td>
                        </tr>
                      ))}
                    </tbody>
                  </table>
                )}
              </div>
            </div>

            <div className="grid gap-5 lg:grid-cols-2">
              <div className={card}>
                <h2 className="font-semibold text-[#111318]">Beliebte Wochentage</h2>
                <p className="text-xs text-[#6B7280] mb-4">Stattgefundene Termine je Wochentag</p>
                <Columns
                  height={130}
                  data={data.weekdays.map((d) => ({ label: WEEKDAYS[d.day], value: d.appointments, tip: `${WEEKDAYS[d.day]}: ${d.appointments} Termine` }))}
                  format={(n) => n.toLocaleString("de-DE")}
                />
              </div>
              <div className={card}>
                <h2 className="font-semibold text-[#111318]">Beliebte Uhrzeiten</h2>
                <p className="text-xs text-[#6B7280] mb-4">Stattgefundene Termine nach Startzeit</p>
                {data.hours.length === 0 ? <p className="text-sm text-[#6B7280]">Noch keine Daten.</p> : (
                  <Columns
                    height={130}
                    data={data.hours.map((h) => ({ label: `${h.hour}`, value: h.appointments, tip: `${h.hour}–${h.hour + 1} Uhr: ${h.appointments} Termine` }))}
                    format={(n) => n.toLocaleString("de-DE")}
                  />
                )}
              </div>
            </div>

            <p className="text-xs text-[#9CA3AF]">Zeitraum: {new Date(data.from).toLocaleDateString("de-DE")} – {new Date(data.to).toLocaleDateString("de-DE")}. Vergleich mit dem gleich langen Zeitraum davor.</p>
          </div>
        )}
      </div>
    </div>
  );
}
