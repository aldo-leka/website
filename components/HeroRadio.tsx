"use client";

import { useCallback, useEffect, useRef, useState } from "react";
import {
  RADIO_BADGE_TEXT,
  computeRadioNow,
  getEffectiveCrossfade,
  getTrackStepSec,
  type RadioNow,
  type RadioPlaylist,
  type RadioTrack,
} from "@/lib/radio";

interface HeroRadioProps {
  initialNow: RadioNow | null;
}

interface DrawState {
  trackIndex: number;
  positionSec: number;
  crossfadeNextIndex: number | null;
  crossfadeAlpha: number;
}

interface AudioGraph {
  ctx: AudioContext;
  sourceA: MediaElementAudioSourceNode;
  sourceB: MediaElementAudioSourceNode;
  gainA: GainNode;
  gainB: GainNode;
  masterGain: GainNode;
  analyser: AnalyserNode;
  freqData: Uint8Array<ArrayBuffer>;
}

const VISUALIZER_BANDS: ReadonlyArray<readonly [number, number]> = [
  [55, 125],
  [125, 240],
  [240, 480],
  [480, 980],
  [980, 2000],
  [2000, 4200],
  [4200, 9600],
];

const ENERGY_WEIGHTS: ReadonlyArray<number> = [0.22, 0.2, 0.16, 0.14, 0.12, 0.09, 0.07];
const BAR_FLOOR = 0.16;
const BAR_COUNT = VISUALIZER_BANDS.length;
const MAX_BLOB_CACHE = 6;

interface AdaptiveEnvState {
  bassFloor: number;
  bassPeak: number;
  energyFloor: number;
  energyPeak: number;
}

function clamp01(v: number): number {
  return Math.max(0, Math.min(1, v));
}

function drawBottomWaveContour(
  ctx: CanvasRenderingContext2D,
  w: number,
  h: number,
  dpr: number,
  levels: number[],
  energy: number,
  bass: number,
  accent: string,
  timeSec: number,
) {
  if (levels.length < 2 || energy < 0.015) return;
  const startX = w * 0.1;
  const endX = w * 0.9;
  const spanX = endX - startX;
  const baseY = h * 0.855;
  const maxAmp = h * (0.048 + bass * 0.055);
  const pts: Array<{ x: number; y: number }> = [];

  for (let i = 0; i < levels.length; i++) {
    const t = i / (levels.length - 1);
    const windowEnv = Math.sin(t * Math.PI);
    const norm = clamp01((levels[i] - BAR_FLOOR) / 0.72);
    const drift = Math.sin(timeSec * 3.1 + i * 0.9) * 0.14 * energy;
    const x = startX + spanX * t;
    const y = baseY - (norm + Math.max(0, drift)) * maxAmp * windowEnv;
    pts.push({ x, y });
  }

  const grad = ctx.createLinearGradient(startX, 0, endX, 0);
  grad.addColorStop(0, "rgba(255, 253, 248, 0)");
  grad.addColorStop(0.22, `rgba(255, 253, 248, ${(0.18 + energy * 0.24).toFixed(3)})`);
  grad.addColorStop(0.5, hexToRgba(accent, 0.2 + energy * 0.22));
  grad.addColorStop(0.78, `rgba(255, 253, 248, ${(0.18 + energy * 0.24).toFixed(3)})`);
  grad.addColorStop(1, "rgba(255, 253, 248, 0)");

  ctx.save();
  ctx.beginPath();
  ctx.moveTo(pts[0].x, pts[0].y);
  for (let i = 0; i < pts.length - 1; i++) {
    const midX = (pts[i].x + pts[i + 1].x) * 0.5;
    const midY = (pts[i].y + pts[i + 1].y) * 0.5;
    ctx.quadraticCurveTo(pts[i].x, pts[i].y, midX, midY);
  }
  const last = pts[pts.length - 1];
  ctx.lineTo(last.x, last.y);
  ctx.strokeStyle = grad;
  ctx.lineWidth = Math.max(1.2, 1.5 * dpr);
  ctx.lineCap = "round";
  ctx.lineJoin = "round";
  ctx.stroke();

  // Whisper-soft ivory mist tucked under the wave contour.
  ctx.lineTo(endX, h);
  ctx.lineTo(startX, h);
  ctx.closePath();
  const mist = ctx.createLinearGradient(0, baseY - maxAmp * 0.4, 0, h);
  mist.addColorStop(0, `rgba(255, 250, 240, ${(0.04 + energy * 0.08).toFixed(3)})`);
  mist.addColorStop(1, "rgba(255, 253, 248, 0)");
  ctx.fillStyle = mist;
  ctx.fill();
  ctx.restore();
}

function hexToRgba(hex: string, alpha: number): string {
  const clean = hex.replace("#", "");
  if (clean.length !== 6) return `rgba(247, 102, 93, ${alpha})`;
  const r = Number.parseInt(clean.slice(0, 2), 16);
  const g = Number.parseInt(clean.slice(2, 4), 16);
  const b = Number.parseInt(clean.slice(4, 6), 16);
  if ([r, g, b].some((n) => Number.isNaN(n))) return `rgba(247, 102, 93, ${alpha})`;
  return `rgba(${r}, ${g}, ${b}, ${alpha})`;
}

function seededNoise(step: number, salt: number): number {
  const x = Math.sin(step * 127.1 + salt * 311.7) * 43758.5453123;
  return (x - Math.floor(x)) * 2 - 1;
}

function createGrainCanvas(): HTMLCanvasElement | null {
  if (typeof document === "undefined") return null;
  const size = 140;
  const off = document.createElement("canvas");
  off.width = size;
  off.height = size;
  const ctx = off.getContext("2d");
  if (!ctx) return null;
  const img = ctx.createImageData(size, size);
  const d = img.data;
  for (let i = 0; i < d.length; i += 4) {
    const v = 175 + Math.floor(Math.random() * 80);
    d[i] = v;
    d[i + 1] = v - 6;
    d[i + 2] = v - 14;
    d[i + 3] = Math.floor(Math.random() * 24);
  }
  ctx.putImageData(img, 0, 0);
  return off;
}

function drawCoverImage(
  ctx: CanvasRenderingContext2D,
  img: HTMLImageElement,
  w: number,
  h: number,
  scale: number,
  dx: number,
  dy: number,
  rotRad: number,
  alpha: number,
) {
  if (!img.complete || img.naturalWidth === 0) return;
  const imgAspect = img.naturalWidth / img.naturalHeight;
  const boxAspect = w / h;
  let drawW = w;
  let drawH = h;
  if (imgAspect > boxAspect) {
    drawH = h;
    drawW = h * imgAspect;
  } else {
    drawW = w;
    drawH = w / imgAspect;
  }
  ctx.save();
  ctx.globalAlpha = Math.max(0, Math.min(1, alpha));
  ctx.translate(w * 0.5 + dx, h * 0.5 + dy);
  if (rotRad !== 0) ctx.rotate(rotRad);
  ctx.scale(scale, scale);
  ctx.drawImage(img, -drawW * 0.5, -drawH * 0.5, drawW, drawH);
  ctx.restore();
}

function safeSetVolume(el: HTMLAudioElement | null, vol: number) {
  if (!el) return;
  const clamped = Math.max(0, Math.min(1, vol));
  try {
    el.volume = clamped;
  } catch {
    // iOS Safari keeps HTMLAudioElement.volume read-only; GainNode handles fading there.
  }
}

function setGainSmooth(node: GainNode, value: number, ctx: AudioContext, tau = 0.018) {
  const clamped = Math.max(0, Math.min(1, value));
  try {
    node.gain.cancelScheduledValues(ctx.currentTime);
    node.gain.setTargetAtTime(clamped, ctx.currentTime, tau);
  } catch {
    node.gain.value = clamped;
  }
}

function isAbortError(err: unknown): boolean {
  return Boolean(err && typeof err === "object" && "name" in err && (err as { name: unknown }).name === "AbortError");
}

function computeBarLevels(graph: AudioGraph): number[] {
  const { analyser, ctx, freqData } = graph;
  analyser.getByteFrequencyData(freqData);
  const nyquist = ctx.sampleRate * 0.5;
  const binWidth = nyquist / freqData.length;
  const levels = new Array<number>(BAR_COUNT);

  for (let i = 0; i < BAR_COUNT; i++) {
    const [loHz, hiHz] = VISUALIZER_BANDS[i];
    const loBin = Math.max(1, Math.min(freqData.length - 1, Math.floor(loHz / binWidth)));
    const hiBin = Math.max(loBin, Math.min(freqData.length - 1, Math.ceil(hiHz / binWidth)));
    let sum = 0;
    let peak = 0;
    let count = 0;
    for (let b = loBin; b <= hiBin; b++) {
      const v = freqData[b];
      sum += v;
      if (v > peak) peak = v;
      count += 1;
    }
    const avg = count > 0 ? sum / count : 0;
    const raw = (0.62 * avg + 0.38 * peak) / 255;
    // Slight perceptual tilt so hi-hats/air stay visible alongside bass energy.
    const tilted = Math.min(1, raw * (0.94 + i * 0.07));
    const shaped = Math.pow(tilted, 0.96);
    levels[i] = Math.max(BAR_FLOOR, Math.min(1, shaped));
  }

  return levels;
}

export function HeroRadio({ initialNow }: HeroRadioProps) {
  const [playlist, setPlaylist] = useState<RadioPlaylist | null>(initialNow?.playlist ?? null);
  const [activeIndex, setActiveIndex] = useState<number>(initialNow?.trackIndex ?? 0);
  const [isUnmuted, setIsUnmuted] = useState(false);
  const [canvasReady, setCanvasReady] = useState(false);
  const [statusError, setStatusError] = useState<string | null>(null);
  const [prefersReducedMotion, setPrefersReducedMotion] = useState(false);

  const canvasRef = useRef<HTMLCanvasElement | null>(null);
  const mediaRef = useRef<HTMLSpanElement | null>(null);
  const haloRef = useRef<HTMLSpanElement | null>(null);
  const progressRef = useRef<HTMLSpanElement | null>(null);
  const barsRef = useRef<HTMLSpanElement | null>(null);
  const audioARef = useRef<HTMLAudioElement | null>(null);
  const audioBRef = useRef<HTMLAudioElement | null>(null);
  const audioGraphRef = useRef<AudioGraph | null>(null);
  const primarySlotRef = useRef<"a" | "b">("a");

  const playlistRef = useRef<RadioPlaylist | null>(initialNow?.playlist ?? null);
  const serverOffsetRef = useRef<number>(
    initialNow ? initialNow.serverEpochSec - Date.now() / 1000 : 0,
  );
  const isUnmutedRef = useRef(false);
  const toggleSeqRef = useRef(0);
  const reducedMotionRef = useRef(false);
  const activeIndexRef = useRef<number>(initialNow?.trackIndex ?? 0);
  const crossfadeActiveRef = useRef(false);
  const crossfadeTrackIndexRef = useRef<number | null>(null);
  const fetchInFlightRef = useRef(false);
  const lastSyncEpochRef = useRef<number>(Date.now());
  const audioTrackUrlRef = useRef<{ a: string; b: string }>({ a: "", b: "" });
  const audioSrcRef = useRef<{ a: string; b: string }>({ a: "", b: "" });
  const barLevelsRef = useRef<number[]>(new Array<number>(BAR_COUNT).fill(BAR_FLOOR));
  const pendingSeekCleanupRef = useRef<(() => void) | null>(null);
  const bassEnvRef = useRef(0);
  const energyEnvRef = useRef(0);
  const adaptiveRef = useRef<AdaptiveEnvState>({
    bassFloor: 0.1,
    bassPeak: 0.55,
    energyFloor: 0.1,
    energyPeak: 0.55,
  });

  const imageCacheRef = useRef<Map<string, HTMLImageElement>>(new Map());
  const grainCanvasRef = useRef<HTMLCanvasElement | null>(null);
  const audioBlobCacheRef = useRef<Map<string, string>>(new Map());
  const audioBlobPromiseRef = useRef<Map<string, Promise<string | null>>>(new Map());

  const setSlotVolume = useCallback((slot: "a" | "b", vol: number, tau = 0.02) => {
    const graph = audioGraphRef.current;
    const el = slot === "a" ? audioARef.current : audioBRef.current;
    if (graph) {
      const node = slot === "a" ? graph.gainA : graph.gainB;
      setGainSmooth(node, vol, graph.ctx, tau);
      safeSetVolume(el, 1);
    } else {
      safeSetVolume(el, vol);
    }
  }, []);

  const setMasterGain = useCallback((vol: number, immediate = false) => {
    const graph = audioGraphRef.current;
    if (!graph) return;
    if (immediate) {
      try {
        graph.masterGain.gain.cancelScheduledValues(graph.ctx.currentTime);
        graph.masterGain.gain.setValueAtTime(Math.max(0, Math.min(1, vol)), graph.ctx.currentTime);
      } catch {
        graph.masterGain.gain.value = Math.max(0, Math.min(1, vol));
      }
    } else {
      setGainSmooth(graph.masterGain, vol, graph.ctx, 0.018);
    }
  }, []);

  // Lazily create WebAudio graph synchronously inside the first tap gesture so iOS Safari unlocks cleanly.
  const ensureAudioGraph = useCallback((): AudioGraph | null => {
    if (audioGraphRef.current) return audioGraphRef.current;
    const a = audioARef.current;
    const b = audioBRef.current;
    if (!a || !b || typeof window === "undefined") return null;
    const AudioCtx =
      window.AudioContext ||
      (window as unknown as { webkitAudioContext?: typeof AudioContext }).webkitAudioContext;
    if (!AudioCtx) return null;

    try {
      const ctx = new AudioCtx();
      const sourceA = ctx.createMediaElementSource(a);
      const sourceB = ctx.createMediaElementSource(b);
      const gainA = ctx.createGain();
      const gainB = ctx.createGain();
      const masterGain = ctx.createGain();
      const analyser = ctx.createAnalyser();

      analyser.fftSize = 512;
      analyser.smoothingTimeConstant = 0.62;
      analyser.minDecibels = -85;
      analyser.maxDecibels = -11;

      gainA.gain.value = 1;
      gainB.gain.value = 0;
      masterGain.gain.value = 0;

      sourceA.connect(gainA);
      sourceB.connect(gainB);
      gainA.connect(masterGain);
      gainB.connect(masterGain);
      masterGain.connect(analyser);
      analyser.connect(ctx.destination);

      safeSetVolume(a, 1);
      safeSetVolume(b, 1);

      const graph: AudioGraph = {
        ctx,
        sourceA,
        sourceB,
        gainA,
        gainB,
        masterGain,
        analyser,
        freqData: new Uint8Array(new ArrayBuffer(analyser.frequencyBinCount)),
      };
      audioGraphRef.current = graph;
      return graph;
    } catch {
      return null;
    }
  }, []);

  const clearPendingSeek = useCallback(() => {
    if (pendingSeekCleanupRef.current) {
      pendingSeekCleanupRef.current();
      pendingSeekCleanupRef.current = null;
    }
  }, []);

  // Cache track MP3s as local same-origin blob URLs so browsers always report full [0, duration]
  // seekability and work cleanly with WebAudio createMediaElementSource.
  const ensureAudioBlob = useCallback((url: string): Promise<string | null> => {
    const existing = audioBlobCacheRef.current.get(url);
    if (existing) return Promise.resolve(existing);
    const inflight = audioBlobPromiseRef.current.get(url);
    if (inflight) return inflight;
    const p = fetch(url, { cache: "force-cache" })
      .then(async (res) => {
        if (!res.ok) return null;
        const blob = await res.blob();
        const blobUrl = URL.createObjectURL(blob);
        const cache = audioBlobCacheRef.current;
        if (cache.size >= MAX_BLOB_CACHE) {
          // Avoid revoking a blob URL currently assigned to either audio element.
          const inUseA = audioSrcRef.current.a;
          const inUseB = audioSrcRef.current.b;
          for (const [k, v] of cache.entries()) {
            if (v !== inUseA && v !== inUseB) {
              URL.revokeObjectURL(v);
              cache.delete(k);
              break;
            }
          }
        }
        cache.set(url, blobUrl);
        return blobUrl;
      })
      .catch(() => null)
      .finally(() => {
        audioBlobPromiseRef.current.delete(url);
      });
    audioBlobPromiseRef.current.set(url, p);
    return p;
  }, []);

  const preloadTrackFrames = useCallback((track: RadioTrack | undefined) => {
    if (!track || typeof Image === "undefined") return;
    const cache = imageCacheRef.current;
    for (const url of track.frames) {
      if (cache.has(url)) continue;
      const img = new Image();
      img.decoding = "async";
      img.src = url;
      cache.set(url, img);
    }
  }, []);

  // Never swap src on an actively playing slot for the same track (prevents tab-switch restarts).
  const ensureAudioSrc = useCallback((
    slot: "a" | "b",
    canonicalUrl: string,
    options?: { preferBlobOnly?: boolean; allowReloadIfPaused?: boolean },
  ) => {
    const el = slot === "a" ? audioARef.current : audioBRef.current;
    if (!el) return null;
    const blobUrl = audioBlobCacheRef.current.get(canonicalUrl) ?? null;
    if (options?.preferBlobOnly && !blobUrl) return el;

    const sameTrack = audioTrackUrlRef.current[slot] === canonicalUrl;
    const currentSrc = audioSrcRef.current[slot];
    if (sameTrack) {
      if (!el.paused) return el;
      if (currentSrc.startsWith("blob:")) return el;
      if (!blobUrl || options?.allowReloadIfPaused === false) return el;
    }

    const resolved = blobUrl ?? canonicalUrl;
    if (currentSrc !== resolved) {
      audioTrackUrlRef.current[slot] = canonicalUrl;
      audioSrcRef.current[slot] = resolved;
      el.src = resolved;
      el.load();
    }
    return el;
  }, []);

  // Silently wire the muted primary element to its cached blob so the user's tap can seek + play synchronously.
  const prewireMutedTrack = useCallback((track: RadioTrack | undefined) => {
    if (!track || isUnmutedRef.current) return;
    const slot = primarySlotRef.current;
    const blobUrl = audioBlobCacheRef.current.get(track.audioUrl);
    if (blobUrl) {
      ensureAudioSrc(slot, track.audioUrl, { preferBlobOnly: true });
      return;
    }
    void ensureAudioBlob(track.audioUrl).then((readyBlob) => {
      if (!readyBlob || isUnmutedRef.current) return;
      const pl = playlistRef.current;
      if (!pl) return;
      const current = pl.tracks[activeIndexRef.current % pl.tracks.length];
      if (current && current.audioUrl === track.audioUrl) {
        ensureAudioSrc(primarySlotRef.current, track.audioUrl, { preferBlobOnly: true });
      }
    });
  }, [ensureAudioBlob, ensureAudioSrc]);

  const syncWithServer = useCallback(async () => {
    if (fetchInFlightRef.current) return null;
    fetchInFlightRef.current = true;
    try {
      const t0 = Date.now();
      const res = await fetch("/api/radio/now", { cache: "no-store" });
      if (!res.ok) return null;
      const data = (await res.json()) as RadioNow;
      if (!data?.playlist?.tracks?.length) return null;

      const t1 = Date.now();
      const midpointEpochSec = (t0 + t1) / 2000;
      serverOffsetRef.current = data.serverEpochSec - midpointEpochSec;
      lastSyncEpochRef.current = t1;

      const prevPlaylist = playlistRef.current;
      const playingId = prevPlaylist?.tracks[activeIndexRef.current % prevPlaylist.tracks.length]?.id ?? null;

      playlistRef.current = data.playlist;
      setPlaylist(data.playlist);

      if (!isUnmutedRef.current) {
        activeIndexRef.current = data.trackIndex;
        setActiveIndex(data.trackIndex);
        const currentTrack = data.playlist.tracks[data.trackIndex];
        const nextTrack = data.playlist.tracks[data.nextTrackIndex];
        preloadTrackFrames(currentTrack);
        preloadTrackFrames(nextTrack);
        prewireMutedTrack(currentTrack);
        if (nextTrack) void ensureAudioBlob(nextTrack.audioUrl);
      } else if (playingId) {
        // Keep the active track label locked to the song actually playing even if playlist order updates.
        const matchedIdx = data.playlist.tracks.findIndex((t) => t.id === playingId);
        if (matchedIdx >= 0 && matchedIdx !== activeIndexRef.current) {
          activeIndexRef.current = matchedIdx;
          setActiveIndex(matchedIdx);
        }
        const activeIdx = activeIndexRef.current % data.playlist.tracks.length;
        const nextTrack = data.playlist.tracks[(activeIdx + 1) % data.playlist.tracks.length];
        preloadTrackFrames(data.playlist.tracks[activeIdx]);
        preloadTrackFrames(nextTrack);
        if (nextTrack) void ensureAudioBlob(nextTrack.audioUrl);
      }

      return data;
    } catch {
      return null;
    } finally {
      fetchInFlightRef.current = false;
    }
  }, [ensureAudioBlob, preloadTrackFrames, prewireMutedTrack]);

  const stopSecondary = useCallback(() => {
    const secondarySlot = primarySlotRef.current === "a" ? "b" : "a";
    const secondary = secondarySlot === "a" ? audioARef.current : audioBRef.current;
    if (secondary) {
      secondary.pause();
      secondary.muted = true;
    }
    setSlotVolume(secondarySlot, 0, 0.01);
    crossfadeActiveRef.current = false;
    crossfadeTrackIndexRef.current = null;
  }, [setSlotVolume]);

  const handlePlaybackFailure = useCallback((seq: number, err: unknown) => {
    if (seq !== toggleSeqRef.current) return;
    if (isAbortError(err)) return;
    clearPendingSeek();
    isUnmutedRef.current = false;
    setIsUnmuted(false);
    setStatusError("Tap again to listen");
    setMasterGain(0, true);
    const a = audioARef.current;
    const b = audioBRef.current;
    if (a) {
      a.muted = true;
      a.pause();
    }
    if (b) {
      b.muted = true;
      b.pause();
    }
    crossfadeActiveRef.current = false;
    crossfadeTrackIndexRef.current = null;
  }, [clearPendingSeek, setMasterGain]);

  const muteRadio = useCallback(() => {
    toggleSeqRef.current += 1;
    clearPendingSeek();
    isUnmutedRef.current = false;
    setIsUnmuted(false);
    setStatusError(null);
    setMasterGain(0, true);
    const a = audioARef.current;
    const b = audioBRef.current;
    if (a) {
      a.muted = true;
      a.pause();
    }
    if (b) {
      b.muted = true;
      b.pause();
    }
    crossfadeActiveRef.current = false;
    crossfadeTrackIndexRef.current = null;
    barLevelsRef.current.fill(0.16);
  }, [clearPendingSeek, setMasterGain]);

  const seekWhenReadyAndPlay = useCallback((
    el: HTMLAudioElement,
    track: RadioTrack,
    playlistSnapshot: RadioPlaylist,
    targetTrackIndex: number,
    seq: number,
    revealMasterGain: boolean,
  ) => {
    clearPendingSeek();
    const applySeek = () => {
      if (seq !== toggleSeqRef.current || !isUnmutedRef.current) return;
      const freshNowSec = Date.now() / 1000 + serverOffsetRef.current;
      const freshLive = computeRadioNow(playlistSnapshot, freshNowSec);
      const maxDur = Number.isFinite(el.duration) && el.duration > 1 ? el.duration : track.durationSec;
      const targetPos = freshLive.trackIndex === targetTrackIndex
        ? Math.max(0, Math.min(freshLive.positionSec, Math.max(0, maxDur - 0.5)))
        : 0;
      if (Math.abs(el.currentTime - targetPos) > 0.25) {
        try {
          el.currentTime = targetPos;
        } catch {
          // Proceed from current offset if seeking is temporarily disallowed.
        }
      }
      if (revealMasterGain) {
        setMasterGain(1, false);
      }
    };

    if (el.readyState >= 1) {
      applySeek();
      return;
    }

    const onReady = () => {
      clearPendingSeek();
      applySeek();
    };
    const timer = window.setTimeout(onReady, 2500);
    el.addEventListener("loadedmetadata", onReady, { once: true });
    el.addEventListener("error", onReady, { once: true });
    pendingSeekCleanupRef.current = () => {
      window.clearTimeout(timer);
      el.removeEventListener("loadedmetadata", onReady);
      el.removeEventListener("error", onReady);
    };
  }, [clearPendingSeek, setMasterGain]);

  const unmuteRadio = useCallback(() => {
    const seq = toggleSeqRef.current + 1;
    toggleSeqRef.current = seq;
    clearPendingSeek();

    const currentPlaylist = playlistRef.current;
    if (!currentPlaylist || currentPlaylist.tracks.length === 0) {
      isUnmutedRef.current = false;
      setIsUnmuted(false);
      setStatusError("Station warming up");
      void syncWithServer();
      return;
    }

    // 1. Update intent & unlock WebAudio synchronously inside the tap gesture (never await first!).
    isUnmutedRef.current = true;
    setIsUnmuted(true);
    setStatusError(null);

    const graph = ensureAudioGraph();
    if (graph && graph.ctx.state !== "running") {
      void graph.ctx.resume().catch(() => {});
    }

    const nowSec = Date.now() / 1000 + serverOffsetRef.current;
    const live = computeRadioNow(currentPlaylist, nowSec);
    const currentTrack = currentPlaylist.tracks[live.trackIndex];
    const nextTrack = currentPlaylist.tracks[live.nextTrackIndex];
    preloadTrackFrames(currentTrack);
    preloadTrackFrames(nextTrack);
    activeIndexRef.current = live.trackIndex;
    setActiveIndex(live.trackIndex);

    const primarySlot = primarySlotRef.current;
    stopSecondary();
    setSlotVolume(primarySlot, 1, 0.01);

    const cachedBlob = audioBlobCacheRef.current.get(currentTrack.audioUrl) ?? null;
    const primary = ensureAudioSrc(primarySlot, currentTrack.audioUrl, { allowReloadIfPaused: true });
    if (!primary) {
      handlePlaybackFailure(seq, new Error("Missing audio element"));
      return;
    }

    primary.muted = false;

    if (cachedBlob || audioSrcRef.current[primarySlot].startsWith("blob:")) {
      // Fast path: blob is local in memory, so seek + unmute + play fire cleanly with zero 0:00 flash.
      if (primary.readyState >= 1) {
        seekWhenReadyAndPlay(primary, currentTrack, currentPlaylist, live.trackIndex, seq, false);
        setMasterGain(1, false);
      } else {
        setMasterGain(0, true);
        seekWhenReadyAndPlay(primary, currentTrack, currentPlaylist, live.trackIndex, seq, true);
      }

      const playPromise = primary.play();
      if (playPromise) {
        playPromise.catch((err) => handlePlaybackFailure(seq, err));
      }
    } else {
      // Cold-tap fallback: unlock <audio> synchronously right inside the gesture, then upgrade to blob.
      setMasterGain(0, true);
      const unlockPromise = primary.play();
      if (unlockPromise) {
        unlockPromise.catch((err) => {
          if (seq === toggleSeqRef.current && !isAbortError(err)) {
            handlePlaybackFailure(seq, err);
          }
        });
      }

      void ensureAudioBlob(currentTrack.audioUrl).then((blobUrl) => {
        if (seq !== toggleSeqRef.current || !isUnmutedRef.current) return;
        const freshNowSec = Date.now() / 1000 + serverOffsetRef.current;
        const freshLive = computeRadioNow(currentPlaylist, freshNowSec);
        if (blobUrl && freshLive.trackIndex === live.trackIndex && !audioSrcRef.current[primarySlot].startsWith("blob:")) {
          audioTrackUrlRef.current[primarySlot] = currentTrack.audioUrl;
          audioSrcRef.current[primarySlot] = blobUrl;
          primary.src = blobUrl;
          primary.load();
          primary.muted = false;
          seekWhenReadyAndPlay(primary, currentTrack, currentPlaylist, live.trackIndex, seq, true);
          const p = primary.play();
          if (p) p.catch((err) => handlePlaybackFailure(seq, err));
        } else {
          // Blob fetch failed: reveal the direct stream so the user still hears live audio.
          setMasterGain(1, false);
        }
      });
    }

    // Refresh playlist & server clock silently in the background AFTER play has started.
    void syncWithServer();
    if (nextTrack) void ensureAudioBlob(nextTrack.audioUrl);
  }, [
    clearPendingSeek,
    ensureAudioBlob,
    ensureAudioGraph,
    ensureAudioSrc,
    handlePlaybackFailure,
    preloadTrackFrames,
    seekWhenReadyAndPlay,
    setMasterGain,
    setSlotVolume,
    stopSecondary,
    syncWithServer,
  ]);

  const handleToggle = useCallback(() => {
    if (isUnmutedRef.current) {
      muteRadio();
    } else {
      unmuteRadio();
    }
  }, [muteRadio, unmuteRadio]);

  // Runs outside requestAnimationFrame too (timeupdate, ended, setInterval, visibilitychange)
  // so unmuted radio keeps preloading, crossfading, and advancing seamlessly in background tabs.
  const advancePlaybackFromAudio = useCallback((forceEnded = false): DrawState | null => {
    const pl = playlistRef.current;
    if (!pl || pl.tracks.length === 0 || !isUnmutedRef.current) return null;

    const primarySlot = primarySlotRef.current;
    const nextSlot = primarySlot === "a" ? "b" : "a";
    const primary = primarySlot === "a" ? audioARef.current : audioBRef.current;
    const secondary = nextSlot === "a" ? audioARef.current : audioBRef.current;
    const idx = activeIndexRef.current % pl.tracks.length;
    const track = pl.tracks[idx];
    const nextIdx = (idx + 1) % pl.tracks.length;
    const nextTrack = pl.tracks[nextIdx];
    const pos = primary ? primary.currentTime : 0;
    const dur = primary && Number.isFinite(primary.duration) && primary.duration > 1
      ? primary.duration
      : track.durationSec;
    const effectiveFade = getEffectiveCrossfade(track, nextTrack, pl.tracks.length, pl.crossfadeSec);
    const stepSec = getTrackStepSec(track, pl.tracks.length, effectiveFade);
    const primaryEnded = Boolean(forceEnded || primary?.ended);

    // Preload next track ahead of crossfade.
    if (dur - pos <= effectiveFade + 16) {
      preloadTrackFrames(nextTrack);
      void ensureAudioBlob(nextTrack.audioUrl);
      if (!crossfadeActiveRef.current) {
        ensureAudioSrc(nextSlot, nextTrack.audioUrl, { preferBlobOnly: true });
      }
    }

    // Start overlapping crossfade when approaching the end of this track.
    if (pl.tracks.length > 1 && effectiveFade > 0 && pos >= stepSec && !primaryEnded && !crossfadeActiveRef.current) {
      const nextEl = ensureAudioSrc(nextSlot, nextTrack.audioUrl, { allowReloadIfPaused: true });
      if (nextEl) {
        crossfadeActiveRef.current = true;
        crossfadeTrackIndexRef.current = nextIdx;
        try {
          nextEl.currentTime = 0;
        } catch {
          // Starts at 0 on load.
        }
        nextEl.muted = false;
        setSlotVolume(nextSlot, 0, 0.01);
        void nextEl.play().catch(() => {});
      }
    }

    // Drive dual-<audio> GainNode crossfade ramp and canvas blend.
    if (crossfadeActiveRef.current && secondary && effectiveFade > 0 && crossfadeTrackIndexRef.current !== null) {
      const fadeProgress = primaryEnded
        ? 1
        : Math.max(0, Math.min(1, (pos - stepSec) / effectiveFade));
      const eased = fadeProgress * fadeProgress * (3 - 2 * fadeProgress);
      setSlotVolume(primarySlot, 1 - eased, 0.025);
      setSlotVolume(nextSlot, eased, 0.025);

      if (fadeProgress >= 0.995 || primaryEnded) {
        if (primary) {
          primary.pause();
          primary.muted = true;
        }
        setSlotVolume(primarySlot, 0, 0.01);
        primarySlotRef.current = nextSlot;
        const promotedIdx = crossfadeTrackIndexRef.current;
        crossfadeActiveRef.current = false;
        crossfadeTrackIndexRef.current = null;
        activeIndexRef.current = promotedIdx;
        setActiveIndex(promotedIdx);
        secondary.muted = false;
        setSlotVolume(nextSlot, 1, 0.02);
        if (secondary.paused) {
          if (secondary.ended) {
            try {
              secondary.currentTime = 0;
            } catch {
              // ignore
            }
          }
          void secondary.play().catch(() => {});
        }
        void syncWithServer();
        return {
          trackIndex: promotedIdx,
          positionSec: secondary.currentTime ?? 0,
          crossfadeNextIndex: null,
          crossfadeAlpha: 0,
        };
      }

      return {
        trackIndex: idx,
        positionSec: pos,
        crossfadeNextIndex: crossfadeTrackIndexRef.current,
        crossfadeAlpha: eased,
      };
    }

    // Single-track loop fallback or end-of-track safety net (including background tabs).
    if (primary && primaryEnded) {
      if (pl.tracks.length > 1) {
        const nextEl = ensureAudioSrc(nextSlot, nextTrack.audioUrl, { allowReloadIfPaused: true });
        if (nextEl) {
          primary.pause();
          primary.muted = true;
          try {
            nextEl.currentTime = 0;
          } catch {
            // ignore
          }
          nextEl.muted = false;
          setSlotVolume(primarySlot, 0, 0.01);
          setSlotVolume(nextSlot, 1, 0.01);
          primarySlotRef.current = nextSlot;
          activeIndexRef.current = nextIdx;
          setActiveIndex(nextIdx);
          void nextEl.play().catch(() => {});
          void syncWithServer();
          return {
            trackIndex: nextIdx,
            positionSec: nextEl.currentTime ?? 0,
            crossfadeNextIndex: null,
            crossfadeAlpha: 0,
          };
        }
      } else {
        try {
          primary.currentTime = 0;
        } catch {
          // ignore
        }
        primary.muted = false;
        void primary.play().catch(() => {});
      }
      void syncWithServer();
    }

    return {
      trackIndex: idx,
      positionSec: pos,
      crossfadeNextIndex: null,
      crossfadeAlpha: 0,
    };
  }, [ensureAudioBlob, ensureAudioSrc, preloadTrackFrames, setSlotVolume, syncWithServer]);

  useEffect(() => {
    const a = audioARef.current;
    const b = audioBRef.current;
    const onTimeA = () => {
      if (primarySlotRef.current === "a") advancePlaybackFromAudio(false);
    };
    const onTimeB = () => {
      if (primarySlotRef.current === "b") advancePlaybackFromAudio(false);
    };
    const onEndA = () => {
      if (primarySlotRef.current === "a") advancePlaybackFromAudio(true);
    };
    const onEndB = () => {
      if (primarySlotRef.current === "b") advancePlaybackFromAudio(true);
    };
    a?.addEventListener("timeupdate", onTimeA);
    b?.addEventListener("timeupdate", onTimeB);
    a?.addEventListener("ended", onEndA);
    b?.addEventListener("ended", onEndB);

    const bgTimer = window.setInterval(() => {
      if (isUnmutedRef.current) {
        advancePlaybackFromAudio(false);
      }
    }, 1000);

    return () => {
      a?.removeEventListener("timeupdate", onTimeA);
      b?.removeEventListener("timeupdate", onTimeB);
      a?.removeEventListener("ended", onEndA);
      b?.removeEventListener("ended", onEndB);
      window.clearInterval(bgTimer);
    };
  }, [advancePlaybackFromAudio]);

  useEffect(() => {
    if (audioARef.current) {
      audioARef.current.defaultMuted = true;
      audioARef.current.muted = true;
    }
    if (audioBRef.current) {
      audioBRef.current.defaultMuted = true;
      audioBRef.current.muted = true;
    }
    return () => {
      clearPendingSeek();
      const graph = audioGraphRef.current;
      if (graph) {
        void graph.ctx.close().catch(() => {});
        audioGraphRef.current = null;
      }
    };
  }, [clearPendingSeek]);

  useEffect(() => {
    if (typeof window === "undefined") return;
    const mq = window.matchMedia("(prefers-reduced-motion: reduce)");
    const update = () => {
      reducedMotionRef.current = mq.matches;
      setPrefersReducedMotion(mq.matches);
    };
    update();
    mq.addEventListener("change", update);
    return () => mq.removeEventListener("change", update);
  }, []);

  useEffect(() => {
    grainCanvasRef.current = createGrainCanvas();
    if (initialNow?.playlist) {
      const currentTrack = initialNow.playlist.tracks[initialNow.trackIndex];
      const nextTrack = initialNow.playlist.tracks[initialNow.nextTrackIndex];
      preloadTrackFrames(currentTrack);
      preloadTrackFrames(nextTrack);
      prewireMutedTrack(currentTrack);
      if (nextTrack) void ensureAudioBlob(nextTrack.audioUrl);
    }
    void syncWithServer();

    const onVisibility = () => {
      if (document.visibilityState !== "visible") return;
      // Always refresh playlist/clock silently; NEVER re-seek or restart an actively playing element.
      void syncWithServer();

      if (!isUnmutedRef.current) return;
      const graph = audioGraphRef.current;
      if (graph && graph.ctx.state !== "running") {
        void graph.ctx.resume().catch(() => {});
      }
      setMasterGain(1, false);
      const currentPrimarySlot = primarySlotRef.current;
      const currentPrimary = currentPrimarySlot === "a" ? audioARef.current : audioBRef.current;
      if (!currentPrimary) return;

      // Advance immediately if the active track finished (or is mid-crossfade) while backgrounded.
      if (currentPrimary.ended || crossfadeActiveRef.current) {
        advancePlaybackFromAudio(currentPrimary.ended);
      }

      const primarySlot = primarySlotRef.current;
      const primary = primarySlot === "a" ? audioARef.current : audioBRef.current;
      if (!primary) return;

      primary.muted = false;
      if (!crossfadeActiveRef.current) {
        setSlotVolume(primarySlot, 1, 0.015);
      }

      // Only intervene if the browser unexpectedly paused playback while backgrounded.
      if (primary.paused && !primary.ended) {
        const pl = playlistRef.current;
        if (pl && !crossfadeActiveRef.current && primary.readyState >= 1) {
          const live = computeRadioNow(pl, Date.now() / 1000 + serverOffsetRef.current);
          if (live.trackIndex === activeIndexRef.current) {
            const drift = Math.abs(primary.currentTime - live.positionSec);
            if (drift > 5) {
              const track = pl.tracks[live.trackIndex];
              const maxDur = Number.isFinite(primary.duration) && primary.duration > 1 ? primary.duration : track.durationSec;
              try {
                primary.currentTime = Math.max(0, Math.min(live.positionSec, Math.max(0, maxDur - 0.5)));
              } catch {
                // Keep playing from current spot.
              }
            }
          }
        }
        const seq = toggleSeqRef.current;
        const p = primary.play();
        if (p) {
          p.catch((err) => {
            if (seq === toggleSeqRef.current && !isAbortError(err)) {
              handlePlaybackFailure(seq, err);
            }
          });
        }
      }
    };
    document.addEventListener("visibilitychange", onVisibility);

    const poll = window.setInterval(() => {
      if (document.visibilityState === "visible" && !isUnmutedRef.current) {
        void syncWithServer();
      }
    }, 120_000);

    return () => {
      document.removeEventListener("visibilitychange", onVisibility);
      window.clearInterval(poll);
    };
  }, [
    advancePlaybackFromAudio,
    ensureAudioBlob,
    handlePlaybackFailure,
    initialNow,
    preloadTrackFrames,
    prewireMutedTrack,
    setMasterGain,
    setSlotVolume,
    syncWithServer,
  ]);

  useEffect(() => {
    const cache = audioBlobCacheRef.current;
    return () => {
      for (const blobUrl of cache.values()) {
        URL.revokeObjectURL(blobUrl);
      }
      cache.clear();
    };
  }, []);

  useEffect(() => {
    const canvas = canvasRef.current;
    if (!canvas) return;
    const ctx = canvas.getContext("2d");
    if (!ctx) return;

    let rafId = 0;
    let lastDrawTime = 0;
    let lastMutedPrewireTrackId = "";
    let lastAttrKey = "";

    const updateVisualizerBars = (dt: number): { rawBass: number; rawEnergy: number } => {
      const container = barsRef.current;
      const graph = audioGraphRef.current;
      const ad = adaptiveRef.current;
      if (!container || !graph || !isUnmutedRef.current || graph.ctx.state !== "running") {
        barLevelsRef.current.fill(BAR_FLOOR);
        ad.bassFloor = 0.1;
        ad.bassPeak = 0.55;
        ad.energyFloor = 0.1;
        ad.energyPeak = 0.55;
        if (container) {
          const bars = container.children;
          for (let i = 0; i < bars.length; i++) {
            (bars[i] as HTMLElement).style.transform = "scaleY(0.18)";
          }
        }
        return { rawBass: 0, rawEnergy: 0 };
      }

      const levels = computeBarLevels(graph);
      barLevelsRef.current = levels;
      const bars = container.children;
      for (let i = 0; i < bars.length && i < levels.length; i++) {
        (bars[i] as HTMLElement).style.transform = `scaleY(${levels[i].toFixed(3)})`;
      }

      // Normalize 0..1 across full bar range, then adapt against a slow rolling floor/peak
      // so both quiet indie tracks and loud mastered club tracks breathe dynamically.
      const bassBase = clamp01(((levels[0] + levels[1]) * 0.5 - BAR_FLOOR) / (1 - BAR_FLOOR));
      let weightedSum = 0;
      for (let i = 0; i < levels.length; i++) {
        weightedSum += levels[i] * (ENERGY_WEIGHTS[i] ?? 0);
      }
      const energyBase = clamp01((weightedSum - BAR_FLOOR) / (1 - BAR_FLOOR));

      const floorTau = 1 - Math.exp(-dt / 1.4);
      const peakDecay = 1 - Math.exp(-dt / 3.2);
      const peakRise = 1 - Math.exp(-dt / 0.12);

      const bFloorTarget = bassBase * 0.78;
      ad.bassFloor += (bFloorTarget - ad.bassFloor) * floorTau;
      ad.bassPeak = bassBase > ad.bassPeak
        ? ad.bassPeak + (bassBase - ad.bassPeak) * peakRise
        : ad.bassPeak + (Math.max(bassBase, ad.bassFloor + 0.16) - ad.bassPeak) * peakDecay;
      const dynBass = clamp01((bassBase - ad.bassFloor) / Math.max(0.14, ad.bassPeak - ad.bassFloor));
      const bassGate = clamp01(bassBase / 0.12);
      const rawBass = Math.pow(clamp01(0.24 * bassBase + 0.76 * dynBass) * bassGate, 1.15);

      const eFloorTarget = energyBase * 0.8;
      ad.energyFloor += (eFloorTarget - ad.energyFloor) * floorTau;
      ad.energyPeak = energyBase > ad.energyPeak
        ? ad.energyPeak + (energyBase - ad.energyPeak) * peakRise
        : ad.energyPeak + (Math.max(energyBase, ad.energyFloor + 0.16) - ad.energyPeak) * peakDecay;
      const dynEnergy = clamp01((energyBase - ad.energyFloor) / Math.max(0.14, ad.energyPeak - ad.energyFloor));
      const energyGate = clamp01(energyBase / 0.1);
      const rawEnergy = Math.pow(clamp01(0.26 * energyBase + 0.74 * dynEnergy) * energyGate, 1.15);

      return { rawBass, rawEnergy };
    };

    const getDrawState = (): DrawState | null => {
      const pl = playlistRef.current;
      if (!pl || pl.tracks.length === 0) return null;

      if (isUnmutedRef.current) {
        return advancePlaybackFromAudio(false);
      }

      // Muted live mode: advance frames & crossfades strictly from the shared server clock.
      const nowSec = Date.now() / 1000 + serverOffsetRef.current;
      const live = computeRadioNow(pl, nowSec);
      const track = pl.tracks[live.trackIndex];
      const nextTrack = pl.tracks[live.nextTrackIndex];
      preloadTrackFrames(track);
      preloadTrackFrames(nextTrack);

      if (activeIndexRef.current !== live.trackIndex) {
        activeIndexRef.current = live.trackIndex;
        setActiveIndex(live.trackIndex);
      }
      if (track && lastMutedPrewireTrackId !== track.id) {
        lastMutedPrewireTrackId = track.id;
        prewireMutedTrack(track);
        if (nextTrack) void ensureAudioBlob(nextTrack.audioUrl);
      }

      const effectiveFade = getEffectiveCrossfade(track, nextTrack, pl.tracks.length, pl.crossfadeSec);
      if (pl.tracks.length > 1 && effectiveFade > 0 && live.remainingSec <= effectiveFade) {
        const fadeProgress = Math.max(0, Math.min(1, 1 - live.remainingSec / effectiveFade));
        const eased = fadeProgress * fadeProgress * (3 - 2 * fadeProgress);
        return {
          trackIndex: live.trackIndex,
          positionSec: live.positionSec,
          crossfadeNextIndex: live.nextTrackIndex,
          crossfadeAlpha: eased,
        };
      }

      return {
        trackIndex: live.trackIndex,
        positionSec: live.positionSec,
        crossfadeNextIndex: null,
        crossfadeAlpha: 0,
      };
    };

    const drawTrackScene = (
      track: RadioTrack,
      posSec: number,
      w: number,
      h: number,
      overallAlpha: number,
      saltOffset: number,
      stepClock: number,
      bassEnv: number,
      energyEnv: number,
    ) => {
      const frames = track.frames;
      if (frames.length === 0) return;
      const cache = imageCacheRef.current;
      const sceneDur = Math.max(4.5, Math.min(7.5, track.durationSec / frames.length));
      const scenePos = (Math.max(0, posSec) / sceneDur) % frames.length;
      const sceneIdx = Math.floor(scenePos);
      const nextSceneIdx = (sceneIdx + 1) % frames.length;
      const localFrac = scenePos - sceneIdx;
      // Gentle ~0.38s smoothstep crossfade between consecutive stop-motion frames.
      const fadeWindow = Math.min(0.16, 0.38 / sceneDur);

      const reduced = reducedMotionRef.current;
      const jx = reduced ? 0 : seededNoise(stepClock, 1 + saltOffset) * 1.8;
      const jy = reduced ? 0 : seededNoise(stepClock, 2 + saltOffset) * 1.35;
      const rot = reduced ? 0 : seededNoise(stepClock, 3 + saltOffset) * 0.0056;
      const kenBurns = reduced ? 1.03 : 1.035 + 0.038 * localFrac;
      const beatPulse = !reduced && isUnmutedRef.current ? bassEnv * 0.032 + energyEnv * 0.006 : 0;

      const currentImg = cache.get(frames[sceneIdx]);
      const nextImg = cache.get(frames[nextSceneIdx]);

      if (currentImg) {
        drawCoverImage(ctx, currentImg, w, h, kenBurns + beatPulse, jx, jy, rot, overallAlpha);
      }

      if (frames.length > 1 && localFrac > 1 - fadeWindow && nextImg) {
        const blend = (localFrac - (1 - fadeWindow)) / fadeWindow;
        const smooth = blend * blend * (3 - 2 * blend);
        const jx2 = reduced ? 0 : seededNoise(stepClock + 7, 4 + saltOffset) * 1.5;
        const jy2 = reduced ? 0 : seededNoise(stepClock + 7, 5 + saltOffset) * 1.2;
        drawCoverImage(
          ctx,
          nextImg,
          w,
          h,
          1.03 + 0.008 * smooth + beatPulse * 0.85,
          jx2,
          jy2,
          -rot * 0.45,
          overallAlpha * smooth,
        );
      }
    };

    const renderFrame = (timestamp: number) => {
      rafId = window.requestAnimationFrame(renderFrame);
      const rawDtMs = lastDrawTime > 0 ? timestamp - lastDrawTime : 33;
      if (rawDtMs < 30) return;
      lastDrawTime = timestamp;
      const dt = Math.max(0.008, Math.min(0.1, rawDtMs / 1000));

      const { rawBass, rawEnergy } = updateVisualizerBars(dt);
      const reduced = reducedMotionRef.current;
      const liveReactive = !reduced && isUnmutedRef.current;
      const targetBass = liveReactive ? rawBass : 0;
      const targetEnergy = liveReactive ? rawEnergy : 0;

      if (reduced) {
        bassEnvRef.current = 0;
        energyEnvRef.current = 0;
      } else {
        const attackAlpha = 1 - Math.pow(1 - 0.26, dt / 0.033);
        const releaseAlpha = 1 - Math.pow(1 - 0.068, dt / 0.033);
        const bPrev = bassEnvRef.current;
        const ePrev = energyEnvRef.current;
        bassEnvRef.current = bPrev + (targetBass - bPrev) * (targetBass > bPrev ? attackAlpha : releaseAlpha);
        energyEnvRef.current = ePrev + (targetEnergy - ePrev) * (targetEnergy > ePrev ? attackAlpha : releaseAlpha);
        if (bassEnvRef.current < 0.001 && targetBass === 0) bassEnvRef.current = 0;
        if (energyEnvRef.current < 0.001 && targetEnergy === 0) energyEnvRef.current = 0;
      }

      const bassEnv = bassEnvRef.current;
      const energyEnv = energyEnvRef.current;

      // GPU-composited audio-reactive breathing on the feathered media layer & ambient halo ONLY.
      const mediaEl = mediaRef.current;
      if (mediaEl) {
        const mediaOpacity = reduced
          ? 0.86
          : liveReactive
            ? Math.min(1, 0.8 + energyEnv * 0.16 + bassEnv * 0.06)
            : 0.83 + energyEnv * 0.12;
        const mediaScale = reduced ? 1 : 1 + bassEnv * 0.022 + energyEnv * 0.008;
        mediaEl.style.opacity = mediaOpacity.toFixed(3);
        mediaEl.style.transform = `scale(${mediaScale.toFixed(4)})`;
      }
      const haloEl = haloRef.current;
      if (haloEl) {
        const haloOpacity = reduced ? 0.06 : 0.06 + bassEnv * 0.095 + energyEnv * 0.035;
        const haloScale = reduced ? 1 : 0.98 + bassEnv * 0.065;
        haloEl.style.opacity = haloOpacity.toFixed(3);
        haloEl.style.transform = `scale(${haloScale.toFixed(4)})`;
      }

      const reactiveMode = liveReactive ? "live" : "calm";
      const attrKey = `${reactiveMode}:${energyEnv.toFixed(3)}:${bassEnv.toFixed(3)}`;
      if (attrKey !== lastAttrKey) {
        lastAttrKey = attrKey;
        canvas.setAttribute("data-reactive", reactiveMode);
        canvas.setAttribute("data-energy", energyEnv.toFixed(3));
        canvas.setAttribute("data-bass", bassEnv.toFixed(3));
      }

      const state = getDrawState();
      const pl = playlistRef.current;
      if (!state || !pl) return;

      const dpr = Math.min(window.devicePixelRatio || 1, 2);
      const rect = canvas.getBoundingClientRect();
      if (rect.width < 10 || rect.height < 10) return;
      const targetW = Math.round(rect.width * dpr);
      const targetH = Math.round(rect.height * dpr);
      if (canvas.width !== targetW || canvas.height !== targetH) {
        canvas.width = targetW;
        canvas.height = targetH;
      }

      const w = canvas.width;
      const h = canvas.height;
      const track = pl.tracks[state.trackIndex];
      if (!track) return;

      if (progressRef.current) {
        const pct = Math.max(0, Math.min(100, (state.positionSec / Math.max(1, track.durationSec)) * 100));
        progressRef.current.style.width = `${pct.toFixed(2)}%`;
      }

      ctx.save();
      ctx.globalCompositeOperation = "source-over";
      ctx.fillStyle = "#f4ede1";
      ctx.fillRect(0, 0, w, h);

      ctx.filter = "saturate(0.94) contrast(0.97) brightness(1.03)";
      const nowSecWall = Date.now() / 1000;
      const stepClock = Math.floor(nowSecWall * 6);

      if (state.crossfadeNextIndex !== null && state.crossfadeAlpha > 0) {
        const nextTrack = pl.tracks[state.crossfadeNextIndex];
        drawTrackScene(track, state.positionSec, w, h, 1 - state.crossfadeAlpha * 0.65, 0, stepClock, bassEnv, energyEnv);
        if (nextTrack) {
          drawTrackScene(
            nextTrack,
            Math.max(0, state.crossfadeAlpha * pl.crossfadeSec),
            w,
            h,
            state.crossfadeAlpha,
            19,
            stepClock,
            bassEnv,
            energyEnv,
          );
        }
      } else {
        drawTrackScene(track, state.positionSec, w, h, 1, 0, stepClock, bassEnv, energyEnv);
      }

      ctx.filter = "none";

      ctx.globalCompositeOperation = "screen";
      ctx.fillStyle = "rgba(54, 42, 34, 0.16)";
      ctx.fillRect(0, 0, w, h);

      ctx.globalCompositeOperation = "soft-light";
      ctx.fillStyle = "rgba(255, 228, 217, 0.24)";
      ctx.fillRect(0, 0, w, h);
      const accentLift = liveReactive ? 0.18 + bassEnv * 0.12 : 0.18;
      ctx.fillStyle = hexToRgba(track.accent, accentLift);
      ctx.fillRect(0, 0, w, h);

      // Dreamy warm-ivory exposure veil: slightly faded when muted or quiet, lifting clear on swells.
      ctx.globalCompositeOperation = "source-over";
      const ivoryVeilAlpha = reduced ? 0.08 : liveReactive ? Math.max(0, 0.11 - energyEnv * 0.11) : 0.1;
      if (ivoryVeilAlpha > 0.004) {
        ctx.fillStyle = `rgba(255, 253, 248, ${ivoryVeilAlpha.toFixed(3)})`;
        ctx.fillRect(0, 0, w, h);
      }

      // Soft ivory edge bloom inside the mask so feathered edges melt cleanly into #fffdf8 + pattern.
      const rimGlow = ctx.createRadialGradient(w * 0.5, h * 0.5, w * 0.24, w * 0.5, h * 0.5, w * 0.62);
      rimGlow.addColorStop(0, "rgba(255, 253, 248, 0)");
      rimGlow.addColorStop(0.76, "rgba(255, 251, 242, 0.08)");
      rimGlow.addColorStop(1, "rgba(255, 253, 248, 0.34)");
      ctx.fillStyle = rimGlow;
      ctx.fillRect(0, 0, w, h);

      // Whisper-subtle organic wave arc & mist inside the feathered canvas when live.
      if (liveReactive) {
        drawBottomWaveContour(ctx, w, h, dpr, barLevelsRef.current, energyEnv, bassEnv, track.accent, nowSecWall);
      }

      const grain = grainCanvasRef.current;
      if (grain) {
        const pattern = ctx.createPattern(grain, "repeat");
        if (pattern) {
          ctx.globalAlpha = 0.18;
          ctx.fillStyle = pattern;
          ctx.fillRect(0, 0, w, h);
        }
      }

      ctx.restore();
      setCanvasReady((prev) => (prev ? prev : true));
    };

    rafId = window.requestAnimationFrame(renderFrame);
    return () => window.cancelAnimationFrame(rafId);
  }, [advancePlaybackFromAudio, ensureAudioBlob, preloadTrackFrames, prewireMutedTrack]);

  const currentTrack = playlist?.tracks[activeIndex % (playlist.tracks.length || 1)] ?? null;
  const posterUrl = currentTrack?.frames[0] ?? null;
  const accentColor = currentTrack?.accent ?? "#f7665d";
  const moodPrimary = currentTrack ? currentTrack.mood.split(" / ")[0] : "";
  const moodSecondary = currentTrack && currentTrack.mood.includes(" / ")
    ? currentTrack.mood.slice(moodPrimary.length)
    : "";

  return (
    <figure
      className={`hero-radio${isUnmuted ? " is-playing" : ""}${prefersReducedMotion ? " reduced-motion" : ""}`}
      style={{ "--radio-accent": accentColor } as React.CSSProperties}
      aria-label="Live radio animation from Jimmy-PC"
    >
      <button
        type="button"
        className="hero-radio-stage"
        onClick={handleToggle}
        aria-pressed={isUnmuted}
        aria-label={
          isUnmuted
            ? `Mute live radio animation${currentTrack ? `, playing ${currentTrack.title}, ${currentTrack.mood}` : ""}`
            : `Click animation to listen to live radio${currentTrack ? `, now playing ${currentTrack.title}, ${currentTrack.mood}` : ""}`
        }
      >
        <span ref={haloRef} className="hero-radio-halo" aria-hidden="true" />
        <span ref={mediaRef} className="hero-radio-media" aria-hidden="true">
          <span
            className="hero-radio-poster"
            style={posterUrl ? { backgroundImage: `url("${posterUrl}")` } : undefined}
          />
          <canvas
            ref={canvasRef}
            className={`hero-radio-canvas${canvasReady ? " is-ready" : ""}`}
            data-reactive="calm"
            data-energy="0.000"
            data-bass="0.000"
          />
          <span className="hero-radio-tint" />
        </span>
        <span className={`hero-radio-pill${isUnmuted ? " is-live" : ""}`} aria-hidden="true">
          {isUnmuted ? (
            <>
              <span ref={barsRef} className="hero-radio-bars">
                {Array.from({ length: BAR_COUNT }).map((_, i) => (
                  <i key={i} />
                ))}
              </span>
              <span className="hero-radio-pill-long">On air · Mute</span>
              <span className="hero-radio-pill-short">Mute</span>
            </>
          ) : (
            <>
              <svg viewBox="0 0 24 24" width="13" height="13" fill="none" stroke="currentColor" strokeWidth="2.1" strokeLinecap="round" strokeLinejoin="round">
                <path d="M11 5 6 9H2v6h4l5 4V5z" />
                <path d="M22 9l-6 6" />
                <path d="M16 9l6 6" />
              </svg>
              <span className="hero-radio-pill-long">{statusError ?? "Click animation to listen"}</span>
              <span className="hero-radio-pill-short">{statusError ? "Retry" : "Listen"}</span>
            </>
          )}
        </span>
        <span className="hero-radio-progress" aria-hidden="true">
          <span ref={progressRef} />
        </span>
      </button>
      <span className="hero-radio-badge">
        <span className="hero-radio-dot" aria-hidden="true" />
        <span className="hero-radio-badge-text">{RADIO_BADGE_TEXT}</span>
      </span>
      <figcaption className="hero-radio-meta">
        <span className="hero-radio-track">
          <strong>{currentTrack ? currentTrack.title : "Tuning in..."}</strong>
          {currentTrack ? (
            <span className="hero-radio-mood" aria-label={currentTrack.mood}>
              {moodPrimary}
              {moodSecondary ? <span className="hero-radio-mood-rest">{moodSecondary}</span> : null}
            </span>
          ) : null}
        </span>
      </figcaption>
      <audio ref={audioARef} preload="none" playsInline />
      <audio ref={audioBRef} preload="none" playsInline />
    </figure>
  );
}
