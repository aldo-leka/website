export const statsPeriods = [7, 30, 90, "all"] as const;
export type StatsPeriod = (typeof statsPeriods)[number];
export type Ranking = { label: string; count: number };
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
    countries: [], sources: [], days: [] };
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

const sourceNames: Record<string, string> = {
  google: "Google", bing: "Bing", duckduckgo: "DuckDuckGo", yahoo: "Yahoo",
  linkedin: "LinkedIn", facebook: "Facebook", instagram: "Instagram",
  reddit: "Reddit", github: "GitHub", youtube: "YouTube", chatgpt: "ChatGPT",
  twitter: "X", x: "X", direct: directSource, "direct / unknown": directSource,
};

// Only a known label is public. Never echo an arbitrary referrer, URL or query.
export function publicSource(raw: unknown): string {
  if (typeof raw !== "string" || !raw.trim()) return directSource;
  let value = raw.trim();
  try { value = decodeURIComponent(value); } catch { /* Keep malformed labels unrecognized. */ }
  value = value.toLowerCase();
  if (sourceNames[value]) return sourceNames[value];
  try {
    const url = new URL(value.includes("://") ? value : `https://${value}`);
    if (url.username || url.password) return "Other";
    const host = url.hostname.replace(/^www\./, "");
    const domains: Record<string, string> = { "google.com": "Google", "google.nl": "Google", "google.co.uk": "Google", "bing.com": "Bing", "duckduckgo.com": "DuckDuckGo", "yahoo.com": "Yahoo", "linkedin.com": "LinkedIn", "lnkd.in": "LinkedIn", "facebook.com": "Facebook", "instagram.com": "Instagram", "reddit.com": "Reddit", "github.com": "GitHub", "youtube.com": "YouTube", "chatgpt.com": "ChatGPT", "t.co": "X", "x.com": "X", "twitter.com": "X" };
    for (const [domain, label] of Object.entries(domains)) {
      if (host === domain || host.endsWith(`.${domain}`)) return label;
    }
  } catch { /* Unrecognized text is deliberately grouped. */ }
  return "Other";
}

// The browser sends only a public label. Umami stores referrers as domains, so each
// label is recorded as one canonical domain that publicSource() maps back to it.
const sourceDomains: Record<string, string> = {
  Google: "google.com", Bing: "bing.com", DuckDuckGo: "duckduckgo.com", Yahoo: "yahoo.com",
  LinkedIn: "linkedin.com", Facebook: "facebook.com", Instagram: "instagram.com",
  Reddit: "reddit.com", GitHub: "github.com", YouTube: "youtube.com", ChatGPT: "chatgpt.com",
  X: "x.com", Other: "other.invalid",
  // Pages loaded before the label was shortened still send the old one.
  "Other sources": "other.invalid",
};

export function sourceReferrer(label: unknown): string | undefined {
  return typeof label === "string" && Object.hasOwn(sourceDomains, label) ? `https://${sourceDomains[label]}/` : undefined;
}

export function ranked(rows: ProviderRow[], kind: "countries" | "sources", locale = "en") {
  const totals = new Map<string, number>();
  const regions = new Intl.DisplayNames([locale], { type: "region" });
  const countryCodes = new Set<string>();
  for (const row of rows) {
    const visits = count(row.count);
    if (!visits) continue;
    let label: string;
    if (kind === "sources") label = publicSource(row.name);
    else {
      const code = typeof row.id === "string" ? row.id.toUpperCase() : "";
      const name = /^[A-Z]{2}$/.test(code) ? regions.of(code) : undefined;
      if (name && name !== code && code !== "ZZ") {
        countryCodes.add(code);
        label = name;
      } else label = "Unknown";
    }
    totals.set(label, (totals.get(label) ?? 0) + visits);
  }
  const countryCount = countryCodes.size;
  const result: Ranking[] = [...totals].map(([label, visits]) => ({ label, count: visits }));
  result.sort((a, b) => b.count - a.count || a.label.localeCompare(b.label, locale));
  return { rows: result, countryCount };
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
