/** The wave of a tap, in one place: what it is, how it runs, and what it does to whatever it passes, here and in the shaders. */

export interface Wave {
  /** Where it began, in pixels of the page. */
  x: number;
  y: number;
  /** When, in milliseconds of the body's clock (performance.now()). */
  since: number;
  /** Pixels per millisecond. Its ring is speed * (now - since) wide. */
  speed: number;
  /** 1 is a tap. */
  strong: number;
  /** After so many milliseconds it is gone. */
  lasts: number;
}

/** So many at the same time. */
export const WAVES = 4;

export const newWave = (x: number, y: number, since: number, strong = 1): Wave => ({ x, y, since, speed: 0.62, strong, lasts: 2600 });

/** How far its ring has run. */
export const ranTo = (wave: Wave, now: number) => (now - wave.since) * wave.speed;

/** How long ago it passed a place, in milliseconds; below zero: it still has to come. */
export const passedAgo = (wave: Wave, x: number, y: number, now: number) => now - wave.since - Math.hypot(x - wave.x, y - wave.y) / wave.speed;

/** How strong it still is: up at once, down slowly. */
export function strengthOf(wave: Wave, now: number) {
  const age = Math.min(1, Math.max(0, (now - wave.since) / wave.lasts));
  return wave.strong * Math.min(1, age * 9) * (1 - age) ** 1.6;
}

/** What the shaders get: four numbers for every wave. */
export const forShaders = (waves: Wave[], now: number) => waves.flatMap((wave) => [wave.x, wave.y, ranTo(wave, now), strengthOf(wave, now)]);

/** How far the waves push a place aside: the same sum as in the shaders. */
export function pushAt(waves: Wave[], x: number, y: number, now: number): [number, number] {
  let pushX = 0;
  let pushY = 0;
  for (const wave of waves) {
    const dx = x - wave.x;
    const dy = y - wave.y;
    const far = Math.hypot(dx, dy) + 1e-3;
    const at = far - ranTo(wave, now);
    const push = Math.exp((-at * at) / 9800) * Math.sin(at * 0.036) * 9 * strengthOf(wave, now) * Math.min(1, far / 90);
    pushX += (dx / far) * push;
    pushY += (dy / far) * push;
  }
  return [pushX, pushY];
}

export const WAVING = /* glsl */ `
uniform int uWaves;
uniform vec4 uWave[${WAVES}];    // where it began, how far it has run, how strong it still is
// A wave is a ring that runs outward: how far it pushes a place aside, and how the surface slopes there.
float waves(vec2 p, out vec2 push, out vec2 slope) {
  push = slope = vec2(0.0);
  float crest = 0.0;
  for (int i = 0; i < uWaves; i++) {
    vec2 r = p - uWave[i].xy;
    float d = length(r) + 1e-3, x = d - uWave[i].z;
    float ring = exp(-x * x / 9800.0) * uWave[i].w;
    vec2 away = r / d;
    push += away * ring * sin(x * 0.036) * 9.0;
    slope += away * ring * cos(x * 0.036) * 0.55;
    crest += ring * sin(x * 0.036);
  }
  return crest;
}
`;
