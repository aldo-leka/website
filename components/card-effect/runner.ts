// Moves the shaders on the music cards: one clock and one painter for every card on the page (docs/listening.md).
import { coverColours } from "./colours.ts";
import { Painter, type Cover, type Frame } from "./painter.ts";
import type { CardShader, Look, Rgb } from "./shader.ts";

const FRAME_MS = 1000 / 30;
const MAX_RATIO = 2;
/** How far a canvas reaches past the card, and past the sleeve in parts of its size. */
const ROOM = 22;
const ART_ROOM = 0.22;
const TAP_MS = 1500;
const AWAY_MS = 1400;
const BACK_MS = 450;
const CHANGE_MS = 2400;
const TURN_MS = 3600;
/** Slower than this for a while: fewer pixels. */
const HEAVY_MS = 52;
const HEAVY_FRAMES = 24;
/** Slower than this, again and again: not even a quarter of the pixels would help, and the ordinary cards are better. */
const STUCK_MS = 180;
const STUCK_FRAMES = 10;
/** Nobody has touched the page for so long and no song runs: the shine stands still until somebody does. */
const SLEEP_MS = 60_000;

/** What the card is doing, told by whoever owns it. */
export interface Showing {
  coverUrl: string | null;
  /** The visitor has a song on, running or not. */
  open: boolean;
  /** The song runs, or is about to. */
  runs: boolean;
  /** YouTube's picture is ready: the cover has to go. */
  clear: boolean;
}

const covers = new Map<string, Promise<Cover | null>>();

function loadCover(url: string): Promise<Cover | null> {
  let known = covers.get(url);
  if (!known) {
    known = new Promise((resolve) => {
      const picture = new Image();
      picture.onload = () => {
        const small = document.createElement("canvas");
        small.width = small.height = 24;
        const pen = small.getContext("2d", { willReadFrequently: true });
        if (!pen) return resolve(null);
        pen.drawImage(picture, 0, 0, 24, 24);
        resolve({ picture, colours: coverColours(pen.getImageData(0, 0, 24, 24).data) });
      };
      picture.onerror = () => {
        covers.delete(url);
        resolve(null);
      };
      picture.src = url;
    });
    covers.set(url, known);
  }
  return known;
}

const colours = new Map<string, Rgb>();

/** A colour as the page's style sheet writes it, whatever way it is written. */
function readColour(style: CSSStyleDeclaration, name: string, otherwise: string): Rgb {
  const written = style.getPropertyValue(name).trim() || otherwise;
  let known = colours.get(written);
  if (!known) {
    const pen = document.createElement("canvas").getContext("2d", { willReadFrequently: true });
    if (!pen) return [1, 1, 1];
    pen.fillStyle = otherwise;
    pen.fillStyle = written;
    pen.fillRect(0, 0, 1, 1);
    const [r, g, b] = pen.getImageData(0, 0, 1, 1).data;
    known = [r / 255, g / 255, b / 255];
    colours.set(written, known);
  }
  return known;
}

const towards = (value: number, goal: number, step: number) => (value < goal ? Math.min(goal, value + step) : Math.max(goal, value - step));
const clamp = (x: number) => Math.min(1, Math.max(0, x));

/** One music card with one shader. */
export class CardPicture {
  readonly shader: CardShader;
  inSight = false;
  drawn = false;
  cover: Cover | null = null;
  before: Cover | null = null;

  private readonly card: HTMLElement;
  private readonly back: HTMLCanvasElement;
  private readonly art: HTMLCanvasElement;
  private readonly seed: number;
  private readonly progress: () => number | null;
  private backPen: CanvasRenderingContext2D | null = null;
  private artPen: CanvasRenderingContext2D | null = null;
  private showing: Showing = { coverUrl: null, open: false, runs: false, clear: false };
  private url: string | null = null;
  private tap = 0;
  private away = 0;
  private play = 0;
  private spin = 0;
  private change = 1;
  private song = 0;

  constructor(card: HTMLElement, back: HTMLCanvasElement, art: HTMLCanvasElement, shader: CardShader, seed: number, progress: () => number | null) {
    this.card = card;
    this.back = back;
    this.art = art;
    this.shader = shader;
    this.seed = seed;
    this.progress = progress;
  }

  show(showing: Showing) {
    if (showing.runs && !this.showing.runs) this.tap = 0;
    this.showing = showing;
    const { coverUrl } = showing;
    if (coverUrl === this.url) return;
    this.url = coverUrl;
    if (!coverUrl) return this.off();
    void loadCover(coverUrl).then((cover) => {
      if (this.url !== coverUrl) return;
      if (!cover) return this.off();
      this.before = this.cover ?? cover;
      this.cover = cover;
      this.change = this.before === cover ? 1 : 0;
      runner.wake();
    });
  }

  /** The ordinary card again. */
  off() {
    this.cover = this.before = null;
    this.hide();
  }

  hide() {
    this.drawn = false;
    delete this.card.dataset.effect;
    // Canvases that nobody sees give their memory back.
    this.back.width = this.back.height = this.art.width = this.art.height = 0;
  }

  /** Everything the shader wants to know, read from the card as it lies on the page now. */
  look(time: number, still: boolean): Look {
    const { card } = this;
    const rect = (selector: string): [number, number, number, number] => {
      const found = card.querySelector<HTMLElement>(selector);
      if (!found) return [0, 0, 0, 0];
      let x = card.clientLeft;
      let y = card.clientTop;
      for (let at: HTMLElement | null = found; at && at !== card; at = at.offsetParent as HTMLElement | null) {
        x += at.offsetLeft;
        y += at.offsetTop;
      }
      return [x, y, found.offsetWidth, found.offsetHeight];
    };
    const disc = rect(".listening-disc");
    const place = card.getBoundingClientRect();
    const { cover, before } = this;
    const mix = still ? 1 : clamp(this.change);
    const style = getComputedStyle(card);
    const five = new Float32Array(cover!.colours.length);
    for (let i = 0; i < five.length; i++) five[i] = before!.colours[i] * (1 - mix) + cover!.colours[i] * mix;
    const { runs, clear } = this.showing;
    return {
      card: [card.offsetWidth, card.offsetHeight],
      sleeve: rect(".listening-cover"),
      disc: [disc[0] + disc[2] / 2, disc[1] + disc[3] / 2, disc[2] / 2],
      line: rect(".listening-line"),
      text: rect(".listening-text"),
      stamp: rect(".cork-stamp"),
      time,
      tap: still ? 1 : this.tap,
      away: still ? Number(clear) : this.away,
      play: still ? Number(runs) : this.play,
      spin: this.spin,
      progress: this.song,
      change: mix,
      // In the living page the foil runs in the same light as everything else.
      view: still ? 0 : window.livingBody && document.documentElement.dataset.living === "lit" ? window.livingBody.farFrom(place.left + place.width / 2, place.top + place.height / 2) : 1 - (2 * (place.top + place.height / 2)) / Math.max(1, window.innerHeight),
      seed: this.seed,
      dir: style.direction === "rtl" ? -1 : 1,
      // The card is a sheet on the wall: in the dark the two are not the same colour.
      paper: readColour(style, style.getPropertyValue("--sheet") ? "--sheet" : "--paper", "#fffdf8"),
      ink: readColour(style, "--ink", "#202126"),
      edge: readColour(style, "--line", "#e2dfd7"),
      colours: five,
    };
  }

  step(ms: number) {
    const { open, runs, clear } = this.showing;
    this.tap = Math.min(1, this.tap + ms / TAP_MS);
    this.away = towards(this.away, Number(clear), ms / (clear ? AWAY_MS : BACK_MS));
    this.play = towards(this.play, Number(runs), ms / 900);
    this.spin = (this.spin + (this.play * ms * 2 * Math.PI) / TURN_MS) % (2 * Math.PI * 1000);
    this.change = Math.min(1, this.change + ms / CHANGE_MS);
    this.song = this.progress() ?? (open ? this.song : 0);
  }

  paint(painter: Painter, time: number, ratio: number, still: boolean, change?: Partial<Look>) {
    const { cover, before, card, shader } = this;
    if (!cover || !before) return;
    this.backPen ??= this.back.getContext("2d");
    this.artPen ??= this.art.getContext("2d");
    if (!this.backPen || !this.artPen) return;
    const look = { ...this.look(time, still), ...change };
    const [width, height] = look.card;
    if (!width) return;
    const place = (canvas: HTMLCanvasElement, frame: Frame) => {
      canvas.style.left = `${frame.x - card.clientLeft}px`;
      canvas.style.top = `${frame.y - card.clientTop}px`;
      canvas.style.width = `${frame.width}px`;
      canvas.style.height = `${frame.height}px`;
    };
    // Not past the side of the page: that would make a phone scroll sideways.
    const { left, right } = card.getBoundingClientRect();
    const room = (free: number) => Math.min(ROOM, Math.max(0, Math.floor(free) - 1));
    const x = -room(left);
    const behind = { x, y: -ROOM, width: width - x + room(document.documentElement.clientWidth - right), height: height + 2 * ROOM, ratio };
    place(this.back, behind);
    painter.paint(this.backPen, 0, shader, behind, look, cover, before);
    // Nothing of ours lies on YouTube's picture once it is there.
    const gone = look.away >= 1;
    this.art.style.visibility = gone ? "hidden" : "";
    if (!gone) {
      const [sx, sy, w, h] = look.sleeve;
      const more = Math.round(w * ART_ROOM);
      const front = { x: sx - more, y: sy - more, width: w + 2 * more, height: h + 2 * more, ratio };
      place(this.art, front);
      painter.paint(this.artPen, 1, shader, front, look, cover, before);
    }
    if (!this.drawn) {
      this.drawn = true;
      // Not a class: React writes the card's classes anew when a song starts.
      card.dataset.effect = shader.ownsPaper ? "own-paper" : "on";
    }
  }

  get element() {
    return this.card;
  }

  get running() {
    return this.showing.runs;
  }
}

class Runner {
  painter: Painter | null = null;
  readonly pictures = new Set<CardPicture>();
  /** For measuring: how long the painting of the last frame took, and the time between two frames. */
  readonly measured = { paint: 0, between: 0, frames: 0 };
  private started = false;
  private watcher: IntersectionObserver | null = null;
  private calm: MediaQueryList | null = null;
  private raf = 0;
  private last = 0;
  private heavy = 0;
  private stuck = 0;
  private touchedAt = 0;
  private ratio = MAX_RATIO;

  add(picture: CardPicture): () => void {
    if (!this.started) {
      this.started = true;
      this.painter = Painter.create(
        () => this.pictures.forEach((one) => one.hide()),
        () => this.wake(),
      );
      this.calm = window.matchMedia("(prefers-reduced-motion: reduce)");
      this.calm.addEventListener("change", () => this.wake());
      const touched = () => {
        this.touchedAt = performance.now();
        this.wake();
      };
      touched();
      for (const what of ["resize", "scroll", "pointermove", "pointerdown", "keydown", "focus"]) window.addEventListener(what, touched, { passive: true });
      window.matchMedia("(prefers-color-scheme: dark)").addEventListener("change", () => this.wake());
      this.watcher = new IntersectionObserver(
        (entries) => {
          for (const entry of entries) {
            const one = [...this.pictures].find((each) => each.element === entry.target);
            if (!one) continue;
            one.inSight = entry.isIntersecting;
            if (!one.inSight && one.drawn) one.hide();
          }
          this.wake();
        },
        { rootMargin: "80px 0px" },
      );
    }
    this.pictures.add(picture);
    this.watcher?.observe(picture.element);
    return () => {
      this.pictures.delete(picture);
      this.watcher?.unobserve(picture.element);
      picture.hide();
    };
  }

  wake() {
    if (!this.raf && this.painter) this.raf = requestAnimationFrame(this.frame);
  }

  private frame = (now: number) => {
    this.raf = 0;
    const { painter } = this;
    if (!painter || painter.lost) return;
    const cards = [...this.pictures].filter((one) => one.inSight && one.cover);
    if (!cards.length) {
      this.last = 0;
      return; // Woken again by the next card in sight.
    }
    const still = this.calm?.matches === true;
    const gap = this.last ? now - this.last : FRAME_MS;
    if (gap < FRAME_MS - 3) {
      this.raf = requestAnimationFrame(this.frame);
      return;
    }
    this.last = now;
    // After a pause (a hidden tab) time goes on where it was.
    const ms = Math.min(gap, 100);
    if (!this.weigh(gap)) {
      this.painter = null;
      this.pictures.forEach((one) => one.hide());
      return;
    }
    const before = performance.now();
    let waiting = false;
    for (const one of cards) {
      if (!painter.ready(one.shader)) {
        waiting = true;
        continue;
      }
      one.step(ms);
      const ratio = Math.min(window.devicePixelRatio || 1, this.ratio);
      one.paint(painter, still ? (one.shader.still ?? 8) : now / 1000, ratio, still);
    }
    const shown = new Set<Cover>();
    for (const { cover, before: old } of this.pictures) {
      if (cover) shown.add(cover);
      if (old) shown.add(old);
    }
    painter.keep(shown);
    this.measured.paint = performance.now() - before;
    this.measured.between = gap;
    this.measured.frames += 1;
    // Without motion one picture is enough; the next one comes when something changes.
    const asleep = now - this.touchedAt > SLEEP_MS && !cards.some((one) => one.running);
    if ((!still && !asleep) || waiting) this.raf = requestAnimationFrame(this.frame);
    else this.last = 0;
  };

  /** A slow computer gets fewer pixels instead of fewer pictures. False when it is too slow for that as well. */
  private weigh(gap: number): boolean {
    this.stuck = gap > STUCK_MS ? this.stuck + 1 : Math.max(0, this.stuck - 1);
    this.heavy = gap > HEAVY_MS ? this.heavy + 1 : Math.max(0, this.heavy - 1);
    if (this.heavy >= HEAVY_FRAMES && this.ratio > 1) {
      this.heavy = 0;
      this.ratio = this.ratio > 1.5 ? 1.5 : 1;
    }
    return this.stuck < STUCK_FRAMES;
  }
}

export const runner = new Runner();
