// Armrest's public download numbers. The JSON comes from ops/armrest-downloads.py (Apple's daily Sales reports,
// first-time downloads only) and holds no revenue. Everything here is pure so scripts/armrest-stats.test.mjs can
// check it without a server.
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
export type ArmrestDownloads = { generatedAt: string; appStore: StoreDownloads; googlePlay: StoreDownloads | null };
export type ArmrestStats =
  | ({ status: "ready"; fresh: boolean } & ArmrestDownloads)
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

export function parseDownloads(raw: unknown): ArmrestDownloads | null {
  if (!raw || typeof raw !== "object") return null;
  const doc = raw as Record<string, unknown>;
  if (doc.version !== 1 || typeof doc.generatedAt !== "string" || !Number.isFinite(Date.parse(doc.generatedAt))) return null;
  const stores = (doc.stores ?? {}) as Record<string, unknown>;
  const appStore = store(stores.appStore);
  if (!appStore) return null;
  // Google Play stays empty until the Android app is live and its numbers are collected.
  const googlePlay = stores.googlePlay === undefined || stores.googlePlay === null ? null : store(stores.googlePlay);
  return { generatedAt: doc.generatedAt, appStore, googlePlay };
}

export function daysBehind(dataThrough: string, now = new Date()) {
  const today = Date.UTC(now.getUTCFullYear(), now.getUTCMonth(), now.getUTCDate());
  return Math.round((today - Date.parse(`${dataThrough}T00:00:00Z`)) / 86_400_000);
}

export function toStats(data: ArmrestDownloads | null, now = new Date()): ArmrestStats {
  if (!data) return { status: "missing" };
  const behind = daysBehind(data.appStore.dataThrough, now);
  if (behind > STALE_DAYS) return { status: "missing" };
  return { status: "ready", fresh: behind <= FRESH_DAYS, ...data };
}

export type CountryRow = { code: string | null; label: string; count: number; share: number };

// The top countries by name, the rest folded into one "other" row.
export function countryRows(countries: CountryDownloads[], top = 7): CountryRow[] {
  const total = countries.reduce((sum, c) => sum + c.count, 0);
  if (!total) return [];
  const regions = new Intl.DisplayNames(["en"], { type: "region" });
  const name = (code: string) => {
    if (code === "ZZ") return "Unknown";
    try { const label = regions.of(code); return label && label !== code ? label : code; } catch { return code; }
  };
  const rows: CountryRow[] = countries.slice(0, top).map(c => ({ code: c.code, label: name(c.code), count: c.count, share: c.count / total }));
  const rest = countries.slice(top);
  if (rest.length) {
    const count = rest.reduce((sum, c) => sum + c.count, 0);
    rows.push({ code: null, label: `${rest.length} more ${rest.length === 1 ? "country" : "countries"}`, count, share: count / total });
  }
  return rows;
}

export function flag(code: string) {
  return String.fromCodePoint(...[...code].map(letter => 0x1f1e6 + letter.charCodeAt(0) - 65));
}
