// YouTube's own player for the song on the card, on its official IFrame API (docs/listening.md). Browser only.
import type { Tube } from "./listen-along.ts";

const HOST = "https://www.youtube-nocookie.com";
const API = "https://www.youtube.com/iframe_api";
const API_WAIT_MS = 15_000;

interface YTPlayer {
  loadVideoById(video: { videoId: string; startSeconds: number }): void;
  cueVideoById(video: { videoId: string }): void;
  playVideo(): void;
  pauseVideo(): void;
  seekTo(second: number, allowSeekAhead: boolean): void;
  setVolume(percent: number): void;
  mute(): void;
  unMute(): void;
  getPlayerState(): number;
  getCurrentTime(): number;
  getDuration(): number;
  getVideoUrl(): string;
  unloadModule(name: string): void;
  destroy(): void;
}

interface YTApi {
  Player: new (spot: HTMLElement, options: object) => YTPlayer;
}

declare global {
  interface Window {
    YT?: YTApi;
    onYouTubeIframeAPIReady?: () => void;
  }
}

let api: Promise<YTApi> | null = null;

function loadApi(): Promise<YTApi> {
  api ??= new Promise<YTApi>((resolve, reject) => {
    if (window.YT?.Player) return resolve(window.YT);
    const script = document.createElement("script");
    const lost = () => {
      api = null; // The next press tries again.
      script.remove();
      reject(new Error("YouTube's player did not load"));
    };
    const timer = window.setTimeout(lost, API_WAIT_MS);
    window.onYouTubeIframeAPIReady = () => {
      window.clearTimeout(timer);
      resolve(window.YT!);
    };
    script.src = API;
    script.onerror = lost;
    document.head.append(script);
  });
  return api;
}

export interface TubeSigns {
  /** This song may not play here. */
  onError(videoId: string): void;
  /** The browser wants another press first. */
  onHeld(): void;
  /** The player did not load at all. */
  onFail(): void;
}

export interface CardTube extends Tube {
  /** Has the player ready, silent and without starting anything (only Apple's browsers need that). */
  prepare(videoId: string): void;
}

export function makeTube(box: () => HTMLElement | null, locale: string, signs: TubeSigns): CardTube {
  let yt: YTPlayer | null = null;
  let ready = false;
  /** Counts the players, so a late answer for a closed one changes nothing. */
  let round = 0;
  let making = false;
  let wanted: string | null = null;
  let cued: string | null = null;
  let volume = 0;
  /** Paused before the player was there. */
  let hushed = false;

  // An iPhone has no volume of its own to turn, so silence is "muted" everywhere.
  const sound = () => {
    if (volume === 0) return yt?.mute();
    yt?.unMute();
    yt?.setVolume(volume);
  };

  // YouTube writes subtitles over a picture that starts muted, and leaves them there.
  const noSubtitles = () => {
    yt?.unloadModule("captions");
    yt?.unloadModule("cc");
  };

  const put = () => {
    if (!yt || !wanted) return;
    const waits = cued === wanted;
    cued = null;
    sound();
    // The song that lies ready starts inside the tap itself: that is what Safari asks for.
    if (waits) yt.playVideo();
    else yt.loadVideoById({ videoId: wanted, startSeconds: 0 });
  };

  const make = async () => {
    const mine = ++round;
    making = true;
    try {
      const { Player } = await loadApi();
      const place = box();
      if (mine !== round || !place) return;
      const spot = document.createElement("div");
      place.replaceChildren(spot);
      const first = wanted;
      const shown = first ?? cued;
      const player = new Player(spot, {
        host: HOST,
        width: "100%",
        height: "100%",
        videoId: shown,
        playerVars: {
          autoplay: first ? 1 : 0,
          mute: 1,
          controls: 0,
          disablekb: 1,
          fs: 0,
          rel: 0,
          playsinline: 1,
          iv_load_policy: 3,
          hl: locale,
          origin: window.location.origin,
        },
        events: {
          onReady: () => {
            if (mine !== round) return;
            ready = true;
            if (hushed) player.pauseVideo();
            else if (wanted !== first) put();
            else if (first) sound();
            else if (cued && cued !== shown) player.cueVideoById({ videoId: cued });
          },
          onError: () => {
            const videoId = wanted ?? cued;
            if (mine === round && videoId) signs.onError(videoId);
          },
          onAutoplayBlocked: () => mine === round && signs.onHeld(),
          // Said when its subtitles have loaded, for every song again.
          onApiChange: () => mine === round && noSubtitles(),
          onStateChange: ({ data }: { data: number }) => mine === round && data === 1 && noSubtitles(),
        },
      });
      yt = player;
    } catch {
      if (mine === round && wanted) signs.onFail();
    } finally {
      if (mine === round) making = false;
    }
  };

  return {
    prepare(videoId) {
      if (wanted || videoId === cued) return;
      cued = videoId;
      if (ready && yt) yt.cueVideoById({ videoId });
      else if (!making && !yt) void make();
    },
    load(videoId) {
      wanted = videoId;
      hushed = false;
      if (ready) put();
      else if (!making && !yt) void make();
    },
    play: () => {
      if (ready) yt?.playVideo();
    },
    pause: () => {
      if (ready) yt?.pauseVideo();
      else hushed = true;
    },
    seek: (second) => {
      if (ready) yt?.seekTo(second, true);
    },
    volume(percent) {
      volume = percent;
      if (ready) sound();
    },
    close() {
      round += 1;
      yt?.destroy();
      box()?.replaceChildren();
      yt = null;
      ready = making = hushed = false;
      wanted = cued = null;
    },
    read() {
      if (!yt || !ready) return null;
      return {
        videoId: /[?&]v=([\w-]{11})/.exec(yt.getVideoUrl() ?? "")?.[1] ?? "",
        state: yt.getPlayerState(),
        time: yt.getCurrentTime() || 0,
        length: yt.getDuration() || 0,
      };
    },
  };
}
