import "server-only";
import { readFile, readdir, realpath, stat } from "node:fs/promises";
import path from "node:path";
import { isVideoId } from "@/lib/listening";

const MOST = 5;
const MAX_COVER_BYTES = 2_000_000;

/** The covers that were on the card before this one, newest first. They have no names on the page, only numbers. */
export async function earlierCovers(current: string | null): Promise<string[]> {
  try {
    const dir = await realpath(path.resolve(process.env.LISTENING_DIR || "/app/data/listening"));
    const names = (await readdir(dir)).filter((name) => name.endsWith(".jpg") && isVideoId(name.slice(0, -4)) && name !== `${current}.jpg`);
    const found = await Promise.all(
      names.map(async (name) => {
        const file = await realpath(path.join(dir, name)).catch(() => null);
        const info = file && path.dirname(file) === dir ? await stat(file).catch(() => null) : null;
        return file && info?.isFile() && info.size > 0 && info.size <= MAX_COVER_BYTES ? { file, at: info.mtimeMs } : null;
      }),
    );
    return found
      .filter((one) => one !== null)
      .sort((a, b) => b.at - a.at)
      .slice(0, MOST)
      .map((one) => one.file);
  } catch {
    return [];
  }
}

export async function readEarlierCover(n: number, current: string | null): Promise<Uint8Array<ArrayBuffer> | null> {
  const file = (await earlierCovers(current))[n];
  return file ? readFile(file).then((bytes) => new Uint8Array(bytes), () => null) : null;
}
