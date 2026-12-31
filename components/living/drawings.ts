// The drawings on the wall, one by one: which wave has reached which drawing, how far it is with its trick, and how it hangs
// now. Works out two small tables for each picture: how those hang that only hang there (wall.ts draws them), and everything
// about the few that are up to something (stage.ts draws those). See docs/living.md.
import { PLACES } from "./places.ts";
import { BITS, LINE, PAINT, PLAIN, Pose, STARRY, TRICKS, type Joint, type Rig, type Trick } from "./tricks.ts";
import type { Wave } from "./wave.ts";

/** The most repeats of the wallpapers on one canvas, and the most drawings that can be up to something at the same time. */
const MOST_ROWS = 64;
export const MOST_ACTS = 96;
/** A wave stays known until the last drawing it reached is calm again. */
const LONGEST_TRICK = 2_000;
/** Left alone, one drawing after the other plays by itself: so long between two of them (a small screen, a large one), and up to twice as long. */
const APART_MS = [1_150, 700] as const;
/** The page has stood still for so long. */
const ALONE_MS = 1_200;
/** Or so many pixels have gone by. */
const APART_PX = 240;
/** The mouse goes from one to the other. */
const TOUCH_MS = 260;
/** Nobody plays by itself again before so long. */
const AGAIN_MS = 9_000;
/** With so much of it behind words or numbers a drawing is only pushed a little: no trick, no light, not larger (Jimmy, 30 December 2026). */
const IN_FRONT = 0.14;
/** By itself it is softer than when a wave comes by. */
const SOFT = 0.45;

/** What all drawings share in this picture. */
export interface Scene {
  /** How wide the page is, and which part of it the canvas covers. */
  page: number;
  top: number;
  bottom: number;
  scroll: number;
  /** The clock of the light in seconds, and that of the waves in milliseconds. */
  time: number;
  now: number;
  light: { x: number; y: number; turn: number; size: number };
  /** Not 0: nothing moves, and the light lies in streaks on the page, so far apart. */
  streaks: number;
  /** How high the screen is, how long ago somebody touched the page, and where the mouse has just moved, on the page. */
  view: number;
  alone: number;
  mouse: { x: number; y: number } | null;
  /** Fast enough for tricks, and fast enough to play without being asked. */
  tricks: boolean;
  lively: boolean;
  /** Another number whenever the page has changed: then the next two have to be asked again. */
  layout: number;
  /** How much of a square of the page lies behind words or a graph, from 0 to 1. */
  covered: (x: number, y: number, half: number) => number;
  /** Is there a map, a graph or a number at this place? A drawing in the middle of it does not hang there at all. */
  cleared: (x: number, y: number) => boolean;
}
interface Piece { x: number; y: number; id: number; rig: Rig; trick: Trick; side: number }
interface Free { key: number; x: number; y: number }
interface Sheet { number: number; units: readonly [number, number]; pieces: Piece[] }

/** What the picture needs to find a drawing in the tables: units across and down, repeats beside each other, first row; first
 * repeat; and which of those that act are of this wallpaper: from, how many. */
export interface Found { wall: [number, number, number, number]; first: [number, number]; acts: [from: number, count: number] }

const spring = (t: number, fast: number, stiff: number) => (t <= 0 ? 0 : Math.exp(-stiff * t) * Math.sin(fast * t));

/** The line drawings are turned and of several sizes: their joints in the units of the sheet. */
function hang(rig: Rig, unit: number, turn: number): Rig {
  const c = Math.cos(turn) * unit, s = Math.sin(turn) * unit;
  const at = ([x, y]: readonly [number, number]) => [(x - 32) * c - (y - 32) * s, (x - 32) * s + (y - 32) * c] as const;
  return {
    parts: rig.parts.map((one): Joint => ({ ...one, at: at(one.at), fill: one.fill && at(one.fill) })),
    spot: rig.spot && at(rig.spot),
    foot: rig.foot && at(rig.foot),
    way: rig.way === undefined ? undefined : rig.way + turn,
    shut: rig.shut,
    far: rig.far,
    line: rig.line,
  };
}

const NOTHING: Rig = { parts: [], foot: [0, 75] };
const sheets = new Map<string, Sheet>();
function sheetOf(name: string): Sheet {
  const known = sheets.get(name);
  if (known) return known;
  const { units, pieces } = PLACES[name];
  const paint = name === "watercolour";
  const rigs = paint ? PAINT : name === "constellations" ? STARRY : LINE;
  const sheet = {
    number: sheets.size,
    units,
    pieces: pieces.map(([title, x, y, unit, turn], i) => {
      const own = rigs[title];
      return { x, y, id: i + 1, rig: own ? (paint ? own : hang(own, unit, turn)) : NOTHING, trick: TRICKS[title] ?? PLAIN, side: i % 2 ? 1 : -1 };
    }),
  };
  sheets.set(name, sheet);
  return sheet;
}

export class Drawings {
  /** Aside, tilt, and the light on it; the light is below zero when nothing is to be drawn there. */
  readonly wide = 43;
  readonly high = MOST_ROWS;
  readonly table = new Float32Array(this.wide * MOST_ROWS * 4);
  rows = 0;
  /** See `write()` in tricks.ts. */
  readonly acts = new Float32Array(BITS * MOST_ACTS * 4);
  acting = 0;
  private readonly pose = new Pose();
  private hits: Wave[] = [];
  private able = false;
  /** Those that play without a wave: since when. */
  private readonly solo = new Map<number, number>();
  /** How much of each drawing lies behind words; below zero: it hangs before a graph and is not there. */
  private readonly behind = new Map<number, number>();
  private layout = -1;
  private soloAt = 0;
  private soloScroll = 0;
  private touchedAt = 0;
  private dice = 7;
  /** The wall is a little slower than the hand that scrolls it: how far behind, and how fast it catches up. */
  private lag = { y: 0, speed: 0, scroll: NaN, at: 0 };

  hit(wave: Wave) {
    this.hits = [...this.hits.slice(-15), wave];
  }

  /** Is there a wave under way, a drawing with its trick after it, or a wall that still swings? */
  alive(now: number) {
    return Math.abs(this.lag.y) + Math.abs(this.lag.speed) * 0.1 > 0.004 || this.hits.some((one) => now - one.since < one.lasts + LONGEST_TRICK);
  }

  /** Is one playing by itself? */
  playing(now: number) {
    for (const since of this.solo.values()) if (now - since < LONGEST_TRICK) return true;
    return false;
  }

  /** `able`: is the stage there for them? */
  begin({ now, streaks, scroll, layout }: Scene, able: boolean) {
    this.rows = 0;
    this.acting = 0;
    this.able = able;
    if (layout !== this.layout || this.behind.size > 4_000) this.behind.clear();
    this.layout = layout;
    // An earlier wave decides who was busy when the next one came, so it is forgotten late.
    this.hits = streaks || !able ? [] : this.hits.filter((one) => now - one.since < one.lasts + 2 * LONGEST_TRICK);
    for (const [key, since] of this.solo) if (streaks || now - since > AGAIN_MS || now < since) this.solo.delete(key);
    const { lag } = this;
    const ms = Math.min(60, Math.max(0, now - lag.at));
    const way = streaks || Number.isNaN(lag.scroll) ? 0 : Math.max(-140, Math.min(140, scroll - lag.scroll));
    lag.speed += way * 0.22;
    for (let left = ms / 1000; left > 0; left -= 0.008) {
      const step = Math.min(left, 0.008);
      lag.speed -= (lag.y * 210 + lag.speed * 11) * step;
      lag.y += lag.speed * step;
    }
    if (streaks) lag.y = lag.speed = 0;
    lag.scroll = scroll;
    lag.at = now;
  }

  private chance() {
    this.dice = (this.dice * 16807) % 2147483647;
    return this.dice / 2147483647;
  }

  /** Is it time for one to play without a wave: when the page has stood still for a while, when enough of it has gone by, or under the mouse? */
  private due({ now, alone, scroll, mouse }: Scene) {
    return Math.abs(scroll - this.soloScroll) > APART_PX || (alone > ALONE_MS && now > this.soloAt) || (!!mouse && now - this.touchedAt > TOUCH_MS);
  }

  private invite(free: Free[], scene: Scene) {
    const { now, scroll, mouse } = scene;
    // Where only a few hang freely they take turns faster.
    const again = Math.min(AGAIN_MS, 1_800 + 900 * free.length);
    const fresh = free.filter((one) => now - (this.solo.get(one.key) ?? -Infinity) > again);
    const under = mouse && now - this.touchedAt > TOUCH_MS && fresh.find((one) => Math.hypot(one.x - mouse.x, one.y - mouse.y) < 46);
    if (under) {
      this.solo.set(under.key, now);
      this.touchedAt = now;
      return;
    }
    if (Math.abs(scroll - this.soloScroll) <= APART_PX && (scene.alone <= ALONE_MS || now <= this.soloAt)) return;
    this.soloScroll = scroll;
    this.soloAt = now + APART_MS[scene.page > 640 ? 1 : 0] * (1 + this.chance());
    const one = fresh[Math.floor(this.chance() * fresh.length)];
    if (one) this.solo.set(one.key, now);
  }

  /** Every drawing between the top and the bottom of the canvas. `size`: the width of one repeat of the wallpaper. */
  add(name: string, size: number, scene: Scene): Found {
    const { page, top, bottom, scroll, time, light, streaks, view, now, covered, cleared } = scene;
    const { number, units, pieces } = sheetOf(name);
    const { table, wide, pose } = this;
    const scale = size / units[0];
    const tall = units[1] * scale;
    const firstX = -1, firstY = Math.floor(top / tall - 0.5);
    const across = Math.floor(page / size + 0.5) - firstX + 1;
    const down = Math.min(Math.floor(bottom / tall + 0.5) - firstY + 1, Math.floor(MOST_ROWS / 2 / across));
    const start = this.rows, from = this.acting;
    const c = Math.cos(light.turn), s = Math.sin(light.turn);
    const room = 130 * scale + 60;
    const small = scale < 0.4;
    // Those that wait for the end of their own trick or of a wave are not asked.
    const free: Free[] | null = scene.lively && this.able && !streaks && start === 0 && this.due(scene) && !this.hits.some((one) => now - one.since < one.lasts) ? [] : null;
    for (let j = 0; j < down; j++) for (let i = 0; i < across; i++) for (const piece of pieces) {
      const x = (firstX + i) * size + piece.x * scale;
      const y = (firstY + j) * tall + piece.y * scale;
      const o = ((start + j * across + i) * wide + piece.id) * 4;
      if (x < -room || x > page + room || y < top - room || y > bottom + room) {
        table[o + 3] = -1;
        continue;
      }
      const key = (((firstY + j + 1) * 32 + i) * 64 + piece.id) * 4 + number;
      let words = this.behind.get(key);
      if (words === undefined) this.behind.set(key, words = cleared(x, y) ? -1 : covered(x, y, (small ? 100 : 85) * scale));
      if (words < 0) {
        table[o + 3] = -1;
        continue;
      }
      pose.clear();
      // The light on it: the same as shineAt in shaders.ts.
      const rx = x - light.x, ry = y - scroll - light.y;
      const u = (c * rx + s * ry) / light.size, v = (-s * rx + c * ry) / light.size;
      const side = streaks ? u - streaks * Math.round(u / streaks) : u + v * v * 0.00026;
      pose.glow = Math.exp((-side * side) / 70000 - (streaks ? 0 : (v * v) / 900000));
      const id = piece.id - 1;
      // Never quite still; behind words nearly.
      const loose = (0.45 + 0.55 * Math.abs(Math.sin(id * 2.4))) * (1 - 0.8 * words);
      const { glow } = pose;
      pose.lean = (0.018 + 0.03 * loose) * Math.sin(time * (0.55 + 0.5 * loose) + id) + 0.1 * pose.glow * Math.sin(id * 3.1 + time * 0.4);
      pose.wide = pose.high = 1 + 0.05 * glow;
      if (free && words <= IN_FRONT && x > 12 && x < page - 12 && y > scroll + 30 && y < scroll + view - 30) free.push({ key, x, y });
      const { y: lag } = this.lag;
      if (lag) {
        // Paper on a pin: the light ones swing further than the heavy ones.
        pose.y += 5.5 * Math.tanh(lag * 1.6) * loose;
        pose.lean += 0.17 * Math.tanh(lag * 1.3) * loose * Math.sin(id * 5.3 + 0.6);
      }
      const solo = this.solo.get(key);
      const seen = y > scroll - 120 && y < scroll + view + 120 && this.acting < MOST_ACTS;
      if (seen && (this.hits.length || solo !== undefined)) this.play(piece, pose, x, y, scale, scene.tricks ? words : 1, now, solo);
      if (pose.acts) pose.write(this.acts, this.acting++ * BITS * 4, piece.rig, x, y, piece.x / units[0], piece.y / units[1], piece.id);
      table[o] = pose.x;
      table[o + 1] = pose.y;
      table[o + 2] = pose.lean;
      table[o + 3] = pose.acts ? -1 : glow;
    }
    if (free) this.invite(free, scene);
    this.rows = start + across * down;
    return { wall: [units[0], units[1], across, start], first: [firstX, firstY], acts: [from, this.acting - from] };
  }

  /** Pushed by every wave that passes; its trick begins with the first one and is not begun again before it is over. */
  private play(piece: Piece, pose: Pose, x: number, y: number, scale: number, words: number, now: number, solo?: number) {
    let pushX = 0, pushY = 0, tilt = 0, any = false;
    const length = piece.trick.time * 1000;
    let begun = -Infinity, much = 0;
    for (let after = -Infinity; ;) {
      // The next wave that came by here, in the order in which they came.
      let next = Infinity, strong = 0, wayX = 0, wayY = 0;
      for (const hit of this.hits) {
        const dx = x - hit.x, dy = y - hit.y, far = Math.hypot(dx, dy);
        const at = hit.since + far / hit.speed;
        const age = far / hit.speed / hit.lasts;
        if (at <= after || at >= next || at > now || age >= 1) continue;
        next = at;
        strong = hit.strong * (1 - age) ** 1.6;
        wayX = dx / (far + 1e-3);
        wayY = dy / (far + 1e-3);
      }
      let pushed = true;
      if (solo !== undefined && solo > after && solo < next && solo <= now) {
        next = solo;
        strong = SOFT;
        pushed = false;
      }
      if (next === Infinity) break;
      after = next;
      const t = (now - next) / 1000;
      if (pushed && t < 1.6) {
        any = true;
        const push = 1.25 * spring(t, 13, 4.6) * strong;
        pushX += wayX * push;
        pushY += wayY * push;
        tilt += (Math.abs(wayX) > 0.12 ? Math.sign(wayX) : piece.side) * spring(t, 11.5, 4.2) * strong;
      }
      if (next >= begun + length) {
        begun = next;
        much = strong;
      }
    }
    if (!any && now - begun > length) return;
    // Behind words: a small push, and no trick. Between the cards and at the edges: the strongest.
    const soft = words > IN_FRONT ? 0.34 : 1;
    const free = Math.max(0, 1 - words / IN_FRONT);
    // On a phone the drawings are small and little of the wall is free: everything a third bigger (Jimmy, 30 December 2026).
    const small = scale < 0.4;
    const reach = (small && words <= IN_FRONT ? 61 : 46) * (1 + 0.15 * free);
    pose.x += reach * Math.tanh(pushX) * soft;
    pose.y += reach * Math.tanh(pushY) * soft;
    pose.lean += (small ? 0.5 : 0.42) * Math.tanh(tilt) * soft;
    if (words > IN_FRONT) return;
    const t = (now - begun) / 1000;
    if (t >= piece.trick.time) return;
    const { foot } = piece.rig;
    if (foot) pose.foot = foot;
    pose.awake = Math.min(1, t / 0.07) * Math.min(1, (piece.trick.time - t) / 0.35) * (0.55 + 0.45 * much);
    // It comes a little closer.
    const near = 1 + pose.awake * (small ? 0.32 + 0.2 * free : 0.12 + 0.06 * free);
    pose.wide *= near;
    pose.high *= near;
    piece.trick.play(pose, t, 0.55 + 0.45 * Math.min(1, much), piece.rig);
  }
}
