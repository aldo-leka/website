import { countryRows, flag, type ArmrestStats, type DownloadDay } from "@/lib/armrest-stats";
import { formatCount, formatDate } from "@/lib/site-stats";
import { countryDots, worldMap } from "@/lib/world-dots";

function dotCenter(path: string) {
  const numbers = [...path.matchAll(/M([\d.]+) ([\d.]+)/g)].map(m => [Number(m[1]), Number(m[2])]);
  const sum = numbers.reduce((s, [x, y]) => [s[0] + x, s[1] + y], [0, 0]);
  return { x: sum[0] / numbers.length, y: sum[1] / numbers.length };
}

function WorldMap({ countries }: { countries: { code: string; count: number }[] }) {
  const max = Math.max(1, ...countries.map(c => c.count));
  const shown = countries.filter(c => countryDots[c.code]);
  const leaders = shown.slice(0, 3);
  return <div className="downloads-map">
    <svg viewBox={`0 0 ${worldMap.width} ${worldMap.height}`} role="img"
      aria-label={`World map with ${countries.length} countries where Armrest was downloaded`}>
      <image href="/apps/armrest/world-dots.svg" width={worldMap.width} height={worldMap.height} />
      {shown.map(c => <path key={c.code} d={countryDots[c.code]} stroke="#f7665d" strokeWidth={worldMap.dot}
        strokeLinecap="round" strokeOpacity={(0.35 + 0.65 * Math.sqrt(c.count / max)).toFixed(2)}>
        <title>{`${c.code}: ${formatCount(c.count)}`}</title>
      </path>)}
      {leaders.map((c, i) => {
        const { x, y } = dotCenter(countryDots[c.code]);
        return <g key={c.code} className="downloads-pulse" style={{ animationDelay: `${i * 0.8}s` }} aria-hidden="true">
          <circle cx={x} cy={y} r="3.2" fill="#b93931" />
          <circle cx={x} cy={y} r="3.2" fill="none" stroke="#b93931" strokeWidth="1.2" className="downloads-ring" />
        </g>;
      })}
    </svg>
  </div>;
}

function DailyBars({ days }: { days: DownloadDay[] }) {
  const width = 600, height = 120, gap = 4;
  const max = Math.max(1, ...days.map(d => d.count));
  const bar = (width - gap * (days.length - 1)) / days.length;
  return <>
    <svg className="downloads-bars" viewBox={`0 0 ${width} ${height}`} role="img"
      aria-label={`Daily first-time downloads from ${formatDate(days[0].date, true)} to ${formatDate(days[days.length - 1].date, true)}, up to ${formatCount(max)} a day`}>
      {days.map((d, i) => {
        const h = d.count ? Math.max(3, d.count / max * (height - 4)) : 1.5;
        return <rect key={d.date} x={i * (bar + gap)} y={height - h} width={bar} height={h} rx={Math.min(3, bar / 3)}
          fill={i === days.length - 1 ? "#b93931" : "#efb39b"}>
          <title>{`${formatDate(d.date, true)}: ${formatCount(d.count)} ${d.count === 1 ? "download" : "downloads"}`}</title>
        </rect>;
      })}
    </svg>
    <div className="chart-dates"><span>{formatDate(days[0].date, true)}</span><span>Daily downloads</span><span>{formatDate(days[days.length - 1].date, true)}</span></div>
  </>;
}

export function ArmrestStats({ stats }: { stats: ArmrestStats }) {
  const rows = stats.status === "ready" ? countryRows(stats.appStore.countries) : [];
  const widest = Math.max(0, ...rows.map(row => row.share));
  return <section className="downloads-section" id="downloads" aria-labelledby="downloads-title">
    <div className="downloads-heading">
      <div>
        <p className="eyebrow">Live numbers</p>
        <h2 id="downloads-title">Couches all over the world.</h2>
      </div>
      {stats.status === "ready" && <p className="downloads-updated">
        <span aria-hidden="true" className={`status-dot${stats.fresh ? " live" : ""}`} />
        {stats.fresh ? "Updated daily · " : ""}App Store numbers through {formatDate(stats.appStore.dataThrough, true)}
      </p>}
    </div>
    {stats.status !== "ready" ? <div className="stats-notice" role="status">
      <strong>Download numbers are on their way.</strong>
      <p>They come from Apple once a day. Check back tomorrow.</p>
    </div> : <>
      <div className="stats-tiles">
        <article className="stats-tile peach"><p>Downloads</p><strong>{formatCount(stats.appStore.total)}</strong>
          <span>{stats.appStore.firstDay ? `Since ${formatDate(stats.appStore.firstDay, true)}` : "So far"}</span></article>
        <article className="stats-tile butter"><p>Last 30 days</p><strong>{formatCount(stats.appStore.last30)}</strong>
          <span>New downloads</span></article>
        <article className="stats-tile sage"><p>Countries</p><strong>{formatCount(stats.appStore.countries.filter(c => c.code !== "ZZ").length)}</strong>
          <span>And counting</span></article>
      </div>
      <section className="stats-panel downloads-world" aria-labelledby="downloads-countries">
        <h2 id="downloads-countries">Where it’s downloaded</h2>
        <div className="downloads-world-grid">
          <WorldMap countries={stats.appStore.countries} />
          <ol className="stats-ranking downloads-ranking">{rows.map(row => <li key={row.label}>
            <div><span>{row.code && row.code !== "ZZ" ? <span className="downloads-flag" aria-hidden="true">{flag(row.code)}</span> : null}{row.label}</span>
              <strong>{formatCount(row.count)}</strong></div>
            <span className="stats-bar" aria-hidden="true"><span style={{ width: `${Math.max(1, row.share / widest * 100)}%` }} /></span>
          </li>)}</ol>
        </div>
      </section>
      <div className="downloads-row">
        <section className="stats-panel" aria-labelledby="downloads-days">
          <h2 id="downloads-days">The last 30 days</h2>
          <DailyBars days={stats.appStore.days} />
        </section>
        <section className="stats-panel downloads-stores" aria-labelledby="downloads-stores">
          <h2 id="downloads-stores">By store</h2>
          <ul>
            <li><span>App Store</span><strong>{formatCount(stats.appStore.total)}</strong></li>
            <li><span>Google Play</span>{stats.googlePlay
              ? <strong>{formatCount(stats.googlePlay.total)}</strong>
              : <em>Coming soon</em>}</li>
          </ul>
        </section>
      </div>
    </>}
    <p className="fine-print downloads-note">
      First-time downloads from Apple’s daily App Store reports, which arrive a day or two late. Updates and
      re-downloads aren’t counted.
    </p>
  </section>;
}
