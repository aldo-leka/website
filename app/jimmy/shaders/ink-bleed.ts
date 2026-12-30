import type { CardShader } from "@/components/card-effect/shader";

// The paper is worked out once: thousands of fibres on a small grid, and how long water needs to creep through them.
// Ink follows the fibres because it arrives there first; every edge that is drawn is a line of equal arrival.
const SIZE = 320;
/** The grid lies from -REACH to 1 + REACH of the cover. */
const REACH = 0.4;

/** One walk over the whole sheet: is it quicker to come from the neighbours that were already seen? */
function sweep(time: Float32Array, cost: Float32Array, round: number) {
  const down = round % 2 ? -SIZE : SIZE;
  const side = round % 4 < 2 ? 1 : -1;
  let line = (round % 2 ? SIZE - 2 : 1) * SIZE + (side > 0 ? 1 : SIZE - 2);
  for (let j = 2; j < SIZE; j++, line += down) {
    for (let i = 2, at = line; i < SIZE; i++, at += side) {
      const near = cost[at];
      const far = near * Math.SQRT2;
      const beside = Math.min(time[at - side], time[at - down]) + near;
      const corner = Math.min(time[at - down - side], time[at - down + side]) + far;
      time[at] = Math.min(time[at], beside, corner);
    }
  }
}

function* soak(): Generator<void, Float32Array> {
  let seed = 7;
  const random = () => {
    seed = (Math.imul(seed, 1664525) + 1013904223) | 0; // Numerical Recipes' ranqd1.
    return (seed >>> 0) / 4294967296;
  };
  const cells = SIZE * SIZE;
  const fibre = new Float32Array(cells);
  for (let n = 0; n < 5200; n++) {
    if (n % 500 === 499) yield;
    let x = random() * SIZE;
    let y = random() * SIZE;
    let way = random() * Math.PI * 2;
    const bend = (random() - 0.5) * 0.09;
    const wet = 0.35 + 0.65 * random();
    for (let length = 10 + random() * 34; length > 0; length--) {
      const at = Math.floor(y) * SIZE + Math.floor(x);
      if (x >= 0 && y >= 0 && x < SIZE && y < SIZE) fibre[at] = Math.min(1.6, fibre[at] + wet * 0.55);
      x += Math.cos(way);
      y += Math.sin(way);
      way += bend;
    }
  }
  // Some places of a sheet are denser than others: a coarse net of random numbers, drawn smooth.
  const net = 14;
  const dense = Float32Array.from({ length: (net + 1) ** 2 }, random);
  const cost = new Float32Array(cells);
  for (let y = 0; y < SIZE; y++) {
    if (y % 80 === 0) yield;
    const v = (y / SIZE) * net;
    const row = Math.floor(v);
    const fv = (v - row) ** 2 * (3 - 2 * (v - row));
    for (let x = 0; x < SIZE; x++) {
      const u = (x / SIZE) * net;
      const column = Math.floor(u);
      const fu = (u - column) ** 2 * (3 - 2 * (u - column));
      const at = row * (net + 1) + column;
      const top = dense[at] * (1 - fu) + dense[at + 1] * fu;
      const low = dense[at + net + 1] * (1 - fu) + dense[at + net + 2] * fu;
      cost[y * SIZE + x] = Math.max(0.12, 0.7 + 1.5 * (top * (1 - fv) + low * fv) - fibre[y * SIZE + x] * 0.85);
    }
  }

  /** The earliest arrival everywhere, when only the starting places are filled in: every round sweeps from another corner. */
  function* arrive(time: Float32Array): Generator<void, Float32Array> {
    for (let round = 0; round < 8; round++) {
      yield;
      sweep(time, cost, round);
    }
    return time;
  }

  const cell = (1 + 2 * REACH) / SIZE;
  const place = (i: number) => (i + 0.5) * cell - REACH;
  const drops = Array.from({ length: 11 }, (_, i) => [
    0.12 + 0.76 * ((i * 0.618 + 0.1) % 1),
    0.1 + 0.8 * ((i * 0.381 + random() * 0.25) % 1),
    i * 5.5,
  ]);
  /** A sheet with only the drops on it. Where two of them touch, the first one counts. */
  const dripped = (where: (drop: number[]) => number[]) => {
    const time = new Float32Array(cells).fill(1e6);
    for (const drop of [...drops].reverse()) {
      const [dx, dy, late] = where(drop);
      const row = Math.floor((dy + REACH) / cell);
      const column = Math.floor((dx + REACH) / cell);
      for (let y = row - 3; y <= row + 3; y++) {
        for (let x = column - 3; x <= column + 3; x++) {
          if ((place(x) - dx) ** 2 + (place(y) - dy) ** 2 < (cell * 2.5) ** 2) time[y * SIZE + x] = late;
        }
      }
    }
    return time;
  };
  const picture = yield* arrive(dripped((drop) => drop));
  const holes = yield* arrive(dripped(([dx, dy, late]) => [1 - dy, dx, late * 0.8]));
  const outside = new Float32Array(cells);
  for (let i = 0; i < cells; i++) {
    outside[i] = Math.max(Math.abs(place(i % SIZE) - 0.5), Math.abs(place(Math.floor(i / SIZE)) - 0.5)) < 0.485 ? 0 : 1e6;
  }
  const edge = yield* arrive(outside);

  yield;
  let last = 0;
  let lastHole = 0;
  for (let i = 0; i < cells; i++) {
    const inside = Math.max(Math.abs(place(i % SIZE) - 0.5), Math.abs(place(Math.floor(i / SIZE)) - 0.5)) < 0.5;
    if (inside && picture[i] < 1e5) last = Math.max(last, picture[i]);
    if (inside && holes[i] < 1e5) lastHole = Math.max(lastHole, holes[i]);
  }
  yield;
  const map = new Float32Array(cells * 4);
  for (let i = 0; i < cells; i++) {
    map[i * 4] = Math.min(2, picture[i] / last);
    map[i * 4 + 1] = Math.min(1, fibre[i] / 1.6);
    map[i * 4 + 2] = Math.min(1, edge[i] * cell);
    map[i * 4 + 3] = Math.min(2, holes[i] / lastHole);
  }
  return map;
}

export const inkBleed: CardShader = {
  id: "ink-bleed",
  negativeInDark: true,
  map: { size: SIZE, make: soak },
  still: 9,
  glsl: /* glsl */ `
// x: when ink from the drops arrives, y: fibres, z: when ink from the picture's edge arrives, w: when clear water arrives.
vec4 paperAt(vec2 uv) { return textureLod(uMap, clamp((uv + ${REACH.toFixed(2)}) / ${(1 + 2 * REACH).toFixed(2)}, 0.004, 0.996), 0.0); }

vec3 density(vec3 c) { return -log(max(c, vec3(0.025))); }

// A picture in wet ink: small things run along the fibres, dark runs into light, and the paper keeps its grain.
vec3 wet(bool old, vec2 uv, float blur, vec4 m) {
  // Less of it on the small cover, or its words would drown.
  float px = mix(0.45, 1.0, uOpen) / uSleeve.z;
  vec2 lean = ((noise4(uv * 23.0 + 3.0).xy - 0.5) * 3.0 + (vec2(m.y) - 0.35) * 0.9) * px;
  vec2 way = turn(noise(uv * 9.0) * TAU) * vec2(1.7 * px, 0.0);
  vec3 a = old ? oldCover(uv + lean, blur) : newCover(uv + lean, blur);
  vec3 b = old ? oldCover(uv + lean + way, blur + 0.006) : newCover(uv + lean + way, blur + 0.006);
  vec3 c = old ? oldCover(uv + lean - way, blur + 0.006) : newCover(uv + lean - way, blur + 0.006);
  vec3 ink = density(a);
  ink = max(ink, 0.66 * density(b) + 0.2 * ink);
  ink = max(ink, 0.66 * density(c) + 0.2 * ink);
  return ink * (0.8 + 0.34 * m.y);
}

// What the picture has let go into the paper around it: the ink itself, and a thinner dye that runs ahead of it.
vec3 stain(vec2 uv, vec4 m) {
  float e = m.z * (1.55 + 0.4 * (noise(uv * 60.0) - 0.5));
  // The sheet that was worked out ends somewhere: long before that there is no ink left.
  float out_ = max(abs(uv.x - 0.5), abs(uv.y - 0.5));
  float end = smoothstep(0.88, 0.74, out_);
  float wander = noise(uv * 2.7 + uSeed + vec2(uTime * 0.05, -uTime * 0.03));
  float breath = 0.5 + 0.5 * sin(uTime * 0.4 + noise(uv * 2.3 + 9.0) * 9.0);
  float far = mix(0.27, 0.19, uOpen);
  float reach = far * (0.12 + 0.95 * smoothstep(0.2, 0.75, wander) + 0.22 * breath) * ease(part(uTap, 0.3, 1.0) * 0.8 + 0.2);
  vec2 from = clamp(uv, 0.006, 0.994) + (noise4(uv * 7.0).xy - 0.5) * 0.2 * smoothstep(0.0, 0.12, e);
  float blur = 0.012 + e * 0.4;
  vec3 ink = density(mix(oldCover(from, blur), newCover(from, blur), uChange));
  // Black ink comes apart: the strongest colours of the cover run out of it.
  vec3 dye = density(mix(mix(uPal[1], uPal[2], smoothstep(0.4, 0.6, noise(uv * 3.6 + 30.0))), PAPER, 0.18));
  // In the negative a dark edge has no ink to give: the dye goes alone.
  ink = mix(ink, dye * 0.7, uNegative * smoothstep(0.5, 0.1, max(max(ink.r, ink.g), ink.b)));
  float thin = exp(-e * mix(9.0, 13.0, uOpen));
  float near = 1.0 - smoothstep(reach - 0.018, reach, e);
  float ahead = 1.0 - smoothstep(reach * 1.45 - 0.012, reach * 1.45, e);
  float rim = exp(-pow((e - reach + 0.013) / 0.009, 2.0));
  float line = exp(-pow((e - reach * 1.45 + 0.008) / 0.006, 2.0));
  float grain = 0.7 + 0.6 * m.y;
  // Nothing runs out of the edge before the ink inside has reached it.
  float fed = uTap >= 1.0 ? 1.0 : smoothstep(0.0, 0.2, uTap * 1.5 - paperAt(clamp(uv, 0.02, 0.98)).x);
  return fed * (mix(dye * 0.5, ink, 0.3 + 0.7 * thin) * (near * (0.12 + 0.76 * thin) + rim * 0.22) + dye * (ahead * 0.2 + line * 0.2)) * grain * end;
}

vec4 inkOnPaper(vec3 ink) {
  // As a stain: the colour alone, and how much of the paper it covers.
  vec3 seen = exp(-ink);
  float a = 1.0 - min(min(seen.r, seen.g), seen.b);
  return vec4(a < 0.004 ? vec3(1.0) : (seen - (1.0 - a)) / a, a);
}

vec4 back(vec2 p) {
  vec2 uv = sleeveUv(p);
  vec4 m = paperAt(uv);
  vec3 ink = vec3(0.0);
  float inside = sleeveEdge(p);
  if (inside > -2.0 && cardEdge(p) < 0.0 && m.z < 0.38) ink += stain(uv, m);

  // The record: painted with a full brush, ring after ring, and turning.
  vec2 q = p - uDisc.xy;
  float r = length(q) / uDisc.z, px = uDisc.z;
  float feather = (noise4(p * 0.55).x - 0.5) * 2.6 + (noise4(p * 0.19 + 5.0).y - 0.5) * 3.4;
  float edge = (r - 0.985) * px + feather * 0.8;
  if (edge < 3.0 && uDisc.z > 1.0) {
    vec2 s = turn(-uSpin) * q / px;
    float a = atan(s.y, s.x);
    vec2 round_ = vec2(cos(a), sin(a));
    float bristle = noise(vec2(r * 46.0, 0.0) + round_ * 1.7 + 40.0);
    float load = noise(round_ * 1.3 + vec2(r * 7.0, 12.0));
    float brush = mix(0.72, 1.15, load) * smoothstep(0.02, 0.45, bristle + 0.22 + 0.3 * load);
    float ring = r * px / 4.6 + 0.3 * load;
    float groove = 1.0 - 0.75 * smoothstep(0.17, 0.06, abs(fract(ring) - 0.5)) * smoothstep(0.35, 0.75, noise(round_ * 2.2 + floor(ring) * 5.3));
    float label = cut((r - 0.37) * px + feather * 0.35);
    float body = cut(edge) * (1.0 - label) * smoothstep(-0.5, 1.2, (r - 0.4) * px + feather * 0.3);
    vec3 black = density(mix(INK, uPal[0], 0.35)) * brush * groove * mix(1.0, 0.1, uNegative);
    ink = mix(ink, black, body);
    ink += black * 0.35 * exp(-edge * edge / 3.0) * step(0.0, edge);
    float dab = 0.55 + 0.6 * noise(s * 9.0 + 3.0) + 0.5 * exp(-pow((r - 0.35) * px / 1.8, 2.0));
    ink = mix(ink, density(mix(uPal[1], PAPER, 0.12)) * dab, label);
    float dot_ = box(turn(0.5) * s - vec2(0.0, -0.2), vec2(0.13, 0.012)) * px + feather * 0.3;
    ink = mix(ink, vec3(0.0), label * max(cut(dot_), cut((r - 0.045) * px + feather * 0.2)));
  }

  // The song: ink that creeps along a line, with a wet drop in front.
  if (uLine.z > 1.0) {
    vec3 l = songLine(p);
    float wob = (noise4(p * vec2(0.5, 0.35)).x - 0.5) * 2.2;
    float along = (l.x - uProgress) * uLine.z;
    float half_ = 1.7 + 0.8 * noise(vec2(p.x * 0.11, 3.0));
    float run = cut(abs(l.y) - half_ + wob * 0.6) * cut(along + wob) * cut(-l.x * uLine.z + wob * 0.5);
    float drop = cut(length(vec2(along, l.y)) - 4.2 - 0.5 * sin(uTime * 1.4) + wob * 0.5) * step(0.004, uProgress);
    float track = cut(abs(l.y) - 0.6) * step(0.0, l.x) * step(l.x, 1.0) * (0.35 + 0.5 * noise(p * 0.4));
    vec3 c = density(luma(uPal[1]) > 0.62 ? uPal[1] * 0.62 : uPal[1]);
    ink += max(run, drop) * c * (0.75 + 0.5 * noise(p * 0.5)) + track * 0.16;
  }
  vec4 c = inkOnPaper(ink);
  c.a *= cut(cardEdge(p) + 1.0);
  return c;
}

vec4 art(vec2 p) {
  vec2 uv = sleeveUv(p);
  float edge = sleeveEdge(p);
  if (edge > 1.0) return vec4(0.0);
  vec4 m = paperAt(uv);
  float fine = (noise(uv * 74.0) - 0.5) * 0.05;

  // It soaks up from a few drops: first a blot, then the picture in it.
  float soaked = uTap * 1.5 - m.x - fine;
  float blur = 0.004 + 0.1 * smoothstep(0.45, 0.0, soaked);
  float there = smoothstep(0.0, 0.05, soaked);
  float rim = exp(-pow((soaked - 0.02) / 0.022, 2.0)) * step(uTap, 0.999);

  // The next song: water loosens the old picture, and the new one comes up in the same places.
  float coming = uChange * 1.55 - m.x - fine;
  float isNew = uChange >= 1.0 ? 1.0 : smoothstep(0.0, 0.07, coming);
  float newBlur = uChange >= 1.0 ? 0.0 : 0.11 * smoothstep(0.5, 0.0, coming);
  vec3 ink = vec3(0.0);
  if (isNew < 1.0) ink += (1.0 - isNew) * wet(true, uv, blur + 0.05 * smoothstep(0.0, 0.6, uChange), m) * (1.0 - 0.45 * smoothstep(0.0, 0.7, uChange));
  if (isNew > 0.0) ink += isNew * wet(false, uv, blur + newBlur, m);
  if (uChange < 1.0) ink *= 1.0 + 0.7 * exp(-pow((coming - 0.03) / 0.028, 2.0));
  ink = ink * there + density(uPal[1]) * rim * 0.45;

  // Alive: somewhere it is always still a little wet.
  float damp = smoothstep(0.55, 0.8, noise(uv * 2.6 + vec2(uTime * 0.07, -uTime * 0.045) + uSeed));
  ink *= 1.0 + 0.2 * damp * (0.5 + m.y);
  // The edge of the picture is not a cut: it is where the ink stopped.
  float near = -edge / uSleeve.z;
  float worn = smoothstep(0.0, 0.07, near + (m.y - 0.3) * 0.05 + (noise(uv * 26.0) - 0.45) * 0.05);
  ink *= mix(0.8, 1.0, worn);

  vec3 paper = PAPER - 0.02 * m.y - 0.016 * noise(uv * 90.0);
  vec3 c = paper * exp(-ink);
  c += 0.05 * damp * pow(noise(uv * 34.0 + 11.0), 3.0);

  // Clear water takes the picture away again, and pushes the last ink to its edge.
  float washed = uAway * 1.35 - m.w * 1.05 - fine;
  float left = uAway <= 0.0 ? 1.0 : 1.0 - smoothstep(0.0, 0.05, washed);
  float last = uAway <= 0.0 ? 0.0 : exp(-pow((washed + 0.03) / 0.035, 2.0));
  c = mix(c, c * mix(uPal[1], vec3(0.5), 0.4), last * 0.75);
  return vec4(c, left * cut(edge));
}
`,
};
