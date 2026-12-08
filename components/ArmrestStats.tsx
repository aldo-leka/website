import { combined, countryRows, type ArmrestStats } from "@/lib/armrest-stats";
import { CountryRanking, DailyBars, MapTip } from "@/components/ArmrestInteractive";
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
  const regions = new Intl.DisplayNames(["en"], { type: "region" });
  const name = (code: string) => { try { return regions.of(code) || code; } catch { return code; } };
  return <MapTip>
    <svg viewBox={`0 0 ${worldMap.width} ${worldMap.height}`} role="img"
      aria-label={`World map with ${countries.length} countries where Armrest was downloaded`}>
      <image href="/apps/armrest/world-dots.svg" width={worldMap.width} height={worldMap.height} />
      {shown.map(c => <path key={c.code} d={countryDots[c.code]} stroke="#f7665d" strokeWidth={worldMap.dot}
        strokeLinecap="round" strokeOpacity={(0.35 + 0.65 * Math.sqrt(c.count / max)).toFixed(2)} />)}
      {leaders.map((c, i) => {
        const { x, y } = dotCenter(countryDots[c.code]);
        return <g key={c.code} className="downloads-pulse" style={{ animationDelay: `${i * 0.8}s` }} aria-hidden="true">
          <circle cx={x} cy={y} r="3.2" fill="#b93931" />
          <circle cx={x} cy={y} r="3.2" fill="none" stroke="#b93931" strokeWidth="1.2" className="downloads-ring" />
        </g>;
      })}
      {/* Invisible wider copies on top: they close the gaps between the dots, so pointing anywhere in a country counts. */}
      {shown.map(c => <path key={c.code} className="downloads-hit" d={countryDots[c.code]} stroke="transparent" strokeWidth="4.6"
        strokeLinecap="square" data-name={name(c.code)} data-count={c.count} />)}
    </svg>
  </MapTip>;
}

export function ArmrestStats({ stats }: { stats: ArmrestStats }) {
  const TOP = 7;
  const both = stats.status === "ready" ? combined(stats.appStore, stats.googlePlay) : null;
  const countries = both ? both.countries : [];
  const folded = countryRows(countries, TOP);
  const all = countryRows(countries, countries.length);
  const more = countries.length > TOP ? folded[folded.length - 1] : null;
  return <section className="downloads-section" id="downloads" aria-labelledby="downloads-title">
    <div className="downloads-heading">
      <div>
        <h2 id="downloads-title">Couches all over the world.</h2>
      </div>
      {stats.status === "ready" && stats.fresh && <p className="downloads-updated">
        <span aria-hidden="true" className="status-dot live" />Updated daily
      </p>}
    </div>
    {stats.status !== "ready" ? <div className="stats-notice" role="status">
      <strong>Download numbers are on their way.</strong>
      <p>They come from Apple and Google once a day. Check back tomorrow.</p>
    </div> : <>
      <div className="stats-tiles">
        <article className="stats-tile peach"><p>Downloads</p><strong>{formatCount(both!.total)}</strong>
          <span>{stats.googlePlay ? "App Store and Google Play" : both!.firstDay ? `Since ${formatDate(both!.firstDay, true)}` : "So far"}</span></article>
        <article className="stats-tile butter"><p>Last 30 days</p><strong>{formatCount(both!.last30)}</strong>
          <span>New downloads</span></article>
        <article className="stats-tile sage"><p>Countries</p><strong>{formatCount(countries.filter(c => c.code !== "ZZ").length)}</strong>
          <span>And counting</span></article>
      </div>
      <section className="stats-panel downloads-world" aria-labelledby="downloads-countries">
        <h2 id="downloads-countries">Where it’s downloaded</h2>
        <div className="downloads-world-grid">
          <WorldMap countries={countries} />
          <CountryRanking top={all.slice(0, TOP)} rest={all.slice(TOP)} more={more} />
        </div>
      </section>
      <div className="downloads-row">
        <section className="stats-panel" aria-labelledby="downloads-days">
          <h2 id="downloads-days">The last 30 days</h2>
          <DailyBars days={both!.days} />
        </section>
        <section className="stats-panel downloads-stores" aria-labelledby="downloads-stores">
          <h2 id="downloads-stores">By store</h2>
          <table>
            <thead><tr><th scope="col" aria-label="Store" /><th scope="col">Total</th><th scope="col">Active</th></tr></thead>
            <tbody>
              <tr><th scope="row">App Store</th>
                <td><strong>{formatCount(stats.appStore.total)}</strong></td>
                <td>{stats.activeDevices.appStore ? <strong>{formatCount(stats.activeDevices.appStore.count)}</strong> : <em>Soon</em>}</td></tr>
              <tr><th scope="row">Google Play</th>
                <td>{stats.googlePlay ? <strong>{formatCount(stats.googlePlay.total)}</strong> : <em>Soon</em>}</td>
                <td>{stats.activeDevices.googlePlay ? <strong>{formatCount(stats.activeDevices.googlePlay.count)}</strong> : <em>Soon</em>}</td></tr>
            </tbody>
          </table>
          <p className="downloads-stores-note">Total is downloads. Active is devices that used Armrest lately, and it’s not 100% accurate,
            because Apple only counts people who share analytics and Google’s is its own 30-day estimate.</p>
        </section>
      </div>
    </>}
    <p className="fine-print downloads-note">
      {stats.status === "ready" && stats.googlePlay
        ? <>First-time downloads from Apple’s daily App Store reports (through {formatDate(stats.appStore.dataThrough)}) and
          Google Play’s install reports (through {formatDate(stats.googlePlay.dataThrough)}), which arrive a few days late.</>
        : <>First-time downloads from Apple’s daily App Store reports{stats.status === "ready" && <> (through {formatDate(stats.appStore.dataThrough)})</>},
          which arrive a day or two late. Google Play’s numbers are on their way.</>}
      {" "}Updates, re-downloads and installs on a second device aren’t counted.
    </p>
  </section>;
}
