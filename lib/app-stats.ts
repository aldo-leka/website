// The apps' public download numbers (Armrest, Edgar Reader, Count My Shift, Steady Rounds, JobAlbum). Each app's JSON
// comes from ops/app-downloads.py (Apple's daily Sales reports, first-time downloads only) plus ops/app-stats-extra.py
// (Google Play's bulk reports, the Chrome Web Store and the stores' active devices) and holds no revenue. Everything
// here is pure so scripts/app-stats.test.mjs can check it without a server.
export type DownloadDay = { date: string; count: number };
export type CountryDownloads = { code: string; count: number };
export type StoreDownloads = {
  firstDay: string | null;
  dataThrough: string;
  total: number;
  last30: number;
  days: DownloadDay[];
  countries: CountryDownloads[];
};
// Apple: devices that opened the app in one month (or week), only from people who share analytics with developers.
export type AppleActive = { count: number; period: "month" | "week"; start: string; end: string };
// Google: devices with the app installed that were online in the 30 days before `date` (Google's own figure).
export type PlayActive = { count: number; date: string };
export type ActiveDevices = { appStore: AppleActive | null; googlePlay: PlayActive | null };
// Chrome Web Store: weekly users (the API's 7-day active users, or the rounded "N users" on the public store page) and,
// when the API can be read, installs. Chrome installs are not first-time downloads, so they never join the total.
export type ChromeUsers = { count: number; date: string; rounded: boolean; source: "api" | "page" };
export type ChromeStore = { installs: StoreDownloads | null; users: ChromeUsers | null };
export type AppDownloads = {
  generatedAt: string;
  appStore: StoreDownloads;
  googlePlay: StoreDownloads | null;
  chrome: ChromeStore | null;
  activeDevices: ActiveDevices;
};
export type AppStats =
  | ({ status: "ready"; fresh: boolean } & AppDownloads)
  | { status: "missing" };

// Apple publishes a day's report the next day or the one after; more than four days behind means the daily job
// stopped, so the page stops saying "updated daily". After two weeks the numbers are hidden until it runs again.
export const FRESH_DAYS = 4;
export const STALE_DAYS = 14;

const day = /^\d{4}-\d{2}-\d{2}$/;
const isDay = (value: unknown): value is string =>
  typeof value === "string" && day.test(value) && new Date(`${value}T00:00:00Z`).toISOString().slice(0, 10) === value;
const isCount = (value: unknown): value is number => typeof value === "number" && Number.isSafeInteger(value) && value >= 0;

function store(raw: unknown): StoreDownloads | null {
  if (!raw || typeof raw !== "object") return null;
  const s = raw as Record<string, unknown>;
  if (!isDay(s.dataThrough) || !isCount(s.total) || !isCount(s.last30)) return null;
  if (s.firstDay !== null && !isDay(s.firstDay)) return null;
  if (!Array.isArray(s.days) || !Array.isArray(s.countries) || s.days.length > 400 || s.countries.length > 300) return null;
  const days: DownloadDay[] = [];
  for (const d of s.days) {
    if (!d || !isDay(d.date) || !isCount(d.count)) return null;
    days.push({ date: d.date, count: d.count });
  }
  const countries: CountryDownloads[] = [];
  for (const c of s.countries) {
    if (!c || typeof c.code !== "string" || !/^[A-Z]{2}$/.test(c.code) || !isCount(c.count)) return null;
    countries.push({ code: c.code, count: c.count });
  }
  // Rankings and windows never add up to more than the headline number.
  if (s.last30 > s.total || countries.reduce((sum, c) => sum + c.count, 0) !== s.total) return null;
  if (days.reduce((sum, d) => sum + d.count, 0) !== s.last30) return null;
  countries.sort((a, b) => b.count - a.count || a.code.localeCompare(b.code));
  return { firstDay: s.firstDay as string | null, dataThrough: s.dataThrough, total: s.total, last30: s.last30, days, countries };
}

export function parseDownloads(raw: unknown): AppDownloads | null {
  if (!raw || typeof raw !== "object") return null;
  const doc = raw as Record<string, unknown>;
  if (doc.version !== 1 || typeof doc.generatedAt !== "string" || !Number.isFinite(Date.parse(doc.generatedAt))) return null;
  const stores = (doc.stores ?? {}) as Record<string, unknown>;
  const appStore = store(stores.appStore);
  if (!appStore) return null;
  // Google Play stays empty until its first bulk report can be read; a broken Google part never hides Apple's.
  const googlePlay = stores.googlePlay === undefined || stores.googlePlay === null ? null : store(stores.googlePlay);
  const active = (doc.activeDevices ?? {}) as Record<string, unknown>;
  return {
    generatedAt: doc.generatedAt, appStore, googlePlay, chrome: chromeStore(stores.chromeWebStore),
    activeDevices: { appStore: appleActive(active.appStore), googlePlay: playActive(active.googlePlay) },
  };
}

function chromeStore(raw: unknown): ChromeStore | null {
  if (!raw || typeof raw !== "object") return null;
  const c = raw as Record<string, unknown>;
  const installs = c.installs === undefined || c.installs === null ? null : store(c.installs);
  const u = (c.users ?? null) as Record<string, unknown> | null;
  const users = u && isCount(u.count) && isDay(u.date) && typeof u.rounded === "boolean" && (u.source === "api" || u.source === "page")
    ? { count: u.count, date: u.date, rounded: u.rounded, source: u.source as "api" | "page" } : null;
  return installs || users ? { installs, users } : null;
}

function appleActive(raw: unknown): AppleActive | null {
  if (!raw || typeof raw !== "object") return null;
  const a = raw as Record<string, unknown>;
  if (!isCount(a.count) || (a.period !== "month" && a.period !== "week") || !isDay(a.start) || !isDay(a.end) || a.end < a.start) return null;
  return { count: a.count, period: a.period, start: a.start, end: a.end };
}

function playActive(raw: unknown): PlayActive | null {
  if (!raw || typeof raw !== "object") return null;
  const a = raw as Record<string, unknown>;
  return isCount(a.count) && isDay(a.date) ? { count: a.count, date: a.date } : null;
}

export function daysBehind(dataThrough: string, now = new Date()) {
  const today = Date.UTC(now.getUTCFullYear(), now.getUTCMonth(), now.getUTCDate());
  return Math.round((today - Date.parse(`${dataThrough}T00:00:00Z`)) / 86_400_000);
}

// Apple's monthly figure arrives about five days after the month ends, so it can be ~40 days old and still current.
export const ACTIVE_STALE_DAYS = 45;

export function toStats(data: AppDownloads | null, now = new Date()): AppStats {
  if (!data) return { status: "missing" };
  const behind = daysBehind(data.appStore.dataThrough, now);
  if (behind > STALE_DAYS) return { status: "missing" };
  // Each store's part goes quiet on its own when its job stops: "on their way" rather than old numbers.
  const googlePlay = data.googlePlay && daysBehind(data.googlePlay.dataThrough, now) <= STALE_DAYS ? data.googlePlay : null;
  const { appStore: apple, googlePlay: play } = data.activeDevices;
  const installs = data.chrome?.installs && daysBehind(data.chrome.installs.dataThrough, now) <= STALE_DAYS ? data.chrome.installs : null;
  const users = data.chrome?.users && daysBehind(data.chrome.users.date, now) <= STALE_DAYS ? data.chrome.users : null;
  return {
    status: "ready", fresh: behind <= FRESH_DAYS, ...data, googlePlay,
    chrome: installs || users ? { installs, users } : null,
    activeDevices: {
      appStore: apple && daysBehind(apple.end, now) <= ACTIVE_STALE_DAYS ? apple : null,
      googlePlay: play && daysBehind(play.date, now) <= STALE_DAYS ? play : null,
    },
  };
}

// All active stores together: totals and daily bars add up across App Store, Google Play and Chrome Web Store
// (from_webstore clicks only), while countries stay on App Store + Google Play (Chrome's filtered API lacks country).
export function combined(
  appStore: StoreDownloads,
  googlePlay: StoreDownloads | null,
  chromeInstalls: StoreDownloads | null = null,
): StoreDownloads {
  if (!googlePlay && !chromeInstalls) return appStore;
  const stores = [appStore, googlePlay, chromeInstalls].filter((s): s is StoreDownloads => !!s);
  const byDay = new Map<string, number>();
  for (const s of stores) for (const d of s.days) byDay.set(d.date, (byDay.get(d.date) ?? 0) + d.count);
  const through = stores.reduce((best, s) => (s.dataThrough > best ? s.dataThrough : best), appStore.dataThrough);
  const end = Date.parse(`${through}T00:00:00Z`);
  const days = Array.from({ length: 30 }, (_, i) => {
    const date = new Date(end - (29 - i) * 86_400_000).toISOString().slice(0, 10);
    return { date, count: byDay.get(date) ?? 0 };
  });
  const byCountry = new Map<string, number>();
  for (const c of [...appStore.countries, ...(googlePlay?.countries ?? [])]) {
    byCountry.set(c.code, (byCountry.get(c.code) ?? 0) + c.count);
  }
  const countries = [...byCountry].map(([code, count]) => ({ code, count })).sort((a, b) => b.count - a.count || a.code.localeCompare(b.code));
  const firsts = stores.map(s => s.firstDay).filter((d): d is string => !!d).sort();
  return {
    firstDay: firsts[0] ?? null, dataThrough: through,
    total: stores.reduce((sum, s) => sum + s.total, 0),
    last30: days.reduce((sum, d) => sum + d.count, 0), days, countries,
  };
}

export type CountryRow = { code: string | null; label: string; count: number; share: number };

export type CountryRowLabels = {
  unknown: string;
  moreOne: string;
  moreOther: string;
};

const defaultCountryLabels: CountryRowLabels = {
  unknown: "Unknown",
  moreOne: "{count} more country",
  moreOther: "{count} more countries",
};

// The top countries by name, the rest folded into one "other" row.
export function countryRows(
  countries: CountryDownloads[],
  top = 7,
  locale = "en",
  labels: CountryRowLabels = defaultCountryLabels,
): CountryRow[] {
  const total = countries.reduce((sum, c) => sum + c.count, 0);
  if (!total) return [];
  const regions = new Intl.DisplayNames([locale], { type: "region" });
  const name = (code: string) => {
    if (code === "ZZ") return labels.unknown;
    try { const label = regions.of(code); return label && label !== code ? label : code; } catch { return code; }
  };
  const rows: CountryRow[] = countries.slice(0, top).map(c => ({ code: c.code, label: name(c.code), count: c.count, share: c.count / total }));
  const rest = countries.slice(top);
  if (rest.length) {
    const count = rest.reduce((sum, c) => sum + c.count, 0);
    const tpl = rest.length === 1 ? labels.moreOne : labels.moreOther;
    const formattedRest = new Intl.NumberFormat(locale === "en" ? "en-GB" : locale).format(rest.length);
    rows.push({ code: null, label: tpl.replace("{count}", formattedRest), count, share: count / total });
  }
  return rows;
}

// The round flag in public/flags (circle-flags, MIT). Not the emoji: Windows shows those as two letters.
export function flag(code: string) {
  return /^[A-Z]{2}$/.test(code) && code !== "ZZ" ? `/flags/${code.toLowerCase()}.svg` : null;
}
