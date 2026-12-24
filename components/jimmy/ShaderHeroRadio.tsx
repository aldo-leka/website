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
import { RADIO_PLAYS_EVENT, SONG_PLAYS_EVENT } from "@/lib/listening";
import {
  NATURAL_PHOTO_FRAGMENT_SHADER,
  RADIO_SHADERS,
  SHADER_FRAGMENT_SOURCES,
  VERTEX_SHADER_SRC,
  type RadioShaderId,
} from "./radio-shaders";

export type ShaderRadioVariant =
  | "lab"
  | "deck"
  | "cinema"
  | "corkboard"
  | "dusk"
  | "bento"
  | "vinyl";

export interface ShaderRadioLabels {
  liveFrom?: string;
  listenLive?: string;
  listen?: string;
  mute?: string;
  retry?: string;
  tuningIn?: string;
}

interface ShaderHeroRadioProps {
  initialNow: RadioNow | null;
  variant?: ShaderRadioVariant;
  initialShader?: RadioShaderId;
  showShaderPicker?: boolean;
  paperColor?: string;
  dark?: boolean;
  naturalPhoto?: boolean;
  frameless?: boolean;
  labels?: ShaderRadioLabels;
}

interface DrawState {
  trackIndex: number;
  positionSec: number;
  durationSec: number;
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
  timeData: Uint8Array<ArrayBuffer>;
}

interface ShaderProgramInfo {
  program: WebGLProgram;
  uniforms: {
    tex0: WebGLUniformLocation | null;
    tex1: WebGLUniformLocation | null;
    blend: WebGLUniformLocation | null;
    res: WebGLUniformLocation | null;
    texSize0: WebGLUniformLocation | null;
    texSize1: WebGLUniformLocation | null;
    time: WebGLUniformLocation | null;
    bass: WebGLUniformLocation | null;
    mid: WebGLUniformLocation | null;
    high: WebGLUniformLocation | null;
    energy: WebGLUniformLocation | null;
    bands0: WebGLUniformLocation | null;
    bands1: WebGLUniformLocation | null;
    accent: WebGLUniformLocation | null;
    paper: WebGLUniformLocation | null;
    dark: WebGLUniformLocation | null;
    reduced: WebGLUniformLocation | null;
    unmuted: WebGLUniformLocation | null;
    idleZoom: WebGLUniformLocation | null;
  };
}

interface TexEntry {
  tex: WebGLTexture;
  w: number;
  h: number;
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
const BAR_FLOOR = 0.14;
const BAR_COUNT = VISUALIZER_BANDS.length;
const MAX_BLOB_CACHE = 6;
const MAX_TEX_CACHE = 24;

function clamp01(v: number): number {
  return Math.max(0, Math.min(1, v));
}

function hexToRgb01(hex: string): [number, number, number] {
  const clean = hex.replace("#", "");
  if (clean.length !== 6) return [0.968, 0.4, 0.365];
  const r = Number.parseInt(clean.slice(0, 2), 16);
  const g = Number.parseInt(clean.slice(2, 4), 16);
  const b = Number.parseInt(clean.slice(4, 6), 16);
  if ([r, g, b].some((n) => Number.isNaN(n))) return [0.968, 0.4, 0.365];
  return [r / 255, g / 255, b / 255];
}

function formatClock(sec: number): string {
  const safe = Math.max(0, Math.floor(Number.isFinite(sec) ? sec : 0));
  const m = Math.floor(safe / 60);
  const s = safe % 60;
  return `${String(m).padStart(2, "0")}:${String(s).padStart(2, "0")}`;
}

function safeSetVolume(el: HTMLAudioElement | null, vol: number) {
  if (!el) return;
  const clamped = Math.max(0, Math.min(1, vol));
  try {
    el.volume = clamped;
  } catch {
    // iOS Safari keeps HTMLAudioElement.volume read-only; GainNode handles fading.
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
    const tilted = Math.min(1, raw * (0.94 + i * 0.07));
    levels[i] = Math.max(BAR_FLOOR, Math.min(1, Math.pow(tilted, 0.96)));
  }

  return levels;
}

function compileShader(gl: WebGLRenderingContext, type: number, src: string): WebGLShader | null {
  const sh = gl.createShader(type);
  if (!sh) return null;
  gl.shaderSource(sh, src);
  gl.compileShader(sh);
  if (!gl.getShaderParameter(sh, gl.COMPILE_STATUS)) {
    gl.deleteShader(sh);
    return null;
  }
  return sh;
}

function createProgram(
  gl: WebGLRenderingContext,
  shaderKey: RadioShaderId | "__natural__",
): ShaderProgramInfo | null {
  const vs = compileShader(gl, gl.VERTEX_SHADER, VERTEX_SHADER_SRC);
  const fsSrc =
    shaderKey === "__natural__"
      ? NATURAL_PHOTO_FRAGMENT_SHADER
      : SHADER_FRAGMENT_SOURCES[shaderKey];
  const fs = compileShader(gl, gl.FRAGMENT_SHADER, fsSrc);
  if (!vs || !fs) {
    if (vs) gl.deleteShader(vs);
    if (fs) gl.deleteShader(fs);
    return null;
  }
  const program = gl.createProgram();
  if (!program) {
    gl.deleteShader(vs);
    gl.deleteShader(fs);
    return null;
  }
  gl.attachShader(program, vs);
  gl.attachShader(program, fs);
  gl.bindAttribLocation(program, 0, "a_pos");
  gl.linkProgram(program);
  gl.deleteShader(vs);
  gl.deleteShader(fs);
  if (!gl.getProgramParameter(program, gl.LINK_STATUS)) {
    gl.deleteProgram(program);
    return null;
  }
  return {
    program,
    uniforms: {
      tex0: gl.getUniformLocation(program, "u_tex0"),
      tex1: gl.getUniformLocation(program, "u_tex1"),
      blend: gl.getUniformLocation(program, "u_blend"),
      res: gl.getUniformLocation(program, "u_res"),
      texSize0: gl.getUniformLocation(program, "u_texSize0"),
      texSize1: gl.getUniformLocation(program, "u_texSize1"),
      time: gl.getUniformLocation(program, "u_time"),
      bass: gl.getUniformLocation(program, "u_bass"),
      mid: gl.getUniformLocation(program, "u_mid"),
      high: gl.getUniformLocation(program, "u_high"),
      energy: gl.getUniformLocation(program, "u_energy"),
      bands0: gl.getUniformLocation(program, "u_bands0"),
      bands1: gl.getUniformLocation(program, "u_bands1"),
      accent: gl.getUniformLocation(program, "u_accent"),
      paper: gl.getUniformLocation(program, "u_paper"),
      dark: gl.getUniformLocation(program, "u_dark"),
      reduced: gl.getUniformLocation(program, "u_reduced"),
      unmuted: gl.getUniformLocation(program, "u_unmuted"),
      idleZoom: gl.getUniformLocation(program, "u_idleZoom"),
    },
  };
}

function drawCover2d(
  ctx: CanvasRenderingContext2D,
  img: HTMLImageElement,
  w: number,
  h: number,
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
  ctx.globalAlpha = clamp01(alpha);
  ctx.drawImage(img, (w - drawW) * 0.5, (h - drawH) * 0.5, drawW, drawH);
  ctx.restore();
}

function applyInkMask2d(ctx: CanvasRenderingContext2D, w: number, h: number) {
  ctx.save();
  ctx.globalCompositeOperation = "destination-in";

  // Horizontal edge feather (pure transparent outer edges, ~82% solid center).
  const gx = ctx.createLinearGradient(0, 0, w, 0);
  gx.addColorStop(0, "rgba(0,0,0,0)");
  gx.addColorStop(0.08, "rgba(0,0,0,0.86)");
  gx.addColorStop(0.14, "rgba(0,0,0,1)");
  gx.addColorStop(0.86, "rgba(0,0,0,1)");
  gx.addColorStop(0.92, "rgba(0,0,0,0.86)");
  gx.addColorStop(1, "rgba(0,0,0,0)");
  ctx.fillStyle = gx;
  ctx.fillRect(0, 0, w, h);

  // Vertical edge feather.
  const gy = ctx.createLinearGradient(0, 0, 0, h);
  gy.addColorStop(0, "rgba(0,0,0,0)");
  gy.addColorStop(0.10, "rgba(0,0,0,0.86)");
  gy.addColorStop(0.17, "rgba(0,0,0,1)");
  gy.addColorStop(0.83, "rgba(0,0,0,1)");
  gy.addColorStop(0.90, "rgba(0,0,0,0.86)");
  gy.addColorStop(1, "rgba(0,0,0,0)");
  ctx.fillStyle = gy;
  ctx.fillRect(0, 0, w, h);

  // Gentle corner rounding fade (zero white fill).
  ctx.translate(w * 0.5, h * 0.5);
  ctx.scale(w * 0.5, h * 0.5);
  const gr = ctx.createRadialGradient(0, 0, 0.72, 0, 0, 1.32);
  gr.addColorStop(0, "rgba(0,0,0,1)");
  gr.addColorStop(0.68, "rgba(0,0,0,0.88)");
  gr.addColorStop(1, "rgba(0,0,0,0)");
  ctx.fillStyle = gr;
  ctx.fillRect(-1.2, -1.2, 2.4, 2.4);
  ctx.restore();
}

export function ShaderHeroRadio({
  initialNow,
  variant = "lab",
  initialShader = "ink-bleed",
  showShaderPicker = false,
  paperColor = "#fffdf8",
  dark = false,
  naturalPhoto = false,
  frameless = false,
  labels,
}: ShaderHeroRadioProps) {
  const liveFromLabel = labels?.liveFrom ?? "live from jimmy-pc";
  const listenLiveLabel = labels?.listenLive ?? "Listen live";
  const listenLabel = labels?.listen ?? "Listen";
  const muteLabel = labels?.mute ?? "Mute";
  const retryLabel = labels?.retry ?? "Retry";
  const tuningInLabel = labels?.tuningIn ?? "Tuning in...";
  const [playlist, setPlaylist] = useState<RadioPlaylist | null>(initialNow?.playlist ?? null);
  const [activeIndex, setActiveIndex] = useState<number>(initialNow?.trackIndex ?? 0);
  const [isUnmuted, setIsUnmuted] = useState(false);
  const [canvasReady, setCanvasReady] = useState(false);
  const [rendererMode, setRendererMode] = useState<"webgl" | "canvas2d">("webgl");
  const [shaderId, setShaderId] = useState<RadioShaderId>(initialShader);
  const [statusError, setStatusError] = useState<string | null>(null);
  const [prefersReducedMotion, setPrefersReducedMotion] = useState(false);
  const [clockText, setClockText] = useState<string>(() => {
    const t = initialNow?.playlist.tracks[initialNow.trackIndex];
    if (!t || !initialNow) return "00:00 / 00:00";
    return `${formatClock(initialNow.positionSec)} / ${formatClock(t.durationSec)}`;
  });

  const canvasRef = useRef<HTMLCanvasElement | null>(null);
  const auxCanvasRef = useRef<HTMLCanvasElement | null>(null);
  const haloRef = useRef<HTMLSpanElement | null>(null);
  const progressRef = useRef<HTMLSpanElement | null>(null);
  const barsRef = useRef<HTMLSpanElement | null>(null);
  const ledBarsRef = useRef<HTMLDivElement | null>(null);
  const reelLeftRef = useRef<HTMLSpanElement | null>(null);
  const reelRightRef = useRef<HTMLSpanElement | null>(null);
  const vinylDiscRef = useRef<HTMLSpanElement | null>(null);
  const audioARef = useRef<HTMLAudioElement | null>(null);
  const audioBRef = useRef<HTMLAudioElement | null>(null);
  const audioGraphRef = useRef<AudioGraph | null>(null);
  const primarySlotRef = useRef<"a" | "b">("a");

  const shaderRef = useRef<RadioShaderId>(initialShader);
  shaderRef.current = shaderId;
  const naturalPhotoRef = useRef<boolean>(naturalPhoto);
  naturalPhotoRef.current = naturalPhoto;
  const paperRgbRef = useRef<[number, number, number]>(hexToRgb01(paperColor));
  paperRgbRef.current = hexToRgb01(paperColor);
  const darkFlagRef = useRef<number>(dark ? 1 : 0);
  darkFlagRef.current = dark ? 1 : 0;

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
  const audioTrackUrlRef = useRef<{ a: string; b: string }>({ a: "", b: "" });
  const audioSrcRef = useRef<{ a: string; b: string }>({ a: "", b: "" });
  const barLevelsRef = useRef<number[]>(new Array<number>(BAR_COUNT).fill(BAR_FLOOR));
  const shaderBandsRef = useRef<number[]>(new Array<number>(BAR_COUNT).fill(0));
  const pendingSeekCleanupRef = useRef<(() => void) | null>(null);
  const bassEnvRef = useRef(0);
  const midEnvRef = useRef(0);
  const highEnvRef = useRef(0);
  const energyEnvRef = useRef(0);
  const adaptiveRef = useRef({
    bassFloor: 0.1,
    bassPeak: 0.55,
    midFloor: 0.08,
    midPeak: 0.5,
    highFloor: 0.06,
    highPeak: 0.45,
    energyFloor: 0.1,
    energyPeak: 0.55,
  });
  const spinAngleRef = useRef(0);
  const lastClockUpdateRef = useRef(0);

  const imageCacheRef = useRef<Map<string, HTMLImageElement>>(new Map());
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
        timeData: new Uint8Array(new ArrayBuffer(analyser.fftSize)),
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
      serverOffsetRef.current = data.serverEpochSec - (t0 + t1) / 2000;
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
    if (seq !== toggleSeqRef.current || isAbortError(err)) return;
    clearPendingSeek();
    isUnmutedRef.current = false;
    setIsUnmuted(false);
    setStatusError("Tap again to listen");
    setMasterGain(0, true);
    for (const el of [audioARef.current, audioBRef.current]) {
      if (el) {
        el.muted = true;
        el.pause();
      }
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
    for (const el of [audioARef.current, audioBRef.current]) {
      if (el) {
        el.muted = true;
        el.pause();
      }
    }
    crossfadeActiveRef.current = false;
    crossfadeTrackIndexRef.current = null;
    barLevelsRef.current.fill(BAR_FLOOR);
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
      const freshLive = computeRadioNow(playlistSnapshot, Date.now() / 1000 + serverOffsetRef.current);
      const maxDur = Number.isFinite(el.duration) && el.duration > 1 ? el.duration : track.durationSec;
      const targetPos = freshLive.trackIndex === targetTrackIndex
        ? Math.max(0, Math.min(freshLive.positionSec, Math.max(0, maxDur - 0.5)))
        : 0;
      if (Math.abs(el.currentTime - targetPos) > 0.25) {
        try {
          el.currentTime = targetPos;
        } catch {
          // ignore
        }
      }
      if (revealMasterGain) setMasterGain(1, false);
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

    isUnmutedRef.current = true;
    setIsUnmuted(true);
    setStatusError(null);
    window.dispatchEvent(new Event(RADIO_PLAYS_EVENT));

    const graph = ensureAudioGraph();
    if (graph && graph.ctx.state !== "running") {
      void graph.ctx.resume().catch(() => {});
    }

    const live = computeRadioNow(currentPlaylist, Date.now() / 1000 + serverOffsetRef.current);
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
      if (primary.readyState >= 1) {
        seekWhenReadyAndPlay(primary, currentTrack, currentPlaylist, live.trackIndex, seq, false);
        setMasterGain(1, false);
      } else {
        setMasterGain(0, true);
        seekWhenReadyAndPlay(primary, currentTrack, currentPlaylist, live.trackIndex, seq, true);
      }
      const p = primary.play();
      if (p) p.catch((err) => handlePlaybackFailure(seq, err));
    } else {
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
        const freshLive = computeRadioNow(currentPlaylist, Date.now() / 1000 + serverOffsetRef.current);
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
          setMasterGain(1, false);
        }
      });
    }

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
    if (isUnmutedRef.current) muteRadio();
    else unmuteRadio();
  }, [muteRadio, unmuteRadio]);

  // A song started in the "in my headphones" card: never two at once.
  useEffect(() => {
    const onSongPlays = () => {
      if (isUnmutedRef.current) muteRadio();
    };
    window.addEventListener(SONG_PLAYS_EVENT, onSongPlays);
    return () => window.removeEventListener(SONG_PLAYS_EVENT, onSongPlays);
  }, [muteRadio]);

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

    if (dur - pos <= effectiveFade + 16) {
      preloadTrackFrames(nextTrack);
      void ensureAudioBlob(nextTrack.audioUrl);
      if (!crossfadeActiveRef.current) {
        ensureAudioSrc(nextSlot, nextTrack.audioUrl, { preferBlobOnly: true });
      }
    }

    if (pl.tracks.length > 1 && effectiveFade > 0 && pos >= stepSec && !primaryEnded && !crossfadeActiveRef.current) {
      const nextEl = ensureAudioSrc(nextSlot, nextTrack.audioUrl, { allowReloadIfPaused: true });
      if (nextEl) {
        crossfadeActiveRef.current = true;
        crossfadeTrackIndexRef.current = nextIdx;
        try {
          nextEl.currentTime = 0;
        } catch {
          // ignore
        }
        nextEl.muted = false;
        setSlotVolume(nextSlot, 0, 0.01);
        void nextEl.play().catch(() => {});
      }
    }

    if (crossfadeActiveRef.current && secondary && effectiveFade > 0 && crossfadeTrackIndexRef.current !== null) {
      const fadeProgress = primaryEnded ? 1 : Math.max(0, Math.min(1, (pos - stepSec) / effectiveFade));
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
        const promotedTrack = pl.tracks[promotedIdx];
        const promotedDur = Number.isFinite(secondary.duration) && secondary.duration > 1
          ? secondary.duration
          : promotedTrack.durationSec;
        return {
          trackIndex: promotedIdx,
          positionSec: secondary.currentTime ?? 0,
          durationSec: promotedDur,
          crossfadeNextIndex: null,
          crossfadeAlpha: 0,
        };
      }

      return {
        trackIndex: idx,
        positionSec: pos,
        durationSec: dur,
        crossfadeNextIndex: crossfadeTrackIndexRef.current,
        crossfadeAlpha: eased,
      };
    }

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
            durationSec: nextTrack.durationSec,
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
      durationSec: dur,
      crossfadeNextIndex: null,
      crossfadeAlpha: 0,
    };
  }, [ensureAudioBlob, ensureAudioSrc, preloadTrackFrames, setSlotVolume, syncWithServer]);

  useEffect(() => {
    const a = audioARef.current;
    const b = audioBRef.current;
    if (a) {
      a.defaultMuted = true;
      a.muted = true;
    }
    if (b) {
      b.defaultMuted = true;
      b.muted = true;
    }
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
      if (isUnmutedRef.current) advancePlaybackFromAudio(false);
    }, 1000);

    return () => {
      clearPendingSeek();
      a?.removeEventListener("timeupdate", onTimeA);
      b?.removeEventListener("timeupdate", onTimeB);
      a?.removeEventListener("ended", onEndA);
      b?.removeEventListener("ended", onEndB);
      window.clearInterval(bgTimer);
      const graph = audioGraphRef.current;
      if (graph) {
        void graph.ctx.close().catch(() => {});
        audioGraphRef.current = null;
      }
    };
  }, [advancePlaybackFromAudio, clearPendingSeek]);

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
      void syncWithServer();
      if (!isUnmutedRef.current) return;
      const graph = audioGraphRef.current;
      if (graph && graph.ctx.state !== "running") {
        void graph.ctx.resume().catch(() => {});
      }
      setMasterGain(1, false);
      const currentSlot = primarySlotRef.current;
      const currentPrimary = currentSlot === "a" ? audioARef.current : audioBRef.current;
      if (!currentPrimary) return;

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
                // ignore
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

  // Main render loop: WebGL GLSL shaders with graceful Canvas2D fallback.
  useEffect(() => {
    const canvas = canvasRef.current;
    if (!canvas) return;

    let gl: WebGLRenderingContext | null = null;
    let ctx2d: CanvasRenderingContext2D | null = null;
    let quadBuf: WebGLBuffer | null = null;
    const programs = new Map<RadioShaderId | "__natural__", ShaderProgramInfo>();
    const textures = new Map<string, TexEntry>();
    let fallbackTex: TexEntry | null = null;
    let webglLost = false;

    const initWebGL = () => {
      try {
        const context = canvas.getContext("webgl", {
          alpha: true,
          antialias: true,
          premultipliedAlpha: true,
          preserveDrawingBuffer: true,
        });
        if (!context) return null;
        const buf = context.createBuffer();
        if (!buf) return null;
        context.bindBuffer(context.ARRAY_BUFFER, buf);
        context.bufferData(
          context.ARRAY_BUFFER,
          new Float32Array([-1, -1, 1, -1, -1, 1, 1, 1]),
          context.STATIC_DRAW,
        );
        const blank = context.createTexture();
        if (!blank) return null;
        context.bindTexture(context.TEXTURE_2D, blank);
        context.texImage2D(
          context.TEXTURE_2D,
          0,
          context.RGBA,
          1,
          1,
          0,
          context.RGBA,
          context.UNSIGNED_BYTE,
          new Uint8Array([242, 232, 218, 255]),
        );
        context.texParameteri(context.TEXTURE_2D, context.TEXTURE_WRAP_S, context.CLAMP_TO_EDGE);
        context.texParameteri(context.TEXTURE_2D, context.TEXTURE_WRAP_T, context.CLAMP_TO_EDGE);
        context.texParameteri(context.TEXTURE_2D, context.TEXTURE_MIN_FILTER, context.LINEAR);
        context.texParameteri(context.TEXTURE_2D, context.TEXTURE_MAG_FILTER, context.LINEAR);
        quadBuf = buf;
        fallbackTex = { tex: blank, w: 1, h: 1 };
        return context;
      } catch {
        return null;
      }
    };

    const getTexture = (context: WebGLRenderingContext, url: string | undefined): TexEntry | null => {
      if (!url) return fallbackTex;
      const cached = textures.get(url);
      if (cached) {
        // Refresh LRU order.
        textures.delete(url);
        textures.set(url, cached);
        return cached;
      }
      const img = imageCacheRef.current.get(url);
      if (!img || !img.complete || img.naturalWidth === 0) return fallbackTex;
      try {
        const tex = context.createTexture();
        if (!tex) return fallbackTex;
        context.bindTexture(context.TEXTURE_2D, tex);
        context.texParameteri(context.TEXTURE_2D, context.TEXTURE_WRAP_S, context.CLAMP_TO_EDGE);
        context.texParameteri(context.TEXTURE_2D, context.TEXTURE_WRAP_T, context.CLAMP_TO_EDGE);
        context.texParameteri(context.TEXTURE_2D, context.TEXTURE_MIN_FILTER, context.LINEAR);
        context.texParameteri(context.TEXTURE_2D, context.TEXTURE_MAG_FILTER, context.LINEAR);
        context.texImage2D(context.TEXTURE_2D, 0, context.RGBA, context.RGBA, context.UNSIGNED_BYTE, img);
        const entry: TexEntry = { tex, w: img.naturalWidth, h: img.naturalHeight };
        if (textures.size >= MAX_TEX_CACHE) {
          const oldestKey = textures.keys().next().value;
          if (oldestKey) {
            const oldEntry = textures.get(oldestKey);
            if (oldEntry) context.deleteTexture(oldEntry.tex);
            textures.delete(oldestKey);
          }
        }
        textures.set(url, entry);
        return entry;
      } catch {
        return fallbackTex;
      }
    };

    const getProgram = (
      context: WebGLRenderingContext,
      id: RadioShaderId | "__natural__",
    ): ShaderProgramInfo | null => {
      const existing = programs.get(id);
      if (existing) return existing;
      const compiled = createProgram(context, id);
      if (compiled) programs.set(id, compiled);
      return compiled;
    };

    const onContextLost = (ev: Event) => {
      ev.preventDefault();
      webglLost = true;
      setRendererMode("canvas2d");
      if (!ctx2d) ctx2d = canvas.getContext("2d");
    };

    gl = initWebGL();
    if (gl) {
      setRendererMode("webgl");
      canvas.addEventListener("webglcontextlost", onContextLost);
    } else {
      setRendererMode("canvas2d");
      ctx2d = canvas.getContext("2d");
    }

    let rafId = 0;
    let lastDrawTime = 0;
    let lastMutedPrewireTrackId = "";
    let lastAttrKey = "";
    const startMs = performance.now();

    const updateAudioMetrics = (dt: number) => {
      const graph = audioGraphRef.current;
      const ad = adaptiveRef.current;
      if (!graph || !isUnmutedRef.current || graph.ctx.state !== "running") {
        barLevelsRef.current.fill(BAR_FLOOR);
        shaderBandsRef.current.fill(0);
        ad.bassFloor = 0.1;
        ad.bassPeak = 0.55;
        ad.midFloor = 0.08;
        ad.midPeak = 0.5;
        ad.highFloor = 0.06;
        ad.highPeak = 0.45;
        ad.energyFloor = 0.1;
        ad.energyPeak = 0.55;
        if (barsRef.current) {
          for (const child of Array.from(barsRef.current.children)) {
            (child as HTMLElement).style.transform = "scaleY(0.18)";
          }
        }
        if (ledBarsRef.current) {
          for (let i = 0; i < ledBarsRef.current.children.length; i++) {
            const h = 0.14 + 0.08 * Math.sin(performance.now() * 0.002 + i * 0.7);
            (ledBarsRef.current.children[i] as HTMLElement).style.transform = `scaleY(${Math.max(0.1, h).toFixed(3)})`;
          }
        }
        return { rawBass: 0, rawMid: 0, rawHigh: 0, rawEnergy: 0 };
      }

      const levels = computeBarLevels(graph);
      barLevelsRef.current = levels;
      if (barsRef.current) {
        const bars = barsRef.current.children;
        for (let i = 0; i < bars.length && i < levels.length; i++) {
          (bars[i] as HTMLElement).style.transform = `scaleY(${levels[i].toFixed(3)})`;
        }
      }
      if (ledBarsRef.current) {
        const leds = ledBarsRef.current.children;
        for (let i = 0; i < leds.length && i < levels.length; i++) {
          (leds[i] as HTMLElement).style.transform = `scaleY(${levels[i].toFixed(3)})`;
        }
      }

      const bassBase = clamp01(((levels[0] + levels[1]) * 0.5 - BAR_FLOOR) / (1 - BAR_FLOOR));
      const midBase = clamp01(((levels[2] + levels[3] + levels[4]) / 3 - BAR_FLOOR) / (1 - BAR_FLOOR));
      const highBase = clamp01(((levels[5] + levels[6]) * 0.5 - BAR_FLOOR) / (1 - BAR_FLOOR));
      let weightedSum = 0;
      for (let i = 0; i < levels.length; i++) {
        weightedSum += levels[i] * (ENERGY_WEIGHTS[i] ?? 0);
      }
      const energyBase = clamp01((weightedSum - BAR_FLOOR) / (1 - BAR_FLOOR));

      const floorTau = 1 - Math.exp(-dt / 1.4);
      const peakDecay = 1 - Math.exp(-dt / 3.0);
      const peakRise = 1 - Math.exp(-dt / 0.11);

      const normalizeBand = (
        val: number,
        floorKey: "bassFloor" | "midFloor" | "highFloor" | "energyFloor",
        peakKey: "bassPeak" | "midPeak" | "highPeak" | "energyPeak",
        minGate: number,
      ) => {
        ad[floorKey] += (val * 0.78 - ad[floorKey]) * floorTau;
        ad[peakKey] = val > ad[peakKey]
          ? ad[peakKey] + (val - ad[peakKey]) * peakRise
          : ad[peakKey] + (Math.max(val, ad[floorKey] + 0.15) - ad[peakKey]) * peakDecay;
        const dyn = clamp01((val - ad[floorKey]) / Math.max(0.12, ad[peakKey] - ad[floorKey]));
        return Math.pow(clamp01(0.24 * val + 0.76 * dyn) * clamp01(val / minGate), 1.12);
      };

      const rawBass = normalizeBand(bassBase, "bassFloor", "bassPeak", 0.11);
      const rawMid = normalizeBand(midBase, "midFloor", "midPeak", 0.09);
      const rawHigh = normalizeBand(highBase, "highFloor", "highPeak", 0.07);
      const rawEnergy = normalizeBand(energyBase, "energyFloor", "energyPeak", 0.09);

      const normBands = shaderBandsRef.current;
      const eSpan = Math.max(0.14, ad.energyPeak - ad.energyFloor);
      for (let i = 0; i < BAR_COUNT; i++) {
        const bRaw = clamp01((levels[i] - BAR_FLOOR) / (1 - BAR_FLOOR));
        const bDyn = clamp01((bRaw - ad.energyFloor * 0.9) / eSpan);
        const target = clamp01((0.28 * bRaw + 0.72 * bDyn) * clamp01(bRaw / 0.08));
        const rise = target > normBands[i] ? 0.34 : 0.11;
        normBands[i] += (target - normBands[i]) * (1 - Math.pow(1 - rise, dt / 0.033));
      }

      return { rawBass, rawMid, rawHigh, rawEnergy };
    };

    const getDrawState = (): DrawState | null => {
      const pl = playlistRef.current;
      if (!pl || pl.tracks.length === 0) return null;

      if (isUnmutedRef.current) {
        return advancePlaybackFromAudio(false);
      }

      const live = computeRadioNow(pl, Date.now() / 1000 + serverOffsetRef.current);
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
        return {
          trackIndex: live.trackIndex,
          positionSec: live.positionSec,
          durationSec: track.durationSec,
          crossfadeNextIndex: live.nextTrackIndex,
          crossfadeAlpha: fadeProgress * fadeProgress * (3 - 2 * fadeProgress),
        };
      }

      return {
        trackIndex: live.trackIndex,
        positionSec: live.positionSec,
        durationSec: track.durationSec,
        crossfadeNextIndex: null,
        crossfadeAlpha: 0,
      };
    };

    const drawAuxVisual = (elapsedSec: number, energyEnv: number, bassEnv: number, accentHex: string) => {
      const aux = auxCanvasRef.current;
      if (!aux) return;
      const aCtx = aux.getContext("2d");
      if (!aCtx) return;
      const dpr = Math.min(window.devicePixelRatio || 1, 2);
      const rect = aux.getBoundingClientRect();
      if (rect.width < 10 || rect.height < 10) return;
      const w = Math.round(rect.width * dpr);
      const h = Math.round(rect.height * dpr);
      if (aux.width !== w || aux.height !== h) {
        aux.width = w;
        aux.height = h;
      }
      aCtx.clearRect(0, 0, w, h);

      const reduced = reducedMotionRef.current;
      const live = isUnmutedRef.current && audioGraphRef.current?.ctx.state === "running";

      if (variant === "bento") {
        // Live horizontal oscilloscope waveform strip.
        const midY = h * 0.5;
        aCtx.beginPath();
        if (live && audioGraphRef.current) {
          const td = audioGraphRef.current.timeData;
          audioGraphRef.current.analyser.getByteTimeDomainData(td);
          const step = td.length / 96;
          for (let i = 0; i <= 96; i++) {
            const x = (i / 96) * w;
            const raw = (td[Math.min(td.length - 1, Math.floor(i * step))] - 128) / 128;
            const env = Math.sin((i / 96) * Math.PI);
            const y = midY + raw * h * 0.85 * env;
            if (i === 0) aCtx.moveTo(x, y);
            else aCtx.lineTo(x, y);
          }
        } else {
          for (let i = 0; i <= 80; i++) {
            const t = i / 80;
            const x = t * w;
            const env = Math.sin(t * Math.PI);
            const wave = reduced
              ? 0
              : Math.sin(t * 14 + elapsedSec * 1.9) * 0.14 + Math.sin(t * 27 - elapsedSec * 1.2) * 0.06;
            const y = midY + wave * h * env;
            if (i === 0) aCtx.moveTo(x, y);
            else aCtx.lineTo(x, y);
          }
        }
        aCtx.strokeStyle = live ? accentHex : "#b93931";
        aCtx.lineWidth = Math.max(1.6, 2 * dpr);
        aCtx.lineCap = "round";
        aCtx.stroke();
      } else if (variant === "vinyl") {
        // Radial circular audio-reactive waveform ring around the vinyl sleeve.
        const cx = w * 0.5;
        const cy = h * 0.5;
        const minDim = Math.min(w, h);
        const baseR = minDim * 0.375;
        const spokeCount = 72;
        const levels = barLevelsRef.current;

        aCtx.save();
        aCtx.lineCap = "round";
        aCtx.lineWidth = Math.max(1.4, 2 * dpr);
        for (let i = 0; i < spokeCount; i++) {
          const angle = (i / spokeCount) * Math.PI * 2 - Math.PI * 0.5;
          const mirrorIdx = i < spokeCount / 2 ? i : spokeCount - i;
          const bandFloat = (mirrorIdx / (spokeCount / 2)) * (BAR_COUNT - 1);
          const b0 = Math.floor(bandFloat);
          const b1 = Math.min(BAR_COUNT - 1, b0 + 1);
          const frac = bandFloat - b0;
          const bandLevel = levels[b0] * (1 - frac) + levels[b1] * frac;
          const idleRipple = reduced
            ? 0.04
            : 0.05 + 0.04 * Math.sin(angle * 6 + elapsedSec * 1.6) + 0.03 * Math.cos(angle * 3 - elapsedSec * 1.1);
          const amp = live
            ? clamp01((bandLevel - BAR_FLOOR) * 1.25) * (0.28 + bassEnv * 0.25) + 0.04 + energyEnv * 0.05
            : idleRipple;
          const len = minDim * 0.1 * amp + 3 * dpr;
          const x0 = cx + Math.cos(angle) * baseR;
          const y0 = cy + Math.sin(angle) * baseR;
          const x1 = cx + Math.cos(angle) * (baseR + len);
          const y1 = cy + Math.sin(angle) * (baseR + len);
          aCtx.strokeStyle = i % 3 === 0 ? accentHex : "#202126";
          aCtx.globalAlpha = live ? 0.45 + amp * 0.5 : 0.22 + amp * 1.6;
          aCtx.beginPath();
          aCtx.moveTo(x0, y0);
          aCtx.lineTo(x1, y1);
          aCtx.stroke();
        }
        aCtx.restore();
      }
    };

    const renderFrame = (timestamp: number) => {
      rafId = window.requestAnimationFrame(renderFrame);
      const rawDtMs = lastDrawTime > 0 ? timestamp - lastDrawTime : 33;
      if (rawDtMs < 30) return;
      lastDrawTime = timestamp;
      const dt = Math.max(0.008, Math.min(0.1, rawDtMs / 1000));
      const elapsedSec = (timestamp - startMs) / 1000;

      const { rawBass, rawMid, rawHigh, rawEnergy } = updateAudioMetrics(dt);
      const reduced = reducedMotionRef.current;
      const liveReactive = !reduced && isUnmutedRef.current;

      if (reduced) {
        bassEnvRef.current = 0;
        midEnvRef.current = 0;
        highEnvRef.current = 0;
        energyEnvRef.current = 0;
      } else {
        const aRiseBass = 1 - Math.pow(1 - 0.40, dt / 0.033);
        const aFallBass = 1 - Math.pow(1 - 0.12, dt / 0.033);
        const aRise = 1 - Math.pow(1 - 0.28, dt / 0.033);
        const aFall = 1 - Math.pow(1 - 0.09, dt / 0.033);
        const smooth = (prev: number, target: number, rise = aRise, fall = aFall) =>
          prev + (target - prev) * (target > prev ? rise : fall);
        bassEnvRef.current = smooth(bassEnvRef.current, liveReactive ? rawBass : 0, aRiseBass, aFallBass);
        midEnvRef.current = smooth(midEnvRef.current, liveReactive ? rawMid : 0);
        highEnvRef.current = smooth(highEnvRef.current, liveReactive ? rawHigh : 0);
        energyEnvRef.current = smooth(energyEnvRef.current, liveReactive ? rawEnergy : 0);
      }

      const bassEnv = bassEnvRef.current;
      const midEnv = midEnvRef.current;
      const highEnv = highEnvRef.current;
      const energyEnv = energyEnvRef.current;

      // Spin deck reels & vinyl sleeve smoothly.
      if (!reduced) {
        const speed = isUnmutedRef.current ? 46 : 16;
        spinAngleRef.current = (spinAngleRef.current + speed * dt) % 360;
        if (reelLeftRef.current) {
          reelLeftRef.current.style.transform = `rotate(${spinAngleRef.current.toFixed(1)}deg)`;
        }
        if (reelRightRef.current) {
          reelRightRef.current.style.transform = `rotate(${(spinAngleRef.current * 0.92).toFixed(1)}deg)`;
        }
        if (vinylDiscRef.current) {
          vinylDiscRef.current.style.transform = `rotate(${(spinAngleRef.current * 0.35).toFixed(1)}deg)`;
        }
      }

      if (haloRef.current) {
        const baseOp = dark ? 0.28 : 0.08;
        const op = reduced ? baseOp : baseOp + bassEnv * (dark ? 0.28 : 0.14) + energyEnv * 0.06;
        const sc = reduced ? 1 : 0.98 + bassEnv * 0.08;
        haloRef.current.style.opacity = op.toFixed(3);
        haloRef.current.style.transform = `scale(${sc.toFixed(4)})`;
      }

      const state = getDrawState();
      const pl = playlistRef.current;
      if (!state || !pl) return;
      const track = pl.tracks[state.trackIndex];
      if (!track) return;

      if (progressRef.current) {
        const pct = Math.max(0, Math.min(100, (state.positionSec / Math.max(1, state.durationSec)) * 100));
        progressRef.current.style.width = `${pct.toFixed(2)}%`;
      }
      if (variant === "cinema" || variant === "deck") {
        if (timestamp - lastClockUpdateRef.current > 250) {
          lastClockUpdateRef.current = timestamp;
          setClockText(`${formatClock(state.positionSec)} / ${formatClock(state.durationSec)}`);
        }
      }

      // Compute active stop-motion frames for blending inside the shader.
      const frames = track.frames;
      const sceneDur = Math.max(4.5, Math.min(7.5, track.durationSec / Math.max(1, frames.length)));
      const scenePos = (Math.max(0, state.positionSec) / sceneDur) % Math.max(1, frames.length);
      const sceneIdx = Math.floor(scenePos);
      const nextSceneIdx = (sceneIdx + 1) % Math.max(1, frames.length);
      const localFrac = scenePos - sceneIdx;
      const fadeWindow = Math.min(0.16, 0.38 / sceneDur);

      const url0 = frames[sceneIdx];
      let url1 = frames[nextSceneIdx];
      let blend = 0;

      if (state.crossfadeNextIndex !== null && state.crossfadeAlpha > 0) {
        const nextTrack = pl.tracks[state.crossfadeNextIndex];
        if (nextTrack && nextTrack.frames.length > 0) {
          url1 = nextTrack.frames[0];
          blend = state.crossfadeAlpha;
        }
      } else if (frames.length > 1 && localFrac > 1 - fadeWindow) {
        const b = (localFrac - (1 - fadeWindow)) / fadeWindow;
        blend = b * b * (3 - 2 * b);
      }

      const dpr = Math.min(window.devicePixelRatio || 1, 2);
      const rect = canvas.getBoundingClientRect();
      if (rect.width < 10 || rect.height < 10) return;
      const targetW = Math.round(rect.width * dpr);
      const targetH = Math.round(rect.height * dpr);
      if (canvas.width !== targetW || canvas.height !== targetH) {
        canvas.width = targetW;
        canvas.height = targetH;
      }

      const currentShaderKey: RadioShaderId | "__natural__" = naturalPhotoRef.current
        ? "__natural__"
        : shaderRef.current;
      const attrShaderName = naturalPhotoRef.current ? "natural-photo" : shaderRef.current;
      const attrKey = `${attrShaderName}:${liveReactive ? "live" : "calm"}:${energyEnv.toFixed(2)}:${bassEnv.toFixed(2)}`;
      if (attrKey !== lastAttrKey) {
        lastAttrKey = attrKey;
        canvas.setAttribute("data-shader", attrShaderName);
        canvas.setAttribute("data-reactive", liveReactive ? "live" : "calm");
        canvas.setAttribute("data-energy", energyEnv.toFixed(3));
        canvas.setAttribute("data-bass", bassEnv.toFixed(3));
      }

      if (gl && !webglLost && quadBuf) {
        const progInfo = getProgram(gl, currentShaderKey);
        const tex0 = getTexture(gl, url0);
        const tex1 = getTexture(gl, url1);
        if (progInfo && tex0 && tex1) {
          gl.viewport(0, 0, targetW, targetH);
          gl.clearColor(0, 0, 0, 0);
          gl.clear(gl.COLOR_BUFFER_BIT);
          gl.useProgram(progInfo.program);

          gl.bindBuffer(gl.ARRAY_BUFFER, quadBuf);
          gl.enableVertexAttribArray(0);
          gl.vertexAttribPointer(0, 2, gl.FLOAT, false, 0, 0);

          gl.activeTexture(gl.TEXTURE0);
          gl.bindTexture(gl.TEXTURE_2D, tex0.tex);
          gl.uniform1i(progInfo.uniforms.tex0, 0);

          gl.activeTexture(gl.TEXTURE1);
          gl.bindTexture(gl.TEXTURE_2D, tex1.tex);
          gl.uniform1i(progInfo.uniforms.tex1, 1);

          const [ar, ag, ab] = hexToRgb01(track.accent);
          const [pr, pg, pb] = paperRgbRef.current;
          const lv = liveReactive ? shaderBandsRef.current : barLevelsRef.current;
          const idleZoom = reduced ? 1.03 : 1.03 + 0.032 * localFrac;

          gl.uniform1f(progInfo.uniforms.blend, blend);
          gl.uniform2f(progInfo.uniforms.res, targetW, targetH);
          gl.uniform2f(progInfo.uniforms.texSize0, tex0.w, tex0.h);
          gl.uniform2f(progInfo.uniforms.texSize1, tex1.w, tex1.h);
          gl.uniform1f(progInfo.uniforms.time, elapsedSec);
          gl.uniform1f(progInfo.uniforms.bass, bassEnv);
          gl.uniform1f(progInfo.uniforms.mid, midEnv);
          gl.uniform1f(progInfo.uniforms.high, highEnv);
          gl.uniform1f(progInfo.uniforms.energy, energyEnv);
          const zeroed = currentShaderKey === "ink-bleed" && !liveReactive;
          gl.uniform4f(
            progInfo.uniforms.bands0,
            zeroed ? 0 : (lv[0] ?? 0),
            zeroed ? 0 : (lv[1] ?? 0),
            zeroed ? 0 : (lv[2] ?? 0),
            zeroed ? 0 : (lv[3] ?? 0),
          );
          gl.uniform4f(
            progInfo.uniforms.bands1,
            zeroed ? 0 : (lv[4] ?? 0),
            zeroed ? 0 : (lv[5] ?? 0),
            zeroed ? 0 : (lv[6] ?? 0),
            0,
          );
          gl.uniform3f(progInfo.uniforms.accent, ar, ag, ab);
          gl.uniform3f(progInfo.uniforms.paper, pr, pg, pb);
          gl.uniform1f(progInfo.uniforms.dark, darkFlagRef.current);
          gl.uniform1f(progInfo.uniforms.reduced, reduced ? 1 : 0);
          gl.uniform1f(progInfo.uniforms.unmuted, isUnmutedRef.current ? 1 : 0);
          gl.uniform1f(progInfo.uniforms.idleZoom, idleZoom);

          gl.drawArrays(gl.TRIANGLE_STRIP, 0, 4);
          setCanvasReady((prev) => (prev ? prev : true));
        }
      } else if (ctx2d) {
        // Canvas2D fallback when WebGL is unavailable.
        ctx2d.clearRect(0, 0, targetW, targetH);
        const img0 = url0 ? imageCacheRef.current.get(url0) : undefined;
        const img1 = url1 ? imageCacheRef.current.get(url1) : undefined;
        if (img0) drawCover2d(ctx2d, img0, targetW, targetH, 1);
        if (img1 && blend > 0.01) drawCover2d(ctx2d, img1, targetW, targetH, blend);
        if (currentShaderKey !== "__natural__") {
          applyInkMask2d(ctx2d, targetW, targetH);
        }
        setCanvasReady((prev) => (prev ? prev : true));
      }

      if (variant === "bento" || variant === "vinyl") {
        drawAuxVisual(elapsedSec, energyEnv, bassEnv, track.accent);
      }
    };

    rafId = window.requestAnimationFrame(renderFrame);
    return () => {
      window.cancelAnimationFrame(rafId);
      if (gl) {
        canvas.removeEventListener("webglcontextlost", onContextLost);
        for (const p of programs.values()) gl.deleteProgram(p.program);
        for (const t of textures.values()) gl.deleteTexture(t.tex);
        if (fallbackTex) gl.deleteTexture(fallbackTex.tex);
        if (quadBuf) gl.deleteBuffer(quadBuf);
      }
    };
  }, [advancePlaybackFromAudio, dark, ensureAudioBlob, preloadTrackFrames, prewireMutedTrack, variant]);

  const currentTrack = playlist?.tracks[activeIndex % (playlist.tracks.length || 1)] ?? null;
  const posterUrl = currentTrack?.frames[0] ?? null;
  const accentColor = currentTrack?.accent ?? "#f7665d";
  const moodPrimary = currentTrack ? currentTrack.mood.split(" / ")[0] : "";
  const moodSecondary = currentTrack && currentTrack.mood.includes(" / ")
    ? currentTrack.mood.slice(moodPrimary.length)
    : "";

  const shaderPicker = showShaderPicker ? (
    <div className={`shader-picker${dark ? " is-dark" : ""}`} role="radiogroup" aria-label="Radio visual shader">
      {RADIO_SHADERS.map((s) => {
        const active = s.id === shaderId;
        return (
          <button
            key={s.id}
            type="button"
            role="radio"
            aria-checked={active}
            className={`shader-chip${active ? " is-active" : ""}`}
            title={s.hint}
            onClick={() => setShaderId(s.id)}
          >
            <span className="shader-label-long">{s.label}</span>
            <span className="shader-label-short">{s.short}</span>
          </button>
        );
      })}
    </div>
  ) : null;

  const listenPill = (
    <span className={`hero-radio-pill${isUnmuted ? " is-live" : ""}`} aria-hidden="true">
      {isUnmuted ? (
        <>
          <span ref={barsRef} className="hero-radio-bars">
            {Array.from({ length: BAR_COUNT }).map((_, i) => (
              <i key={i} />
            ))}
          </span>
          <span className="hero-radio-pill-long">{muteLabel}</span>
          <span className="hero-radio-pill-short">{muteLabel}</span>
        </>
      ) : (
        <>
          <svg viewBox="0 0 24 24" width="13" height="13" fill="none" stroke="currentColor" strokeWidth="2.1" strokeLinecap="round" strokeLinejoin="round">
            <path d="M11 5 6 9H2v6h4l5 4V5z" />
            <path d="M22 9l-6 6" />
            <path d="M16 9l6 6" />
          </svg>
          <span className="hero-radio-pill-long">{statusError ?? listenLiveLabel}</span>
          <span className="hero-radio-pill-short">{statusError ? retryLabel : listenLabel}</span>
        </>
      )}
    </span>
  );

  const canvasElement = (
    <canvas
      ref={canvasRef}
      className={`shader-radio-canvas${canvasReady ? " is-ready" : ""}`}
      data-shader={naturalPhoto ? "natural-photo" : shaderId}
      data-renderer={rendererMode}
      data-reactive="calm"
      data-playing={isUnmuted ? "true" : "false"}
      data-track-id={currentTrack?.id ?? ""}
      data-energy="0.000"
      data-bass="0.000"
    />
  );

  const audioElements = (
    <>
      <audio ref={audioARef} preload="none" playsInline />
      <audio ref={audioBRef} preload="none" playsInline />
    </>
  );

  if (variant === "deck") {
    return (
      <figure
        className={`jr-deck${isUnmuted ? " is-playing" : ""}${prefersReducedMotion ? " reduced-motion" : ""}`}
        style={{ "--radio-accent": accentColor } as React.CSSProperties}
        aria-label="Live radio tape deck from Jimmy-PC"
      >
        <div className="jr-deck-chassis">
          <div className="jr-deck-top">
            <span className="jr-deck-model">JR-01 · LIVE TAPE</span>
            <span className="jr-deck-status">
              <span className="jr-deck-led" aria-hidden="true" />
              {isUnmuted ? "ON AIR" : "STANDBY"}
            </span>
          </div>
          <div className="jr-deck-reels" aria-hidden="true">
            <span className="jr-reel" ref={reelLeftRef}><i /><i /><i /></span>
            <span className="jr-deck-tape-bridge" />
            <span className="jr-reel" ref={reelRightRef}><i /><i /><i /></span>
          </div>
          <button
            type="button"
            className="jr-deck-screen"
            onClick={handleToggle}
            aria-pressed={isUnmuted}
            aria-label={isUnmuted ? `Mute live radio, ${currentTrack?.title ?? ""}` : `Play live radio, ${currentTrack?.title ?? ""}`}
          >
            {posterUrl ? <span className="hero-radio-poster" style={{ backgroundImage: `url("${posterUrl}")` }} /> : null}
            {canvasElement}
            <span className="jr-deck-glass" aria-hidden="true" />
          </button>
          <div className="jr-deck-controls">
            <div className="jr-deck-meter" ref={ledBarsRef} aria-hidden="true">
              {Array.from({ length: BAR_COUNT }).map((_, i) => (
                <span key={i} className="jr-meter-bar" />
              ))}
            </div>
            <div className="jr-deck-readout">
              <strong>{currentTrack?.title ?? "Tuning in..."}</strong>
              <span>{clockText}</span>
            </div>
            <button
              type="button"
              className={`jr-deck-knob${isUnmuted ? " is-live" : ""}`}
              onClick={handleToggle}
              aria-pressed={isUnmuted}
              aria-label={isUnmuted ? "Mute radio" : "Unmute radio"}
            >
              <span className="jr-knob-cap">
                <span className="jr-knob-tick" />
              </span>
              <span className="jr-knob-label">{isUnmuted ? "MUTE" : "PLAY"}</span>
            </button>
          </div>
          <div className="jr-deck-progress" aria-hidden="true">
            <span ref={progressRef} />
          </div>
        </div>
        {audioElements}
      </figure>
    );
  }

  if (variant === "cinema") {
    return (
      <figure
        className={`jr-cinema${isUnmuted ? " is-playing" : ""}`}
        style={{ "--radio-accent": accentColor } as React.CSSProperties}
        aria-label="Live radio cinema plate from Jimmy-PC"
      >
        <button
          type="button"
          className="jr-cinema-stage"
          onClick={handleToggle}
          aria-pressed={isUnmuted}
          aria-label={isUnmuted ? `Mute live radio, ${currentTrack?.title ?? ""}` : `Play live radio, ${currentTrack?.title ?? ""}`}
        >
          {posterUrl ? <span className="hero-radio-poster" style={{ backgroundImage: `url("${posterUrl}")` }} /> : null}
          {canvasElement}
          {listenPill}
        </button>
        <figcaption className="jr-cinema-caption">
          <span className="jr-cinema-accent-rule" aria-hidden="true">
            <span ref={progressRef} />
          </span>
          <div className="jr-cinema-meta">
            <div className="jr-cinema-title">
              <span className="jr-live-pip" aria-hidden="true" />
              <strong>{currentTrack?.title ?? "Tuning in..."}</strong>
              <span className="jr-cinema-mood">{moodPrimary}</span>
            </div>
            <span className="jr-cinema-time">{clockText}</span>
          </div>
        </figcaption>
        {audioElements}
      </figure>
    );
  }

  if (variant === "corkboard") {
    const centeredMeta = naturalPhoto || frameless;
    return (
      <figure
        className={`jr-cork-radio${naturalPhoto ? " is-natural" : ""}${frameless ? " is-frameless" : ""}${isUnmuted ? " is-playing" : ""}${prefersReducedMotion ? " reduced-motion" : ""}`}
        style={{ "--radio-accent": accentColor } as React.CSSProperties}
        aria-label="Live radio pinned strip from Jimmy-PC"
      >
        {!frameless ? (
          <>
            <span className="jr-tape jr-tape-left" aria-hidden="true" />
            <span className="jr-tape jr-tape-right" aria-hidden="true" />
          </>
        ) : null}
        <button
          type="button"
          className="jr-cork-stage"
          onClick={handleToggle}
          aria-pressed={isUnmuted}
          aria-label={
            isUnmuted
              ? `${muteLabel}, ${currentTrack?.title ?? ""}`
              : `${listenLiveLabel}, ${currentTrack?.title ?? ""}`
          }
        >
          <span className="jr-cork-frame">
            {posterUrl ? (
              <span
                className={`hero-radio-poster${naturalPhoto ? " is-natural" : frameless ? " is-ink-poster" : " shader-radio-poster"}`}
                style={{ backgroundImage: `url("${posterUrl}")`, opacity: canvasReady ? 0 : 1 }}
              />
            ) : null}
            {canvasElement}
            {listenPill}
            {naturalPhoto && !frameless ? (
              <span className="jr-cork-frame-progress" aria-hidden="true">
                <span ref={progressRef} />
              </span>
            ) : null}
          </span>
          {frameless ? (
            <span className="jr-cork-ink-progress" aria-hidden="true">
              <span ref={progressRef} />
            </span>
          ) : null}
          {centeredMeta ? (
            <span className="jr-cork-strip-meta">
              <strong className="jr-cork-title">{currentTrack?.title ?? tuningInLabel}</strong>
              {currentTrack ? (
                <span className="jr-cork-mood" aria-label={currentTrack.mood}>
                  {moodPrimary}
                  {moodSecondary ? <span className="jr-cork-mood-rest">{moodSecondary}</span> : null}
                </span>
              ) : null}
              <span className="handwritten jr-cork-note">
                <span className="hero-radio-dot jr-cork-dot" aria-hidden="true" />
                <span>{liveFromLabel}</span>
              </span>
            </span>
          ) : (
            <span className="jr-cork-strip-footer">
              <strong>{currentTrack?.title ?? tuningInLabel}</strong>
              <span className="handwritten jr-cork-note">{liveFromLabel}</span>
            </span>
          )}
        </button>
        {!centeredMeta ? (
          <span className="jr-cork-progress" aria-hidden="true"><span ref={progressRef} /></span>
        ) : null}
        {audioElements}
      </figure>
    );
  }

  if (variant === "bento") {
    return (
      <figure
        className={`jr-bento-radio${isUnmuted ? " is-playing" : ""}`}
        style={{ "--radio-accent": accentColor } as React.CSSProperties}
        aria-label="Live radio oscilloscope tile"
      >
        <div className="jr-bento-top">
          <span className="jr-bento-badge">
            <span className="hero-radio-dot" aria-hidden="true" />
            <span>{RADIO_BADGE_TEXT}</span>
          </span>
          <button
            type="button"
            className={`jr-bento-btn${isUnmuted ? " is-live" : ""}`}
            onClick={handleToggle}
            aria-pressed={isUnmuted}
          >
            {isUnmuted ? "On air · Mute" : statusError ?? "Listen"}
          </button>
        </div>
        <button
          type="button"
          className="jr-bento-stage"
          onClick={handleToggle}
          aria-pressed={isUnmuted}
          aria-label={isUnmuted ? `Mute live radio, ${currentTrack?.title ?? ""}` : `Listen to live radio, ${currentTrack?.title ?? ""}`}
        >
          {posterUrl ? <span className="hero-radio-poster" style={{ backgroundImage: `url("${posterUrl}")` }} /> : null}
          {canvasElement}
        </button>
        <div className="jr-bento-scope-row">
          <div className="jr-bento-meta">
            <strong>{currentTrack?.title ?? "Tuning in..."}</strong>
            <span>{moodPrimary}</span>
          </div>
          <canvas ref={auxCanvasRef} className="jr-bento-osc" aria-hidden="true" />
        </div>
        <span className="jr-bento-progress" aria-hidden="true"><span ref={progressRef} /></span>
        {audioElements}
      </figure>
    );
  }

  if (variant === "vinyl") {
    return (
      <figure
        className={`jr-vinyl${isUnmuted ? " is-playing" : ""}${prefersReducedMotion ? " reduced-motion" : ""}`}
        style={{ "--radio-accent": accentColor } as React.CSSProperties}
        aria-label="Spinning vinyl live radio sleeve"
      >
        <button
          type="button"
          className="jr-vinyl-stage"
          onClick={handleToggle}
          aria-pressed={isUnmuted}
          aria-label={isUnmuted ? `Mute vinyl radio, ${currentTrack?.title ?? ""}` : `Spin and listen to live radio, ${currentTrack?.title ?? ""}`}
        >
          <canvas ref={auxCanvasRef} className="jr-vinyl-ring" aria-hidden="true" />
          <span className="jr-vinyl-disc" ref={vinylDiscRef} aria-hidden="true">
            <span className="jr-vinyl-grooves" />
            <span className="jr-vinyl-art">
              {posterUrl ? <span className="hero-radio-poster" style={{ backgroundImage: `url("${posterUrl}")` }} /> : null}
              {canvasElement}
            </span>
            <span className="jr-vinyl-label" />
            <span className="jr-vinyl-spindle" />
          </span>
          <span className="jr-vinyl-cta" aria-hidden="true">
            {isUnmuted ? "ON AIR · MUTE" : statusError ?? "PLAY LIVE"}
          </span>
        </button>
        <figcaption className="jr-vinyl-caption">
          <span className="jr-vinyl-index">LIVE · JIMMY-PC</span>
          <strong>{currentTrack?.title ?? "Tuning in..."}</strong>
          <span>{moodPrimary}</span>
          <span className="jr-vinyl-progress" aria-hidden="true"><span ref={progressRef} /></span>
        </figcaption>
        {audioElements}
      </figure>
    );
  }

  // Default: "lab" (/jimmy) and "dusk" (/jimmy4)
  return (
    <figure
      className={`hero-radio shader-radio${dark ? " is-dusk" : ""}${isUnmuted ? " is-playing" : ""}${prefersReducedMotion ? " reduced-motion" : ""}`}
      style={{ "--radio-accent": accentColor } as React.CSSProperties}
      aria-label="Live shader radio animation from Jimmy-PC"
    >
      <button
        type="button"
        className="hero-radio-stage shader-radio-stage"
        onClick={handleToggle}
        aria-pressed={isUnmuted}
        aria-label={
          isUnmuted
            ? `Mute live radio animation${currentTrack ? `, playing ${currentTrack.title}, ${currentTrack.mood}` : ""}`
            : `Click animation to listen to live radio${currentTrack ? `, now playing ${currentTrack.title}, ${currentTrack.mood}` : ""}`
        }
      >
        <span ref={haloRef} className={`hero-radio-halo${dark ? " dusk-halo" : ""}`} aria-hidden="true" />
        <span className="shader-radio-media" aria-hidden="true">
          {posterUrl ? (
            <span
              className="hero-radio-poster shader-radio-poster"
              style={{ backgroundImage: `url("${posterUrl}")`, opacity: canvasReady ? 0 : 1 }}
            />
          ) : null}
          {canvasElement}
        </span>
        {listenPill}
        <span className="hero-radio-progress" aria-hidden="true">
          <span ref={progressRef} />
        </span>
      </button>
      <span className={`hero-radio-badge${dark ? " is-dusk" : ""}`}>
        <span className="hero-radio-dot" aria-hidden="true" />
        <span className="hero-radio-badge-text">{RADIO_BADGE_TEXT}</span>
      </span>
      <figcaption className={`hero-radio-meta${dark ? " is-dusk" : ""}`}>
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
      {shaderPicker}
      {audioElements}
    </figure>
  );
}
