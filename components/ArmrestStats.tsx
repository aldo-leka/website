import { countryRows, type ArmrestStats } from "@/lib/armrest-stats";
import { CountryRanking, DailyBars } from "@/components/ArmrestInteractive";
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

export function ArmrestStats({ stats }: { stats: ArmrestStats }) {
  const TOP = 7;
  const countries = stats.status === "ready" ? stats.appStore.countries : [];
  const folded = countryRows(countries, TOP);
  const all = countryRows(countries, countries.length);
  const more = countries.length > TOP ? folded[folded.length - 1] : null;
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
          <CountryRanking top={all.slice(0, TOP)} rest={all.slice(TOP)} more={more} />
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
