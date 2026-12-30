import type { CardShader } from "@/components/card-effect/shader";

/** Six sheets of coloured paper, cut out by hand and laid over each other, with a lamp that goes slowly round. */
export const paperCut: CardShader = {
  id: "paper-cut",
  still: 6,
  glsl: /* glsl */ `
const int SHEETS = 6;

vec2 lamp() { float a = uTime * 0.22 + 0.9 + uView * 0.6; return vec2(cos(a), 0.55 + 0.45 * sin(a)); }
vec3 fibre(vec3 c, vec2 p, float n) { return c * (0.965 + 0.045 * noise(p * 1.5 + n * 9.0) + 0.03 * noise(p * vec2(0.35, 2.4) + n * 5.0)); }

// The colours from dark to light: every sheet is one of them.
vec3 sheet(float k) {
  vec3 c[5]; for (int i = 0; i < 5; i++) c[i] = uPal[i];
  // Sorted by brightness: the strong colours keep their place between dark and light.
  for (int i = 0; i < 4; i++) for (int j = 0; j < 4 - i; j++) if (luma(c[j]) > luma(c[j + 1])) { vec3 t = c[j]; c[j] = c[j + 1]; c[j + 1] = t; }
  float x = sat(k) * 4.0; int i = int(min(floor(x), 3.0));
  return mix(c[i], c[i + 1], fract(min(x, 3.999)));
}

// The brightness of the picture, soft enough to cut along with scissors.
float relief(bool old, vec2 uv) {
  float soft = mix(0.05, 0.022, step(150.0, uSleeve.z));
  vec3 a = old ? oldCover(uv, soft) : newCover(uv, soft);
  vec3 b = old ? oldCover(uv, soft * 3.0) : newCover(uv, soft * 3.0);
  float l = luma(a) + 0.35 * (luma(a) - luma(b));
  return l + 0.012 * (noise(uv * 30.0) - 0.5);
}
float level(int k) { return 0.1 + 0.135 * float(k); }

vec4 back(vec2 p) {
  float inside = cardEdge(p);
  if (inside > 0.0) return vec4(0.0);
  vec2 sun = lamp();
  vec4 c = vec4(0.0);

  // Around the picture lie the rims of the sheets below it, like the lines of a hill on a map.
  float grow = ease(uTap) * mix(0.9, 1.0, uOpen);
  float wob = 0.0;
  for (int k = SHEETS; k >= 1; k--) {
    float n = float(k);
    float size = n * mix(2.7, 5.0, uOpen) * grow;
    vec2 bend = (noise4(p * 0.035 + n * 3.7 + uTime * 0.02).xy - 0.5) * n * mix(1.6, 5.0, uOpen);
    float d = min(sleeveEdge(p + bend), length(p + bend - uDisc.xy) - uDisc.z) - size;
    float ds = min(sleeveEdge(p + bend - sun * 2.2), length(p + bend - uDisc.xy - sun * 2.2) - uDisc.z) - size;
    c = over(vec4(vec3(0.08, 0.05, 0.04), 0.3 * smoothstep(3.2, -1.0, ds)), c);
    vec3 colour = mix(sheet(1.0 - (n - 1.0) / 6.0), PAPER, 0.12 + 0.11 * n);
    c = over(vec4(fibre(colour, p, n), cut(d)), c);
  }

  // The record: cut from the darkest sheets, ring on ring.
  vec2 q = p - uDisc.xy;
  float r = length(q);
  if (r < uDisc.z + 1.0) {
    vec3 disc = vec3(0.0);
    vec2 s = turn(-uSpin) * q;
    vec2 back_ = turn(-uSpin) * sun;
    for (int k = 0; k < 5; k++) {
      float n = float(k);
      float size = uDisc.z * (n < 3.0 ? 1.0 - n * 0.19 : n < 4.0 ? 0.4 : 0.16);
      float a = atan(s.y, s.x), b = atan(s.y - back_.y * 2.0, s.x - back_.x * 2.0);
      float petal = n == 3.0 ? 0.045 * uDisc.z : n < 3.0 && n > 0.0 ? 0.012 * uDisc.z : 0.0;
      float d = r - size - petal * cos(a * (n == 3.0 ? 8.0 : 24.0));
      float ds = length(s - back_ * 2.0) - size - petal * cos(b * (n == 3.0 ? 8.0 : 24.0));
      if (n > 0.0) disc *= 1.0 - 0.42 * smoothstep(2.6, -0.8, ds);
      vec3 colour = n < 3.0 ? mix(vec3(0.105, 0.105, 0.125) + 0.05 * uDark, uPal[0], 0.35) * (1.0 + 0.5 * n) + 0.02 * n : n < 4.0 ? uPal[1] : WHITE * 0.97;
      disc = mix(disc, fibre(colour, s, n + 9.0), cut(d));
    }
    disc = mix(disc, vec3(0.1), cut(r - uDisc.z * 0.035));
    c = over(vec4(disc, cut(r - uDisc.z)), c);
  }
  if (uLine.z > 1.0) {
    vec3 l = songLine(p);
    float on = step(0.0, l.x) * step(l.x, 1.0);
    // A strip that is snipped off as the song goes.
    float zig = 1.9 + 1.1 * abs(fract(p.x / 7.0) * 2.0 - 1.0);
    c = over(vec4(vec3(0.08, 0.05, 0.04), 0.3 * smoothstep(1.8, -0.5, abs(l.y - sun.y * 1.4) - zig) * on * l.z), c);
    c = over(vec4(EDGE, cut(abs(l.y) - 1.0) * on), c);
    c = over(vec4(fibre(uPal[1], p, 3.0), cut(abs(l.y) - zig) * on * l.z), c);
  }
  c.a *= cut(inside + 1.0);
  return c;
}

vec4 art(vec2 p) {
  float edge = sleeveEdge(p);
  if (edge > 0.6) return vec4(0.0);
  vec2 uv = sleeveUv(p), sun = lamp();
  float px = 1.0 / uSleeve.z;
  float deep = mix(1.3, 2.5, step(150.0, uSleeve.z));
  vec3 c = fibre(sheet(0.0) * 0.9, p, 0.0);
  float a = 1.0;
  for (int k = 0; k < SHEETS; k++) {
    float n = float(k);
    // The sheets come one after another and lie down; the shade gets short when they do.
    float down = uTap >= 1.0 ? 1.0 : ease(part(uTap, n * 0.12, n * 0.12 + 0.4));
    float turn_ = uChange >= 1.0 ? 1.0 : part(uChange, n * 0.1, n * 0.1 + 0.48);
    bool old = turn_ < 0.5;
    float lift = max(1.0 - down, sin(PI * turn_) * step(uChange, 0.9999));
    vec2 off = vec2(0.0, -1.0) * (1.0 - down) + vec2(old ? -1.0 : 1.0, 0.0) * (old ? ease(turn_ * 2.0) : 1.0 - ease(turn_ * 2.0 - 1.0)) * 1.1;
    vec2 at = uv - off * vec2(1.0, 1.0);
    vec2 sway = sun * px * (n - 2.5) * 0.55;
    float limit = level(k);
    float here = relief(old, at + sway) - limit;
    float shade = relief(old, at + sway - sun * px * deep * (1.0 + 3.0 * lift)) - limit;
    float in_ = step(max(abs(at.x - 0.5), abs(at.y - 0.5)), 0.5);
    float slope = max(fwidth(here), 0.0015);
    float top = sat(here / slope + 0.5) * in_;
    c *= 1.0 - 0.38 * smoothstep(-0.03, 0.045, shade) * in_ * (1.0 - top);
    vec3 own = old ? oldCover(at, 0.09) : newCover(at, 0.09);
    vec3 colour = sheet((n + 1.0) / 6.0);
    // Each place keeps something of its own colour, so that a face stays a face.
    float lo = luma(own), lc = luma(colour);
    colour = mix(colour, clamp(own * (lc / max(lo, 0.06)), 0.0, 1.0), 0.45);
    colour = fibre(colour, p + off * uSleeve.zw, n + 1.0);
    // The cut edge of a sheet is a hair lighter on the side of the lamp.
    float rim = relief(old, at + sway + sun * px * 0.9) - limit;
    colour += 0.13 * top * sat(0.5 - rim / slope);
    c = mix(c, colour, top);
  }
  c *= 1.0 - 0.3 * smoothstep(2.0, 0.0, -edge);
  a = cut(edge);
  if (uAway > 0.0) {
    // A hole is cut from the middle, and every sheet a little later than the one above it.
    vec2 q = p - uSleeve.xy - uSleeve.zw * 0.5;
    float hole = 0.0;
    for (int k = SHEETS - 1; k >= 0; k--) {
      float n = float(SHEETS - 1 - k);
      float go = ease(part(uAway, n * 0.07, n * 0.07 + 0.6)) * uSleeve.z * 0.86;
      vec2 bend = (noise4(p * 0.03 + n * 3.1).xy - 0.5) * uSleeve.z * 0.2;
      float d = length(q + bend) - go;
      float s = length(q + bend + sun * 2.6) - go;
      if (d < 0.0) { c = fibre(mix(sheet((float(k)) / 6.0), PAPER, 0.15), p, n + 20.0); hole = n + 1.0; }
      c *= 1.0 - 0.34 * step(0.0, -d) * smoothstep(-4.0, 0.0, s);
      if (k == 0) a *= 1.0 - cut(d);
    }
    if (uAway >= 1.0) a = 0.0;
  }
  return vec4(c, a);
}
`,
};
