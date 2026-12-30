// What a shader for the music card is, and the GLSL that every one of them may use (docs/listening.md).

export interface CardShader {
  /** Short and stable: the key of its compiled program. */
  id: string;
  /**
   * GLSL ES 3.00 with two functions, both in the card's own CSS pixels (0,0 is the card's top left corner) and both
   * answering a colour with its opacity, not premultiplied:
   *
   *   vec4 back(vec2 p)  everything behind the words and around the picture: paper, record, line of the song
   *   vec4 art(vec2 p)   the cover, over YouTube's picture until that is ready. It has to be opaque in the sleeve while
   *                      uAway is 0 and gone while uAway is 1.
   */
  glsl: string;
  /** The shader draws the card's own paper, edge and shadow too. */
  ownsPaper?: boolean;
  /**
   * Ink on paper cannot be seen on a dark card. With this the shader still draws dark ink on light paper, but gets the
   * negative of the cover and the colours, and its answer is turned round again: light ink on dark paper.
   */
  negativeInDark?: boolean;
  /** A square map of four numbers a point, worked out once, a little in every frame, and read as uMap (repeats). */
  map?: { size: number; make(): Generator<void, Float32Array> };
  /** The moment, in seconds, of the one still picture for visitors who want no motion. */
  still?: number;
}

export const COLOURS = 5;
export type Rgb = [number, number, number];

/** Everything a shader may know. Lengths are CSS pixels of the card. */
export interface Look {
  card: [number, number];
  sleeve: [number, number, number, number];
  /** Middle and radius of the record. */
  disc: [number, number, number];
  /** The line of the song; no width while the card is closed. */
  line: [number, number, number, number];
  text: [number, number, number, number];
  /** The handwritten label over the upper edge. */
  stamp: [number, number, number, number];
  time: number;
  /** 0 closed, 1 open. */
  open: number;
  /** 0 to 1 after every opening and closing. */
  tap: number;
  /** 0 the cover is there, 1 it has made room for YouTube's picture. */
  away: number;
  /** 0 to 1: the song runs. */
  play: number;
  /** The record's angle, in radians. */
  spin: number;
  /** How far the song is. */
  progress: number;
  /** 0 to 1: from the last cover to this one. */
  change: number;
  /** Where the card is on the screen: -1 at the bottom, 1 at the top. */
  view: number;
  /** Another number for every card. */
  seed: number;
  /** -1 when the page runs from right to left. */
  dir: number;
  /** The card's own paper, ink and lines (--paper, --ink, --line), so that light and dark both work. */
  paper: Rgb;
  ink: Rgb;
  edge: Rgb;
  /** Five colours of the cover: darkest, strongest, second strongest, middle, lightest. */
  colours: Float32Array;
}

export const PRELUDE = /* glsl */ `#version 300 es
precision highp float;
precision highp int;
precision highp sampler2D;

uniform sampler2D uCover, uPrev, uNoise, uMap;
uniform vec4 uFrame;               // where this canvas starts on the card, its height, device pixels per CSS pixel
uniform int uLayer;
uniform vec2 uCard;
uniform vec4 uSleeve, uLine, uText, uStamp;
uniform vec3 uDisc;
uniform float uTime, uOpen, uTap, uAway, uPlay, uSpin, uProgress, uChange, uView, uSeed, uDir;
uniform vec3 uPal[${COLOURS}], uPaper, uInk, uEdge;
uniform float uLiving;              // 1 when the card lies in the living page (components/living)
uniform float uDark, uNegative;     // 1 on a dark card; 1 when everything is drawn as its negative
out vec4 outColour;

const float PI = 3.14159265, TAU = 6.2831853;
// The card's own colours, light or dark; WHITE stays white in both.
#define PAPER uPaper
#define INK uInk
#define EDGE uEdge
const vec3 WHITE = vec3(1.0, 0.992, 0.973);

float sat(float x) { return clamp(x, 0.0, 1.0); }
float luma(vec3 c) { return dot(c, vec3(0.299, 0.587, 0.114)); }
mat2 turn(float a) { float c = cos(a), s = sin(a); return mat2(c, s, -s, c); }
float ease(float x) { x = sat(x); return x * x * (3.0 - 2.0 * x); }
float part(float x, float from, float to) { return sat((x - from) / (to - from)); }
// GLSL leaves smoothstep open when it runs backwards (from high to low), and half of these do. This one always works.
float soft(float from, float to, float x) { return ease((x - from) / (to - from)); }
vec2 soft(float from, float to, vec2 x) { return vec2(soft(from, to, x.x), soft(from, to, x.y)); }
vec3 soft(float from, float to, vec3 x) { return vec3(soft(from, to, x.x), soft(from, to, x.y), soft(from, to, x.z)); }
#define smoothstep soft

// A number from 0 to 1 for a whole-numbered place. The mixing is MurmurHash3's finalizer (Austin Appleby, public domain).
uint mixed(uint h) { h ^= h >> 16; h *= 0x85ebca6bu; h ^= h >> 13; h *= 0xc2b2ae35u; return h ^ (h >> 16); }
float hash(vec2 cell) {
  uvec2 v = uvec2(ivec2(floor(cell)));
  return float(mixed(v.x * 0x9e3779b1u ^ mixed(v.y + 0x7f4a7c15u)) >> 8) / 16777215.0;
}
vec2 hash2(vec2 cell) { return vec2(hash(cell), hash(cell + vec2(137.0, 311.0))); }

// Soft noise, four at a time, from a small sheet of random numbers. Repeats after 128.
vec4 noise4(vec2 p) {
  vec2 i = floor(p), f = p - i;
  return textureLod(uNoise, (i + f * f * (3.0 - 2.0 * f) + 0.5) / 128.0, 0.0);
}
float noise(vec2 p) { return noise4(p).x; }
float fbm(vec2 p) {
  float sum = 0.0, size = 0.5;
  for (int i = 0; i < 5; i++) { sum += size * noise4(p).y; p = mat2(1.6, 1.2, -1.2, 1.6) * p + 7.3; size *= 0.5; }
  return sum / 0.96875;
}
vec2 fbm2(vec2 p) {
  vec2 sum = vec2(0.0); float size = 0.5;
  for (int i = 0; i < 4; i++) { sum += size * noise4(p).xz; p = mat2(1.6, 1.2, -1.2, 1.6) * p + 3.1; size *= 0.5; }
  return sum / 0.9375;
}

// Distances.
float box(vec2 p, vec2 half_) { vec2 d = abs(p) - half_; return length(max(d, 0.0)) + min(max(d.x, d.y), 0.0); }
float cardEdge(vec2 p) { return box(p - uCard * 0.5, uCard * 0.5 - 12.0) - 12.0; }
float sleeveEdge(vec2 p) { return box(p - uSleeve.xy - uSleeve.zw * 0.5, uSleeve.zw * 0.5); }
// A soft step that is one device pixel wide, whatever the screen.
float cut(float d) { return sat(0.5 - d * uFrame.w); }

// The covers. (0,0) is the top left corner; blur is counted in parts of the cover.
vec2 sleeveUv(vec2 p) { return (p - uSleeve.xy) / uSleeve.zw; }
float coverLod(float blur) { return max(log2(max(blur, 1e-4) * 512.0), 0.0); }
vec3 turned(vec3 c) { return mix(c, 1.0 - c, uNegative); }
vec3 newCover(vec2 uv, float blur) { return turned(textureLod(uCover, clamp(uv, 0.002, 0.998), coverLod(max(blur, 1.0 / (uSleeve.z * uFrame.w)))).rgb); }
vec3 oldCover(vec2 uv, float blur) { return turned(textureLod(uPrev, clamp(uv, 0.002, 0.998), coverLod(max(blur, 1.0 / (uSleeve.z * uFrame.w)))).rgb); }

// The song's line: x is 0 to 1 along it, y the distance to its middle, z is 1 on the part that has been heard.
vec3 songLine(vec2 p) {
  float x = (p.x - uLine.x) / max(uLine.z, 1.0);
  if (uDir < 0.0) x = 1.0 - x;
  return vec3(x, p.y - uLine.y - uLine.w * 0.5, step(x, uProgress));
}
float onLine(vec2 p) { return uLine.z < 1.0 ? 0.0 : cut(box(p - uLine.xy - uLine.zw * 0.5, uLine.zw * 0.5 - 1.5) - 1.5); }

// One colour over another.
vec4 over(vec4 top, vec4 under) {
  float a = top.a + under.a * (1.0 - top.a);
  return vec4((top.rgb * top.a + under.rgb * under.a * (1.0 - top.a)) / max(a, 1e-4), a);
}
vec4 shadow(float d, float size, float dark) { return vec4(0.16, 0.12, 0.09, dark * exp(-max(d, 0.0) * max(d, 0.0) / (size * size))); }
// The card itself, for shaders that draw their own paper.
vec4 plainCard(vec2 p) {
  float d = cardEdge(p);
  vec4 c = shadow(cardEdge(p - vec2(0.0, 6.0)), 13.0, 0.1);
  return over(vec4(mix(EDGE, PAPER, cut(d + 1.0)), cut(d)), c);
}

// A black record in the light: rings that catch it on two sides, and the label in the cover's own colours.
vec4 record(vec2 p, vec3 black, vec3 label, vec3 mark) {
  vec2 q = p - uDisc.xy; float r = length(q) / uDisc.z, a = atan(q.y, q.x);
  if (r > 1.02) return vec4(0.0);
  float ring = 0.5 + 0.5 * sin(length(q) * TAU / 2.6);
  float gap = smoothstep(0.012, 0.0, abs(r - 0.55)) + smoothstep(0.012, 0.0, abs(r - 0.78));
  float shine = pow(abs(cos(a - 0.9)), 14.0) + 0.6 * pow(abs(cos(a - 2.5)), 22.0);
  vec3 c = black + 0.035 * ring + (0.1 + 0.12 * ring) * shine * (1.0 - gap * 0.5);
  c *= 1.0 - 0.35 * gap;
  // On a dark card its rim catches a little light.
  c += uDark * (0.05 * ring * r + 0.3 * smoothstep(1.6, 0.4, abs(length(q) - uDisc.z + 1.2)) * (0.45 + 0.55 * shine));
  vec2 s = turn(-uSpin) * q / (uDisc.z * 0.38);
  float inside = cut((r - 0.38) * uDisc.z);
  vec3 l = label;
  l = mix(l, mark, cut((abs(length(s) - 0.84) - 0.015) * uDisc.z * 0.38) * 0.6);
  l = mix(l, mark, cut(box(s - vec2(0.0, -0.5), vec2(0.34, 0.035)) * uDisc.z * 0.38));
  l = mix(l, mark, cut(box(s - vec2(0.0, -0.34), vec2(0.2, 0.03)) * uDisc.z * 0.38));
  l = mix(l, mark, cut(box(s - vec2(0.0, 0.5), vec2(0.16, 0.025)) * uDisc.z * 0.38) * 0.7);
  c = mix(c, l, inside);
  c = mix(c, PAPER, cut((r - 0.035) * uDisc.z));
  return vec4(c, cut(length(q) - uDisc.z));
}
`;

export const POSTLUDE = /* glsl */ `
void main() {
  vec2 p = vec2(uFrame.x + gl_FragCoord.x / uFrame.w, uFrame.y + (uFrame.z - gl_FragCoord.y) / uFrame.w);
  vec4 c = uLayer == 0 ? back(p) : art(p);
  c = clamp(c, 0.0, 1.0);
  if (uLayer == 0) {
    // The words always stay easy to read: under them everything stays close to the paper's own brightness.
    // It ends softly on three sides, quickly above them, where the line of the song is, and before the card's own edge.
    vec2 q = p - uText.xy - uText.zw * 0.5, e = max(abs(q) - uText.zw * 0.5, 0.0) * vec2(0.22, q.y < 0.0 ? 1.0 : 0.22);
    float apart = abs(luma(mix(PAPER, c.rgb, c.a)) - luma(PAPER));
    c.a *= mix(1.0, 0.115 / max(apart, 0.115), smoothstep(7.0, 0.0, length(e)) * smoothstep(-4.5, -8.0, cardEdge(p)));
  }
  c.rgb = turned(c.rgb);
  // A grain too fine to see, against bands in the soft shades.
  c.rgb += (hash(gl_FragCoord.xy) - 0.5) / 255.0;
  outColour = vec4(clamp(c.rgb, 0.0, 1.0) * c.a, c.a);
}
`;
