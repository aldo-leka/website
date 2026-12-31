// What every drawing on the wall does when a wave reaches it. The drawings are cut out like paper puppets: up to three
// parts that turn, grow or fly off, and up to two things that are drawn with it (light, rings of sound, stars).
// Lengths are in the drawing's own units, about 170 for a whole drawing. Outlines: scripts/wall-pieces.json.

/** How a trick is told to the picture, in so many times four numbers: see stage.ts. */
export const BITS = 19;
export const BEAM = 1, RINGS = 2, STARS = 3, PUFFS = 4, NOTES = 5, POP = 6, EYES = 7, COIN = 8;

const TAU = Math.PI * 2;
type Spot = readonly [x: number, y: number];

export class Part {
  dx = 0; dy = 0; turn = 0; grow = 1; show = 1; moved = false;
  clear() { this.dx = this.dy = this.turn = 0; this.grow = this.show = 1; this.moved = false; }
  set(dx: number, dy: number, turn = 0, grow = 1, show = 1) { this.dx = dx; this.dy = dy; this.turn = turn; this.grow = grow; this.show = show; this.moved = true; }
}
export class Extra {
  kind = 0; t = 0; x = 0; y = 0; way = 0; size = 0; much = 0; seed = 0;
  clear() { this.kind = 0; }
  set(kind: number, t: number, at: Spot, way: number, size: number, much = 1) { this.kind = kind; this.t = t; this.x = at[0]; this.y = at[1]; this.way = way; this.size = size; this.much = much; }
}

/** One drawing at one moment. */
export class Pose {
  x = 0; y = 0; lean = 0; wide = 1; high = 1; foot: Spot = [0, 0]; awake = 0; glow = 0;
  bend = 0; bendWay = 0; bendAt = 0;
  readonly parts = [new Part(), new Part(), new Part()] as const;
  readonly extras = [new Extra(), new Extra()] as const;

  clear() {
    this.x = this.y = this.lean = this.awake = this.glow = this.bend = 0;
    this.wide = this.high = 1;
    this.foot = MIDDLE;
    for (const part of this.parts) part.clear();
    for (const extra of this.extras) extra.clear();
  }

  /** Is it up to something, or does it only hang there? */
  get acts() {
    return this.awake > 0 || Math.abs(this.x) + Math.abs(this.y) > 6 || this.bend !== 0 || this.parts.some((part) => part.moved) || this.extras.some((extra) => extra.kind);
  }

  /** x, y: its middle on the page; u, v: on the wallpaper; id: its number there. */
  write(to: Float32Array, at: number, rig: Rig, x: number, y: number, u: number, v: number, id: number) {
    const c = Math.cos(this.lean), s = Math.sin(this.lean);
    const [fx, fy] = this.foot;
    const footX = fx * this.wide, footY = fy * this.high;
    // The patch it needs, with everything that flies off it.
    const patch = [-REACH, -REACH, REACH, REACH];
    const also = (px: number, py: number, far: number) => {
      patch[0] = Math.min(patch[0], px - far);
      patch[1] = Math.min(patch[1], py - far);
      patch[2] = Math.max(patch[2], px + far);
      patch[3] = Math.max(patch[3], py + far);
    };
    this.parts.forEach((part, i) => {
      const own = rig.parts[i];
      if (!part.moved || !own || part.show <= 0) return;
      if (Math.abs(part.turn) < 0.35) also(part.dx, part.dy, REACH * (Math.max(1, part.grow) + Math.abs(part.turn)));
      else also(own.at[0] + part.dx, own.at[1] + part.dy, 1.45 * REACH * part.grow);
    });
    for (const extra of this.extras) if (extra.kind && extra.much > 0) also(extra.x, extra.y, extra.size * EXTENT[extra.kind]);
    to.set([x, y, u, v, ...patch, id, 0, 0, 0], at);
    to.set([this.x + fx - (c * footX - s * footY), this.y + fy - (s * footX + c * footY), this.lean, this.awake], at + 12);
    to.set([this.wide, this.high, this.glow, 0, this.bendWay, this.bend, 0.05, this.bendAt], at + 16);
    this.parts.forEach((part, i) => {
      const own = rig.parts[i];
      to.set([
        own?.at[0] ?? 0, own?.at[1] ?? 0, part.dx, part.dy,
        part.turn, part.grow, part.show, part.moved && own ? 1 : 0,
        own?.fill?.[0] ?? 1e4, own?.fill?.[1] ?? 0, own?.under ? 1 : own?.over ? 2 : 0, own?.solid ? 1 : 0,
      ], at + 24 + i * 12);
    });
    this.extras.forEach((extra, i) => to.set([extra.kind, extra.t, extra.x, extra.y, extra.way, extra.size, extra.much, extra.seed], at + 60 + i * 8));
  }
}
/** Half of the largest drawing, and how far each of the extras reaches, in its own size. */
const REACH = 108;
const EXTENT = [0, 1.18, 1.2, 1.3, 1.36, 1.45, 1.1, 1.55, 1.02];
const MIDDLE: Spot = [0, 0];
const UP = -Math.PI / 2;

/** Where the joints are. `fill`: what is seen where the part was (else the wall); `under`: goes behind the third
 * outline; `over`: hangs before it, so that is where the filling is. */
export interface Joint { at: Spot; fill?: Spot; under?: boolean; over?: boolean; solid?: boolean }
/** `spot`: where sound, light or stars come out, `way`: in which direction; `foot`: what it stands on. */
export interface Rig { parts: readonly Joint[]; spot?: Spot; way?: number; foot?: Spot; shut?: Spot; far?: number; line?: boolean }

/** The watercolours, in pixels of the sheet from the middle of the drawing. */
export const PAINT: Record<string, Rig> = {
  lighthouse: { parts: [{ at: [-34, -53] }], spot: [-33, -53], foot: [-25, 74] },
  cat: { parts: [{ at: [-36, -46], fill: [-46, -20], solid: true }, { at: [38, 71] }], spot: [-41, -45], far: 20, foot: [-10, 84] },
  stopwatch: { parts: [{ at: [0, 22], fill: [-24, 44], solid: true }, { at: [52, -30] }], spot: [0, 20], foot: [0, 90] },
  tv: { parts: [{ at: [30, 49], fill: [16, 12], over: true, solid: true }, { at: [69, 25], solid: true }], foot: [-30, 56] },
  gift: { parts: [{ at: [0, -20] }, { at: [0, -6] }], spot: [2, -10], way: -Math.PI / 2, foot: [0, 74] },
  trumpet: { parts: [{ at: [26, -13] }], spot: [70, -40], way: -0.55, foot: [-70, 50] },
  megaphone: { parts: [{ at: [-30, -4], solid: true }], spot: [56, -28], way: -0.3, foot: [-20, 70] },
  padlock: { parts: [{ at: [42, 4], fill: [14, 20], under: true, solid: true }], spot: [16, -40], shut: [-7, 22], foot: [-10, 60] },
  guitar: { parts: [], spot: [-30, 14], way: -0.62, foot: [-46, 40] },
  moto: { parts: [], spot: [-84, 40], way: Math.PI + 0.1, foot: [-48, 58] },
  eagle: { parts: [{ at: [-23, -8] }, { at: [13, -2] }], foot: [0, 20] },
  clapper: { parts: [{ at: [-60, -26], solid: true }], spot: [50, -44], far: 0.21, foot: [0, 70] },
  stall: { parts: [{ at: [0, -30] }], spot: [0, 0], way: UP, foot: [0, 64] },
  bouzouki: { parts: [], spot: [-26, 14], way: -0.78, foot: [-40, 44] },
  boot: { parts: [], spot: [6, 58], foot: [-34, 74] },
  letter: { parts: [{ at: [40, 6], fill: [-30, 22], over: true, solid: true }], foot: [-70, 40] },
  rack: { parts: [{ at: [-26, -20], fill: [-26, 44], solid: true }, { at: [-26, -4], fill: [-26, 44], solid: true }], spot: [-20, -20], foot: [0, 76] },
  mousemic: { parts: [{ at: [30, 40], solid: true }, { at: [8, -22] }], spot: [26, -78], way: -0.9 },
  filing: { parts: [{ at: [39, 78], solid: true }], shut: [-78, -42], foot: [0, 70] },
  gym: { parts: [], spot: [0, 0] },
  gpu: { parts: [{ at: [-18, -9], solid: true }, { at: [36, -40], solid: true }], spot: [10, -40], way: UP },
  hat: { parts: [], foot: [0, 40] },
  voice: { parts: [{ at: [-43, -7], fill: [0, -62] }, { at: [-5, -10], fill: [0, -62] }, { at: [36, -15], fill: [0, -62] }], foot: [-50, 70] },
  ev: { parts: [], spot: [38, 52], foot: [-10, 40], way: 0.1 },
  mic: { parts: [], spot: [12, -82], way: UP, foot: [-10, 88] },
  dome: { parts: [], spot: [-17, -22], way: UP, foot: [0, 76] },
  lang: { parts: [{ at: [-48, -10], solid: true }, { at: [6, -44], solid: true }], foot: [30, 60] },
  laptop: { parts: [{ at: [-46, -14], fill: [-34, -14] }, { at: [-15, -24], fill: [-34, -14] }], spot: [-30, -20], way: UP, foot: [0, 66] },
  receipt: { parts: [], way: 1.1, foot: [0, 0] },
  suitcase: { parts: [], foot: [0, 66] },
  headphones: { parts: [{ at: [60, -44] }], spot: [40, -40], way: -0.6, foot: [-20, 60] },
  phone: { parts: [{ at: [0, 0], fill: [26, 14] }, { at: [0, 0], fill: [26, 14] }], spot: [0, 0], foot: [0, 0] },
  coin: { parts: [{ at: [76, 62], fill: [-62, 0], over: true, solid: true }], spot: [-38, -2], way: UP, foot: [-38, 44] },
  robot: { parts: [{ at: [-6, -20], solid: true }, { at: [39, -7] }], foot: [0, 80] },
  homeserver: { parts: [{ at: [6, -56] }], spot: [6, -56], way: UP, foot: [0, 62] },
  handshake: { parts: [], spot: [0, 0] },
  scale: { parts: [{ at: [-62, -40] }, { at: [53, -48] }, { at: [-7, -50] }], far: 56, foot: [0, 70] },
  pickaxe: { parts: [{ at: [-68, 68], solid: true }, { at: [34, 84] }], spot: [36, 20], way: UP, foot: [30, 84] },
  gamepad: { parts: [{ at: [50, -13], fill: [28, -26] }, { at: [-48, 32], solid: true }] },
  speaker: { parts: [{ at: [-20, 14], solid: true }], spot: [-20, 14], way: Math.PI, foot: [0, 84] },
  buffett: { parts: [{ at: [10, 56], fill: [-68, 30], over: true }], spot: [-50, -58], way: UP, foot: [-58, 64] },
  helmet: { parts: [{ at: [0, -30], fill: [-46, -30], solid: true }], spot: [10, -40], foot: [10, 70] },
};

/** The cross-stitch and the constellations: in the units of the line drawings, 0 to 64. */
export const LINE: Record<string, Rig> = {
  lighthouse: { parts: [{ at: [32, 19] }], spot: [32, 19], foot: [32, 58] },
  cat: { parts: [{ at: [32, 32], fill: [32, 22], solid: true }], spot: [32, 32], far: 38, foot: [32, 56] },
  stopwatch: { parts: [{ at: [32, 37], fill: [44, 37] }, { at: [50, 19] }], spot: [32, 36], foot: [32, 58] },
  tv: { parts: [{ at: [54, 50.5] }, { at: [23.5, 34], fill: [29.5, 28.5] }, { at: [25, 17.5] }], foot: [25, 56] },
  gift: { parts: [{ at: [31, 20] }, { at: [9, 32] }], spot: [32, 30], way: -Math.PI / 2, foot: [32, 57] },
  trumpet: { parts: [{ at: [44, 29.5] }], spot: [61, 29.5], way: 0, foot: [8, 30] },
  megaphone: { parts: [{ at: [16, 33] }, { at: [47, 32] }], spot: [47, 32], way: 0, foot: [24, 54] },
  padlock: { parts: [{ at: [20, 31], under: true }], spot: [32, 20], shut: [0, 46], foot: [32, 57] },
  guitar: { parts: [], spot: [22, 44], way: -0.87, foot: [16, 50] },
  moto: { parts: [], spot: [4, 48], way: Math.PI, foot: [13, 55] },
  eagle: { parts: [{ at: [27, 28] }, { at: [37, 28] }], foot: [32, 40] },
  clapper: { parts: [{ at: [9, 27] }], spot: [52, 24], far: 0.25, foot: [32, 56] },
  stall: { parts: [{ at: [32, 29] }], spot: [32, 36], way: UP, foot: [32, 58] },
  bouzouki: { parts: [], spot: [17, 46], way: -0.87, foot: [16, 50] },
  boot: { parts: [], spot: [36, 54], foot: [20, 57] },
  letter: { parts: [{ at: [48, 16] }], foot: [25, 56] },
  rack: { parts: [{ at: [32, 25] }, { at: [32, 37] }], spot: [32, 32], foot: [32, 58] },
  mousemic: { parts: [{ at: [18, 40] }, { at: [47.5, 41] }], spot: [48, 10], way: UP },
  filing: { parts: [{ at: [42, 55], fill: [30, 52], over: true }], shut: [-60, -30], foot: [30, 57] },
  gym: { parts: [], spot: [32, 32] },
  gpu: { parts: [{ at: [21.8, 31.5], solid: true }, { at: [45, 31.5], solid: true }], spot: [33, 20], way: UP },
  hat: { parts: [], foot: [32, 44] },
  voice: { parts: [{ at: [18, 27], fill: [55, 38] }, { at: [32, 27], fill: [55, 38] }, { at: [45, 27], fill: [55, 38] }], foot: [20, 56] },
  ev: { parts: [], spot: [58, 14], foot: [32, 52], way: 0 },
  mic: { parts: [], spot: [32, 12], way: UP, foot: [32, 59] },
  dome: { parts: [], spot: [39, 26], way: UP, foot: [32, 56] },
  lang: { parts: [{ at: [19, 17], solid: true }, { at: [45, 43], solid: true }], foot: [32, 60] },
  laptop: { parts: [{ at: [24, 26], fill: [32, 15] }, { at: [40, 26], fill: [32, 15] }], spot: [32, 24], way: UP, foot: [32, 51] },
  receipt: { parts: [], way: Math.PI / 2, foot: [32, 32] },
  suitcase: { parts: [], foot: [32, 56] },
  headphones: { parts: [{ at: [31, 40] }], spot: [40, 26], way: UP, foot: [32, 56] },
  phone: { parts: [{ at: [32, 28], fill: [32, 49] }, { at: [32, 28], fill: [32, 49] }], spot: [32, 32], foot: [32, 32] },
  coin: { parts: [{ at: [25, 25], solid: true }], spot: [25, 25], way: UP, foot: [25, 42] },
  robot: { parts: [{ at: [30, 30] }, { at: [41, 36] }], foot: [30, 57] },
  homeserver: { parts: [{ at: [32, 14] }], spot: [32, 14], way: UP, foot: [32, 57] },
  handshake: { parts: [], spot: [32, 32] },
  scale: { parts: [{ at: [11, 26.500] }, { at: [53.5, 22.5] }, { at: [32, 24] }], far: 66, foot: [32, 56] },
  pickaxe: { parts: [{ at: [14, 56] }, { at: [48, 59] }], spot: [46, 40], way: UP, foot: [46, 58] },
  gamepad: { parts: [{ at: [44, 30], fill: [35, 32] }, { at: [20, 29.5], solid: true }] },
  speaker: { parts: [{ at: [32, 41], solid: true }, { at: [32, 16], solid: true }], spot: [32, 41], way: Math.PI, foot: [32, 60] },
  buffett: { parts: [{ at: [47, 49] }], spot: [22, 4], way: UP, foot: [20, 56] },
  helmet: { parts: [{ at: [32, 13] }], spot: [32, 8], foot: [32, 57] },
};

for (const rig of Object.values(LINE)) rig.line = true;

/** The constellations are lines only: nothing to fill, and the cat has no glasses to lose. */
export const STARRY: Record<string, Rig> = Object.fromEntries(Object.entries(LINE).map(([name, rig]) => [name, { ...rig, parts: name === "cat" ? [] : rig.parts.map((one) => ({ ...one, fill: undefined })) }]));

const clamp = (x: number) => Math.min(1, Math.max(0, x));
const smooth = (x: number) => { const t = clamp(x); return t * t * (3 - 2 * t); };
const late = (x: number) => 1 - (1 - clamp(x)) ** 3;
/** From 0 up to 1 and back. */
const arc = (x: number) => (x <= 0 || x >= 1 ? 0 : 4 * x * (1 - x));
/** In quickly, out slowly. */
const during = (t: number, from: number, to: number, soft = 0.08) => smooth((t - from) / soft) * smooth((to - t) / soft);
const spring = (t: number, fast: number, stiff: number) => (t <= 0 ? 0 : Math.exp(-stiff * t) * Math.sin(fast * t));

/** Jump: crouch, fly, land. `t` in seconds; gives the height, and squeezes the drawing. */
function jump(pose: Pose, t: number, from: number, time: number, high: number) {
  const up = (t - from) / time;
  const crouch = smooth(t / Math.max(from, 0.01)) * (1 - smooth(up / 0.18));
  const land = spring(t - from - time, 24, 9);
  pose.y -= arc(up) * high;
  pose.high *= 1 - 0.2 * crouch + 0.14 * arc(up / 0.6) - 0.24 * land;
  pose.wide *= 1 + 0.12 * crouch - 0.08 * arc(up / 0.6) + 0.16 * land;
}

export interface Trick { time: number; play: (pose: Pose, t: number, much: number, rig: Rig) => void }

export const TRICKS: Record<string, Trick> = {
  lighthouse: { time: 1.9, play(pose, t, much, rig) {
    const on = during(t, 0, 1.9, 0.12);
    pose.parts[0].set(0, 0, 0, 1, 1 - on);
    pose.extras[1].set(BEAM, t, rig.spot!, TAU * 2 * smooth(t / 1.85), 190, on);
    pose.high *= 1 + 0.1 * spring(t, 16, 4) * much;
  } },
  cat: { time: 1.5, play(pose, t, much, rig) {
    jump(pose, t, 0.12, 0.5, 78 * much);
    const off = (t - 0.16) / 0.86;
    pose.parts[0].set(0, -arc(off) * 62 * much, 0.9 * Math.sin(Math.PI * 2 * clamp(off)) * (1 - clamp(off)) - 0.25 * spring(t - 1.02, 26, 9));
    pose.extras[0].set(EYES, t, rig.spot!, 0, rig.far!, during(t, 0.16, 1.02, 0.05));
    pose.parts[1].set(0, 0, 0.55 * Math.sin(t * 21) * (1 - t / 1.5) * much);
  } },
  stopwatch: { time: 1.6, play(pose, t, much, rig) {
    pose.parts[0].set(0, 0, TAU * 3 * late(t / 1.15), 1 + 0.2 * arc(t / 1.15));
    const press = during(t, 0, 0.2, 0.07) + during(t, 1.15, 1.35, 0.06);
    pose.parts[1].set(-9 * press, 10 * press);
    const ring = during(t, 1.12, 1.55, 0.06);
    pose.lean += 0.16 * Math.sin(t * 75) * ring * much;
    pose.extras[1].set(POP, clamp((t - 1.12) / 0.45), rig.spot!, 0, 112, ring);
  } },
  tv: { time: 1.35, play(pose, t, much, rig) {
    const one = t / 0.85, two = (t - 0.14) / 0.9;
    pose.parts[0].set(-10 * arc(one), -92 * arc(one) * much + 10 * spring(t - 0.85, 26, 8), TAU * late(one));
    // The line drawings have one die, and a star on the screen.
    if (rig.line) pose.parts[1].set(0, 0, TAU * late(two), 1 + 0.35 * arc(two));
    else pose.parts[1].set(12 * arc(two), -112 * arc(two) * much + 10 * spring(t - 1.04, 26, 8), -TAU * late(two));
    pose.parts[2].set(0, 0, 0.42 * spring(t, 22, 3) * much);
  } },
  gift: { time: 1.5, play(pose, t, much, rig) {
    const down = arc(t / 0.26);
    pose.high *= 1 - 0.26 * down + 0.3 * spring(t - 0.24, 17, 5);
    pose.wide *= 1 + 0.14 * down - 0.16 * spring(t - 0.24, 17, 5);
    const fly = (t - 0.2) / 1.25;
    pose.parts[0].set(0, -44 * arc(fly) * much, 0.5 * arc(fly), 1 + 0.55 * arc(fly));
    pose.parts[1].set(0, -20 * arc(fly), -0.55 * arc(fly) * much, 1 + 0.35 * arc(fly) * (rig.parts[1].at[0] === 0 ? 1 : 0));
    pose.extras[1].set(STARS, clamp((t - 0.2) / 1.15), rig.spot!, rig.way!, 165, t > 0.2 ? 1 : 0);
  } },
  trumpet: { time: 1.5, play(pose, t, much, rig) {
    const blow = Math.abs(Math.sin(Math.PI * 3 * clamp(t / 1.2))) ** 0.7 * during(t, 0, 1.25);
    pose.parts[0].set(0, 0, 0, 1 + 0.36 * blow * much);
    pose.lean -= 0.24 * during(t, 0, 1.4, 0.2) * much - 0.05 * blow;
    pose.extras[1].set(NOTES, clamp(t / 1.45), rig.spot!, rig.way!, 130, 1);
    pose.extras[0].set(RINGS, t / 0.42, rig.spot!, rig.way!, 105, during(t, 0.05, 1.35, 0.1));
  } },
  megaphone: { time: 1.4, play(pose, t, much, rig) {
    const shout = during(t, 0.05, 1, 0.08);
    const shake = Math.sin(t * 62) * shout;
    pose.parts[0].set(0, 0, 0.03 * shake, 1 + (0.2 + 0.07 * shake) * shout * much);
    pose.parts[1].set(34 * shout, 0, 0, 1 + 0.4 * shout, 1 - shout);
    pose.x -= 12 * shout;
    pose.lean -= 0.12 * shout;
    pose.extras[0].set(RINGS, t / 0.34, rig.spot!, rig.way!, 150, during(t, 0.05, 1.25, 0.12));
  } },
  padlock: { time: 1.5, play(pose, t, much, rig) {
    const [x, y] = rig.shut!;
    const shut = t < 0.4 ? late(t / 0.16) : 1 - smooth((t - 0.4) / 0.06);
    const open = spring(t - 0.44, 20, 4.5);
    pose.parts[0].set(x * (shut - 0.9 * open), y * (shut - 0.9 * open), -0.5 * open * much);
    pose.y -= 26 * arc((t - 0.42) / 0.4) * much - 7 * spring(t - 0.12, 40, 14);
    pose.extras[1].set(POP, clamp((t - 0.42) / 0.5), rig.spot!, 0, 105, t > 0.42 ? 1 : 0);
  } },
  guitar: { time: 1.6, play(pose, t, much, rig) {
    pose.lean -= 0.34 * spring(t, 13, 2.2) * much;
    pose.bendWay = rig.way!;
    pose.bend = 7 * Math.exp(-2 * t) * during(t, 0, 1.6) * much;
    pose.bendAt = t * 60;
    pose.extras[1].set(NOTES, clamp(t / 1.5), rig.spot!, rig.way! - 0.5, 165, 1);
  } },
  moto: { time: 1.7, play(pose, t, much, rig) {
    const rev = during(t, 0, 0.42, 0.05) + 0.5 * during(t, 0.5, 1.1, 0.1);
    const up = smooth((t - 0.34) / 0.26) * (1 - smooth((t - 0.86) / 0.24));
    pose.lean -= 0.62 * up * much - 0.1 * spring(t - 1.08, 24, 7);
    pose.x += 3 * Math.sin(t * 95) * rev + 26 * up;
    pose.y += 2.5 * Math.sin(t * 120 + 1) * rev;
    pose.extras[1].set(PUFFS, t / 1.7, rig.spot!, rig.way!, 95, during(t, 0, 1.7, 0.15));
  } },
  eagle: { time: 1.6, play(pose, t, much) {
    const on = during(t, 0, 1.55, 0.2);
    const flap = Math.sin(TAU * 2.4 * t);
    pose.parts[0].set(0, 0, 0.72 * flap * on * much);
    pose.parts[1].set(0, 0, -0.72 * flap * on * much);
    pose.y -= (34 - 13 * Math.sin(TAU * 2.4 * t + 0.9)) * on * much;
    pose.wide *= 1 + 0.1 * on;
    pose.high *= 1 + 0.1 * on;
  } },
  clapper: { time: 1.4, play(pose, t, much, rig) {
    const shut = rig.far!;
    const lift = smooth(t / 0.24);
    const clap = smooth((t - 0.3) / 0.09);
    const turn = t < 0.3 ? -0.42 * lift * much : -0.42 * much + (0.42 * much + shut) * clap;
    const back = smooth((t - 0.95) / 0.35);
    pose.parts[0].set(0, 0, turn * (1 - back) - 0.12 * Math.abs(spring(t - 0.39, 30, 9)));
    pose.high *= 1 - 0.12 * spring(t - 0.38, 28, 8);
    pose.extras[1].set(POP, clamp((t - 0.38) / 0.45), rig.spot!, 0, 78, t > 0.38 ? 1 : 0);
  } },
  stall: { time: 1.4, play(pose, t, much, rig) {
    jump(pose, t, 0.08, 0.36, 30 * much);
    const off = arc((t - 0.14) / 0.9);
    pose.parts[0].set(0, -46 * off * much, 0.14 * Math.sin(t * 17) * off);
    pose.extras[0].set(STARS, clamp((t - 0.14) / 1.1), rig.spot!, rig.way!, 135, t > 0.14 ? 1 : 0);
  } },
  boot: { time: 1.4, play(pose, t, much, rig) {
    // Two stamps, the second one harder.
    const two = t > 0.5;
    const up = two ? (t - 0.5) / 0.42 : (t - 0.04) / 0.42;
    const land = two ? 0.92 : 0.46;
    pose.y -= (two ? 74 : 44) * arc(up) * much;
    pose.lean -= (two ? 0.42 : 0.3) * arc(up) * much;
    pose.high *= 1 - 0.2 * spring(t - land, 26, 9);
    pose.wide *= 1 + 0.14 * spring(t - land, 26, 9);
    pose.extras[1].set(POP, clamp((t - land) / 0.4), rig.spot!, 0, two ? 118 : 90, t > land ? 1 : 0);
  } },
  letter: { time: 1.6, play(pose, t, much) {
    const round = TAU * smooth(t / 1.45);
    pose.parts[0].set(78 * Math.sin(round) * much, -62 * (1 - Math.cos(round)) * much, -round, 1 + 0.12 * Math.sin(round / 2));
    pose.high *= 1 + 0.12 * spring(t, 18, 5);
  } },
  rack: { time: 1.5, play(pose, t, much, rig) {
    const on = during(t, 0, 1.4, 0.15);
    pose.parts[0].set(-34 * Math.max(0, Math.sin(t * 13)) * on * much, 0);
    pose.parts[1].set(-34 * Math.max(0, -Math.sin(t * 13)) * on * much, 0);
    pose.x += 3 * Math.sin(t * 70) * on;
    pose.extras[1].set(POP, clamp(t / 0.5), rig.spot!, 0, 125, 1);
  } },
  mousemic: { time: 1.5, play(pose, t, much, rig) {
    const run = during(t, 0, 1.3, 0.2);
    pose.parts[0].set(34 * Math.sin(t * 11) * run * much, -13 * Math.abs(Math.sin(t * 22)) * run, 0.22 * Math.cos(t * 11) * run);
    pose.parts[1].set(0, 0, 0.3 * Math.sin(t * 9) * run * much);
    pose.extras[1].set(RINGS, t / 0.4, rig.spot!, rig.way!, 90, during(t, 0.05, 1.35, 0.12));
  } },
  filing: { time: 1.7, play(pose, t, much, rig) {
    // The pencil writes two lines on the page.
    const on = smooth(t / 0.22) * (1 - smooth((t - 1.35) / 0.3));
    const row = t < 0.8 ? 0 : 1;
    const across = row ? (t - 0.8) / 0.55 : (t - 0.22) / 0.55;
    const [x, y] = rig.shut!;
    pose.parts[0].set((x + 64 * clamp(across)) * on, (y + 20 * row + 7 * Math.sin(t * 48)) * on, 0.1 * Math.sin(t * 48) * on);
    pose.high *= 1 + 0.08 * spring(t, 18, 5) * much;
  } },
  gym: { time: 1.6, play(pose, t, much, rig) {
    // Up, up, and dropped.
    const lift = 0.55 * arc(t / 0.55) + arc((t - 0.55) / 0.6);
    pose.y -= 78 * lift * much;
    pose.lean += 0.05 * Math.sin(t * 60) * lift;
    pose.high *= 1 - 0.16 * spring(t - 1.15, 26, 8);
    pose.extras[1].set(POP, clamp((t - 1.15) / 0.42), rig.spot!, 0, 125, t > 1.15 ? 1 : 0);
  } },
  gpu: { time: 1.7, play(pose, t, much, rig) {
    const turn = TAU * 5 * smooth(t / 1.6);
    pose.parts[0].set(0, 0, turn);
    pose.parts[1].set(0, 0, -turn);
    const on = during(t, 0.15, 1.5, 0.3);
    pose.y -= 26 * on * much + 3 * Math.sin(t * 60) * on;
    pose.extras[1].set(PUFFS, clamp(t / 1.7), rig.spot!, rig.way!, 105, on);
  } },
  hat: { time: 1.5, play(pose, t, much) {
    const fly = (t - 0.1) / 0.95;
    pose.y -= 104 * arc(fly) * much;
    pose.lean += TAU * smooth(fly);
    pose.high *= 1 - 0.24 * smooth(t / 0.1) * (1 - smooth(fly / 0.12)) - 0.2 * spring(t - 1.05, 24, 8);
  } },
  voice: { time: 1.5, play(pose, t, much, rig) {
    const on = during(t, 0, 1.45, 0.15) * much;
    pose.parts.forEach((part, i) => part.set(0, 0, 0, 1 + (rig.line ? 0.3 : 0.5) * Math.sin(t * 19 + i * 2.1) * on));
    const beat = Math.sin(t * 19) * on;
    pose.wide *= 1 + 0.07 * beat;
    pose.high *= 1 - 0.07 * beat;
  } },
  ev: { time: 1.6, play(pose, t, much, rig) {
    const back = 0.3 * arc(t / 0.4), dash = smooth((t - 0.3) / 0.35) * (1 - smooth((t - 0.85) / 0.6));
    pose.x += (40 * back - 96 * dash) * much;
    pose.lean += 0.1 * back + 0.16 * spring(t - 0.62, 16, 4);
    pose.y -= 4 * Math.abs(Math.sin(t * 26)) * dash;
    pose.extras[1].set(STARS, clamp((t - 0.25) / 1), rig.spot!, rig.way!, 80, t > 0.25 ? 1 : 0);
  } },
  mic: { time: 1.5, play(pose, t, much, rig) {
    const on = during(t, 0, 1.45, 0.2);
    pose.lean += 0.34 * Math.sin(t * 8.4) * on * much;
    pose.extras[1].set(RINGS, t / 0.4, rig.spot!, rig.way!, 135, on);
  } },
  dome: { time: 1.7, play(pose, t, much, rig) {
    // Shaken like a snow globe.
    const shake = Math.sin(t * 34) * during(t, 0, 0.55, 0.08);
    pose.x += 13 * shake * much;
    pose.lean += 0.13 * shake * much;
    pose.extras[0].set(PUFFS, clamp(t / 1.7), rig.spot!, rig.way!, 95, 1);
    pose.extras[1].set(STARS, clamp((t - 0.1) / 1.5), rig.spot!, rig.way!, 88, t > 0.1 ? 0.9 : 0);
  } },
  lang: { time: 1.5, play(pose, t, much) {
    // One says something, the other one answers.
    pose.parts[0].set(-6 * arc(t / 0.6), -12 * arc(t / 0.6), -0.1 * arc(t / 0.6), 1 + 0.32 * (arc(t / 0.6) + 0.5 * arc((t - 1) / 0.4)) * much);
    const two = arc((t - 0.45) / 0.6);
    pose.parts[1].set(8 * two, -16 * two, 0.1 * two, 1 + 0.32 * two * much);
  } },
  laptop: { time: 1.5, play(pose, t, much, rig) {
    const off = arc((t - 0.06) / 1.2);
    if (rig.line) {
      // Sewn on: the brackets only open wide and close again.
      pose.parts[0].set(-10 * off, 0, 0, 1 + 0.25 * off);
      pose.parts[1].set(10 * off, 0, 0, 1 + 0.25 * off);
    } else {
      pose.parts[0].set(-34 * off, -54 * off * much, -TAU * smooth(t / 1.2), 1 + 0.6 * off);
      pose.parts[1].set(34 * off, -54 * off * much, TAU * smooth(t / 1.2), 1 + 0.6 * off);
    }
    pose.high *= 1 - 0.13 * spring(t, 20, 5);
    pose.extras[0].set(STARS, clamp(t / 1.2), rig.spot!, rig.way!, 125, 1);
  } },
  receipt: { time: 1.6, play(pose, t, much, rig) {
    pose.bendWay = rig.way!;
    pose.bend = 15 * during(t, 0, 1.55, 0.3) * much;
    pose.bendAt = t * 13;
    pose.y -= 34 * arc(t / 1.5) * much;
  } },
  suitcase: { time: 1.6, play(pose, t, much) {
    // Off it goes, from one corner to the other, and back.
    const on = during(t, 0, 1.5, 0.12);
    pose.lean += 0.2 * Math.sin(t * 12.6) * on * much;
    pose.y -= 17 * Math.abs(Math.sin(t * 12.6)) * on * much;
    pose.x += 42 * Math.sin((TAU * t) / 1.5) * on * much;
  } },
  headphones: { time: 1.6, play(pose, t, much, rig) {
    const beat = Math.exp(-((t % 0.38) / 0.38) * 3.2) * during(t, 0, 1.5);
    pose.wide *= 1 + 0.2 * beat * much;
    pose.high *= 1 - 0.1 * beat * much;
    pose.parts[0].set(0, -30 * beat, 0.35 * Math.sin(t * 16.5), 1 + 0.3 * beat);
    pose.extras[1].set(NOTES, clamp(t / 1.5), rig.spot!, rig.way!, 130, 1);
  } },
  phone: { time: 1.6, play(pose, t, much, rig) {
    const ring = during(t, 0, 0.5, 0.06) + during(t, 0.72, 1.25, 0.06);
    pose.lean += 0.17 * Math.sin(t * 72) * ring * much;
    const hop = Math.abs(Math.sin(t * 12.6)), other = Math.abs(Math.cos(t * 12.6)), on = during(t, 0, 1.5, 0.2);
    pose.parts[0].set(0, -9 * hop * on);
    pose.parts[1].set(0, -9 * other * on);
    pose.extras[1].set(POP, clamp((t % 0.72) / 0.5), rig.spot!, 0, 125, ring);
  } },
  coin: { time: 1.6, play(pose, t, much, rig) {
    // A coin flies up and turns over, five times.
    const up = arc(t / 1.35);
    if (rig.line) pose.parts[0].set(0, 0, 0, 1 - 0.12 * up);
    else pose.parts[0].set(26 * up, -10 * up, 0.5 * up * much, 1 + 0.08 * up);
    pose.high *= 1 - 0.14 * spring(t - 1.35, 26, 8);
    pose.extras[1].set(COIN, t, [rig.spot![0], rig.spot![1] - (118 * up * much) / (pose.high * pose.high)], Math.PI * 5 * smooth(t / 1.35), 44, during(t, 0, 1.4, 0.07));
  } },
  robot: { time: 1.6, play(pose, t, much) {
    const on = during(t, 0, 1.55, 0.18);
    pose.parts[0].set(0, -7 * Math.abs(Math.sin(t * 12)) * on, 0.24 * Math.sin(t * 12) * on * much);
    pose.parts[1].set(0, 0, (-1.15 + 0.5 * Math.sin(t * 20)) * on * much);
    jump(pose, t, 0.1, 0.36, 26 * much);
  } },
  homeserver: { time: 1.5, play(pose, t, much, rig) {
    pose.parts[0].set(0, 0, 0, 1, 1 - during(t, 0, 1.45, 0.1));
    pose.extras[1].set(RINGS, t / 0.36, rig.spot!, rig.way!, 105, during(t, 0.02, 1.45, 0.1));
    const beat = spring(t, 17, 2.6) * much;
    pose.high *= 1 + 0.2 * beat;
    pose.wide *= 1 - 0.13 * beat;
  } },
  handshake: { time: 1.4, play(pose, t, much, rig) {
    const on = during(t, 0, 1.3, 0.15);
    pose.y -= 30 * Math.sin(t * 15) * on * much;
    pose.lean += 0.1 * Math.cos(t * 15) * on * much;
    pose.extras[0].set(POP, clamp(t / 0.6), rig.spot!, 0, 125, 1);
  } },
  scale: { time: 1.8, play(pose, t, much, rig) {
    const tip = 0.42 * Math.sin(t * 7.2) * Math.exp(-1.3 * t) * during(t, 0, 1.8, 0.12) * much;
    const down = Math.sin(tip) * rig.far!;
    pose.parts[2].set(0, 0, tip);
    pose.parts[0].set(6 * Math.abs(tip), -down, 0.5 * tip);
    pose.parts[1].set(-6 * Math.abs(tip), down, 0.5 * tip);
  } },
  pickaxe: { time: 1.6, play(pose, t, much, rig) {
    // Swing back, strike, and once more.
    const go = (from: number) => smooth((t - from) / 0.28) * (1 - smooth((t - from - 0.3) / 0.1));
    const back = go(0) + go(0.6);
    const hit = spring(t - 0.4, 30, 9) + spring(t - 1, 30, 9);
    pose.parts[0].set(0, 0, (-0.62 * back + 0.2 * (hit > 0 ? hit : 0)) * much);
    pose.parts[1].set(3 * hit, 0, 0.09 * hit);
    const last = t > 1 ? 1 : 0.4;
    pose.extras[1].set(STARS, clamp((t - last) / 0.58), rig.spot!, rig.way!, 110, t > last ? 1 : 0);
  } },
  gamepad: { time: 1.5, play(pose, t, much) {
    const on = during(t, 0, 1.4, 0.15);
    pose.lean += 0.3 * Math.sin(t * 10.5) * on * much;
    pose.y -= 14 * Math.abs(Math.cos(t * 10.5)) * on;
    const press = Math.abs(Math.sin(t * 24)) * on;
    pose.parts[0].set(0, -9 * press, 0, 1 + 0.3 * press);
    pose.parts[1].set(0, 0, 0.35 * Math.sin(t * 17) * on, 1 + 0.12 * on);
  } },
  speaker: { time: 1.6, play(pose, t, much, rig) {
    const beat = Math.exp(-((t % 0.36) / 0.36) * 3) * during(t, 0, 1.45);
    pose.parts[0].set(0, 0, 0, 1 + 0.3 * beat * much);
    pose.parts[1].set(0, 0, 0, 1 + 0.4 * beat * much);
    pose.high *= 1 + 0.08 * beat;
    pose.y -= 12 * beat * much;
    pose.extras[1].set(RINGS, t / 0.36, rig.spot!, rig.way!, 135, during(t, 0.02, 1.45, 0.1));
  } },
  buffett: { time: 1.6, play(pose, t, much, rig) {
    const off = arc((t - 0.1) / 0.9);
    pose.parts[0].set(0, -86 * off * much, 0.4 * Math.sin(Math.PI * 2 * clamp((t - 0.1) / 0.9)));
    pose.x += 4 * Math.sin(t * 62) * during(t, 0, 0.4, 0.05);
    pose.extras[1].set(STARS, clamp((t - 0.3) / 1.2), rig.spot!, rig.way!, 105, t > 0.3 ? 1 : 0);
  } },
  helmet: { time: 1.5, play(pose, t, much, rig) {
    pose.lean -= 0.3 * spring(t, 9, 2.4) * much;
    const puff = Math.abs(spring(t, 13, 2)) * much;
    pose.parts[0].set(0, -9 * puff, 0, 1 + 0.2 * puff);
    pose.extras[0].set(POP, clamp(t / 0.55), rig.spot!, 0, 130, 1);
  } },
};
TRICKS.bouzouki = TRICKS.guitar;

/** For the ones without a trick of their own: a jump with a wiggle. */
export const PLAIN: Trick = { time: 1.1, play(pose, t, much) {
  jump(pose, t, 0.1, 0.42, 48 * much);
  pose.lean += 0.22 * spring(t - 0.1, 15, 3.6) * much;
} };
