import { combined, countryRows, type AppStats } from "@/lib/app-stats";
import { CountryRanking, DailyBars, MapTip } from "@/components/AppStatsInteractive";
import { formatCount, formatDate } from "@/lib/site-stats";
import { countryDots, worldMap } from "@/lib/world-dots";

function dotCenter(path: string) {
  const numbers = [...path.matchAll(/M([\d.]+) ([\d.]+)/g)].map(m => [Number(m[1]), Number(m[2])]);
  const sum = numbers.reduce((s, [x, y]) => [s[0] + x, s[1] + y], [0, 0]);
  return { x: sum[0] / numbers.length, y: sum[1] / numbers.length };
}

function WorldMap({ countries, name: app }: { countries: { code: string; count: number }[]; name: string }) {
  const max = Math.max(1, ...countries.map(c => c.count));
  const shown = countries.filter(c => countryDots[c.code]);
  const leaders = shown.slice(0, 3);
  const regions = new Intl.DisplayNames(["en"], { type: "region" });
  const name = (code: string) => { try { return regions.of(code) || code; } catch { return code; } };
  return <MapTip>
    <svg viewBox={`0 0 ${worldMap.width} ${worldMap.height}`} role="img"
      aria-label={`World map with ${countries.length} countries where ${app} was downloaded`}>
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

export type StatsStore = "appStore" | "googlePlay" | "chrome";
export type StatsAppInfo = {
  name: string;
  heading: string;
  stores: StatsStore[];
  // False while the iPhone app is not public yet: its App Store row then says "Soon" instead of a 0.
  appStoreLive: boolean;
};

const list = (parts: string[]) => parts.length < 2 ? parts.join("") : `${parts.slice(0, -1).join(", ")} and ${parts[parts.length - 1]}`;
const soon = <em>Soon</em>;
const count = (n: number | null | undefined) => n === null || n === undefined ? soon : <strong>{formatCount(n)}</strong>;

function ByStore({ stats, app }: { stats: Extract<AppStats, { status: "ready" }>; app: StatsAppInfo }) {
  const has = (s: StatsStore) => app.stores.includes(s);
  const chromeInstalls = stats.chrome?.installs ?? null;
  const chromeUsers = stats.chrome?.users ?? null;
  const reasons = [
    has("appStore") && "Apple only counts people who share analytics",
    has("googlePlay") && "Google’s is its own 30-day estimate",
    has("chrome") && `Chrome’s is Google’s ${chromeUsers?.rounded ? "rounded " : ""}count of weekly users`,
  ].filter((r): r is string => !!r);
  return <section className="stats-panel downloads-stores" aria-labelledby="downloads-stores">
    <h2 id="downloads-stores">By store</h2>
    <table>
      <thead><tr><th scope="col" aria-label="Store" /><th scope="col">Total</th><th scope="col">Active</th></tr></thead>
      <tbody>
        {has("appStore") && <tr><th scope="row">App Store</th>
          <td>{app.appStoreLive || stats.appStore.total ? count(stats.appStore.total) : soon}</td>
          <td>{count(stats.activeDevices.appStore?.count)}</td></tr>}
        {has("googlePlay") && <tr><th scope="row">Google Play</th>
          <td>{count(stats.googlePlay?.total)}</td>
          <td>{count(stats.activeDevices.googlePlay?.count)}</td></tr>}
        {has("chrome") && <tr><th scope="row">Chrome Web Store</th>
          <td>{count(chromeInstalls?.total)}</td>
          <td>{chromeUsers ? <strong>{formatCount(chromeUsers.count)}{chromeUsers.rounded ? "+" : ""}</strong> : soon}</td></tr>}
      </tbody>
    </table>
    <p className="downloads-stores-note">Total is downloads{has("chrome") ? " (for Chrome, installs)" : ""}. Active is devices
      that used {app.name} lately, and it’s not 100% accurate, because {list(reasons)}.</p>
  </section>;
}

function FinePrint({ stats, app }: { stats: AppStats; app: StatsAppInfo }) {
  const ready = stats.status === "ready" ? stats : null;
  const play = app.stores.includes("googlePlay");
  const users = ready?.chrome?.users;
  return <p className="fine-print downloads-note">
    {ready?.googlePlay
      ? <>First-time downloads from Apple’s daily App Store reports (through {formatDate(ready.appStore.dataThrough)}) and
        Google Play’s install reports (through {formatDate(ready.googlePlay.dataThrough)}), which arrive a few days late.</>
      : <>First-time downloads from Apple’s daily App Store reports{ready && <> (through {formatDate(ready.appStore.dataThrough)})</>},
        which arrive a day or two late.{play && " Google Play’s numbers are on their way."}</>}
    {" "}Updates, re-downloads and installs on a second device aren’t counted.
    {!app.appStoreLive && <> The iPhone and iPad app isn’t in the App Store yet.</>}
    {users && <> Chrome users are Google’s own count of people who used the extension in the past week
      ({users.rounded ? "rounded, " : ""}{users.source === "page" ? "from its store page" : "from the Chrome Web Store"}, {formatDate(users.date)}),
      kept apart from the downloads.</>}
  </p>;
}

export function AppStats({ stats, app }: { stats: AppStats; app: StatsAppInfo }) {
  const TOP = 7;
  const both = stats.status === "ready" ? combined(stats.appStore, stats.googlePlay) : null;
  const countries = both ? both.countries : [];
  const folded = countryRows(countries, TOP);
  const all = countryRows(countries, countries.length);
  const more = countries.length > TOP ? folded[folded.length - 1] : null;
  const notice = <div className="stats-notice" role="status">
    <strong>Download numbers are on their way.</strong>
    <p>They come from {app.stores.length > 1 ? "Apple and Google" : "Apple"} once a day. Check back tomorrow.</p>
  </div>;
  return <section className="downloads-section" id="downloads" aria-labelledby="downloads-title">
    <div className="downloads-heading">
      <div>
        <h2 id="downloads-title">{app.heading}</h2>
      </div>
      {stats.status === "ready" && stats.fresh && <p className="downloads-updated">
        <span aria-hidden="true" className="status-dot live" />Updated daily
      </p>}
    </div>
    {stats.status !== "ready" ? notice : !both!.total ? <>
      {notice}
      {app.stores.length > 1 && <div className="downloads-row single"><ByStore stats={stats} app={app} /></div>}
    </> : <>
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
          <WorldMap countries={countries} name={app.name} />
          <CountryRanking top={all.slice(0, TOP)} rest={all.slice(TOP)} more={more} />
        </div>
      </section>
      <div className="downloads-row">
        <section className="stats-panel" aria-labelledby="downloads-days">
          <h2 id="downloads-days">The last 30 days</h2>
          <DailyBars days={both!.days} />
        </section>
        <ByStore stats={stats} app={app} />
      </div>
    </>}
    <FinePrint stats={stats} app={app} />
  </section>;
}
