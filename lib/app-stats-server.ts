import "server-only";
import { readFile } from "node:fs/promises";
import { parseDownloads, toStats, type AppStats } from "./app-stats";

export type StatsApp = "armrest" | "quill" | "edgar-reader" | "count-my-shift" | "steady-rounds" | "jobalbum";

// The daily job writes these files on the VPS; docker-compose.yml mounts their folders read-only. Armrest keeps the
// path it had before the other apps joined.
const file = (app: StatsApp) =>
  app === "armrest"
    ? process.env.ARMREST_STATS_FILE || "/app/data/armrest/downloads.json"
    : `${process.env.APP_STATS_DIR || "/app/data/apps"}/${app}.json`;

const cache = new Map<StatsApp, { data: AppStats; until: number }>();

export async function getAppStats(app: StatsApp): Promise<AppStats> {
  const hit = cache.get(app);
  if (hit && hit.until > Date.now()) return hit.data;
  let data: AppStats;
  try {
    const text = await readFile(file(app), "utf8");
    data = toStats(text.length < 200_000 ? parseDownloads(JSON.parse(text)) : null);
  } catch {
    // A missing or broken file shows "numbers on their way", never zeros or error details.
    data = { status: "missing" };
  }
  cache.set(app, { data, until: Date.now() + (data.status === "ready" ? 600_000 : 60_000) });
  return data;
}

// Downloads across App Store, Google Play and Chrome Web Store (from_webstore clicks only), or null.
export function downloadTotal(stats: AppStats) {
  if (stats.status !== "ready") return null;
  return stats.appStore.total + (stats.googlePlay?.total ?? 0) + (stats.chrome?.installs?.total ?? 0) || null;
}
