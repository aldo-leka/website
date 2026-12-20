export interface RadioTrack {
  id: string;
  title: string;
  mood: string;
  bpm: number;
  key: string;
  durationSec: number;
  audioUrl: string;
  frames: string[];
  accent: string;
}

export interface RadioPlaylist {
  updatedAt: string;
  crossfadeSec: number;
  tracks: RadioTrack[];
}

export interface RadioNow {
  serverEpochSec: number;
  playlist: RadioPlaylist;
  trackIndex: number;
  nextTrackIndex: number;
  positionSec: number;
  remainingSec: number;
  totalDurationSec: number;
  crossfadeSec: number;
}

export const RADIO_BADGE_TEXT = "Live from Jimmy-PC (Aldo's AI-assistant)";

const SAFE_ID_RE = /^[a-zA-Z0-9][a-zA-Z0-9_-]{0,63}$/;
const SAFE_COLOR_RE = /^#[0-9a-fA-F]{6}$/;

export function isValidRadioUrl(url: unknown): url is string {
  if (typeof url !== "string") return false;
  if (!url.startsWith("/api/radio/file/")) return false;
  if (url.includes("..") || url.includes("\\") || url.includes("\0")) return false;
  return true;
}

export function sanitizePlaylist(raw: unknown): RadioPlaylist | null {
  if (!raw || typeof raw !== "object") return null;
  const obj = raw as Record<string, unknown>;
  const rawTracks = Array.isArray(obj.tracks) ? obj.tracks : [];
  const tracks: RadioTrack[] = [];

  for (const item of rawTracks) {
    if (!item || typeof item !== "object") continue;
    const t = item as Record<string, unknown>;
    const id = typeof t.id === "string" ? t.id.trim() : "";
    const title = typeof t.title === "string" ? t.title.trim() : "";
    const mood = typeof t.mood === "string" ? t.mood.trim() : "";
    const bpm = Number(t.bpm);
    const key = typeof t.key === "string" ? t.key.trim() : "";
    const durationSec = Number(t.durationSec);
    const audioUrl = t.audioUrl;
    const frames = Array.isArray(t.frames) ? t.frames.filter(isValidRadioUrl) : [];
    const accent = typeof t.accent === "string" && SAFE_COLOR_RE.test(t.accent.trim())
      ? t.accent.trim()
      : "#F7665D";

    if (
      !SAFE_ID_RE.test(id) ||
      !title ||
      !Number.isFinite(durationSec) ||
      durationSec < 5 ||
      !isValidRadioUrl(audioUrl) ||
      frames.length === 0
    ) {
      continue;
    }

    tracks.push({
      id,
      title,
      mood: mood || "Original radio track",
      bpm: Number.isFinite(bpm) && bpm > 0 ? Math.round(bpm) : 120,
      key: key || "",
      durationSec,
      audioUrl,
      frames,
      accent,
    });
  }

  if (tracks.length === 0) return null;

  const rawCrossfade = Number(obj.crossfadeSec);
  const crossfadeSec = Number.isFinite(rawCrossfade)
    ? Math.max(0, Math.min(8, rawCrossfade))
    : 4.0;

  return {
    updatedAt: typeof obj.updatedAt === "string" ? obj.updatedAt : new Date(0).toISOString(),
    crossfadeSec,
    tracks,
  };
}

/**
 * Effective step duration per track before the next track begins overlapping during crossfade.
 * For a single track, it plays its full duration before looping.
 */
export function getTrackStepSec(track: RadioTrack, trackCount: number, crossfadeSec: number): number {
  if (trackCount <= 1) return Math.max(1, track.durationSec);
  const effectiveFade = Math.min(crossfadeSec, track.durationSec * 0.4);
  return Math.max(1, track.durationSec - effectiveFade);
}

export function getEffectiveCrossfade(
  track: RadioTrack,
  nextTrack: RadioTrack,
  trackCount: number,
  crossfadeSec: number,
): number {
  if (trackCount <= 1) return 0;
  return Math.max(0, Math.min(crossfadeSec, track.durationSec * 0.4, nextTrack.durationSec * 0.4));
}

export function computeRadioNow(playlist: RadioPlaylist, nowEpochSec: number): RadioNow {
  const { tracks, crossfadeSec } = playlist;
  const steps = tracks.map((t) => getTrackStepSec(t, tracks.length, crossfadeSec));
  const totalDurationSec = steps.reduce((acc, s) => acc + s, 0);
  const safeNow = Number.isFinite(nowEpochSec) ? nowEpochSec : 0;
  const cycleSec = ((safeNow % totalDurationSec) + totalDurationSec) % totalDurationSec;

  let cursor = 0;
  let trackIndex = 0;
  let positionSec = 0;
  for (let i = 0; i < tracks.length; i++) {
    const end = cursor + steps[i];
    if (cycleSec < end || i === tracks.length - 1) {
      trackIndex = i;
      positionSec = Math.max(0, Math.min(steps[i], cycleSec - cursor));
      break;
    }
    cursor = end;
  }

  const nextTrackIndex = (trackIndex + 1) % tracks.length;
  const remainingSec = Math.max(0, steps[trackIndex] - positionSec);

  return {
    serverEpochSec: safeNow,
    playlist,
    trackIndex,
    nextTrackIndex,
    positionSec,
    remainingSec,
    totalDurationSec,
    crossfadeSec,
  };
}
