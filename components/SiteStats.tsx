"use client";

import Link from "next/link";
import { useEffect, useId, useRef, useState } from "react";
import { Film } from "./Film";
import { Arrow, Asterisk } from "./Marks";
import { CountryRanking, type FormattedCountryRow } from "./AppStatsInteractive";
import {
  chartPoints,
  directSource,
  unknownSource,
  formatCount,
  formatDate,
  statsPeriods,
  type DayCount,
  type Ranking,
  type SiteStats,
  type StatsPeriod,
} from "@/lib/site-stats";

export type VisitCounterLabels = {
  emptyAria: string;
  ariaTemplate: string;
  textTemplate: string;
};

export type PublicStatsLabels = {
  includesToday: string;
  dateRangeAria: string;
  allTime: string;
  nDays: string;
  siteVisits: string;
  sinceTracking: string;
  lastNDays: string;
  countries: string;
  aroundWorld: string;
  topReferrer: string;
  visitOne: string;
  visitOther: string;
  noneYet: string;
  fromOtherSites: string;
  loadingTitle: string;
  loadingBody: string;
  unavailableTitle: string;
  unavailableBody: string;
  emptyTitle: string;
  emptyBody: string;
  tryAgain: string;
  visitsOverTime: string;
  noChartYet: string;
  hoverMonth: string;
  hoverDay: string;
  monthlyTotals: string;
  chartAriaMonthly: string;
  chartAriaDaily: string;
  whereInWorld: string;
  countriesEmpty: string;
  howYouFound: string;
  sourcesEmpty: string;
  sourceDirect: string;
  sourceUnknown: string;
  countryUnknown: string;
  moreCountriesOne: string;
  moreCountriesOther: string;
  latestVisitors: string;
  latestNote: string;
  latestEmpty: string;
};

function useStats(period: StatsPeriod, locale: string) {
  const [result, setResult] = useState<{ period: StatsPeriod; data: SiteStats | null; failed: boolean } | null>(null);
  const [retry, setRetry] = useState(0);
  useEffect(() => {
    const controller = new AbortController();
    let active = true;
    const qs = locale && locale !== "en" ? `&lang=${encodeURIComponent(locale)}` : "";
    fetch(`/api/site-stats?days=${period}${qs}`, { signal: controller.signal })
      .then(r => { if (!r.ok) throw new Error("Unavailable"); return r.json(); })
      .then((data: SiteStats) => {
        if (active) setResult({ period, data, failed: false });
      }).catch(() => {
        if (active) setResult({ period, data: null, failed: true });
      });
    return () => { active = false; controller.abort(); };
  }, [period, retry, locale]);
  return { data: result?.period === period ? result.data : null,
    loading: result?.period !== period, failed: result?.period === period && result.failed,
    retry: () => { setResult(null); setRetry(value => value + 1); } };
}

export function VisitCounter({
  locale = "en",
  intl = "en-GB",
  labels,
}: {
  locale?: string;
  intl?: string;
  labels: VisitCounterLabels;
}) {
  const { data } = useStats("all", locale);
  const total = data?.status === "ready" ? data.totalVisits : null;
  const formatted = formatCount(total, intl);
  return <Link
    href="/stats"
    className="visit-counter"
    aria-label={total === null ? labels.emptyAria : labels.ariaTemplate.replace("{count}", formatted)}
  >
    <Asterisk />
    <span>{labels.textTemplate.replace("{count}", formatted)}</span>
  </Link>;
}

function Trend({
  days,
  intl,
  labels,
}: {
  days: DayCount[];
  intl: string;
  labels: PublicStatsLabels;
}) {
  const gradient = useId().replace(/:/g, "");
  const [active, setActive] = useState<number | null>(null);
  // Draw at the real pixel width so phones get a tall, readable chart to scrub.
  const frame = useRef<HTMLDivElement>(null);
  const [width, setWidth] = useState(900);
  useEffect(() => {
    const element = frame.current;
    if (!element) return;
    const observer = new ResizeObserver(([entry]) => setWidth(Math.max(280, Math.round(entry.contentRect.width))));
    observer.observe(element);
    return () => observer.disconnect();
  }, []);
  const points = chartPoints(days);
  // An even maximum keeps the middle gridline on a whole number of visits.
  const max = Math.max(2, Math.ceil(Math.max(...points.map(day => day.count)) / 2) * 2);
  const height = width < 600 ? 200 : 250, left = width < 600 ? 34 : 44, right = 12, top = 20, bottom = 28;
  const x = (i: number) => left + (points.length === 1 ? 0.5 : i / (points.length - 1)) * (width - left - right);
  const y = (count: number) => height - bottom - count / max * (height - top - bottom);
  const line = points.map((day, i) => `${i ? "L" : "M"}${x(i).toFixed(1)},${y(day.count).toFixed(1)}`).join(" ");
  const monthly = days.length > 180;
  const when = (point: DayCount) => monthly
    ? new Intl.DateTimeFormat(intl, { month: "long", year: "numeric", timeZone: "UTC" }).format(new Date(point.date))
    : new Intl.DateTimeFormat(intl, { weekday: "short", day: "numeric", month: "short", year: "numeric", timeZone: "UTC" }).format(new Date(point.date));
  const visits = (count: number) =>
    (count === 1 ? labels.visitOne : labels.visitOther).replace("{count}", formatCount(count, intl));
  const last = points.length - 1;
  const shown = active === null ? null : points[active];
  // Pointer events cover mouse, pen and touch: drag a finger across to read each day.
  const pick = (event: React.PointerEvent<SVGSVGElement>) => {
    const box = event.currentTarget.getBoundingClientRect();
    const position = (event.clientX - box.left) / box.width * width;
    const index = Math.round((position - left) / (width - left - right) * last);
    setActive(Math.min(last, Math.max(0, Number.isFinite(index) ? index : 0)));
  };
  const step = (event: React.KeyboardEvent<SVGSVGElement>) => {
    const keys: Record<string, number> = { ArrowLeft: -1, ArrowDown: -1, ArrowRight: 1, ArrowUp: 1 };
    if (event.key === "Home" || event.key === "End") setActive(event.key === "Home" ? 0 : last);
    else if (keys[event.key]) setActive(current => Math.min(last, Math.max(0, (current ?? last) + keys[event.key])));
    else return;
    event.preventDefault();
  };
  const startLabel = formatDate(days[0].date, true, intl);
  const endLabel = formatDate(days[days.length - 1].date, true, intl);
  const chartAria = (monthly ? labels.chartAriaMonthly : labels.chartAriaDaily)
    .replace("{start}", startLabel)
    .replace("{end}", endLabel);
  return <>
    <p className="chart-readout" aria-live="polite">
      {shown ? <><strong>{visits(shown.count)}</strong><span>{when(shown)}</span></>
        : <span className="chart-hint">{monthly ? labels.hoverMonth : labels.hoverDay}</span>}
    </p>
    <div dir="ltr" ref={frame}><svg className="stats-chart" viewBox={`0 0 ${width} ${height}`} tabIndex={0} role="slider"
      aria-label={chartAria}
      aria-valuemin={0} aria-valuemax={last} aria-valuenow={active ?? last}
      aria-valuetext={`${when(points[active ?? last])}: ${visits(points[active ?? last].count)}`}
      onPointerDown={pick} onPointerMove={pick}
      onPointerLeave={event => { if (event.pointerType === "mouse") setActive(null); }}
      onKeyDown={step} onFocus={() => setActive(current => current ?? last)} onBlur={() => setActive(null)}>
      <defs><linearGradient id={gradient} x1="0" y1="0" x2="0" y2="1"><stop offset="0%" stopColor="var(--bar)" stopOpacity=".3" /><stop offset="100%" stopColor="var(--bar)" stopOpacity=".025" /></linearGradient></defs>
      {[0, 0.5, 1].map(fraction => <g key={fraction}>
        <line x1={left} x2={width - right} y1={y(max * fraction)} y2={y(max * fraction)} stroke="var(--line)" strokeDasharray="4 5" />
        <text x={left - 10} y={y(max * fraction) + 4} textAnchor="end" fill="var(--muted)" fontSize="12">{new Intl.NumberFormat(intl, { notation: "compact", maximumFractionDigits: 1 }).format(max * fraction)}</text>
      </g>)}
      {points.length > 1 && <path d={`${line} L${x(last)},${height - bottom} L${left},${height - bottom} Z`} fill={`url(#${gradient})`} />}
      <path d={line} fill="none" stroke="var(--bar)" strokeWidth="2.5" strokeLinejoin="round" />
      {points.length === 1 && !shown && <circle cx={x(0)} cy={y(points[0].count)} r="4" fill="var(--accent)" />}
      {shown && active !== null && <g aria-hidden="true">
        <line x1={x(active)} x2={x(active)} y1={top - 6} y2={height - bottom} stroke="var(--accent)" strokeOpacity=".4" strokeWidth="1.5" />
        <circle cx={x(active)} cy={y(shown.count)} r="6" fill="var(--sheet)" stroke="var(--accent)" strokeWidth="3" />
      </g>}
    </svg></div>
    {days.length === 1
      ? <div className="chart-dates single" dir="ltr"><span>{startLabel}</span></div>
      : <div className="chart-dates" dir="ltr"><span>{startLabel}</span>{monthly ? <span className="chart-mid">{labels.monthlyTotals}</span> : null}<span>{endLabel}</span></div>}
  </>;
}

function RankingList({
  rows,
  empty,
  intl,
  mapLabel,
}: {
  rows: Ranking[];
  empty: string;
  intl: string;
  mapLabel?: (label: string) => string;
}) {
  if (!rows.length) return <p className="stats-empty-small">{empty}</p>;
  const max = Math.max(...rows.map(row => row.count));
  return <ol className="stats-ranking">{rows.map(row => <li key={row.label}>
    <div><span>{mapLabel ? mapLabel(row.label) : row.label}</span><strong>{formatCount(row.count, intl)}</strong></div>
    <span className="stats-bar" aria-hidden="true"><span style={{ width: `${row.count / max * 100}%` }} /></span>
  </li>)}</ol>;
}

// The first five rows by name, the rest behind the same "N more countries" row as the app pages' download countries.
const FOLD = 5;
function Folded({
  rows,
  empty,
  intl,
  labels,
  mapLabel,
}: {
  rows: Ranking[];
  empty: string;
  intl: string;
  labels: PublicStatsLabels;
  mapLabel: (label: string) => string;
}) {
  if (!rows.length) return <p className="stats-empty-small">{empty}</p>;
  const total = rows.reduce((sum, row) => sum + row.count, 0) || 1;
  const all: FormattedCountryRow[] = rows.map(row => ({ code: row.code ?? null, label: mapLabel(row.label), count: row.count,
    share: row.count / total, formattedCount: formatCount(row.count, intl) }));
  const rest = all.slice(FOLD);
  const restCount = rest.reduce((sum, row) => sum + row.count, 0);
  const more: FormattedCountryRow | null = rest.length ? { code: null,
    label: (rest.length === 1 ? labels.moreCountriesOne : labels.moreCountriesOther).replace("{count}", formatCount(rest.length, intl)),
    count: restCount, share: restCount / total, formattedCount: formatCount(restCount, intl) } : null;
  return <CountryRanking className="stats-ranking" top={all.slice(0, FOLD)} rest={rest} more={more} />;
}

export function PublicStats({
  locale,
  intl,
  labels,
}: {
  locale: string;
  intl: string;
  labels: PublicStatsLabels;
}) {
  const [period, setPeriod] = useState<StatsPeriod>(30);
  const { data, loading, failed, retry } = useStats(period, locale);
  const ready = !loading && data?.status === "ready";
  const unavailable = failed || data?.status === "unavailable";
  const lastDay = ready ? new Date(Date.parse(data.end) - 86_400_000).toISOString().slice(0, 10) : "";
  const mapSource = (label: string) =>
    label === directSource ? labels.sourceDirect : label === unknownSource ? labels.sourceUnknown : label;
  const mapCountry = (label: string) =>
    label === "Unknown" ? labels.countryUnknown : label;
  // Direct visits have no referrer, so the tile names the leading external source (a named site, never "Unknown site").
  const topSource = ready ? data.sources.find(source => source.label !== directSource && source.label !== unknownSource) ?? null : null;
  const formatVisits = (n: number) =>
    (n === 1 ? labels.visitOne : labels.visitOther).replace("{count}", formatCount(n, intl));
  return <>
    <div className="stats-toolbar">
      <p className="stats-range" aria-live="polite">{ready ? `${data.start === lastDay ? formatDate(lastDay, true, intl) : `${formatDate(data.start, true, intl)} – ${formatDate(lastDay, true, intl)}`}${period === "all" ? labels.includesToday : ""}` : ""}</p>
      <div className="stats-periods" role="group" aria-label={labels.dateRangeAria}>
        {statsPeriods.map(value => (
          <button key={value} type="button" aria-pressed={period === value} onClick={() => setPeriod(value)}>
            {value === "all" ? labels.allTime : labels.nDays.replace("{days}", formatCount(value, intl))}
          </button>
        ))}
      </div>
    </div>
    <div className="stats-results" aria-busy={loading}>
      <div className="stats-tiles">
        <article className="stats-tile peach"><Film /><p>{labels.siteVisits}</p><strong>{formatCount(ready ? data.visits : null, intl)}</strong><span>{period === "all" || (ready && data.start === data.trackedSince) ? labels.sinceTracking : labels.lastNDays.replace("{days}", formatCount(period, intl))}</span></article>
        <article className="stats-tile sage"><Film /><p>{labels.countries}</p><strong>{formatCount(ready ? data.countryCount : null, intl)}</strong><span>{labels.aroundWorld}</span></article>
        <article className="stats-tile butter"><Film /><p>{labels.topReferrer}</p><strong className="stats-source">{topSource ? mapSource(topSource.label) : "—"}</strong><span>{topSource ? formatVisits(topSource.count) : ready ? labels.noneYet : labels.fromOtherSites}</span></article>
      </div>
      {!ready && <div className="stats-notice" role="status"><Film /><strong>{loading ? labels.loadingTitle : unavailable ? labels.unavailableTitle : labels.emptyTitle}</strong><p>{loading ? labels.loadingBody : unavailable ? labels.unavailableBody : labels.emptyBody}</p>{unavailable && !loading && <button type="button" onClick={retry} className="text-link">{labels.tryAgain} <Arrow /></button>}</div>}
      <section className="stats-panel trend-panel" aria-labelledby="trend-title"><Film /><div className="stats-panel-heading"><h2 id="trend-title">{labels.visitsOverTime}</h2></div>{ready && data.days.length ? <Trend days={data.days} intl={intl} labels={labels} /> : <div className="stats-chart-empty"><span>{labels.noChartYet}</span></div>}</section>
      <div className="stats-breakdowns">
        <section className="stats-panel" aria-labelledby="countries-title"><Film /><h2 id="countries-title">{labels.whereInWorld}</h2><Folded rows={ready ? data.countries : []} empty={labels.countriesEmpty} intl={intl} labels={labels} mapLabel={mapCountry} /></section>
        <div className="stats-stack">
          <section className="stats-panel sources-panel" aria-labelledby="sources-title"><Film /><h2 id="sources-title">{labels.howYouFound}</h2><RankingList rows={ready ? data.sources : []} empty={labels.sourcesEmpty} intl={intl} mapLabel={mapSource} /></section>
          <section className="stats-panel latest-panel" aria-labelledby="latest-title"><Film /><h2 id="latest-title">{labels.latestVisitors}</h2><p className="stats-panel-note">{labels.latestNote}</p>{ready && data.latest === null ? <p className="stats-empty-small">{labels.unavailableTitle}</p> : <Folded rows={ready && data.latest ? data.latest : []} empty={labels.latestEmpty} intl={intl} labels={labels} mapLabel={mapCountry} />}</section>
        </div>
      </div>
    </div>
  </>;
}
