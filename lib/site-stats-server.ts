import "server-only";
import { Pool } from "pg";
import { count, dailyCounts, dateRange, emptyStats, latestCountries, ranked, type ProviderRow, type Ranking, type SiteStats, type StatsPeriod } from "./site-stats";

const uuid = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/;

export function analyticsConfig() {
  const websiteId = process.env.UMAMI_WEBSITE_ID ?? "";
  const umamiUrl = process.env.UMAMI_URL ?? "";
  const database = process.env.UMAMI_STATS_DATABASE_URL;
  const since = process.env.WEBSITE_ANALYTICS_START_DATE ?? "";
  if (!uuid.test(websiteId) || !/^https?:\/\/[a-z0-9.-]+(:\d+)?\/?$/.test(umamiUrl) || !database ||
      !/^\d{4}-\d{2}-\d{2}$/.test(since) || !Number.isFinite(Date.parse(since)) ||
      new Date(since).toISOString().slice(0, 10) !== since || Date.parse(since) > Date.now()) return null;
  return { websiteId, collectUrl: new URL("/api/send", umamiUrl).toString(), database, since,
    trackingEnabled: process.env.WEBSITE_ANALYTICS_ENABLED === "true" };
}

// Umami records one page view per event (event_type 1). Without its client cache
// token, a visit is one session within one clock hour, so a visit never spans two
// days and belongs to exactly one country and one entry source. The role behind
// UMAMI_STATS_DATABASE_URL can only read website_event and session.
const queries = {
  total: `/* site-stats:total */
    select count(distinct visit_id)::int as visits from website_event
    where website_id = $1 and event_type = 1 and created_at >= $2 and created_at < $3`,
  daily: `/* site-stats:daily */
    select to_char(created_at at time zone 'UTC', 'YYYY-MM-DD') as day, count(distinct visit_id)::int as daily
    from website_event
    where website_id = $1 and event_type = 1 and created_at >= $2 and created_at < $3
    group by 1 order by 1`,
  countries: `/* site-stats:countries */
    select s.country as id, count(distinct e.visit_id)::int as count
    from website_event e join session s on s.session_id = e.session_id
    where e.website_id = $1 and e.event_type = 1 and e.created_at >= $2 and e.created_at < $3
    group by 1`,
  sources: `/* site-stats:sources */
    select referrer_domain as name, count(*)::int as count from (
      select distinct on (visit_id) visit_id, referrer_domain from website_event
      where website_id = $1 and event_type = 1 and created_at >= $2 and created_at < $3
      order by visit_id, created_at
    ) as entries group by 1`,
};

// Today's visitors (distinct Umami sessions) per country since midnight in Amsterdam, the country of the most recent
// page view first. The time only orders the rows; it never leaves the database.
const latestQuery = `/* site-stats:latest */
    select s.country as id, count(distinct e.session_id)::int as count
    from website_event e join session s on s.session_id = e.session_id
    where e.website_id = $1 and e.event_type = 1 and e.created_at >= date_trunc('day', now(), 'Europe/Amsterdam')
    group by 1 order by max(e.created_at) desc, 1`;

let pool: { url: string; pool: Pool } | undefined;
function database(url: string) {
  if (pool?.url !== url) {
    pool = { url, pool: new Pool({ connectionString: url, max: 2, connectionTimeoutMillis: 5000,
      idleTimeoutMillis: 30_000, statement_timeout: 5000 }) };
    pool.pool.on("error", () => { /* Idle client errors surface on the next query. */ });
  }
  return pool.pool;
}

async function rows(url: string, query: keyof typeof queries, websiteId: string, start: string, end: string) {
  const result = await database(url).query(queries[query], [websiteId, `${start}T00:00:00Z`, `${end}T00:00:00Z`]);
  if (!Array.isArray(result?.rows)) throw new Error("Missing analytics rows");
  return result.rows as Record<string, unknown>[];
}

async function load(period: StatsPeriod): Promise<{ data: SiteStats; rawCountries: ProviderRow[] }> {
  const config = analyticsConfig();
  if (!config) return { data: emptyStats(period, "not-configured"), rawCountries: [] };
  const now = new Date();
  // Days before tracking began were not recorded, so no window shows them as zeros.
  const requested = dateRange(period, now, config.since);
  const range = { ...requested, start: requested.start < config.since ? config.since : requested.start };
  const allRange = dateRange("all", now, config.since);
  const read = (query: keyof typeof queries, from: { start: string; end: string }) =>
    rows(config.database, query, config.websiteId, from.start, from.end);
  try {
    const [total, all, daily, countries, sources] = await Promise.all([
      read("total", range), period === "all" ? null : read("total", allRange),
      read("daily", range), read("countries", range), read("sources", range),
    ]);
    const visits = count(total[0]?.visits);
    const totalVisits = all ? count(all[0]?.visits) : visits;
    const days = dailyCounts(daily, range.start, range.end);
    if (days.reduce((sum, day) => sum + day.count, 0) !== visits) throw new Error("Inconsistent daily totals");
    const rawCountries = countries as ProviderRow[];
    const locations = ranked(rawCountries, "countries");
    return {
      rawCountries,
      data: { status: "ready", period, ...range, trackedSince: config.since,
        updatedAt: new Date().toISOString(), totalVisits, visits,
        countryCount: locations.countryCount, countries: locations.rows,
        sources: ranked(sources as ProviderRow[], "sources").rows, days, latest: null },
    };
  } catch {
    // No zero substitutes, exception details, database errors or credentials in public responses.
    return { data: { ...emptyStats(period, "unavailable"), ...range, trackedSince: config.since }, rawCountries: [] };
  }
}

const cache = new Map<StatsPeriod, { data: SiteStats; rawCountries: ProviderRow[]; until: number }>();
const pending = new Map<StatsPeriod, Promise<{ data: SiteStats; rawCountries: ProviderRow[] }>>();

let latestCache: { rows: ProviderRow[] | null; until: number } | undefined;
let latestPending: Promise<ProviderRow[] | null> | undefined;

async function latestRows(): Promise<ProviderRow[] | null> {
  if (latestCache && latestCache.until > Date.now()) return latestCache.rows;
  latestPending ??= (async () => {
    const config = analyticsConfig();
    if (!config) return null;
    try {
      const result = await database(config.database).query(latestQuery, [config.websiteId]);
      if (!Array.isArray(result?.rows)) throw new Error("Missing analytics rows");
      const rows = result.rows as ProviderRow[];
      latestCountries(rows); // Validate before caching.
      return rows;
    } catch {
      return null;
    }
  })().then(rows => {
    latestCache = { rows, until: Date.now() + (rows ? 60_000 : 30_000) };
    return rows;
  }).finally(() => { latestPending = undefined; });
  return latestPending;
}

async function latestVisitors(locale: string): Promise<Ranking[] | null> {
  const rows = await latestRows();
  return rows ? latestCountries(rows, locale) : null;
}

export async function getSiteStats(period: StatsPeriod, locale = "en"): Promise<SiteStats> {
  const saved = cache.get(period);
  let entry: { data: SiteStats; rawCountries: ProviderRow[] };
  if (saved && saved.until > Date.now()) {
    entry = saved;
  } else {
    let task = pending.get(period);
    if (!task) {
      task = load(period).then(result => {
        cache.set(period, { ...result, until: Date.now() + (result.data.status === "ready" ? 300_000 : 30_000) });
        return result;
      }).finally(() => pending.delete(period));
      pending.set(period, task);
    }
    entry = await task;
  }
  if (entry.data.status !== "ready") return entry.data;
  const latest = await latestVisitors(locale);
  if (locale === "en") return { ...entry.data, latest };
  return { ...entry.data, countries: ranked(entry.rawCountries, "countries", locale).rows, latest };
}
