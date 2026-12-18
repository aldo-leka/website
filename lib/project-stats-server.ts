import "server-only";
import { readFile } from "node:fs/promises";
import { noProjectStats, parseProjectStats, type ProjectStats } from "./project-stats";

// docker-compose.yml mounts the folder card-stats.timer writes to read-only into the website.
const file = () => process.env.PROJECT_STATS_FILE || "/app/data/cards/projects.json";

let cache: { data: ProjectStats; until: number } | undefined;

export async function getProjectStats(): Promise<ProjectStats> {
  if (cache && cache.until > Date.now()) return cache.data;
  let data: ProjectStats;
  try {
    const text = await readFile(file(), "utf8");
    data = text.length < 20_000 ? parseProjectStats(JSON.parse(text)) : noProjectStats;
  } catch {
    data = noProjectStats;
  }
  cache = { data, until: Date.now() + (data === noProjectStats ? 60_000 : 600_000) };
  return data;
}
