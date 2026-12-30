import type { CardShader } from "@/components/card-effect/shader";

/** The sleeve is the glass of an old television: three-coloured dots, slow bars, and its light on the card. */
export const television: CardShader = {
  id: "television",
  still: 9,
  glsl: /* glsl */ `
float flicker() { return 0.94 + 0.06 * noise(vec2(uTime * 5.0, 1.0)); }

vec4 back(vec2 p) {
  float inside = cardEdge(p);
  if (inside > 0.0) return vec4(0.0);
  // The light of the picture on the paper around it: each side has the colours of its own edge.
  vec2 uv = sleeveUv(p);
  float from = max(sleeveEdge(p) - 3.0, 0.0);
  vec2 at = clamp(uv, 0.08, 0.92);
  vec3 near = mix(oldCover(at, 0.22), newCover(at, 0.22), uChange);
  float l = luma(near);
  near = clamp(l + (near - l) * 2.4, 0.0, 1.0);
  near = mix(near, mix(uPal[1], uPal[2], 0.5 + 0.5 * sin(p.y * 0.02 + uTime * 0.3)), 0.4);
  near /= max(max(near.r, near.g), max(near.b, 0.25));
  float on = uTap >= 1.0 ? 1.0 : part(uTap, 0.25, 0.7);
  float glow = exp(-from / mix(22.0, 48.0, uOpen)) * flicker() * on;
  vec4 c = vec4(mix(near, vec3(0.75, 0.86, 1.0), 0.15), glow * mix(0.8, 0.62, uDark));
  // Scan lines go over the whole card, very thin.
  c = over(vec4(INK, 0.045 * step(0.5, fract(p.y / 3.0))), c);

  // The set around the glass.
  float frame = box(p - uSleeve.xy - uSleeve.zw * 0.5, uSleeve.zw * 0.5 - 2.0) - 2.0;
  float wide = mix(3.2, 5.0, uOpen);
  vec3 plastic = mix(vec3(0.13, 0.125, 0.13), vec3(0.34, 0.32, 0.31), smoothstep(uSleeve.y + uSleeve.w + 4.0, uSleeve.y - 4.0, p.y) * smoothstep(0.0, wide, frame));
  c = over(shadow(frame - wide - 1.0, 5.0, 0.3), c);
  c = over(vec4(plastic + 0.1 * uDark, cut(frame - wide)), c);

  // The record is the station's test card.
  vec2 q = p - uDisc.xy;
  float r = length(q);
  if (r < uDisc.z + 1.0) {
    vec2 s = turn(-uSpin) * q / uDisc.z;
    vec3 t = vec3(0.32, 0.33, 0.35);
    vec2 g = abs(fract(s * 4.0) - 0.5);
    t = mix(t, vec3(0.86), step(0.465, max(g.x, g.y)));
    float bar = floor((s.x + 1.0) * 4.0);
    if (s.y > -0.5 && s.y < 0.0) {
      int n = int(bar);
      t = n == 0 ? vec3(0.92) : n == 1 ? vec3(0.93, 0.88, 0.2) : n == 2 ? vec3(0.2, 0.83, 0.86) : n == 3 ? vec3(0.2, 0.78, 0.28) : n == 4 ? vec3(0.84, 0.24, 0.78) : n == 5 ? vec3(0.85, 0.2, 0.18) : n == 6 ? vec3(0.18, 0.24, 0.84) : vec3(0.08);
      t = mix(t, mix(uPal[1], uPal[2], bar / 7.0), 0.45);
    } else if (s.y >= 0.0 && s.y < 0.22) {
      t = vec3(step(0.5, fract(s.x * mix(5.0, 24.0, s.x * 0.5 + 0.5)))) * 0.82 + 0.06;
    } else if (s.y >= 0.22 && s.y < 0.5) {
      t = vec3(floor((s.x + 1.0) * 3.0) / 5.0) * 0.94;
    } else if (s.y >= 0.5) t = mix(uPal[1], vec3(0.1), step(0.75, s.y));
    float rr = length(s);
    t = mix(t, vec3(0.93), cut((abs(rr - 0.965) - 0.018) * uDisc.z));
    t = mix(t, vec3(0.07), cut((rr - 0.2) * uDisc.z));
    t = mix(t, vec3(0.93), cut((abs(rr - 0.2) - 0.012) * uDisc.z));
    t = mix(t, WHITE, cut((rr - 0.04) * uDisc.z));
    t *= 0.8 + 0.2 * sin(p.y * TAU / 2.0);
    t *= 0.9 + 0.22 * exp(-pow(fract(p.y / 150.0 - uTime * 0.12) - 0.5, 2.0) * 40.0);
    c = over(vec4(t * 0.97, cut(r - uDisc.z)), c);
  }

  if (uLine.z > 1.0) {
    vec3 k = songLine(p);
    float on2 = step(0.0, k.x) * step(k.x, 1.0);
    vec3 beam = clamp(mix(uPal[1], vec3(1.0), 0.1) * 1.1, 0.0, 1.0);
    if (uDark < 0.5) beam *= min(1.0, 0.55 / max(luma(beam), 0.05));
    float at = (k.x - uProgress) * uLine.z;
    c = over(vec4(EDGE, cut(abs(k.y) - 0.7) * on2 * (1.0 - k.z)), c);
    c = over(vec4(beam, sat(exp(-k.y * k.y / 2.6) * k.z * on2 * (0.55 + 0.45 * exp(at / 70.0)) + 0.25 * exp(-abs(k.y) / 3.0) * k.z * on2)), c);
    float spot = length(vec2(at, k.y));
    c = over(vec4(mix(beam, vec3(1.0), 0.75 * uDark), sat(exp(-spot * spot / 9.0) * 1.4) * step(0.002, uProgress)), c);
  }
  c.a *= cut(inside + 1.0);
  return c;
}

vec4 art(vec2 p) {
  float edge = sleeveEdge(p);
  if (edge > 0.6) return vec4(0.0);
  vec2 s = sleeveUv(p) * 2.0 - 1.0;
  // Bent glass.
  vec2 b = s * (1.0 + 0.055 * vec2(s.y * s.y, s.x * s.x));
  float glass_ = box(b, vec2(0.93)) - 0.05;
  vec2 uv = b * 0.5 + 0.5;
  float w = uSleeve.z;

  // Switched on: a line, then a picture. Another song is another channel: the picture slips, and there is snow.
  float up = uTap >= 1.0 ? 1.0 : ease(part(uTap, 0.18, 0.5));
  float wide = uTap >= 1.0 ? 1.0 : ease(part(uTap, 0.0, 0.2));
  float open = max(up, 0.012);
  vec2 v = vec2((uv.x - 0.5) / max(wide, 0.02) + 0.5, (uv.y - 0.5) / open + 0.5);
  float snow = 0.0;
  bool old = false;
  if (uChange < 1.0) {
    snow = smoothstep(0.02, 0.2, uChange) * smoothstep(0.86, 0.5, uChange);
    old = uChange < 0.36;
    float slip = old ? pow(uChange / 0.36, 3.0) * 1.4 : pow(1.0 - part(uChange, 0.36, 0.9), 3.0) * -1.6;
    v.y = fract(v.y + slip);
    v.x += (noise(vec2(v.y * 26.0, uTime * 21.0)) - 0.5) * 0.24 * snow;
  }
  // A slow band makes the lines swim a little.
  float band = fract(v.y * 0.9 - uTime * 0.09);
  v.x += 0.006 * exp(-pow((band - 0.5) / 0.05, 2.0)) * sin(uTime * 9.0);
  float apart = mix(0.011, 0.006, uOpen) + 0.03 * snow;
  vec3 c = old ? vec3(oldCover(v + vec2(apart, 0.0), 0.006).r, oldCover(v, 0.006).g, oldCover(v - vec2(apart, 0.0), 0.006).b)
               : vec3(newCover(v + vec2(apart, 0.0), 0.006).r, newCover(v, 0.006).g, newCover(v - vec2(apart, 0.0), 0.006).b);
  float frame = floor(uTime * 24.0);
  vec2 cell = floor((p - uSleeve.xy) / vec2(2.0, 1.5));
  float noise_ = hash(cell + frame * vec2(17.0, 59.0));
  c = mix(c, vec3(noise_ * noise_ * 1.1), snow * (0.62 + 0.3 * noise(vec2(uv.y * 5.0, uTime * 8.0))));
  c += (noise_ - 0.5) * 0.05;

  // The mask: red, green and blue strips side by side, and the lines of the beam.
  float strip = mix(2.0, 3.0, uOpen);
  float x = fract((p.x - uSleeve.x) / strip) * 3.0;
  vec3 mask = 0.62 + 0.75 * vec3(smoothstep(1.1, 0.4, abs(x - 0.5)), smoothstep(1.1, 0.4, abs(x - 1.5)), smoothstep(1.1, 0.4, abs(x - 2.5)));
  float line_ = 0.5 + 0.5 * cos((p.y - uSleeve.y) * TAU / mix(2.5, 3.0, uOpen));
  c = pow(max(c, 0.0), vec3(0.95)) * mask * (0.72 + 0.42 * line_ * (0.6 + 0.4 * luma(c)));
  c += 0.16 * (old ? oldCover(v, 0.07) : newCover(v, 0.07));
  c *= flicker() * (1.0 + 0.16 * exp(-pow((band - 0.5) / 0.12, 2.0)));
  if (uTap < 1.0) {
    float in_ = step(abs(uv.y - 0.5), open * 0.5) * step(abs(uv.x - 0.5), wide * 0.5);
    float beam = exp(-pow((uv.y - 0.5) / (0.012 + 0.25 * up), 2.0)) * step(abs(uv.x - 0.5), wide * 0.5);
    c = c * in_ * smoothstep(0.2, 0.9, up) + vec3(0.86, 0.94, 1.0) * beam * (1.0 - ease(part(uTap, 0.4, 0.85)));
  }
  c *= 1.0 - 0.42 * pow(length(s) * 0.72, 3.0);
  // A window mirrors in the glass.
  c += 0.07 * smoothstep(0.03, -0.03, box(turn(0.12) * (s - vec2(-0.42, -0.5)), vec2(0.27, 0.2)));
  c = mix(c, vec3(0.045, 0.045, 0.05), smoothstep(-0.012, 0.012, glass_));
  float a = cut(edge);
  if (uAway > 0.0) {
    // The picture opens from a bright line in the middle: behind it is the real one.
    float go = ease(uAway) * 0.56;
    float d = go - abs(uv.y - 0.5) + 0.012 * sin(uv.x * 30.0 + uTime * 9.0) * (1.0 - uAway);
    a *= smoothstep(0.004, -0.004, d);
    c += vec3(0.85, 0.94, 1.0) * (exp(-pow(d / 0.018, 2.0)) + 0.35 * exp(-abs(d) / 0.05)) * (1.0 - 0.4 * uAway);
    if (uAway >= 1.0) a = 0.0;
  }
  return vec4(c, a);
}
`,
};
