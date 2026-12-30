import type { CardShader } from "@/components/card-effect/shader";

/** Two colours and square pixels, as on the first home computers: every grey is only a pattern. */
export const oneBit: CardShader = {
  id: "one-bit",
  negativeInDark: true,
  still: 10,
  glsl: /* glsl */ `
float dotOf() { return mix(1.4, 2.0, step(150.0, uSleeve.z)); }

// Bayer's order of 8 by 8 (1973): which pixel turns dark first.
float bayer(vec2 at) {
  ivec2 v = ivec2(mod(at, 8.0));
  int x = v.x ^ v.y, y = v.y;
  int n = ((x & 1) << 5) | ((y & 1) << 4) | ((x & 2) << 2) | ((y & 2) << 1) | ((x & 4) >> 1) | ((y & 4) >> 2);
  return (float(n) + 0.5) / 64.0;
}
vec3 darkOf() {
  vec3 c = mix(uPal[0], uPal[1], 0.42);
  float l = luma(c);
  return clamp((l + (c - l) * 1.6) * min(1.0, 0.2 / max(l, 0.02)), 0.0, 1.0);
}

float tone(bool old, vec2 uv, float blur) {
  vec3 c = old ? oldCover(uv, blur) : newCover(uv, blur);
  vec3 wide = old ? oldCover(uv, 0.03) : newCover(uv, 0.03);
  float l = luma(c) + 0.7 * (luma(c) - luma(wide));
  return pow(sat(l * 1.06), 0.8);
}

vec4 back(vec2 p) {
  float inside = cardEdge(p);
  if (inside > 0.0) return vec4(0.0);
  float size = dotOf();
  vec2 at = floor(p / size), m = (at + 0.5) * size;
  float limit = bayer(at);
  float light = 1.0;

  // The picture throws a long shade of dots, and the shade wanders like the sun.
  float a0 = 0.75 + 0.35 * sin(uTime * 0.13);
  vec2 way = vec2(cos(a0), sin(a0));
  float reach = mix(26.0, 74.0, uOpen);
  float shade = 0.0;
  for (int i = 0; i < 6; i++) {
    float k = (float(i) + 0.5) / 6.0;
    shade = max(shade, (1.0 - k) * step(sleeveEdge(m - way * reach * k), 0.0));
    shade = max(shade, (1.0 - k) * step(length(m - way * reach * 0.7 * k - uDisc.xy), uDisc.z) * 0.85);
  }
  light -= shade * 0.62;
  bool dark = light < limit;

  // The record: two greys of rings, and light in steps.
  vec2 q = m - uDisc.xy;
  float r = length(q) / uDisc.z;
  if (r < 1.0) {
    float a = atan(q.y, q.x);
    float sheen = pow(abs(cos(a - 0.9 - 0.2 * sin(uTime * 0.4))), 9.0) + 0.7 * pow(abs(cos(a - 2.5)), 16.0);
    float g = 0.03 + 0.66 * sheen + 0.1 * step(0.55, fract(r * 9.0));
    if (uNegative > 0.5) g = 0.92 - 0.8 * sheen - 0.08 * step(0.55, fract(r * 9.0));
    if (r > 0.965) g = 0.0;
    if (r < 0.4) {
      vec2 s = turn(-uSpin) * q;
      float b = atan(s.y, s.x);
      g = mod(floor(b / TAU * 8.0 + 8.0), 2.0) < 0.5 ? 0.78 : 0.34;
      if (r > 0.355) g = 1.0;
      if (r < 0.14) g = 1.0;
      if (r < 0.055) g = 0.0;
    }
    dark = g < limit;
  }
  // The bar of the song: a frame, filled with a pattern that runs.
  if (uLine.z > 1.0) {
    vec3 l = songLine(m);
    vec2 h = abs(m - uLine.xy - uLine.zw * 0.5);
    vec2 half_ = vec2(uLine.z * 0.5, 4.6);
    if (h.x < half_.x + size && h.y < half_.y + size) {
      bool frame = h.x > half_.x - size * 0.9 || h.y > half_.y - size * 0.6;
      bool run = mod(at.x + at.y - floor(uTime * 7.0 * uPlay), 4.0) < 2.0;
      dark = frame || (l.x < uProgress && run) || (l.x < uProgress && h.y < size);
    }
  }
  // A frame of pixels with cut corners.
  vec2 c2 = floor(uCard / size);
  vec2 e = min(at, c2 - 1.0 - at);
  if (min(e.x, e.y) == 1.0 && max(e.x, e.y) > 2.0) dark = true;
  if (e.x == 2.0 && e.y == 2.0) dark = true;
  // Open where the handwritten label lies, as in the boxes of an old program.
  if (e.y < 4.0 && p.y < 9.0 && p.x > uStamp.x - 6.0 && p.x < uStamp.x + uStamp.z + 4.0) dark = false;
  return vec4(dark ? darkOf() : PAPER, dark ? cut(inside) : 0.0);
}

vec4 art(vec2 p) {
  float edge = sleeveEdge(p);
  if (edge > 0.6) return vec4(0.0);
  // It loads in coarse blocks first, then finer and finer.
  float step_ = uChange < 1.0 ? abs(uChange - 0.42) / 0.42 : uTap;
  float coarse = uChange >= 1.0 && uTap >= 1.0 ? 1.0 : exp2(floor(4.0 * (1.0 - sat(step_)) + 0.35));
  float size = dotOf();
  vec2 at = floor((p - uSleeve.xy) / size);
  vec2 block = (floor(at / coarse) + 0.5) * coarse * size;
  vec2 uv = block / uSleeve.zw;
  float light = uChange < 0.42 ? tone(true, uv, coarse * size / uSleeve.z) : tone(false, uv, coarse * size / uSleeve.z);
  // The brightness breathes, so that the pattern is never quite still.
  light += 0.035 * sin(uTime * 0.8 + uv.x * 5.0 + uv.y * 3.0);
  float limit = bayer(coarse > 1.5 ? floor(at / max(coarse * 0.5, 1.0)) : at);
  bool dark = light < limit;
  vec2 far = min(at, floor(uSleeve.zw / size) - 1.0 - at);
  if (min(far.x, far.y) < 1.0) dark = true;
  float a = cut(edge);
  if (uAway > 0.0) {
    float go = uAway * 1.3 - 0.3 * uv.y;
    vec2 big = floor(at / 4.0);
    if (0.62 * bayer(at) + 0.38 * bayer(big) < go) a = 0.0;
    if (uAway >= 1.0) a = 0.0;
  }
  return vec4(dark ? darkOf() : PAPER, a);
}
`,
};
