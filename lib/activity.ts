// The activity graph on /about (docs/activity.md). Pure rules: check the file, lay out the squares.

const DATE_RE = /^\d{4}-\d{2}-\d{2}$/;
const DAY_MS = 86_400_000;
const MAX_AGE_MS = 10 * DAY_MS;

export const WEEKS = 53;
/** Weeks a phone shows: the newest ones. */
export const PHONE_WEEKS = 26;

export interface ActivityDay {
  date: string;
  count: number;
  level: number;
}

export function parseActivity(raw: unknown, now: number): ActivityDay[] | null {
  if (!raw || typeof raw !== "object" || (raw as { version?: unknown }).version !== 1) return null;
  const { days } = raw as { days?: unknown };
  if (!Array.isArray(days) || days.length < 300 || days.length > WEEKS * 7) return null;
  const list: ActivityDay[] = [];
  for (const day of days as Record<string, unknown>[]) {
    const { date, count, level } = day ?? {};
    if (typeof date !== "string" || !DATE_RE.test(date)) return null;
    if (!Number.isSafeInteger(count) || (count as number) < 0) return null;
    if (!Number.isInteger(level) || (level as number) < 0 || (level as number) > 4) return null;
    // One square per day, without holes, or every square after the hole would sit on the wrong day.
    const previous = list.at(-1);
    if (previous && Date.parse(date) - Date.parse(previous.date) !== DAY_MS) return null;
    list.push({ date, count: count as number, level: level as number });
  }
  if (now - Date.parse(list[list.length - 1].date) > MAX_AGE_MS) return null;
  return list;
}

export interface ActivitySquare extends ActivityDay {
  week: number;
  weekday: number;
}

/** Weeks run from Sunday to Saturday, as on GitHub; the newest week is always the last column. */
export function activitySquares(days: ActivityDay[]): ActivitySquare[] {
  const first = new Date(days[0].date).getUTCDay();
  const shift = WEEKS - Math.ceil((first + days.length) / 7);
  return days.map((day, i) => ({ ...day, week: Math.floor((first + i) / 7) + shift, weekday: (first + i) % 7 }));
}

/** The column where each month begins; a month with too little room before the next label or the edge is left out. */
export function monthColumns(squares: ActivitySquare[]): { week: number; date: string }[] {
  const starts = squares.filter((day) => day.date.endsWith("-01")).map(({ week, date }) => ({ week, date }));
  return starts.filter(({ week }) => week <= WEEKS - 3);
}
