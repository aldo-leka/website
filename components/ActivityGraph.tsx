import { activitySquares, monthColumns, PHONE_WEEKS, WEEKS, type ActivityDay } from "@/lib/activity";

const PITCH = 12;
const SIZE = 10;
const TOP = 18;
const width = (weeks: number) => weeks * PITCH - (PITCH - SIZE);

/** A square per day of the last twelve months (docs/activity.md). Phones see the newest weeks of the same drawing. */
export function ActivityGraph({ days, title, intl }: { days: ActivityDay[]; title: string; intl: string }) {
  const squares = activitySquares(days);
  const month = new Intl.DateTimeFormat(intl, { month: "short", timeZone: "UTC" });
  const full = new Intl.DateTimeFormat(intl, { day: "numeric", month: "long", year: "numeric", timeZone: "UTC" });
  const number = new Intl.NumberFormat(intl);
  const total = days.reduce((sum, day) => sum + day.count, 0);
  const style = { "--phone-width": `${(width(WEEKS) / width(PHONE_WEEKS)) * 100}%` } as React.CSSProperties;
  return (
    <figure className="activity" style={style}>
      <figcaption className="handwritten">{title}</figcaption>
      <div className="activity-window" dir="ltr">
        <svg viewBox={`0 0 ${width(WEEKS)} ${TOP + 7 * PITCH - (PITCH - SIZE)}`} role="img" aria-label={`${title}: ${number.format(total)}`}>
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
            >
              {day.count > 0 ? <title>{`${full.format(new Date(day.date))}: ${number.format(day.count)}`}</title> : null}
            </rect>
          ))}
        </svg>
      </div>
    </figure>
  );
}
