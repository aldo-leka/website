// Five colours out of a cover: darkest, strongest, second strongest, middle, lightest.
import { COLOURS } from "./shader.ts";

type Rgb = [number, number, number];

const luma = ([r, g, b]: Rgb) => 0.299 * r + 0.587 * g + 0.114 * b;
const strength = (c: Rgb) => Math.max(...c) - Math.min(...c);

function hue([r, g, b]: Rgb): number {
  return Math.atan2(Math.sqrt(3) * (g - b), 2 * r - g - b);
}

function mean(group: Rgb[]): Rgb {
  const sum: Rgb = [0, 0, 0];
  for (const c of group) for (let i = 0; i < 3; i++) sum[i] += c[i] / group.length;
  return sum;
}

/** The colour of the group that is strongest, counted with how much of the cover it fills. */
function strongest(groups: Rgb[][]): Rgb | null {
  let best: Rgb | null = null;
  let most = 0;
  for (const group of groups) {
    if (!group.length) continue;
    const c = mean(group);
    const score = strength(c) * Math.pow(group.length, 0.35) * (0.35 + luma(c));
    if (score > most) [best, most] = [c, score];
  }
  return best;
}

/** `pixels` is a small copy of the cover: red, green, blue, opacity, from 0 to 255. */
export function coverColours(pixels: Uint8ClampedArray): Float32Array {
  const all: Rgb[] = [];
  for (let i = 0; i < pixels.length; i += 4) all.push([pixels[i] / 255, pixels[i + 1] / 255, pixels[i + 2] / 255]);
  const byLight = [...all].sort((a, b) => luma(a) - luma(b));
  const slice = (from: number, to: number) =>
    mean(byLight.slice(Math.floor(from * byLight.length), Math.max(Math.floor(to * byLight.length), Math.floor(from * byLight.length) + 1)));
  const dark = slice(0, 0.12);
  const middle = slice(0.4, 0.62);
  const light = slice(0.95, 1);

  const groups: Rgb[][] = Array.from({ length: 12 }, () => []);
  for (const c of all) {
    if (strength(c) < 0.1 || luma(c) < 0.06) continue;
    groups[Math.floor(((hue(c) + Math.PI) / (2 * Math.PI)) * 12) % 12].push(c);
  }
  // A cover without colour gets the greys of its own.
  const first = strongest(groups) ?? slice(0.6, 0.8);
  const far = groups.filter((group) => {
    if (!group.length) return false;
    const apart = Math.abs(hue(mean(group)) - hue(first));
    return Math.min(apart, 2 * Math.PI - apart) > 0.8;
  });
  const second = strongest(far) ?? slice(0.72, 0.9);
  const five = [dark, first, second, middle, light];
  const out = new Float32Array(COLOURS * 3);
  five.forEach((c, i) => out.set(c, i * 3));
  return out;
}
