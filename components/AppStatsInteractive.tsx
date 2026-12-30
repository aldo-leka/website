"use client";
import { useId, useState } from "react";
import { flag, type CountryRow, type DownloadDay } from "@/lib/app-stats";

export type FormattedDownloadDay = DownloadDay & {
  formattedDate: string;
  formattedCount: string;
};

export type FormattedCountryRow = CountryRow & {
  formattedCount: string;
};

export type DownloadCountLabels = {
  one: string;
  other: string;
};

function formatDownloadLabel(
  count: number,
  formatted: string,
  labels: DownloadCountLabels,
) {
  return (count === 1 ? labels.one : labels.other).replace("{count}", formatted);
}

// The last 30 days as bars. Pointing at a day (or tapping it) shows that day's count above it.
export function DailyBars({
  days,
  chartAria,
  dailyLabel,
  countLabels,
}: {
  days: FormattedDownloadDay[];
  chartAria: string;
  dailyLabel: string;
  countLabels: DownloadCountLabels;
}) {
  const [active, setActive] = useState<number | null>(null);
  const width = 600, height = 120, gap = 4;
  const max = Math.max(1, ...days.map(d => d.count));
  const bar = (width - gap * (days.length - 1)) / days.length;
  const step = bar + gap;
  const day = active === null ? null : days[active];
  const center = active === null ? 0 : (active * step + bar / 2) / width * 100;
  return <div dir="ltr">
    <div className="downloads-bars-wrap" onPointerLeave={() => setActive(null)}>
      {day && <p className="downloads-tip" role="status" style={{ left: `clamp(70px, ${center}%, calc(100% - 70px))` }}>
        <strong>{formatDownloadLabel(day.count, day.formattedCount, countLabels)}</strong>
        <span>{day.formattedDate}</span>
      </p>}
      <svg className="downloads-bars" viewBox={`0 0 ${width} ${height}`} role="img" aria-label={chartAria}>
        {days.map((d, i) => {
          const h = d.count ? Math.max(3, d.count / max * (height - 4)) : 1.5;
          const on = active === i;
          return <g key={d.date} onPointerEnter={() => setActive(i)} onPointerDown={() => setActive(i)}>
            <rect x={i * step - gap / 2} y={0} width={step} height={height} fill="transparent" />
            <rect x={i * step} y={height - h} width={bar} height={h} rx={Math.min(3, bar / 3)}
              fill={on ? "var(--coral)" : i === days.length - 1 ? "var(--accent)" : "var(--bar)"} />
          </g>;
        })}
      </svg>
    </div>
    <div className="chart-dates">
      <span>{days[0].formattedDate}</span>
      <span className="chart-mid">{dailyLabel}</span>
      <span>{days[days.length - 1].formattedDate}</span>
    </div>
  </div>;
}

function Flag({ code }: { code: string | null }) {
  const src = code ? flag(code) : null;
  // eslint-disable-next-line @next/next/no-img-element -- a 1 KB SVG: nothing for next/image to do
  return src ? <img className="downloads-flag" src={src} alt="" width={18} height={18} loading="lazy" decoding="async" /> : null;
}

function Row({ row, widest }: { row: FormattedCountryRow; widest: number }) {
  return <>
    <div>
      <span><Flag code={row.code} />{row.label}</span>
      <strong>{row.formattedCount}</strong>
    </div>
    <span className="stats-bar" aria-hidden="true"><span style={{ width: `${Math.max(1, row.share / widest * 100)}%` }} /></span>
  </>;
}

// The top countries, then one "N more countries" row that opens and closes the rest of the list. The app pages use it
// for downloads and /stats for visits (with its own list spacing through className).
export function CountryRanking({
  top,
  rest,
  more,
  className = "stats-ranking downloads-ranking",
}: {
  top: FormattedCountryRow[];
  rest: FormattedCountryRow[];
  more: FormattedCountryRow | null;
  className?: string;
}) {
  const [open, setOpen] = useState(false);
  const restId = `${useId().replace(/:/g, "")}-rest`;
  const widest = Math.max(0, ...top.map(row => row.share), more && !open ? more.share : 0);
  return <ol className={className}>
    {top.map(row => <li key={row.code ?? row.label}><Row row={row} widest={widest} /></li>)}
    {more && <li className="downloads-more">
      <button type="button" aria-expanded={open} aria-controls={restId} onClick={() => setOpen(!open)}>
        <span>{more.label}<span className={`downloads-chevron${open ? " open" : ""}`} aria-hidden="true">▾</span></span>
        <strong>{more.formattedCount}</strong>
      </button>
      {!open && <span className="stats-bar" aria-hidden="true"><span style={{ width: `${Math.max(1, more.share / widest * 100)}%` }} /></span>}
    </li>}
    {more && open && <li id={restId} className="downloads-rest"><ol className={className}>
      {rest.map(row => <li key={row.code ?? row.label}><Row row={row} widest={widest} /></li>)}
    </ol></li>}
  </ol>;
}

// The world map. Pointing at (or tapping) a country with downloads shows its flag, name and count beside the pointer.
export function MapTip({
  children,
  countLabels,
}: {
  children: React.ReactNode;
  countLabels: DownloadCountLabels;
}) {
  const [tip, setTip] = useState<{ code: string | null; name: string; count: number; formatted: string; x: number; y: number; width: number } | null>(null);
  const show = (event: React.PointerEvent<HTMLDivElement>) => {
    const hit = (event.target as Element).closest?.("[data-name]") as SVGElement | null;
    if (!hit) return setTip(null);
    const box = event.currentTarget.getBoundingClientRect();
    setTip({
      code: hit.dataset.code || null,
      name: hit.dataset.name || "",
      count: Number(hit.dataset.count),
      formatted: hit.dataset.formatted || hit.dataset.count || "",
      x: event.clientX - box.left,
      y: event.clientY - box.top,
      width: box.width,
    });
  };
  return <div className="downloads-map" dir="ltr" onPointerMove={show} onPointerDown={show} onPointerLeave={() => setTip(null)}>
    {children}
    {tip && <p className="downloads-tip map" role="status"
      style={{ left: Math.min(Math.max(tip.x, 75), tip.width - 75), top: tip.y }}>
      <strong><Flag code={tip.code} />{tip.name}</strong>
      <span>{formatDownloadLabel(tip.count, tip.formatted, countLabels)}</span>
    </p>}
  </div>;
}
