import test from "node:test";
import assert from "node:assert/strict";
import { activitySquares, monthColumns, parseActivity, WEEKS } from "../lib/activity.ts";

const DAY = 86_400_000;
const year = (last, length) =>
  Array.from({ length }, (_, i) => ({
    date: new Date(Date.parse(last) - (length - 1 - i) * DAY).toISOString().slice(0, 10), count: i % 5, level: i % 5,
  }));
const NOW = Date.parse("2026-12-24T10:00:00Z");
const file = (days) => ({ version: 1, updatedAt: "2026-12-24T10:00:00+00:00", days });

test("a good file is read; a broken, holed or stale one shows no graph", () => {
  const days = year("2026-12-24", 369);
  assert.deepEqual(parseActivity(file(days), NOW), days);
  const holed = days.filter((_, i) => i !== 100);
  const bad = [null, [], "x", {}, { ...file(days), version: 2 }, file("x"), file([]), file(days.slice(0, 100)), file(holed),
    file(year("2026-12-24", 372)), file([...days.slice(0, -1), null])];
  for (const over of [{ count: -1 }, { count: 1.5 }, { count: "3" }, { level: 5 }, { level: -1 }, { date: "24-12-2026" }]) {
    bad.push(file([...days.slice(0, -1), { ...days.at(-1), ...over }]));
  }
  for (const raw of bad) assert.equal(parseActivity(raw, NOW), null, JSON.stringify(raw)?.slice(0, 80));
  assert.equal(parseActivity(file(days), NOW + 11 * DAY), null);
});

test("every day sits in its own square, the newest week last", () => {
  // Every weekday the calendar can end on: GitHub starts it on a Sunday, 52 weeks before this week.
  for (let end = 0; end < 7; end++) {
    const last = new Date(Date.parse("2026-12-20") + end * DAY).toISOString().slice(0, 10);
    const squares = activitySquares(year(last, 365 + end));
    assert.equal(squares[0].weekday, 0);
    assert.equal(squares.at(-1).week, WEEKS - 1);
    assert.equal(squares.at(-1).weekday, end);
    assert.equal(new Set(squares.map((d) => `${d.week}/${d.weekday}`)).size, squares.length);
    for (const day of squares) assert.equal(day.weekday, new Date(day.date).getUTCDay());
    assert.ok(squares[0].week >= 0);
  }
});

test("month labels stand at their first day and stay inside the drawing", () => {
  const months = monthColumns(activitySquares(year("2026-12-24", 369)));
  assert.equal(months.length, 12);
  assert.equal(months[0].date, "2026-01-01");
  for (let i = 1; i < months.length; i++) assert.ok(months[i].week - months[i - 1].week >= 4);
  assert.equal(monthColumns(activitySquares(year("2026-12-03", 369))).at(-1).date, "2026-11-01");
});
