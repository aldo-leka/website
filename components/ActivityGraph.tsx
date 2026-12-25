import { ActivityHover } from "@/components/ActivityHover";
import { activitySquares, monthColumns, PHONE_WEEKS, WEEKS, type ActivityDay } from "@/lib/activity";
import type { Translator } from "@/lib/i18n";

const PITCH = 12;
const SIZE = 10;
const TOP = 18;
const width = (weeks: number) => weeks * PITCH - (PITCH - SIZE);

/** A square per day of the last twelve months (docs/activity.md). Phones see the newest weeks of the same drawing. */
export function ActivityGraph({ days, href, intl, t }: { days: ActivityDay[]; href: string; intl: string; t: Translator }) {
  const squares = activitySquares(days);
  const month = new Intl.DateTimeFormat(intl, { month: "short", timeZone: "UTC" });
  const full = new Intl.DateTimeFormat(intl, { weekday: "short", day: "numeric", month: "long", year: "numeric", timeZone: "UTC" });
  const number = new Intl.NumberFormat(intl);
  const plural = new Intl.PluralRules(intl);
  const contributions = (count: number) =>
    t(plural.select(count) === "one" ? "about.activityOne" : "about.activityMany", { count: number.format(count) });
  const title = t("about.activity", { count: number.format(days.reduce((sum, day) => sum + day.count, 0)) });
  const style = { "--phone-width": `${(width(WEEKS) / width(PHONE_WEEKS)) * 100}%` } as React.CSSProperties;
  return (
    <figure className="activity" style={style}>
      <figcaption className="handwritten">{title}</figcaption>
      <ActivityHover>
        <a className="activity-window" dir="ltr" href={href} aria-label={`GitHub: ${title}`}>
          <svg viewBox={`0 0 ${width(WEEKS)} ${TOP + 7 * PITCH - (PITCH - SIZE)}`} aria-hidden="true">
            {monthColumns(squares).map(({ week, date }) => (
              <text key={date} x={week * PITCH} y={10}>
                {month.format(new Date(date))}
              </text>
            ))}
            {squares.map((day) => (
              <rect
                key={day.date}
                className={`level-${day.level}`}
                x={day.week * PITCH}
                y={TOP + day.weekday * PITCH}
                width={SIZE}
                height={SIZE}
                rx={2.5}
                data-date={full.format(new Date(day.date))}
                data-count={contributions(day.count)}
              />
            ))}
          </svg>
        </a>
      </ActivityHover>
    </figure>
  );
}
