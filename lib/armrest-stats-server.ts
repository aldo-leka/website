import "server-only";
import { readFile } from "node:fs/promises";
import { parseDownloads, toStats, type ArmrestStats } from "./armrest-stats";

// The daily job writes this file on the VPS; docker-compose.yml mounts its folder read-only.
const file = () => process.env.ARMREST_STATS_FILE || "/app/data/armrest/downloads.json";

let cache: { data: ArmrestStats; until: number } | undefined;

export async function getArmrestStats(): Promise<ArmrestStats> {
  if (cache && cache.until > Date.now()) return cache.data;
  let data: ArmrestStats;
  try {
    const text = await readFile(file(), "utf8");
    data = toStats(text.length < 200_000 ? parseDownloads(JSON.parse(text)) : null);
  } catch {
    // A missing or broken file shows "numbers on their way", never zeros or error details.
    data = { status: "missing" };
  }
  cache = { data, until: Date.now() + (data.status === "ready" ? 600_000 : 60_000) };
  return data;
}
