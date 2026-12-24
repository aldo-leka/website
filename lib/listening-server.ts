import "server-only";
import { readFile, realpath, stat } from "node:fs/promises";
import path from "node:path";
import {
  isVideoId,
  joinUntil,
  listeningState,
  parseListening,
  timeAgo,
  type ListeningCardData,
  type ListeningState,
} from "./listening";

const MAX_FILE_BYTES = 20_000;
const MAX_COVER_BYTES = 2_000_000;

function getListeningDir(): string {
  return path.resolve(process.env.LISTENING_DIR || "/app/data/listening");
}

async function getListeningState(nowSec: number): Promise<ListeningState | null> {
  try {
    const raw = await readFile(path.join(getListeningDir(), "now.json"), "utf8");
    if (raw.length > MAX_FILE_BYTES) return null;
    const file = parseListening(JSON.parse(raw));
    return file && listeningState(file, nowSec);
  } catch {
    return null;
  }
}

/** The song's cover on disk, or null when it is missing, too big or a link out of the folder. */
async function coverPath(state: ListeningState): Promise<string | null> {
  if (!state.song.cover) return null;
  try {
    const dir = await realpath(getListeningDir());
    const file = await realpath(path.join(dir, state.song.cover));
    if (path.dirname(file) !== dir) return null;
    const info = await stat(file);
    return info.isFile() && info.size > 0 && info.size <= MAX_COVER_BYTES ? file : null;
  } catch {
    return null;
  }
}

export async function getListeningCard(intl: string, nowSec = Date.now() / 1000): Promise<ListeningCardData | null> {
  const state = await getListeningState(nowSec);
  if (!state) return null;
  const { song, status, endedAt, nowUntil, atSec } = state;
  return {
    status,
    videoId: song.videoId,
    title: song.title,
    artists: song.artists,
    coverUrl: (await coverPath(state)) ? `/api/listening/cover/${song.videoId}.jpg` : null,
    embeddable: song.embeddable,
    ago: endedAt === null ? null : timeAgo(nowSec - endedAt, intl),
    nowForSec: nowUntil === null ? 0 : Math.max(0, Math.round(nowUntil - nowSec)),
    atSec: atSec === null ? null : Math.round(atSec),
    joinUntilSec: joinUntil(song),
  };
}

/** Only the cover of the song on the card right now; null for every other name. */
export async function readCurrentCover(fileName: string): Promise<Uint8Array<ArrayBuffer> | null> {
  if (!fileName.endsWith(".jpg") || !isVideoId(fileName.slice(0, -4))) return null;
  const state = await getListeningState(Date.now() / 1000);
  if (state?.song.cover !== fileName) return null;
  const file = await coverPath(state);
  if (!file) return null;
  try {
    return new Uint8Array(await readFile(file));
  } catch {
    return null;
  }
}
