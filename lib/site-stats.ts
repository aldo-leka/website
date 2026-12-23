export const statsPeriods = [7, 30, 90, "all"] as const;
export type StatsPeriod = (typeof statsPeriods)[number];
// code: the country's two letters, for its flag; left out for sources and for unknown countries.
export type Ranking = { label: string; count: number; code?: string };
export type DayCount = { date: string; count: number };
export type SiteStats = {
  status: "ready" | "not-configured" | "unavailable";
  period: StatsPeriod;
  start: string;
  end: string;
  trackedSince: string | null;
  updatedAt: string | null;
  totalVisits: number | null;
  visits: number | null;
  countryCount: number | null;
  countries: Ranking[];
  sources: Ranking[];
  days: DayCount[];
  // Today's visitors per country (Europe/Amsterdam day), the country of the most recent visit first; null if unknown.
  latest: Ranking[] | null;
};

export function dateRange(period: StatsPeriod, now = new Date(), since?: string) {
  // Every range includes today and ends at tomorrow's UTC midnight (exclusive).
  const today = new Date(Date.UTC(now.getUTCFullYear(), now.getUTCMonth(), now.getUTCDate()));
  const end = new Date(today.getTime() + 86_400_000);
  if (period === "all") return {
    start: since ?? today.toISOString().slice(0, 10),
    end: end.toISOString().slice(0, 10),
  };
  const start = new Date(end.getTime() - period * 86_400_000);
  return { start: start.toISOString().slice(0, 10), end: end.toISOString().slice(0, 10) };
}

export function emptyStats(period: StatsPeriod, status: SiteStats["status"], now = new Date()): SiteStats {
  return { status, period, ...dateRange(period, now), trackedSince: null,
    updatedAt: null, totalVisits: null, visits: null, countryCount: null,
    countries: [], sources: [], days: [], latest: null };
}

export function formatCount(value: number | null, locale = "en-GB") {
  if (value === null) return "—";
  try {
    return new Intl.NumberFormat(locale).format(value);
  } catch {
    return new Intl.NumberFormat("en-GB").format(value);
  }
}

export function formatDate(date: string, year = false, locale = "en-GB") {
  const opts: Intl.DateTimeFormatOptions = {
    day: "numeric",
    month: "short",
    ...(year ? ({ year: "numeric" } as const) : {}),
    timeZone: "UTC",
  };
  try {
    return new Intl.DateTimeFormat(locale, opts).format(new Date(date));
  } catch {
    return new Intl.DateTimeFormat("en-GB", opts).format(new Date(date));
  }
}

export function count(value: unknown): number {
  if (typeof value !== "number" || !Number.isSafeInteger(value) || value < 0) throw new Error("Invalid analytics count");
  return value;
}

export type ProviderRow = { name?: unknown; id?: unknown; count?: unknown };

export const directSource = "Direct";
// A visit whose referring site was not recorded (before 18 Dec 2026 the site grouped every site it did not know under
// one label) or could not be read.
export const unknownSource = "Unknown";

// Labels a page may send instead of a domain, and the stored domain of older label-only page views.
const sourceLabels: Record<string, string> = {
  google: "Google", bing: "Bing", duckduckgo: "DuckDuckGo", yahoo: "Yahoo",
  linkedin: "LinkedIn", facebook: "Facebook", instagram: "Instagram",
  reddit: "Reddit", github: "GitHub", youtube: "YouTube", chatgpt: "ChatGPT",
  twitter: "X", x: "X", direct: directSource, "direct / unknown": directSource,
  other: unknownSource, "other sources": unknownSource, "other.invalid": unknownSource,
};

// Readable names for well-known sites (the domain or any subdomain of it, and Android apps' package names). Every other
// referring site is shown as its own domain.
const knownSites: Record<string, string> = {
  "gemini.google.com": "Gemini", "mail.google.com": "Gmail", "news.google.com": "Google News",
  "google.com": "Google", "bing.com": "Bing", "duckduckgo.com": "DuckDuckGo", "yahoo.com": "Yahoo",
  "linkedin.com": "LinkedIn", "lnkd.in": "LinkedIn", "facebook.com": "Facebook", "fb.com": "Facebook",
  "instagram.com": "Instagram", "reddit.com": "Reddit", "github.com": "GitHub", "youtube.com": "YouTube",
  "youtu.be": "YouTube", "chatgpt.com": "ChatGPT", "chat.openai.com": "ChatGPT", "t.co": "X", "x.com": "X",
  "twitter.com": "X", "substack.com": "Substack", "t.me": "Telegram", "telegram.org": "Telegram",
  "whatsapp.com": "WhatsApp", "wa.me": "WhatsApp", "perplexity.ai": "Perplexity", "claude.ai": "Claude",
  "news.ycombinator.com": "Hacker News", "ecosia.org": "Ecosia", "yandex.ru": "Yandex", "baidu.com": "Baidu",
  "com.google.android.gm": "Gmail", "com.google.android.googlequicksearchbox": "Google",
  "com.linkedin.android": "LinkedIn", "org.telegram.messenger": "Telegram", "com.whatsapp": "WhatsApp",
  "com.slack": "Slack", "com.facebook.katana": "Facebook", "com.instagram.android": "Instagram",
  "com.reddit.frontpage": "Reddit", "com.twitter.android": "X",
};
const ownSites = new Set(["aldoleka.com", "aldo.al"]);

// A domain (letters, digits and hyphens in dot-separated labels, ending in a label that starts with a letter, so no IP
// addresses), lower case, without "www." or a trailing dot.
export function sourceHost(raw: unknown): string | null {
  if (typeof raw !== "string" || !raw.trim() || raw.length > 2000) return null;
  const value = raw.trim().toLowerCase();
  try {
    const url = new URL(value.includes("://") ? value : `https://${value}`);
    if (url.username || url.password) return null;
    const host = url.hostname.replace(/\.$/, "").replace(/^www\./, "");
    return host.length <= 253 && /^(?:[a-z0-9](?:[a-z0-9-]{0,61}[a-z0-9])?\.)+[a-z](?:[a-z0-9-]{0,61}[a-z0-9])?$/.test(host)
      ? host : null;
  } catch {
    return null;
  }
}

// The public name of a referring site: a readable name for well-known sites, else the site's own domain. Never a path,
// query, port or anything else from the referrer.
export function publicSource(raw: unknown): string {
  if (typeof raw !== "string" || !raw.trim()) return directSource;
  let value = raw.trim();
  try { value = decodeURIComponent(value); } catch { return unknownSource; }
  const label = sourceLabels[value.toLowerCase()];
  if (label) return label;
  const host = sourceHost(value);
  if (!host) return unknownSource;
  if (ownSites.has(host)) return directSource;
  for (let rest = host; rest.includes("."); rest = rest.slice(rest.indexOf(".") + 1)) {
    if (Object.hasOwn(knownSites, rest)) return knownSites[rest];
  }
  // Google's search on its country domains (google.nl, google.co.uk, google.com.au...).
  if (/^google\.(?:[a-z]{2,3}|co\.[a-z]{2}|com\.[a-z]{2})$/.test(host)) return "Google";
  return host;
}

// What the page sends: the referring site's domain, or "Direct". Older pages sent a label instead.
export function entrySource(referrer: string): string {
  if (!referrer) return directSource;
  const host = sourceHost(referrer);
  if (!host) return "Other";
  return ownSites.has(host) ? directSource : host;
}

// Labels older pages still send, recorded as one canonical domain that publicSource() maps back to them.
const sourceDomains: Record<string, string> = {
  Google: "google.com", Bing: "bing.com", DuckDuckGo: "duckduckgo.com", Yahoo: "yahoo.com",
  LinkedIn: "linkedin.com", Facebook: "facebook.com", Instagram: "instagram.com",
  Reddit: "reddit.com", GitHub: "github.com", YouTube: "youtube.com", ChatGPT: "chatgpt.com",
  X: "x.com", Other: "other.invalid", "Other sources": "other.invalid",
};

// The referrer Umami records for a page view: the referring site's domain only (a bare domain from the page; any URL,
// path or query is refused), or none for direct visits.
export function sourceReferrer(source: unknown): string | undefined {
  if (typeof source !== "string") return undefined;
  if (Object.hasOwn(sourceDomains, source)) return `https://${sourceDomains[source]}/`;
  if (source.length > 253 || !/^[a-z0-9.-]+$/.test(source)) return undefined;
  const host = sourceHost(source);
  return host && host === source && !ownSites.has(host) ? `https://${host}/` : undefined;
}

function countryName(id: unknown, regions: Intl.DisplayNames): { code: string | null; label: string } {
  const code = typeof id === "string" ? id.toUpperCase() : "";
  const name = /^[A-Z]{2}$/.test(code) ? regions.of(code) : undefined;
  return name && name !== code && code !== "ZZ" ? { code, label: name } : { code: null, label: "Unknown" };
}

function ranking(label: string, count: number, codes: Map<string, string>): Ranking {
  const code = codes.get(label);
  return code ? { label, count, code } : { label, count };
}

export function ranked(rows: ProviderRow[], kind: "countries" | "sources", locale = "en") {
  const totals = new Map<string, number>();
  const regions = new Intl.DisplayNames([locale], { type: "region" });
  const codes = new Map<string, string>();
  for (const row of rows) {
    const visits = count(row.count);
    if (!visits) continue;
    let label: string;
    if (kind === "sources") label = publicSource(row.name);
    else {
      const country = countryName(row.id, regions);
      if (country.code) codes.set(country.label, country.code);
      label = country.label;
    }
    totals.set(label, (totals.get(label) ?? 0) + visits);
  }
  const countryCount = codes.size;
  const result = [...totals].map(([label, visits]) => ranking(label, visits, codes));
  result.sort((a, b) => b.count - a.count || a.label.localeCompare(b.label, locale));
  return { rows: result, countryCount };
}

// Today's visitors per country, in the order the database returns them (the country of the most recent visit first).
// Only a name, its country code and a count leave this function: no times, cities or anything about one visitor.
export function latestCountries(rows: ProviderRow[], locale = "en"): Ranking[] {
  const regions = new Intl.DisplayNames([locale], { type: "region" });
  const totals = new Map<string, number>();
  const codes = new Map<string, string>();
  for (const row of rows) {
    const visitors = count(row.count);
    if (!visitors) continue;
    const { code, label } = countryName(row.id, regions);
    if (code) codes.set(label, code);
    totals.set(label, (totals.get(label) ?? 0) + visitors);
  }
  return [...totals].map(([label, visitors]) => ranking(label, visitors, codes));
}

export function dailyCounts(raw: unknown, start: string, end: string): DayCount[] {
  if (!Array.isArray(raw)) throw new Error("Missing daily analytics");
  const byDay = new Map<string, number>();
  for (const item of raw) {
    if (!item || typeof item.day !== "string" || !/^\d{4}-\d{2}-\d{2}$/.test(item.day)) throw new Error("Invalid analytics day");
    if (item.day >= start && item.day < end) byDay.set(item.day, count(item.daily));
  }
  const days: DayCount[] = [];
  for (let date = Date.parse(start); date < Date.parse(end); date += 86_400_000) {
    const day = new Date(date).toISOString().slice(0, 10);
    days.push({ date: day, count: byDay.get(day) ?? 0 });
  }
  return days;
}

export function chartPoints(days: DayCount[]): DayCount[] {
  if (days.length <= 180) return days;
  const months = new Map<string, number>();
  for (const day of days) {
    const month = `${day.date.slice(0, 7)}-01`;
    months.set(month, (months.get(month) ?? 0) + day.count);
  }
  return [...months].map(([date, count]) => ({ date, count }));
}
