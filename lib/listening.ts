// What Aldo has on right now (docs/listening.md). Pure rules: check the file, work out what may be claimed.

const FRESH_SEC = 3 * 60;
const GRACE_SEC = 45;
const DEFAULT_DURATION_SEC = 240;
const MAX_AGE_SEC = 7 * 24 * 60 * 60;
const VIDEO_ID_RE = /^[A-Za-z0-9_-]{11}$/;
// Control characters and direction overrides: a title must not be able to rearrange the text around it.
const UNSAFE_CHARS_RE = /[\u0000-\u001f\u007f-\u009f\u2028-\u202e\u2066-\u2069]+/g;

/** Too little left of the song to join it. */
const JOIN_MARGIN_SEC = 15;

export const LISTENING_POLL_MS = 15_000;

/** Page events between the radio and the song card, so there are never two songs at once. */
export const SONG_PLAYS_EVENT = "aldoleka:song-plays";
export const RADIO_PLAYS_EVENT = "aldoleka:radio-plays";

export interface ListeningSong {
  videoId: string;
  title: string;
  artists: string;
  durationSec: number | null;
  cover: string | null;
  embeddable: boolean | null;
}

export interface ListeningFile {
  updatedAt: number;
  firstSeenAt: number | null;
  /** The reader's guess of when Aldo pressed play, good to about ten seconds. */
  startedAt: number | null;
  song: ListeningSong;
}

export interface ListeningState {
  status: "now" | "last";
  song: ListeningSong;
  /** When the song ended; null while it is on, or when its start is unknown. */
  endedAt: number | null;
  /** Until when "listening now" may be claimed without asking again. */
  nowUntil: number | null;
  /** About where Aldo is in the song, in seconds; null when it is not on or its start is unknown. */
  atSec: number | null;
}

/** What the browser gets: the state in the page's language, never the raw file. */
export interface ListeningCardData {
  status: "now" | "last";
  videoId: string;
  title: string;
  artists: string;
  coverUrl: string | null;
  embeddable: boolean | null;
  ago: string | null;
  nowForSec: number;
  /** About where Aldo was in the song when this was answered, and the last second worth joining at. */
  atSec: number | null;
  joinUntilSec: number;
}

export function isVideoId(value: unknown): value is string {
  return typeof value === "string" && VIDEO_ID_RE.test(value);
}

function cleanText(value: unknown, maxLength: number): string {
  if (typeof value !== "string") return "";
  const text = value.slice(0, 2000).toWellFormed().replace(UNSAFE_CHARS_RE, " ").replace(/\s+/g, " ").trim();
  const chars = [...text];
  return chars.length > maxLength ? `${chars.slice(0, maxLength - 1).join("").trimEnd()}…` : text;
}

function positiveNumber(value: unknown): number | null {
  return typeof value === "number" && Number.isFinite(value) && value > 0 ? value : null;
}

export function parseListening(raw: unknown): ListeningFile | null {
  if (!raw || typeof raw !== "object") return null;
  const file = raw as Record<string, unknown>;
  if (file.v !== 1 || !file.song || typeof file.song !== "object") return null;
  const song = file.song as Record<string, unknown>;
  const updatedAt = positiveNumber(file.updatedAt);
  const title = cleanText(song.title, 120);
  if (updatedAt === null || !title || !isVideoId(song.videoId)) return null;

  const names = Array.isArray(song.artists) ? song.artists : [];
  return {
    updatedAt,
    firstSeenAt: positiveNumber(file.firstSeenAt),
    startedAt: positiveNumber(file.startedAt),
    song: {
      videoId: song.videoId,
      title,
      artists: cleanText(names.map((name) => cleanText(name, 80)).filter(Boolean).join(", "), 120),
      durationSec: positiveNumber(song.durationSec),
      cover: song.cover === `${song.videoId}.jpg` ? song.cover : null,
      embeddable: typeof song.embeddable === "boolean" ? song.embeddable : null,
    },
  };
}

/**
 * YouTube reports neither pause nor stop, so "now" is claimed only while the reader is alive and the song
 * can still be running. Null: nothing worth showing.
 */
export function listeningState(file: ListeningFile, nowSec: number): ListeningState | null {
  const { updatedAt, firstSeenAt, startedAt, song } = file;
  if (firstSeenAt === null) {
    // The song was already there when the reader started: when it played is unknown.
    if (nowSec - updatedAt > MAX_AGE_SEC) return null;
    return { status: "last", song, endedAt: null, nowUntil: null, atSec: null };
  }

  const end = firstSeenAt + (song.durationSec ?? DEFAULT_DURATION_SEC);
  if (nowSec - end > MAX_AGE_SEC) return null;
  if (Math.abs(nowSec - updatedAt) < FRESH_SEC && nowSec < end + GRACE_SEC) {
    return {
      status: "now",
      song,
      endedAt: null,
      nowUntil: Math.min(end + GRACE_SEC, updatedAt + FRESH_SEC),
      atSec: startedAt === null ? null : Math.max(0, nowSec - startedAt),
    };
  }
  // The reader went quiet mid-song: the last time it saw the song is all that is known.
  return { status: "last", song, endedAt: end > nowSec ? updatedAt : end, nowUntil: null, atSec: null };
}

/** The last second at which joining the song still makes sense; 0 when its length is unknown. */
export function joinUntil(song: ListeningSong): number {
  return song.durationSec === null ? 0 : Math.max(0, Math.floor(song.durationSec - JOIN_MARGIN_SEC));
}

/** Where a visitor's player starts: about where Aldo is while he listens, otherwise at the beginning. */
export function startSecond(card: Pick<ListeningCardData, "status" | "atSec" | "joinUntilSec">, sinceAnswerSec: number): number {
  if (card.status !== "now" || card.atSec === null) return 0;
  const at = Math.floor(card.atSec + Math.max(0, sinceAnswerSec));
  return at <= card.joinUntilSec ? at : 0;
}

export function timeAgo(seconds: number, intl: string): string {
  const minutes = Math.max(1, Math.floor(seconds / 60));
  const hours = Math.floor(minutes / 60);
  const [count, unit] =
    hours < 1 ? ([minutes, "minute"] as const) : hours < 24 ? ([hours, "hour"] as const) : ([Math.floor(hours / 24), "day"] as const);
  // Hebrew repeats small numbers in brackets: "two days ago (2)".
  return new Intl.RelativeTimeFormat(intl, { style: "short" }).format(-count, unit).replace(/ \(\d\)$/, "");
}
