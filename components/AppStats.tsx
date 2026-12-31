import { Film } from "@/components/Film";
import { combined, countryRows, type AppStats } from "@/lib/app-stats";
import {
  CountryRanking,
  DailyBars,
  MapTip,
  type DownloadCountLabels,
} from "@/components/AppStatsInteractive";
import { getI18n } from "@/lib/i18n-server";
import type { Translator } from "@/lib/i18n";
import { formatCount, formatDate } from "@/lib/site-stats";
import { countryDots, worldMap } from "@/lib/world-dots";

function dotCenter(path: string) {
  const numbers = [...path.matchAll(/M([\d.]+) ([\d.]+)/g)].map(m => [Number(m[1]), Number(m[2])]);
  const sum = numbers.reduce((s, [x, y]) => [s[0] + x, s[1] + y], [0, 0]);
  return { x: sum[0] / numbers.length, y: sum[1] / numbers.length };
}

/** The more downloads, the darker the country; on the dark page the brighter. The first download already stands out from the land. */
const DOTS = { light: [[148, 130, 222], [46, 24, 138]], dark: [[134, 116, 212], [236, 229, 255]] };
function dotColour(share: number) {
  const at = share ** 0.42;
  const of = ([few, many]: number[][]) => `rgb(${few.map((low, i) => Math.round(low + (many[i] - low) * at)).join(", ")})`;
  return `var(--light, ${of(DOTS.light)}) var(--dark, ${of(DOTS.dark)})`;
}

function WorldMap({
  countries,
  name: app,
  locale,
  intl,
  ariaLabel,
  countLabels,
}: {
  countries: { code: string; count: number }[];
  name: string;
  locale: string;
  intl: string;
  ariaLabel: string;
  countLabels: DownloadCountLabels;
}) {
  const max = Math.max(1, ...countries.map(c => c.count));
  const shown = countries.filter(c => countryDots[c.code]);
  const leaders = shown.slice(0, 3);
  const regions = new Intl.DisplayNames([locale], { type: "region" });
  const name = (code: string) => { try { return regions.of(code) || code; } catch { return code; } };
  void app;
  return <MapTip countLabels={countLabels}>
    <svg viewBox={`0 0 ${worldMap.width} ${worldMap.height}`} role="img" aria-label={ariaLabel}>
      <image className="downloads-land" href="/apps/armrest/world-dots.svg" width={worldMap.width} height={worldMap.height} />
      {shown.map(c => <path key={c.code} d={countryDots[c.code]} stroke={dotColour(c.count / max)} strokeWidth={worldMap.dot} strokeLinecap="round" />)}
      {leaders.map((c, i) => {
        const { x, y } = dotCenter(countryDots[c.code]);
        return <g key={c.code} className="downloads-pulse" style={{ animationDelay: `${i * 0.8}s` }} aria-hidden="true">
          <circle cx={x} cy={y} r="3.2" fill="var(--accent)" />
          <circle cx={x} cy={y} r="3.2" fill="none" stroke="var(--accent)" strokeWidth="1.2" className="downloads-ring" />
        </g>;
      })}
      {/* Invisible wider copies on top: they close the gaps between the dots, so pointing anywhere in a country counts. */}
      {shown.map(c => <path key={c.code} className="downloads-hit" d={countryDots[c.code]} stroke="transparent" strokeWidth="4.6"
        strokeLinecap="square" data-code={c.code} data-name={name(c.code)} data-count={c.count} data-formatted={formatCount(c.count, intl)} />)}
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

function ByStore({
  stats,
  app,
  intl,
  t,
}: {
  stats: Extract<AppStats, { status: "ready" }>;
  app: StatsAppInfo;
  intl: string;
  t: Translator;
}) {
  const soon = <em>{t("common.appStatsSoon")}</em>;
  const count = (n: number | null | undefined) =>
    n === null || n === undefined ? soon : <strong>{formatCount(n, intl)}</strong>;
  const has = (s: StatsStore) => app.stores.includes(s);
  const chromeInstalls = stats.chrome?.installs ?? null;
  const chromeUsers = stats.chrome?.users ?? null;
  return <section className="stats-panel downloads-stores" aria-labelledby="downloads-stores"><Film />
    <h2 id="downloads-stores">{t("common.appStatsByStore")}</h2>
    <table>
      <thead>
        <tr>
          <th scope="col" aria-label={t("common.appStatsStoreCol")} />
          <th scope="col">{t("common.appStatsTotalCol")}</th>
          <th scope="col">{t("common.appStatsActiveCol")}</th>
        </tr>
      </thead>
      <tbody>
        {has("appStore") && <tr><th scope="row">{t("common.appStore")}</th>
          <td>{app.appStoreLive || stats.appStore.total ? count(stats.appStore.total) : soon}</td>
          <td>{count(stats.activeDevices.appStore?.count)}</td></tr>}
        {has("googlePlay") && <tr><th scope="row">{t("common.googlePlay")}</th>
          <td>{count(stats.googlePlay?.total)}</td>
          <td>{count(stats.activeDevices.googlePlay?.count)}</td></tr>}
        {has("chrome") && <tr><th scope="row">{t("common.chromeWebStore")}</th>
          <td>{count(chromeInstalls?.total)}</td>
          <td>{chromeUsers ? <strong>{formatCount(chromeUsers.count, intl)}{chromeUsers.rounded ? "+" : ""}</strong> : soon}</td></tr>}
      </tbody>
    </table>
    <p className="downloads-stores-note">{t("common.appStatsActiveNote", { app: app.name })} {t("common.appStatsFinePrint")}</p>
  </section>;
}

export async function AppStats({ stats, app }: { stats: AppStats; app: StatsAppInfo }) {
  const { locale, intl, t } = await getI18n();
  const TOP = 7;
  const both = stats.status === "ready" ? combined(stats.appStore, stats.googlePlay, stats.chrome?.installs ?? null) : null;
  const countries = both ? both.countries : [];
  const rowLabels = {
    unknown: t("common.appStatsUnknownCountry"),
    moreOne: t("common.appStatsMoreCountriesOne"),
    moreOther: t("common.appStatsMoreCountriesOther"),
  };
  const folded = countryRows(countries, TOP, locale, rowLabels).map(r => ({ ...r, formattedCount: formatCount(r.count, intl) }));
  const all = countryRows(countries, countries.length, locale, rowLabels).map(r => ({ ...r, formattedCount: formatCount(r.count, intl) }));
  const more = countries.length > TOP ? folded[folded.length - 1] : null;
  const countLabels: DownloadCountLabels = {
    one: t("common.downloadOne"),
    other: t("common.downloadOther"),
  };
  const formattedDays = both
    ? both.days.map(d => ({
        ...d,
        formattedDate: formatDate(d.date, true, intl),
        formattedCount: formatCount(d.count, intl),
      }))
    : [];
  const maxDay = both ? Math.max(1, ...both.days.map(d => d.count)) : 0;
  const notice = <div className="stats-notice" role="status"><Film />
    <strong>{t("common.appStatsNoticeTitle")}</strong>
    <p>{app.stores.length > 1 ? t("common.appStatsNoticeBoth") : t("common.appStatsNoticeApple")}</p>
  </div>;
  return <section className="downloads-section" id="downloads" aria-labelledby="downloads-title">
    <div className="downloads-heading">
      <div>
        <h2 id="downloads-title">{app.heading}</h2>
      </div>
      {stats.status === "ready" && stats.fresh && <p className="downloads-updated">
        <span aria-hidden="true" className="status-dot live" />{t("common.appStatsUpdatedDaily")}
      </p>}
    </div>
    {stats.status !== "ready" ? notice : !both!.total ? <>
      {notice}
      {app.stores.length > 1 && <div className="downloads-row single"><ByStore stats={stats} app={app} intl={intl} t={t} /></div>}
    </> : <>
      <div className="stats-tiles">
        <article className="stats-tile peach"><Film /><p>{t("common.appStatsDownloads")}</p><strong>{formatCount(both!.total, intl)}</strong>
          <span>{stats.chrome?.installs ? t("common.appStatsAllStores") : stats.googlePlay ? t("common.appStatsAppleAndGoogle") : both!.firstDay ? t("common.appStatsSince", { date: formatDate(both!.firstDay, true, intl) }) : t("common.appStatsSoFar")}</span></article>
        <article className="stats-tile butter"><Film /><p>{t("common.appStatsLast30")}</p><strong>{formatCount(both!.last30, intl)}</strong>
          <span>{t("common.appStatsNewDownloads")}</span></article>
        <article className="stats-tile sage"><Film /><p>{t("common.appStatsCountries")}</p><strong>{formatCount(countries.filter(c => c.code !== "ZZ").length, intl)}</strong>
          <span>{t("common.appStatsAndCounting")}</span></article>
      </div>
      <section className="stats-panel downloads-world" aria-labelledby="downloads-countries"><Film />
        <h2 id="downloads-countries">{t("common.appStatsWhere")}</h2>
        <div className="downloads-world-grid">
          <WorldMap
            countries={countries}
            name={app.name}
            locale={locale}
            intl={intl}
            ariaLabel={t("common.appStatsWorldMapAria", { count: formatCount(countries.length, intl), app: app.name })}
            countLabels={countLabels}
          />
          <CountryRanking top={all.slice(0, TOP)} rest={all.slice(TOP)} more={more} />
        </div>
      </section>
      <div className="downloads-row">
        <section className="stats-panel" aria-labelledby="downloads-days"><Film />
          <h2 id="downloads-days">{t("common.appStatsTheLast30")}</h2>
          <DailyBars
            days={formattedDays}
            chartAria={t("common.appStatsBarsAria", {
              start: formattedDays[0].formattedDate,
              end: formattedDays[formattedDays.length - 1].formattedDate,
              max: formatCount(maxDay, intl),
            })}
            dailyLabel={t("common.appStatsDailyDownloads")}
            countLabels={countLabels}
          />
        </section>
        <ByStore stats={stats} app={app} intl={intl} t={t} />
      </div>
    </>}
  </section>;
}
