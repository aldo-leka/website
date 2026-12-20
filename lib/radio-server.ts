import "server-only";
import { readFile, realpath, stat } from "node:fs/promises";
import path from "node:path";
import {
  computeRadioNow,
  sanitizePlaylist,
  type RadioNow,
  type RadioPlaylist,
} from "./radio";

export function getRadioDir(): string {
  return path.resolve(process.env.RADIO_DIR || "/app/data/radio");
}

const ALLOWED_EXTENSIONS: Record<string, { contentType: string; cacheControl: string }> = {
  ".mp3": { contentType: "audio/mpeg", cacheControl: "public, max-age=3600, no-transform" },
  ".m4a": { contentType: "audio/mp4", cacheControl: "public, max-age=3600, no-transform" },
  ".ogg": { contentType: "audio/ogg", cacheControl: "public, max-age=3600, no-transform" },
  ".jpg": { contentType: "image/jpeg", cacheControl: "public, max-age=3600, no-transform" },
  ".jpeg": { contentType: "image/jpeg", cacheControl: "public, max-age=3600, no-transform" },
  ".webp": { contentType: "image/webp", cacheControl: "public, max-age=3600, no-transform" },
  ".png": { contentType: "image/png", cacheControl: "public, max-age=3600, no-transform" },
  ".json": { contentType: "application/json; charset=utf-8", cacheControl: "no-store, max-age=0" },
};

const SAFE_SEGMENT_RE = /^[a-zA-Z0-9][a-zA-Z0-9._-]{0,127}$/;

export async function loadRadioPlaylist(): Promise<RadioPlaylist | null> {
  const radioDir = getRadioDir();
  const playlistPath = path.join(radioDir, "playlist.json");
  try {
    const raw = await readFile(playlistPath, "utf8");
    if (raw.length > 500_000) return null;
    return sanitizePlaylist(JSON.parse(raw));
  } catch {
    return null;
  }
}

export async function getRadioNow(nowEpochSec = Date.now() / 1000): Promise<RadioNow | null> {
  const playlist = await loadRadioPlaylist();
  if (!playlist) return null;
  return computeRadioNow(playlist, nowEpochSec);
}

export interface ResolvedRadioFile {
  fullPath: string;
  size: number;
  etag: string;
  contentType: string;
  cacheControl: string;
}

export async function resolveRadioFile(segments: string[]): Promise<ResolvedRadioFile | null> {
  if (!Array.isArray(segments) || segments.length === 0 || segments.length > 4) {
    return null;
  }
  for (const seg of segments) {
    if (!seg || seg.includes("..") || seg.includes("/") || seg.includes("\\") || seg.includes("\0")) {
      return null;
    }
    if (!SAFE_SEGMENT_RE.test(seg)) {
      return null;
    }
  }

  const ext = path.extname(segments[segments.length - 1]).toLowerCase();
  const meta = ALLOWED_EXTENSIONS[ext];
  if (!meta) return null;

  const radioDir = getRadioDir();
  const candidate = path.resolve(radioDir, ...segments);
  const rootPrefix = radioDir.endsWith(path.sep) ? radioDir : radioDir + path.sep;
  if (!candidate.startsWith(rootPrefix)) return null;

  try {
    const [realRoot, realCandidate] = await Promise.all([realpath(radioDir), realpath(candidate)]);
    const realRootPrefix = realRoot.endsWith(path.sep) ? realRoot : realRoot + path.sep;
    if (!realCandidate.startsWith(realRootPrefix)) return null;
    const info = await stat(realCandidate);
    if (!info.isFile()) return null;
    return {
      fullPath: realCandidate,
      size: info.size,
      etag: `"${Math.round(info.mtimeMs).toString(36)}-${info.size.toString(36)}"`,
      contentType: meta.contentType,
      cacheControl: meta.cacheControl,
    };
  } catch {
    return null;
  }
}
