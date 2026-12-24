import "server-only";
import { readFile } from "node:fs/promises";
import { parseActivity, type ActivityDay } from "./activity";

// Written every hour by activity.timer on Jimmy-PC (docs/activity.md).
const file = () => process.env.ACTIVITY_FILE || "/app/data/activity/github.json";

let cache: { days: ActivityDay[] | null; until: number } | undefined;

export async function getActivity(): Promise<ActivityDay[] | null> {
  if (cache && cache.until > Date.now()) return cache.days;
  let days: ActivityDay[] | null = null;
  try {
    const text = await readFile(file(), "utf8");
    if (text.length < 60_000) days = parseActivity(JSON.parse(text), Date.now());
  } catch {
    // No file, no graph.
  }
  cache = { days, until: Date.now() + (days ? 600_000 : 60_000) };
  return days;
}
