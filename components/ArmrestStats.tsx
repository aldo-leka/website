import { combined, countryRows, type ActiveDevices, type ArmrestStats } from "@/lib/armrest-stats";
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

function monthName(day: string) {
  return new Intl.DateTimeFormat("en-GB", { month: "long", year: "numeric", timeZone: "UTC" }).format(new Date(`${day}T00:00:00Z`));
}

function ActiveDevicesPanel({ active }: { active: ActiveDevices }) {
  const apple = active.appStore, play = active.googlePlay;
  return <section className="stats-panel downloads-active" aria-labelledby="downloads-active">
    <h2 id="downloads-active">Active devices</h2>
    <div className="downloads-active-grid">
      <div>
        <p className="downloads-active-store">App Store</p>
        {apple ? <>
          <strong>{formatCount(apple.count)}</strong>
          <p>iPhones and iPads that opened Armrest {apple.period === "month"
            ? `in ${monthName(apple.start)}`
            : `in the week of ${formatDate(apple.start)}`}</p>
        </> : <><em>On their way</em><p>Apple’s first report comes a few days after it starts counting.</p></>}
        <p className="downloads-active-note">Not 100% accurate, because Apple only counts people who share analytics with app developers.</p>
      </div>
      <div>
        <p className="downloads-active-store">Google Play</p>
        {play ? <>
          <strong>{formatCount(play.count)}</strong>
          <p>Android devices with Armrest that were on in the 30 days to {formatDate(play.date)}</p>
        </> : <><em>On their way</em><p>Google’s first report is still being made.</p></>}
        <p className="downloads-active-note">Not 100% accurate, because it’s Google’s own estimate of devices that were on in the last 30 days, a few days behind.</p>
      </div>
    </div>
  </section>;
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
          <ul>
            <li><span>App Store</span><strong>{formatCount(stats.appStore.total)}</strong></li>
            <li><span>Google Play</span>{stats.googlePlay
              ? <strong>{formatCount(stats.googlePlay.total)}</strong>
              : <em>On their way</em>}</li>
          </ul>
        </section>
      </div>
      <ActiveDevicesPanel active={stats.activeDevices} />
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
