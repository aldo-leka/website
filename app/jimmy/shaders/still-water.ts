import type { CardShader } from "@/components/card-effect/shader";

/** The needle touches water instead of a record: rings run over the card, and the cover lies at the bottom. */
export const stillWater: CardShader = {
  id: "still-water",
  still: 7.3,
  glsl: /* glsl */ `
// A ring that started somewhere, some seconds ago: xy its slope, z its height.
vec3 ring(vec2 p, vec2 from, float age, float speed, float wide, float high) {
  vec2 d = p - from;
  float r = length(d) + 0.01;
  float at = r - age * speed;
  float band = exp(-at * at / (wide * wide * 5.0));
  float fade = high * band * smoothstep(0.0, 0.25, age) / (1.0 + r * 0.012);
  float k = TAU / wide * 0.62;
  return vec3(d / r * cos(at * k) * fade, sin(at * k) * fade);
}

// The water of the whole card: now and then a drop, and from the needle a ring that never quite ends.
vec3 water(vec2 p) {
  vec3 w = vec3(0.0);
  float size = mix(0.55, 1.0, uOpen);
  vec2 needle = uOpen > 0.02 ? uDisc.xy + uDisc.z * vec2(0.47, -0.42) * vec2(uDir, 1.0) : uSleeve.xy + uSleeve.zw * vec2(0.62, 0.4);
  for (int i = 0; i < 4; i++) {
    float every = 7.2;
    float t = uTime + float(i) * every / 4.0;
    float n = floor(t / every);
    vec2 from = needle;
    if (i % 2 == 1) from = uSleeve.xy + uSleeve.zw * (0.12 + 0.76 * hash2(vec2(n, float(i) + uSeed)));
    float age = fract(t / every) * every;
    w += ring(p, from, age, 34.0 * size, 8.5 * size, mix(1.7, 1.15, uOpen) * smoothstep(every, every * 0.55, age));
  }
  vec2 s = fbm2(p * 0.03 / size + vec2(uTime * 0.11, -uTime * 0.07)) - 0.5;
  w.xy += s * 0.9;
  return w;
}

// Light that the water gathers into a net on the ground.
float net(vec2 p) {
  float bright = 0.0;
  vec2 q = p * 0.034;
  float t = uTime * 0.22;
  for (int i = 0; i < 3; i++) {
    vec2 w = noise4(q * 1.1 + vec2(t, -t) + float(i) * 11.0).xy - 0.5;
    float n = noise(q * 1.7 + w * 1.5 + float(i) * 5.0 + t * 0.6);
    bright += pow(1.0 - abs(n * 2.0 - 1.0), 9.0) * 0.5;
    q = turn(1.1) * q * 1.35;
  }
  return bright;
}

vec3 lit(vec3 c, vec3 w, float gloss) {
  vec3 n = normalize(vec3(-w.xy, 2.2));
  float glint = pow(max(dot(n, normalize(vec3(-0.42, -0.6, 0.82))), 0.0), 60.0);
  float shade = dot(w.xy, vec2(0.6, 0.8));
  return c * (1.0 - 0.2 * shade * gloss) + glint * 0.55 * gloss;
}

vec4 back(vec2 p) {
  float inside = cardEdge(p);
  if (inside > 0.0) return vec4(0.0);
  vec3 w = water(p);
  vec3 tint = mix(mix(uPal[2], uPal[1], 0.5 + 0.5 * sin(p.x * 0.01 + 1.0)), vec3(0.62, 0.84, 0.9), 0.45);
  tint /= max(max(tint.r, tint.g), max(tint.b, 0.35));
  float from = max(min(length(p - uDisc.xy) - uDisc.z, sleeveEdge(p)), 0.0);
  float wet = mix(exp(-from / 80.0), 0.35 + 0.65 * exp(-from / 90.0), uOpen);
  vec3 c = mix(PAPER, mix(PAPER * mix(vec3(1.0), tint, 0.72), PAPER + tint * tint * 0.2, uDark), wet);
  c += net(p + w.xy * 7.0) * 0.22 * wet * (1.0 - luma(c) * 0.55);
  c = lit(c, w * wet, 0.85);
  // The record lies under the surface as well.
  vec2 q = p + w.xy * 3.4;
  vec4 deep = record(q, mix(vec3(0.07, 0.085, 0.1), uPal[0], 0.25), uPal[1], WHITE);
  c = mix(c, vec3(0.32, 0.38, 0.42), 0.28 * exp(-pow(max(length(q - uDisc.xy - vec2(2.0, 5.0)) - uDisc.z, 0.0) / 7.0, 2.0)) * uOpen);
  vec3 d = lit(deep.rgb + net(q) * 0.16, w, 1.0);
  c = mix(c, d, deep.a);
  if (uLine.z > 1.0) {
    vec3 l = songLine(p + vec2(0.0, 1.5 * sin(p.x * 0.09 - uTime * 1.6) * smoothstep(0.0, 1.0, uPlay)));
    float on = step(0.0, l.x) * step(l.x, 1.0);
    vec3 deepTint = tint * mix(0.62, 0.85, uDark);
    c = mix(c, mix(PAPER * 0.9, EDGE * 1.4, uDark), cut(abs(l.y) - 0.8) * on * (1.0 - l.z));
    c = mix(c, deepTint, cut(abs(l.y) - 2.1) * on * l.z);
    c = mix(c, vec3(1.0), cut(abs(l.y + 0.8) - 0.4) * on * l.z * 0.7);
  }
  return vec4(c, cut(inside + 1.0));
}

vec4 art(vec2 p) {
  float edge = sleeveEdge(p);
  if (edge > 0.6) return vec4(0.0);
  vec3 w = water(p) * mix(0.75, 1.0, uOpen);
  vec2 middle = uSleeve.xy + uSleeve.zw * 0.5;
  float r = length(p - middle) / uSleeve.z;
  // The tap is a drop in the middle; the new song is one too.
  float hit = uChange < 1.0 ? uChange : uTap;
  if (hit < 1.0) w += ring(p, middle, hit * 1.6, uSleeve.z * 0.62, uSleeve.z * 0.075, 3.2 * (1.0 - hit));
  vec2 bend = w.xy * mix(2.3, 4.6, uOpen);
  vec2 uv = sleeveUv(p + bend);
  float deep = 0.004 + 0.012 * noise(p * 0.04 + uTime * 0.1);
  vec3 c = vec3(newCover(uv + vec2(0.004) * w.xy, deep).r, newCover(uv, deep).g, newCover(uv - vec2(0.004) * w.xy, deep).b);
  if (uChange < 1.0) {
    float isNew = smoothstep(0.02, -0.05, r + 0.01 * w.z - uChange * 0.99);
    vec3 was = oldCover(uv, deep + 0.05 * uChange);
    c = mix(was, newCover(uv, deep + 0.06 * (1.0 - part(uChange, 0.4, 1.0))), isNew);
  }
  float come = uTap >= 1.0 ? 1.0 : smoothstep(0.03, -0.1, r - uTap * 1.0);
  c = mix(mix(PAPER, uPal[2], 0.25), c, come);
  c = mix(c, c * vec3(0.72, 0.94, 1.02) + vec3(0.0, 0.02, 0.035), 0.75);
  c += net(p * mix(1.7, 1.0, uOpen) + w.xy * 8.0) * mix(0.3, 0.2, uOpen) * (0.35 + luma(c));
  c = lit(c, w, 1.0);
  c *= 1.0 - 0.25 * smoothstep(-5.0, 0.0, edge);
  float a = cut(edge);
  if (uAway > 0.0) {
    // One big ring runs outwards; behind it the water is clear.
    float at = r - uAway * 1.02 + 0.015 * w.z;
    a *= smoothstep(-0.06, 0.02, at);
    c = mix(c, vec3(1.0), 0.75 * exp(-pow((at - 0.012) / 0.02, 2.0)));
    if (uAway >= 1.0) a = 0.0;
  }
  return vec4(c, a);
}
`,
};
