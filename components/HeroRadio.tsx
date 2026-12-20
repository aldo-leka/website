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
    // Some mobile browsers keep HTMLAudioElement.volume read-only.
  }
}

export function HeroRadio({ initialNow }: HeroRadioProps) {
  const [playlist, setPlaylist] = useState<RadioPlaylist | null>(initialNow?.playlist ?? null);
  const [activeIndex, setActiveIndex] = useState<number>(initialNow?.trackIndex ?? 0);
  const [isUnmuted, setIsUnmuted] = useState(false);
  const [canvasReady, setCanvasReady] = useState(false);
  const [statusError, setStatusError] = useState<string | null>(null);
  const [prefersReducedMotion, setPrefersReducedMotion] = useState(false);

  const canvasRef = useRef<HTMLCanvasElement | null>(null);
  const progressRef = useRef<HTMLSpanElement | null>(null);
  const audioARef = useRef<HTMLAudioElement | null>(null);
  const audioBRef = useRef<HTMLAudioElement | null>(null);
  const primarySlotRef = useRef<"a" | "b">("a");

  const playlistRef = useRef<RadioPlaylist | null>(initialNow?.playlist ?? null);
  const serverOffsetRef = useRef<number>(
    initialNow ? initialNow.serverEpochSec - Date.now() / 1000 : 0,
  );
  const isUnmutedRef = useRef(false);
  const reducedMotionRef = useRef(false);
  const activeIndexRef = useRef<number>(initialNow?.trackIndex ?? 0);
  const crossfadeActiveRef = useRef(false);
  const crossfadeTrackIndexRef = useRef<number | null>(null);
  const fetchInFlightRef = useRef(false);
  const lastSyncEpochRef = useRef<number>(Date.now());
  const audioSrcRef = useRef<{ a: string; b: string }>({ a: "", b: "" });

  const imageCacheRef = useRef<Map<string, HTMLImageElement>>(new Map());
  const grainCanvasRef = useRef<HTMLCanvasElement | null>(null);
  const audioBlobCacheRef = useRef<Map<string, string>>(new Map());
  const audioBlobPromiseRef = useRef<Map<string, Promise<string | null>>>(new Map());

  const getPrimaryAudio = () => (primarySlotRef.current === "a" ? audioARef.current : audioBRef.current);
  const getSecondaryAudio = () => (primarySlotRef.current === "a" ? audioBRef.current : audioARef.current);

  // Cache small track MP3s as local blob URLs so browsers always report full seekable range
  // and jump straight to the exact server-clock second even when proxies chunk-encode streams.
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
        if (cache.size >= 4) {
          const oldestKey = cache.keys().next().value;
          if (oldestKey) {
            const oldestUrl = cache.get(oldestKey);
            if (oldestUrl) URL.revokeObjectURL(oldestUrl);
            cache.delete(oldestKey);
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

  const ensureAudioSrc = useCallback((slot: "a" | "b", url: string) => {
    const el = slot === "a" ? audioARef.current : audioBRef.current;
    if (!el) return null;
    const resolved = audioBlobCacheRef.current.get(url) ?? url;
    if (audioSrcRef.current[slot] !== resolved) {
      audioSrcRef.current[slot] = resolved;
      el.src = resolved;
      el.load();
    }
    return el;
  }, []);

  const syncWithServer = useCallback(async (alignAudioIfUnmuted = false) => {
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

      playlistRef.current = data.playlist;
      setPlaylist(data.playlist);

      const currentTrack = data.playlist.tracks[data.trackIndex];
      const nextTrack = data.playlist.tracks[data.nextTrackIndex];
      preloadTrackFrames(currentTrack);
      preloadTrackFrames(nextTrack);
      if (currentTrack) void ensureAudioBlob(currentTrack.audioUrl);

      if (!isUnmutedRef.current) {
        activeIndexRef.current = data.trackIndex;
        setActiveIndex(data.trackIndex);
      } else if (alignAudioIfUnmuted) {
        const primary = getPrimaryAudio();
        if (primary && currentTrack) {
          const slot = primarySlotRef.current;
          ensureAudioSrc(slot, currentTrack.audioUrl);
          try {
            primary.currentTime = Math.min(Math.max(0, data.positionSec), Math.max(0, currentTrack.durationSec - 0.5));
          } catch {
            // Wait until metadata is ready.
          }
          primary.muted = false;
          safeSetVolume(primary, 1);
          activeIndexRef.current = data.trackIndex;
          setActiveIndex(data.trackIndex);
          crossfadeActiveRef.current = false;
          crossfadeTrackIndexRef.current = null;
          await primary.play().catch(() => {});
        }
      }
      return data;
    } catch {
      return null;
    } finally {
      fetchInFlightRef.current = false;
    }
  }, [ensureAudioBlob, ensureAudioSrc, preloadTrackFrames]);

  const stopSecondary = useCallback(() => {
    const secondary = getSecondaryAudio();
    if (secondary) {
      secondary.pause();
      secondary.muted = true;
      safeSetVolume(secondary, 0);
    }
    crossfadeActiveRef.current = false;
    crossfadeTrackIndexRef.current = null;
  }, []);

  const muteRadio = useCallback(() => {
    isUnmutedRef.current = false;
    setIsUnmuted(false);
    setStatusError(null);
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
  }, []);

  const unmuteRadio = useCallback(async () => {
    setStatusError(null);
    let currentPlaylist = playlistRef.current;
    let nowData: RadioNow | null = null;
    if (!currentPlaylist || Date.now() - lastSyncEpochRef.current > 20_000) {
      nowData = await syncWithServer(false);
      currentPlaylist = nowData?.playlist ?? playlistRef.current;
    }
    if (!currentPlaylist || currentPlaylist.tracks.length === 0) {
      setStatusError("Station warming up");
      return;
    }

    const nowSec = Date.now() / 1000 + serverOffsetRef.current;
    const live = nowData ?? computeRadioNow(currentPlaylist, nowSec);
    const currentTrack = currentPlaylist.tracks[live.trackIndex];
    const nextTrack = currentPlaylist.tracks[live.nextTrackIndex];
    preloadTrackFrames(currentTrack);
    preloadTrackFrames(nextTrack);

    const primarySlot = primarySlotRef.current;
    const blobUrl = await ensureAudioBlob(currentTrack.audioUrl);
    const resolvedSrc = blobUrl ?? currentTrack.audioUrl;
    const isFreshSrc = audioSrcRef.current[primarySlot] !== resolvedSrc;
    const primary = ensureAudioSrc(primarySlot, currentTrack.audioUrl);
    stopSecondary();
    if (!primary) return;

    const seekAndPlay = async () => {
      // Wait for metadata on a fresh source so loadstart never resets currentTime back to 0.
      if (isFreshSrc || primary.readyState < 1) {
        await new Promise<void>((resolve) => {
          const done = () => {
            primary.removeEventListener("loadedmetadata", done);
            primary.removeEventListener("error", done);
            resolve();
          };
          primary.addEventListener("loadedmetadata", done, { once: true });
          primary.addEventListener("error", done, { once: true });
          window.setTimeout(done, 4000);
        });
      }

      const freshNowSec = Date.now() / 1000 + serverOffsetRef.current;
      const freshLive = computeRadioNow(currentPlaylist, freshNowSec);
      const maxDur = Number.isFinite(primary.duration) && primary.duration > 1 ? primary.duration : currentTrack.durationSec;
      const targetPos = freshLive.trackIndex === live.trackIndex
        ? Math.max(0, Math.min(freshLive.positionSec, Math.max(0, maxDur - 0.5)))
        : 0;

      if (targetPos > 0.25) {
        try {
          primary.currentTime = targetPos;
        } catch {
          // Proceed from start if browser refuses seeking before buffer fills.
        }
      }

      primary.muted = false;
      safeSetVolume(primary, 1);
      await primary.play();
    };

    try {
      await seekAndPlay();
      isUnmutedRef.current = true;
      setIsUnmuted(true);
      activeIndexRef.current = live.trackIndex;
      setActiveIndex(live.trackIndex);
    } catch {
      setStatusError("Tap again to listen");
    }
  }, [ensureAudioBlob, ensureAudioSrc, preloadTrackFrames, stopSecondary, syncWithServer]);

  const handleToggle = useCallback(() => {
    if (isUnmutedRef.current) {
      muteRadio();
    } else {
      void unmuteRadio();
    }
  }, [muteRadio, unmuteRadio]);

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
      preloadTrackFrames(initialNow.playlist.tracks[initialNow.trackIndex]);
      preloadTrackFrames(initialNow.playlist.tracks[initialNow.nextTrackIndex]);
    }
    void syncWithServer(false);

    const onVisibility = () => {
      if (document.visibilityState === "visible") {
        void syncWithServer(isUnmutedRef.current);
      }
    };
    document.addEventListener("visibilitychange", onVisibility);

    const poll = window.setInterval(() => {
      if (document.visibilityState === "visible" && !isUnmutedRef.current) {
        void syncWithServer(false);
      }
    }, 120_000);

    return () => {
      document.removeEventListener("visibilitychange", onVisibility);
      window.clearInterval(poll);
    };
  }, [initialNow, preloadTrackFrames, syncWithServer]);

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

    const getDrawState = (): DrawState | null => {
      const pl = playlistRef.current;
      if (!pl || pl.tracks.length === 0) return null;

      if (isUnmutedRef.current) {
        const primary = getPrimaryAudio();
        const secondary = getSecondaryAudio();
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

        // Preload next track ahead of crossfade.
        if (dur - pos <= effectiveFade + 16) {
          preloadTrackFrames(nextTrack);
          void ensureAudioBlob(nextTrack.audioUrl);
          const nextSlot = primarySlotRef.current === "a" ? "b" : "a";
          const nextResolved = audioBlobCacheRef.current.get(nextTrack.audioUrl) ?? nextTrack.audioUrl;
          if (!crossfadeActiveRef.current && audioSrcRef.current[nextSlot] !== nextResolved) {
            ensureAudioSrc(nextSlot, nextTrack.audioUrl);
          }
        }

        // Start overlapping crossfade when approaching the end of this track.
        if (pl.tracks.length > 1 && effectiveFade > 0 && pos >= stepSec && !crossfadeActiveRef.current) {
          const nextSlot = primarySlotRef.current === "a" ? "b" : "a";
          const nextEl = ensureAudioSrc(nextSlot, nextTrack.audioUrl);
          if (nextEl) {
            crossfadeActiveRef.current = true;
            crossfadeTrackIndexRef.current = nextIdx;
            try {
              nextEl.currentTime = 0;
            } catch {
              // Start at 0 on load.
            }
            nextEl.muted = false;
            safeSetVolume(nextEl, 0);
            void nextEl.play().catch(() => {});
          }
        }

        // Drive dual-<audio> crossfade ramp and canvas blend.
        if (crossfadeActiveRef.current && secondary && effectiveFade > 0 && crossfadeTrackIndexRef.current !== null) {
          const fadeProgress = Math.max(0, Math.min(1, (pos - stepSec) / effectiveFade));
          const eased = fadeProgress * fadeProgress * (3 - 2 * fadeProgress);
          safeSetVolume(primary, 1 - eased);
          safeSetVolume(secondary, eased);

          if (fadeProgress >= 0.995 || (primary && primary.ended)) {
            if (primary) {
              primary.pause();
              primary.muted = true;
              safeSetVolume(primary, 0);
            }
            primarySlotRef.current = primarySlotRef.current === "a" ? "b" : "a";
            const promotedIdx = crossfadeTrackIndexRef.current;
            crossfadeActiveRef.current = false;
            crossfadeTrackIndexRef.current = null;
            activeIndexRef.current = promotedIdx;
            setActiveIndex(promotedIdx);
            safeSetVolume(getPrimaryAudio(), 1);
            // Refresh playlist in the background so newly added weekly tracks pick up automatically.
            void syncWithServer(false);
            return {
              trackIndex: promotedIdx,
              positionSec: getPrimaryAudio()?.currentTime ?? 0,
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

        // Single-track loop fallback.
        if (primary && primary.ended) {
          try {
            primary.currentTime = 0;
          } catch {
            // ignore
          }
          void primary.play().catch(() => {});
          void syncWithServer(false);
        }

        return {
          trackIndex: idx,
          positionSec: pos,
          crossfadeNextIndex: null,
          crossfadeAlpha: 0,
        };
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
    ) => {
      const frames = track.frames;
      if (frames.length === 0) return;
      const cache = imageCacheRef.current;
      const sceneDur = Math.max(4.5, Math.min(7.5, track.durationSec / frames.length));
      const scenePos = (Math.max(0, posSec) / sceneDur) % frames.length;
      const sceneIdx = Math.floor(scenePos);
      const nextSceneIdx = (sceneIdx + 1) % frames.length;
      const localFrac = scenePos - sceneIdx;
      const fadeWindow = Math.min(0.18, 0.7 / sceneDur);

      const reduced = reducedMotionRef.current;
      // Subtle stepped ~6 fps stop-motion craft jitter & gentle drift.
      const jx = reduced ? 0 : seededNoise(stepClock, 1 + saltOffset) * 2.1;
      const jy = reduced ? 0 : seededNoise(stepClock, 2 + saltOffset) * 1.6;
      const rot = reduced ? 0 : seededNoise(stepClock, 3 + saltOffset) * 0.0068;
      const kenBurns = reduced ? 1.03 : 1.035 + 0.042 * localFrac;

      const beatFreq = (track.bpm || 120) / 60;
      const beatPulse = !reduced && isUnmutedRef.current
        ? Math.pow(0.5 + 0.5 * Math.cos(Math.PI * 2 * posSec * beatFreq), 4) * 0.012
        : 0;

      const currentImg = cache.get(frames[sceneIdx]);
      const nextImg = cache.get(frames[nextSceneIdx]);

      if (currentImg) {
        drawCoverImage(ctx, currentImg, w, h, kenBurns + beatPulse, jx, jy, rot, overallAlpha);
      }

      if (frames.length > 1 && localFrac > 1 - fadeWindow && nextImg) {
        const blend = (localFrac - (1 - fadeWindow)) / fadeWindow;
        const smooth = blend * blend * (3 - 2 * blend);
        const jx2 = reduced ? 0 : seededNoise(stepClock + 7, 4 + saltOffset) * 1.8;
        const jy2 = reduced ? 0 : seededNoise(stepClock + 7, 5 + saltOffset) * 1.4;
        drawCoverImage(ctx, nextImg, w, h, 1.03 + 0.01 * smooth, jx2, jy2, -rot * 0.5, overallAlpha * smooth);
      }
    };

    const renderFrame = (timestamp: number) => {
      rafId = window.requestAnimationFrame(renderFrame);
      // Throttle smoothly (~30 fps compositor, stepped 6 fps stop-motion feel inside).
      if (timestamp - lastDrawTime < 30) return;
      lastDrawTime = timestamp;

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

      // Update thin progress bar cleanly without triggering React re-renders.
      if (progressRef.current) {
        const pct = Math.max(0, Math.min(100, (state.positionSec / Math.max(1, track.durationSec)) * 100));
        progressRef.current.style.width = `${pct.toFixed(2)}%`;
      }

      // Warm charcoal-ivory base (never stark digital black).
      ctx.save();
      ctx.globalCompositeOperation = "source-over";
      ctx.fillStyle = "#efe8dc";
      ctx.fillRect(0, 0, w, h);

      // Gentle film-palette grade matching aldoleka.com warm ivory / peach / butter theme.
      ctx.filter = "saturate(0.92) contrast(0.96) brightness(1.04)";
      const stepClock = Math.floor((Date.now() / 1000) * 6);

      if (state.crossfadeNextIndex !== null && state.crossfadeAlpha > 0) {
        const nextTrack = pl.tracks[state.crossfadeNextIndex];
        drawTrackScene(track, state.positionSec, w, h, 1 - state.crossfadeAlpha * 0.65, 0, stepClock);
        if (nextTrack) {
          drawTrackScene(nextTrack, Math.max(0, state.crossfadeAlpha * pl.crossfadeSec), w, h, state.crossfadeAlpha, 19, stepClock);
        }
      } else {
        drawTrackScene(track, state.positionSec, w, h, 1, 0, stepClock);
      }

      ctx.filter = "none";

      // Lift deepest shadows toward warm sepia-paper so frames mesh seamlessly with #fffdf8 ivory.
      ctx.globalCompositeOperation = "screen";
      ctx.fillStyle = "rgba(54, 42, 34, 0.22)";
      ctx.fillRect(0, 0, w, h);

      // Subtle soft-light wash blending peach (#ffe4d9) and active track accent.
      ctx.globalCompositeOperation = "soft-light";
      ctx.fillStyle = "rgba(255, 228, 217, 0.28)";
      ctx.fillRect(0, 0, w, h);
      ctx.fillStyle = hexToRgba(track.accent, 0.22);
      ctx.fillRect(0, 0, w, h);

      // Subtle warm paper-edge vignette.
      ctx.globalCompositeOperation = "source-over";
      const vig = ctx.createRadialGradient(w * 0.5, h * 0.46, w * 0.22, w * 0.5, h * 0.5, w * 0.72);
      vig.addColorStop(0, "rgba(255, 250, 240, 0)");
      vig.addColorStop(0.75, "rgba(46, 35, 29, 0.08)");
      vig.addColorStop(1, "rgba(42, 31, 25, 0.24)");
      ctx.fillStyle = vig;
      ctx.fillRect(0, 0, w, h);

      // Soft bottom readability haze for the subtle listen pill.
      const bottomShade = ctx.createLinearGradient(0, h * 0.65, 0, h);
      bottomShade.addColorStop(0, "rgba(40, 30, 24, 0)");
      bottomShade.addColorStop(1, "rgba(38, 28, 22, 0.26)");
      ctx.fillStyle = bottomShade;
      ctx.fillRect(0, h * 0.65, w, h * 0.35);

      // Fine tactile film grain.
      const grain = grainCanvasRef.current;
      if (grain) {
        const pattern = ctx.createPattern(grain, "repeat");
        if (pattern) {
          ctx.globalAlpha = 0.22;
          ctx.fillStyle = pattern;
          ctx.fillRect(0, 0, w, h);
        }
      }

      ctx.restore();
      setCanvasReady((prev) => (prev ? prev : true));
    };

    rafId = window.requestAnimationFrame(renderFrame);
    return () => window.cancelAnimationFrame(rafId);
  }, [ensureAudioBlob, ensureAudioSrc, preloadTrackFrames, syncWithServer]);

  const currentTrack = playlist?.tracks[activeIndex % (playlist.tracks.length || 1)] ?? null;
  const posterUrl = currentTrack?.frames[0] ?? null;
  const accentColor = currentTrack?.accent ?? "#f7665d";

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
            ? `Mute live radio animation${currentTrack ? `, playing ${currentTrack.title}` : ""}`
            : `Click animation to listen to live radio${currentTrack ? `, now playing ${currentTrack.title}` : ""}`
        }
      >
        <span
          className="hero-radio-poster"
          style={posterUrl ? { backgroundImage: `url("${posterUrl}")` } : undefined}
          aria-hidden="true"
        />
        <canvas
          ref={canvasRef}
          className={`hero-radio-canvas${canvasReady ? " is-ready" : ""}`}
          aria-hidden="true"
        />
        <span className="hero-radio-tint" aria-hidden="true" />
        <span className="hero-radio-badge" aria-hidden="true">
          <span className="hero-radio-dot" />
          <span className="hero-radio-badge-text">{RADIO_BADGE_TEXT}</span>
        </span>
        <span className={`hero-radio-pill${isUnmuted ? " is-live" : ""}`} aria-hidden="true">
          {isUnmuted ? (
            <>
              <span className="hero-radio-bars">
                <i />
                <i />
                <i />
                <i />
              </span>
              <span>On air · Mute</span>
            </>
          ) : (
            <>
              <svg viewBox="0 0 24 24" width="13" height="13" fill="none" stroke="currentColor" strokeWidth="2.1" strokeLinecap="round" strokeLinejoin="round">
                <path d="M11 5 6 9H2v6h4l5 4V5z" />
                <path d="M22 9l-6 6" />
                <path d="M16 9l6 6" />
              </svg>
              <span>{statusError ?? "Click animation to listen"}</span>
            </>
          )}
        </span>
        <span className="hero-radio-progress" aria-hidden="true">
          <span ref={progressRef} />
        </span>
      </button>
      <figcaption className="hero-radio-meta">
        <span className="hero-radio-track">
          <strong>{currentTrack ? currentTrack.title : "Tuning in..."}</strong>
          {currentTrack ? <span className="hero-radio-mood">{currentTrack.mood}</span> : null}
        </span>
        {currentTrack ? (
          <span className="hero-radio-specs">
            {currentTrack.bpm} BPM{currentTrack.key ? ` · ${currentTrack.key}` : ""}
          </span>
        ) : null}
      </figcaption>
      <audio ref={audioARef} preload="none" muted playsInline />
      <audio ref={audioBRef} preload="none" muted playsInline />
    </figure>
  );
}
