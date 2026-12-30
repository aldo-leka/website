// The drawings on the wall, one by one: which wave has reached which drawing, how far it is with its trick, and how it hangs
// now. Works out one small table for each picture; the glass draws the wall from it (docs/living.md).
import { PLACES } from "./places.ts";
import { BEAM, BITS, COIN, EYES, LINE, NOTES, PAINT, PLAIN, POP, PUFFS, Pose, RINGS, STARRY, STARS, TRICKS, type Joint, type Rig, type Trick } from "./tricks.ts";
import type { Wave } from "./wave.ts";

const MOST_ROWS = 96;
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
  /** Fast enough to play without being asked. */
  lively: boolean;
  /** How much of a square of the page lies behind words or a graph, from 0 to 1. */
  covered: (x: number, y: number, half: number) => number;
}
interface Piece { x: number; y: number; id: number; rig: Rig; trick: Trick; side: number }
interface Free { key: string; x: number; y: number; words: number }
interface Sheet { units: readonly [number, number]; pieces: Piece[] }

/** What the picture needs to find a drawing in the table: units across and down, repeats beside each other, first row; first repeat. */
export interface Found { wall: [number, number, number, number]; first: [number, number] }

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
  readonly wide = 43 * BITS;
  readonly high = MOST_ROWS;
  readonly table = new Float32Array(this.wide * MOST_ROWS * 4);
  /** How many rows of the table are in use, and whether a drawing is doing something now. */
  rows = 0;
  busy = false;
  private readonly pose = new Pose();
  private hits: Wave[] = [];
  /** Those that play without a wave: since when. */
  private readonly solo = new Map<string, number>();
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

  begin({ now, streaks, scroll }: Scene) {
    this.rows = 0;
    this.busy = false;
    // An earlier wave decides who was busy when the next one came, so it is forgotten late.
    this.hits = streaks ? [] : this.hits.filter((one) => now - one.since < one.lasts + 2 * LONGEST_TRICK);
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

  /** One drawing plays without a wave: when the page has stood still for a while, when enough of it has gone by, or under the mouse. */
  private invite(free: Free[], scene: Scene) {
    const { now, alone, scroll, mouse } = scene;
    const fresh = free.filter((one) => !this.solo.has(one.key));
    if (mouse && now - this.touchedAt > TOUCH_MS) {
      const under = fresh.find((one) => Math.hypot(one.x - mouse.x, one.y - mouse.y) < 46);
      if (under && under.words <= IN_FRONT) {
        this.solo.set(under.key, now);
        this.touchedAt = now;
      }
    }
    const gone = Math.abs(scroll - this.soloScroll);
    if (!(gone > APART_PX || (alone > ALONE_MS && now > this.soloAt))) return;
    this.soloScroll = scroll;
    this.soloAt = now + APART_MS[free.length > 20 ? 1 : 0] * (1 + this.chance());
    // Not behind words: of a few, the one that hangs most freely.
    let best: string | null = null, least = IN_FRONT;
    for (let tries = 0; tries < 5 && fresh.length; tries++) {
      const [one] = fresh.splice(Math.floor(this.chance() * fresh.length), 1);
      if (one.words > least) continue;
      least = one.words;
      best = one.key;
    }
    if (best) this.solo.set(best, now);
  }

  /** Every drawing between the top and the bottom of the canvas. `size`: the width of one repeat of the wallpaper. */
  add(name: string, size: number, scene: Scene): Found {
    const { page, top, bottom, scroll, time, light, streaks, view, now, covered } = scene;
    const { units, pieces } = sheetOf(name);
    const { table, wide, pose } = this;
    const scale = size / units[0];
    const tall = units[1] * scale;
    const firstX = -1, firstY = Math.floor(top / tall - 0.5);
    const across = Math.floor(page / size + 0.5) - firstX + 1;
    const down = Math.min(Math.floor(bottom / tall + 0.5) - firstY + 1, Math.floor((MOST_ROWS / 2 - 1) / across));
    const start = this.rows;
    for (const piece of pieces) {
      const o = (start * wide + piece.id * BITS) * 4;
      table[o] = piece.x / units[0];
      table[o + 1] = piece.y / units[1];
    }
    const c = Math.cos(light.turn), s = Math.sin(light.turn);
    const room = 130 * scale + 60;
    // Those that wait for the end of their own trick or of a wave are not asked.
    const free: Free[] | null = scene.lively && !streaks && start === 0 && !this.hits.some((one) => now - one.since < one.lasts) ? [] : null;
    for (let j = 0; j < down; j++) for (let i = 0; i < across; i++) for (const piece of pieces) {
      const x = (firstX + i) * size + piece.x * scale;
      const y = (firstY + j) * tall + piece.y * scale;
      const o = ((start + 1 + j * across + i) * wide + piece.id * BITS) * 4;
      if (x < -room || x > page + room || y < top - room || y > bottom + room) {
        table[o] = table[o + 1] = table[o + 2] = table[o + 3] = table[o + 6] = table[o + 7] = 0;
        table[o + 4] = table[o + 5] = 1;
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
      const words = streaks ? 1 : covered(x, y, (scale < 0.4 ? 100 : 85) * scale);
      const loose = (0.45 + 0.55 * Math.abs(Math.sin(id * 2.4))) * (1 - 0.8 * words);
      pose.lean = (0.018 + 0.03 * loose) * Math.sin(time * (0.55 + 0.5 * loose) + id) + 0.1 * pose.glow * Math.sin(id * 3.1 + time * 0.4);
      pose.wide = pose.high = 1 + 0.05 * pose.glow;
      const key = `${name} ${firstX + i} ${firstY + j} ${piece.id}`;
      if (free && x > 12 && x < page - 12 && y > scroll + 30 && y < scroll + view - 30) free.push({ key, x, y, words });
      const { y: lag } = this.lag;
      if (lag) {
        // Paper on a pin: the light ones swing further than the heavy ones.
        pose.y += 5.5 * Math.tanh(lag * 1.6) * loose;
        pose.lean += 0.17 * Math.tanh(lag * 1.3) * loose * Math.sin(id * 5.3 + 0.6);
      }
      const solo = this.solo.get(key);
      if (this.hits.length || solo !== undefined) this.play(piece, pose, x, y, scale, words, now, solo);
      pose.write(table, o, piece.rig);
      if (table[o + 7] > 0) this.busy = true;
    }
    if (free) this.invite(free, scene);
    this.rows = start + 1 + across * down;
    return { wall: [units[0], units[1], across, start], first: [firstX, firstY] };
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

/** The same in the shader. Needs the wall's samplers, LIGHT_SOURCE, uCalm, uPage, uPaper and uDark before it. */
export const PIECES = /* glsl */ `
vec4 told(int id, int row, int n) { return texelFetch(uTable, ivec2(id * ${BITS} + n, row), 0); }
vec2 turned(vec2 p, float by) { float c = cos(by), s = sin(by); return vec2(c * p.x - s * p.y, s * p.x + c * p.y); }
float chance(float n) { return fract(sin(n * 127.1 + 11.7) * 43758.5453); }

// What is drawn along with a trick: light, sound, stars, smoke, notes. The colour, and how much of it.
vec4 extra(vec4 a, vec4 b, vec2 q) {
  int kind = int(a.x + 0.5);
  if (kind == 0 || b.z <= 0.0) return vec4(0.0);
  float t = a.y, much = b.z, is = 0.0;
  vec2 e = (q - a.zw) / b.y;
  if (dot(e, e) > (kind == ${BEAM} ? 1.4 : 4.0)) return vec4(0.0);
  vec2 way = vec2(cos(b.x), sin(b.x));
  vec3 tone = vec3(0.93, 0.42, 0.34);
  if (kind == ${BEAM}) {
    // The lamp turns: the light is long to the side, and a flash when it looks at you.
    float side = abs(way.x), x = e.x * sign(way.x), at = clamp(x / max(side, 0.05), 0.0, 1.0);
    is = smoothstep(1.0, 0.55, abs(e.y) / mix(0.045, 0.34, at)) * smoothstep(1.0, 0.25, at) * step(0.0, x) * smoothstep(0.0, 0.3, side);
    float eye = pow(max(way.y, 0.0), 5.0);
    is += eye * (1.5 * exp(-dot(e, e) * 26.0) + exp(-abs(e.x) * 7.0 - abs(e.y) * 60.0) + exp(-abs(e.y) * 9.0 - abs(e.x) * 60.0));
    tone = vec3(1.0, 0.83, 0.3);
  } else if (kind == ${RINGS}) {
    float far = length(e), off = acos(clamp(dot(e, way) / max(far, 1e-3), -1.0, 1.0));
    for (int i = 0; i < 3; i++) {
      float r = 0.22 + 0.95 * fract(t / 3.0 + float(i) / 3.0);
      is += smoothstep(0.034, 0.014, abs(far - r)) * smoothstep(1.17, 0.7, r);
    }
    is *= smoothstep(0.62, 0.5, off);
  } else if (kind == ${STARS}) {
    for (int i = 0; i < 11; i++) {
      float n = float(i), h = chance(n), g = chance(n + 40.0), by = b.x + (n / 10.0 - 0.5) * 2.3 + (h - 0.5) * 0.3;
      vec2 at = vec2(cos(by), sin(by)) * (0.55 + 0.55 * g) * (1.0 - (1.0 - t) * (1.0 - t)) + vec2(0.0, 0.42 * t * t);
      vec2 d = abs(turned(e - at, t * 5.0 + n));
      float star = d.x + d.y + 3.5 * sqrt(d.x * d.y + 1e-6) * 0.6, big = (0.075 + 0.05 * h) * smoothstep(0.0, 0.12, t) * smoothstep(1.0, 0.6, t);
      if (big < 0.004) continue;
      float hit = smoothstep(big, big * 0.7, star);
      if (hit > is) { is = hit; tone = mix(prism(h), vec3(0.96, 0.6, 0.12), 0.35); }
    }
  } else if (kind == ${PUFFS}) {
    for (int i = 0; i < 5; i++) {
      float at = t * 2.2 - float(i) * 0.26, h = chance(float(i) + 3.0);
      if (at <= 0.0 || at >= 1.0) continue;
      vec2 d = e - way * (0.12 + 0.9 * at) - vec2(0.0, (h - 0.6) * 0.5 * at - 0.35 * at * at);
      float r = 0.09 + 0.2 * at, far = length(d);
      is = max(is, (smoothstep(r, r - 0.05, far) * 0.4 + smoothstep(0.03, 0.012, abs(far - r)) * 0.8) * smoothstep(1.0, 0.5, at));
    }
    tone = vec3(0.5, 0.48, 0.47);
  } else if (kind == ${NOTES}) {
    for (int i = 0; i < 4; i++) {
      float at = t * 1.55 - float(i) * 0.2, h = chance(float(i) + 9.0);
      if (at <= 0.0 || at >= 1.0) continue;
      float by = b.x + (h - 0.5) * 1.3;
      vec2 d = e - vec2(cos(by), sin(by)) * (0.1 + 1.0 * at) - vec2(0.05 * sin(at * 14.0 + h * 6.0), -0.12 * at);
      d = turned(d, 0.3 * sin(at * 9.0 + h * 5.0)) / (0.75 + 0.6 * h);
      vec2 head = turned(d, 0.35) / vec2(0.075, 0.055);
      float note = smoothstep(1.0, 0.75, length(head));
      note = max(note, step(abs(d.x - 0.062), 0.013) * step(-0.27, d.y) * step(d.y, 0.0));
      note = max(note, smoothstep(0.03, 0.018, abs(d.y + 0.25 - (d.x - 0.06) * 0.7)) * step(0.05, d.x) * step(d.x, 0.17));
      is = max(is, note * smoothstep(0.0, 0.1, at) * smoothstep(1.0, 0.7, at));
    }
    tone = mix(vec3(0.25, 0.3, 0.5), vec3(0.5, 0.62, 1.0), uDark);
  } else if (kind == ${POP}) {
    float far = length(e), cell = fract(atan(e.y, e.x) / 6.2831853 * 11.0) - 0.5;
    float from = 0.62 + 0.42 * (1.0 - (1.0 - t) * (1.0 - t)), to = from + 0.26 * (1.0 - t) + 0.02;
    is = smoothstep(0.026, 0.014, abs(cell) * far * 0.571) * step(from, far) * step(far, to) * smoothstep(1.0, 0.6, t);
  } else if (kind == ${COIN}) {
    float side = cos(b.x), far = length(vec2(e.x / max(abs(side), 0.09), e.y));
    is = smoothstep(1.0, 0.94, far);
    tone = mix(vec3(0.96, 0.8, 0.42), vec3(0.6, 0.42, 0.16), max(smoothstep(0.86, 0.93, far), smoothstep(0.05, 0.02, abs(far - 0.66)) * 0.6));
    tone += 0.25 * smoothstep(0.35, 0.0, abs(e.x + e.y - 1.2 * sin(b.x))) * step(far, 0.86);
    return vec4(tone * mix(1.0, 0.72, uDark), is * much);
  } else if (kind == ${EYES}) {
    vec2 d = vec2(abs(e.x) - 1.0, e.y);
    float white = length(d / vec2(0.5, 0.56));
    float black = length((d - vec2(0.04 * sign(e.x), -0.06)) / vec2(0.27, 0.36));
    is = smoothstep(1.0, 0.86, white);
    tone = mix(vec3(0.98, 0.93, 0.62), vec3(0.12, 0.1, 0.1), max(smoothstep(1.0, 0.8, black), smoothstep(0.78, 0.9, white)));
    tone = mix(tone, vec3(1.0), smoothstep(0.13, 0.08, length(d - vec2(0.1, -0.2))));
    return vec4(tone, is * much);
  }
  return vec4(mix(tone, sqrt(tone), uDark), clamp(is, 0.0, 1.0) * much * mix(0.85, 0.8, uDark));
}

int owner(sampler2D pieces, vec2 at) { return int(texelFetch(pieces, ivec2(fract(at) * vec2(textureSize(pieces, 0))), 0).r * 255.0 + 0.5); }

// One drawing, as it hangs now. Where it is not, there is the plain wall.
vec4 piece(sampler2D sheet, sampler2D pieces, sampler2D parts, int id, vec2 p, vec2 bend, float size, vec4 wall, vec2 first, float blur, bool always) {
  vec2 tall = wall.xy * size / wall.x;
  vec2 home = told(id, int(wall.w), 0).xy;
  vec2 tile = round(p / tall - home);
  int row = int(wall.w) + 1 + int((tile.y - first.y) * wall.z + tile.x - first.x);
  vec4 b = told(id, row, 1);
  if (b.w < 0.5 && !always) return vec4(uPaper, 0.0);
  vec4 a = told(id, row, 0);
  // What comes before words on its way is only a shadow of itself.
  float hush = 1.0;
  if (a.w > 0.0) {
    vec2 words = texture(uCalm, p / uPage).rg;
    hush = 1.0 - max(words.r, words.g);
    a.w *= hush;
  }
  vec2 middle = (tile + home) * tall;
  vec2 q = turned((p - middle + bend) * wall.x / size - a.xy, -a.z) / b.xy;
  bool busy = b.w > 1.5;
  if (busy) {
    vec4 wobble = told(id, row, 2);
    vec2 way = vec2(cos(wobble.x), sin(wobble.x));
    q += vec2(-way.y, way.x) * wobble.y * sin(dot(q, way) * wobble.z - wobble.w);
  }
  // Awake it has more colour.
  float wake = 1.0 + a.w * mix(0.8, 0.5, uDark);
  vec3 c = uPaper + (textureLod(sheet, home + q / wall.xy, blur).rgb - uPaper) * wake;
  // Pushed aside it takes its own piece of paper along, not a strip of its neighbour.
  bool here = b.w < 0.5 || owner(pieces, home + q / wall.xy) == id;
  if (!here) c = uPaper;
  if (busy) {
    vec3 cut = texture(parts, home + q / wall.xy).rgb;
    if (here) for (int i = 0; i < 3; i++) {
      float gone = smoothstep(0.0, 0.35, cut[i]) * told(id, row, 4 + i * 3).w;
      if (gone <= 0.0) continue;
      vec4 fill = told(id, row, 5 + i * 3);
      vec3 left = fill.x > 5e3 ? uPaper : uPaper + (textureLod(sheet, home + fill.xy / wall.xy, 3.5).rgb - uPaper) * wake;
      c = mix(c, fill.z > 0.5 ? mix(uPaper, left, cut.b) : left, gone);
    }
    vec4 more = extra(told(id, row, 12), told(id, row, 13), q);
    c = mix(c, more.rgb, more.a * (0.2 + 0.8 * hush));
    for (int i = 0; i < 3; i++) {
      vec4 f = told(id, row, 4 + i * 3);
      if (f.w < 0.5 || f.z <= 0.0) continue;
      vec4 at = told(id, row, 3 + i * 3), kind = told(id, row, 5 + i * 3);
      vec2 o = at.xy + turned(q - at.xy - at.zw, -f.x) / f.y;
      float is = smoothstep(0.35, 0.9, texture(parts, home + o / wall.xy)[i]) * f.z;
      if (is <= 0.0 || owner(pieces, home + o / wall.xy) != id) continue;
      vec3 part = textureLod(sheet, home + o / wall.xy, blur).rgb;
      vec3 ink = abs(part - uPaper);
      if (kind.w < 0.5) is *= clamp(max(ink.r, max(ink.g, ink.b)) * 14.0, 0.0, 1.0);
      if (kind.z > 0.5 && kind.z < 1.5) is *= 1.0 - cut.b;
      c = mix(c, uPaper + (part - uPaper) * wake, is);
    }
    more = extra(told(id, row, 14), told(id, row, 15), q);
    c = mix(c, more.rgb, more.a * (0.2 + 0.8 * hush));
  }
  c = clamp(c, 0.0, 1.0);
  // One that hangs before a map or a graph is not there at all; half a drawing would be a stain.
  float hidden = smoothstep(0.04, 0.3, texture(uCalm, middle / uPage).g);
  return vec4(mix(c, uPaper, hidden), max(b.z, a.w * 0.72));
}
`;
