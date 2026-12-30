// A visitor listening along with Aldo (docs/listening.md): where a song starts, when the card goes over to his
// next one, when it waits and when it stops. No browser in here: the player, the clock and the answers come from outside.
import { LISTENING_POLL_MS, songEnd, type ListeningCardData } from "./listening.ts";

/** YouTube's numbers for what its player is doing. */
export const YT_ENDED = 0;
export const YT_PLAYING = 1;
export const YT_PAUSED = 2;
export const YT_BUFFERING = 3;
export const YT_CUED = 5;

/** This much beside him once the sound is there: put right, one time per song. */
const OFF_SEC = 2;
/** A jump inside a song takes about this long. */
const JUMP_LEAD_SEC = 0.5;
/** The same song has been started again when its start moved by more than the reader's corrections do. */
const AGAIN_SEC = 45;
/** We hear of his next song 15 to 45 seconds late. */
const WAIT_MS = 75_000;
const ASK_SOON_MS = 5_000;
/** YouTube draws its own signs over the picture for the first seconds after every start and jump. */
const CLEAN_MS = 4_700;
/** Nothing moves for this long: an advert or a question of YouTube's, which the visitor must be able to see. */
const STILL_MS = 1_500;
const SLOW_MS = 8_000;
const GIVE_UP_MS = 30_000;
/** After a jump YouTube sometimes keeps loading for ever; the same jump again helps. Not too often: a slow line needs time. */
const PUSH_AFTER_MS = [3_000, 9_000];
const PUSHED_MS = 500;
const FADE_MS = 700;

export interface Tube {
  /** Puts a song on, from its beginning. */
  load(videoId: string): void;
  play(): void;
  pause(): void;
  seek(second: number): void;
  /** 0 is silent, also on an iPhone, where a page cannot turn the volume. */
  volume(percent: number): void;
  close(): void;
  read(): { videoId: string; state: number; time: number; length: number } | null;
}

export type Phase = "closed" | "starting" | "playing" | "paused" | "waiting" | "over";

export interface AlongView {
  phase: Phase;
  /** The song the visitor is on; null while he has none on. */
  song: ListeningCardData | null;
  /** The card goes with Aldo, like a radio. */
  following: boolean;
  /** YouTube's picture may be seen: its spinner and pause sign are gone, or it shows something the visitor needs. */
  clear: boolean;
  /** The song that YouTube just refused. */
  refused: string | null;
  /** He put nothing on any more while the visitor waited. */
  stopped: boolean;
}

/** Where Aldo is in the song now, or null when that is unknown or he is not listening. */
export function placeNow(card: Pick<ListeningCardData, "status" | "atSec"> | null, sinceAnswerSec: number): number | null {
  return card?.status === "now" && card.atSec !== null ? card.atSec + Math.max(0, sinceAnswerSec) : null;
}

/** The second to jump to when the sound has just started beside him; null when it is close enough or he is almost done. */
export function correction(clock: number, place: number | null, joinUntilSec: number): number | null {
  if (place === null || Math.abs(clock - place) <= OFF_SEC || place > joinUntilSec) return null;
  return place + JUMP_LEAD_SEC;
}

/** Has he put something on that the visitor does not hear yet? Small moves of the start are only corrections. */
export function isNewPlay(
  card: Pick<ListeningCardData, "status" | "videoId">,
  startedAt: number | null,
  heard: { videoId: string; startedAt: number | null },
): boolean {
  if (card.status !== "now") return false;
  if (card.videoId !== heard.videoId) return true;
  return startedAt !== null && heard.startedAt !== null && startedAt - heard.startedAt > AGAIN_SEC;
}

/** How long until the next question: soon while a next song can be there any moment. */
export function askAgainMs(phase: Phase, following: boolean, place: number | null, joinUntilSec: number): number {
  const hisSongIsOver = following && phase === "playing" && place !== null && joinUntilSec > 0 && place >= songEnd(joinUntilSec);
  return phase === "waiting" || hisSongIsOver ? ASK_SOON_MS : LISTENING_POLL_MS;
}

/** The song on the card: the visitor's own while he has one on, otherwise Aldo's. One that is over makes room for Aldo's next. */
export function songOnCard(view: Pick<AlongView, "phase" | "song">, latest: ListeningCardData | null): ListeningCardData | null {
  return view.phase === "over" ? (latest ?? view.song) : (view.song ?? latest);
}

/** One visitor. The card tells it what is pressed and answered, and shows its view. */
export class ListenAlong {
  private phase: Phase = "closed";
  private song: ListeningCardData | null = null;
  private following = false;
  private clear = false;
  private refused: string | null = null;
  private stopped = false;

  private readonly tube: Tube;
  private readonly onChange: (view: AlongView) => void;
  private readonly now: () => number;

  private readonly blocked = new Set<string>();
  private aldo: ListeningCardData | null;
  private answeredAt: number;
  /** When Aldo started the song the visitor hears, in seconds on this clock. */
  private startedAt: number | null = null;
  /** The visitor asked for this song, instead of the card going over to it. */
  private asked = false;
  /** How often the place may still be put right. */
  private jumps = 0;
  private pushes = 0;
  private from = 0;
  private last = -1;
  private loadedAt = 0;
  private movedAt = 0;
  private stillSince = 0;
  private cleanAt = 0;
  private pausedAt = 0;
  private waitSince = 0;
  private fadeAt: number | null = null;

  constructor(
    tube: Tube,
    onChange: (view: AlongView) => void,
    first: ListeningCardData | null,
    now: () => number = Date.now,
  ) {
    this.tube = tube;
    this.onChange = onChange;
    this.now = now;
    this.aldo = first;
    this.answeredAt = now();
  }

  get view(): AlongView {
    const { phase, song, following, clear, refused, stopped } = this;
    return { phase, song, following, clear, refused, stopped };
  }

  /** Something may be heard, or is about to be: keep asking, also in a hidden tab. */
  get busy(): boolean {
    return this.phase === "starting" || this.phase === "playing" || this.phase === "waiting";
  }

  get askAgainMs(): number {
    return askAgainMs(this.phase, this.following, this.place(), this.aldo?.joinUntilSec ?? 0);
  }

  /** How far the song is, from 0 to 1; null while that is unknown. */
  get progress(): number | null {
    const heard = this.phase === "closed" ? null : this.tube.read();
    if (!heard || heard.videoId !== this.song?.videoId || !(heard.length > 0)) return null;
    return Math.min(1, Math.max(0, heard.time / heard.length));
  }

  canPlay(card: ListeningCardData): boolean {
    return card.embeddable !== false && !this.blocked.has(card.videoId);
  }

  /** The visitor asks for the song on the card: with Aldo while he listens, otherwise once from the beginning. */
  press(card: ListeningCardData) {
    this.start(card, card.status === "now", true);
  }

  /** The whole card is one button: a tap plays the song on it, the next one pauses it. */
  tap(latest: ListeningCardData | null) {
    const card = songOnCard(this.view, latest);
    if (!card) return;
    const another = this.phase === "over" && card.videoId !== this.song?.videoId;
    if (this.phase === "closed" || another) this.press(card);
    else this.toggle();
  }

  /** Pause, and play again. */
  toggle() {
    if (this.phase === "starting" || this.phase === "playing") {
      this.pausedAt = this.now();
      this.set({ phase: "paused", clear: false });
      this.tube.pause();
    } else if (this.phase === "waiting") {
      this.set({ phase: "over" });
    } else if (this.phase === "paused") {
      this.resume();
    } else if (this.phase === "over" && this.song) {
      const his = this.aldo;
      const together = this.following || his?.videoId === this.song.videoId;
      if (his?.status === "now" && together && this.canPlay(his)) this.press(his);
      else this.start(this.song, false, true);
    }
  }

  close() {
    if (this.phase === "closed") return;
    this.set({ phase: "closed", song: null, following: false, clear: false, stopped: false });
    this.tube.close();
  }

  /** The site answered. */
  heard(card: ListeningCardData | null) {
    this.aldo = card;
    this.answeredAt = this.now();
    if (this.refused && card?.videoId !== this.refused) this.set({ refused: null });
    this.goWithHim();
  }

  /** The site did not answer: waiting still has an end. */
  unheard() {
    this.goWithHim();
  }

  /** YouTube refuses this song. Before a press that only means that the card cannot be played. */
  error(videoId: string) {
    this.blocked.add(videoId);
    const isOn = this.phase === "starting" || this.phase === "playing" || this.phase === "paused";
    if (isOn && videoId === this.song?.videoId) this.refuse();
    else this.onChange(this.view);
  }

  /** The player itself did not load, or nothing came out of it. */
  fail() {
    if (this.song && this.busy) this.refuse();
  }

  /** The browser wants another press before it lets the sound through. */
  held() {
    if (this.phase !== "starting") return;
    this.pausedAt = this.now();
    this.set({ phase: "paused" });
  }

  /** Called a few times a second. Everything is judged by the clock of the video itself: during an advert it stands still. */
  tick() {
    this.fade();
    if (!this.song || this.phase === "closed" || this.phase === "waiting" || this.phase === "over") return;
    const now = this.now();
    const heard = this.tube.read();
    const ours = heard !== null && heard.videoId === this.song.videoId ? heard : null;
    const state = ours?.state ?? null;
    const time = ours?.time ?? -1;
    const moves = state === YT_PLAYING && this.last >= 0 && time > this.last;
    if (ours) this.last = time;

    if (this.phase === "paused") {
      // Played again on the picture itself, or with a key on the headphones.
      if (moves && now - this.pausedAt > 1000) this.resume();
      return;
    }
    if (moves) this.movedAt = now;

    if (this.phase === "starting") {
      const since = now - this.loadedAt;
      // Right after a jump or a new song the player still tells where it was before.
      if (moves && time >= this.from - 1.5 && time <= this.from + 8 + since / 1000) return this.sound(time, now);
      if (state === YT_ENDED && since > 5000) return this.end();
      if ((state === YT_PAUSED || state === YT_CUED) && since > 3000) return this.held();
      // An advert may go by another name than the song's.
      const runs = heard?.state === YT_PLAYING;
      this.stillSince = runs ? this.stillSince || now : 0;
      if (state === YT_BUFFERING && since > PUSH_AFTER_MS[this.pushes]) this.push();
      if (!this.clear && ((runs && now - this.stillSince > STILL_MS) || (heard && since > SLOW_MS))) this.set({ clear: true });
      if (!runs && since > GIVE_UP_MS) this.fail();
      return;
    }

    if (state === YT_ENDED) return this.end();
    if (state === YT_PAUSED && now - this.movedAt >= PUSHED_MS) {
      this.pausedAt = now;
      return this.set({ phase: "paused", clear: false });
    }
    if (!this.clear && now >= this.cleanAt) this.set({ clear: true });
  }

  private place(): number | null {
    return placeNow(this.aldo, (this.now() - this.answeredAt) / 1000);
  }

  private hisStart(): number | null {
    const place = this.place();
    return place === null ? null : this.now() / 1000 - place;
  }

  private start(card: ListeningCardData, following: boolean, asked: boolean) {
    this.startedAt = following ? this.hisStart() : null;
    this.asked = asked;
    // From the beginning, silent, and then to his place: started in the middle, YouTube lets some songs hang for 20 seconds.
    this.jumps = following ? 2 : 0;
    this.launch(0);
    this.set({ phase: "starting", song: card, following, clear: false, refused: null, stopped: false });
    this.tube.load(card.videoId);
  }

  /** From here on the clock of the video has to move past `from` before it counts as sound. */
  private launch(from: number) {
    this.from = from;
    this.last = -1;
    this.stillSince = 0;
    this.pushes = 0;
    this.loadedAt = this.now();
    this.fadeAt = null;
    this.tube.volume(0);
  }

  private resume() {
    const his = this.aldo;
    if (!this.song) return;
    if (this.following && his?.status === "now" && this.canPlay(his)) {
      if (this.isNew(his)) return this.press(his);
      this.jumps = 1;
    } else {
      this.jumps = 0;
    }
    const heard = this.tube.read();
    if (heard?.videoId !== this.song.videoId) return this.start(this.song, this.following && his?.status === "now", true);
    const place = this.jumps ? correction(heard.time, this.place(), his?.joinUntilSec ?? 0) : null;
    this.asked = true;
    this.launch(place ?? heard.time);
    this.set({ phase: "starting", clear: false });
    if (place !== null) this.tube.seek(place);
    this.tube.play();
  }

  private push() {
    this.pushes += 1;
    const place = this.from > 0 && this.following ? this.place() : null;
    if (place !== null && place <= (this.aldo?.joinUntilSec ?? 0)) this.from = place + JUMP_LEAD_SEC;
    this.last = -1;
    this.tube.seek(this.from);
  }

  /** The first sound: beside him, so jump; or together, so let it be heard. */
  private sound(time: number, now: number) {
    if (this.jumps > 0) {
      this.jumps -= 1;
      const to = correction(time, this.place(), this.aldo?.joinUntilSec ?? 0);
      if (to !== null) {
        this.launch(to);
        this.tube.seek(to);
        return;
      }
    }
    this.fadeAt = now;
    this.movedAt = now;
    this.cleanAt = now + CLEAN_MS;
    this.set({ phase: "playing" });
  }

  private end() {
    if (!this.following) return this.set({ phase: "over", clear: false });
    this.wait();
    this.goWithHim();
  }

  private wait() {
    this.waitSince = this.now();
    this.set({ phase: "waiting", clear: false });
  }

  private refuse() {
    const { asked, song } = this;
    if (this.following && !asked) return this.wait();
    this.set({ phase: "closed", song: null, following: false, clear: false, refused: song?.videoId ?? null });
    this.tube.close();
  }

  private isNew(card: ListeningCardData): boolean {
    return !!this.song && isNewPlay(card, this.hisStart(), { videoId: this.song.videoId, startedAt: this.startedAt });
  }

  private goWithHim() {
    if (!this.following || !this.busy) return;
    const his = this.aldo;
    if (his && this.isNew(his)) {
      if (this.canPlay(his)) return this.start(his, true, false);
      if (this.phase === "waiting") this.set({ song: his });
    }
    if (this.phase !== "waiting") return;
    const place = this.place();
    const hisSongRuns =
      his?.status === "now" && !this.canPlay(his) && (place === null || !his.joinUntilSec || place < songEnd(his.joinUntilSec));
    if (hisSongRuns) this.waitSince = this.now();
    else if (this.now() - this.waitSince >= WAIT_MS) this.set({ phase: "over", stopped: true });
  }

  private fade() {
    if (this.fadeAt === null) return;
    const part = Math.min(1, (this.now() - this.fadeAt) / FADE_MS);
    this.tube.volume(Math.round(part * 100));
    if (part === 1) this.fadeAt = null;
  }

  private set(change: Partial<AlongView>) {
    const before = this.view;
    Object.assign(this, change);
    if ((Object.keys(change) as (keyof AlongView)[]).some((key) => before[key] !== change[key])) this.onChange(this.view);
  }
}
