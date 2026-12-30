import type { CardShader } from "@/components/card-effect/shader";

/** The cover stands behind a sheet of ribbed glass; its ribs turn like the slats of a blind. */
export const flutedGlass: CardShader = {
  id: "fluted-glass",
  still: 9,
  glsl: /* glsl */ `
float ribOf() { return uSleeve.z / mix(12.0, 17.0, step(150.0, uSleeve.z)); }

// x: place across this rib from -1 to 1, y: number of the rib, z: how far it bends the light, in ribs.
vec3 rib(vec2 p) {
  float w = (p.x - uSleeve.x) / ribOf();
  float x = fract(w) * 2.0 - 1.0;
  return vec3(x, floor(w), x * (0.55 + 0.75 * x * x));
}
vec3 shine(vec3 c, vec3 g, float y, float turn_) {
  // A round rib has a bright side, a dark side and a thin line of light that moves when one passes by.
  float at = 0.55 * sin(uTime * 0.28 + uView * 2.6 + g.y * 0.09 + uSeed) + turn_;
  float line = exp(-pow((g.x - at) / 0.13, 2.0));
  float side = smoothstep(0.55, 1.0, abs(g.x));
  c *= 1.0 - 0.3 * side * step(0.0, g.x) - 0.1 * side;
  c += 0.16 * exp(-pow((g.x + 0.86) / 0.1, 2.0));
  return c + line * (0.16 + 0.1 * sin(y * 0.03 + g.y)) * mix(1.0, 0.3 + luma(c), uDark);
}

vec3 behind(bool old, vec2 p, vec3 g) {
  // What one sees through a rib: a wide strip of the picture, squeezed.
  vec2 uv = sleeveUv(p + vec2(g.z * ribOf() * 1.55 + 2.4 * sin(uTime * 0.21), 0.0));
  float blur = 0.004 + 0.016 * abs(g.x);
  // Glass takes the colours apart a little at the edges of a rib.
  float apart = 0.012 * g.x;
  vec3 a = old ? oldCover(uv + vec2(apart, 0.0), blur) : newCover(uv + vec2(apart, 0.0), blur);
  vec3 b = old ? oldCover(uv, blur) : newCover(uv, blur);
  vec3 c = old ? oldCover(uv - vec2(apart, 0.0), blur) : newCover(uv - vec2(apart, 0.0), blur);
  return vec3(a.r, b.g, c.b);
}

vec4 back(vec2 p) {
  float inside = cardEdge(p);
  if (inside > 0.0) return vec4(0.0);
  vec3 g = rib(p);
  // The whole card is behind the same glass: soft fields of the cover's colours drift there.
  vec2 q = p + vec2(g.z * ribOf() * 1.5, 0.0);
  float far = max(uCard.x, uCard.y);
  vec2 n = q / far * 2.2;
  float t = uTime * 0.05;
  float one = noise(n * 1.1 + vec2(t, -t * 0.7) + 4.0), two = noise(n * 1.3 + vec2(-t * 0.8, t) + 20.0), three = noise(n + vec2(t * 0.5, t * 0.6) + 33.0);
  vec3 field = PAPER;
  vec3 soft1 = mix(uPal[1], PAPER, 0.25 + 0.3 * uDark), soft2 = mix(uPal[2], PAPER, 0.25 + 0.3 * uDark), soft3 = mix(uPal[3], PAPER, 0.45 + 0.2 * uDark);
  field = mix(field, soft3, smoothstep(0.45, 0.8, three) * 0.8);
  field = mix(field, soft2, smoothstep(0.4, 0.75, two));
  field = mix(field, soft1, smoothstep(0.42, 0.75, one));
  float near = exp(-max(sleeveEdge(p), 0.0) / mix(26.0, 60.0, uOpen));
  field = mix(field, mix(uPal[1], uPal[2], 0.5 + 0.5 * sin(p.y * 0.02 + t * 6.0)), near * 0.3);
  vec3 c = mix(PAPER, field, mix(0.42, 0.6, uOpen));

  // The record behind the glass comes apart in the ribs.
  vec4 disc = vec4(0.0);
  if (abs(p.x - uDisc.x) < uDisc.z + ribOf() * 2.0) {
    vec4 a = record(q + vec2(0.5, 0.0), vec3(0.09, 0.09, 0.105), uPal[1], WHITE);
    vec4 b = record(q - vec2(0.5, 0.0), vec3(0.09, 0.09, 0.105), uPal[1], WHITE);
    disc = (a + b) * 0.5;
  }
  c = mix(c, disc.rgb, disc.a);
  c = shine(c, g, p.y, 0.0) - 0.02;
  if (uLine.z > 1.0) {
    vec3 l = songLine(q);
    vec3 straight = songLine(p);
    float on = cut(abs(l.y) - 2.0) * step(0.0, straight.x) * step(straight.x, 1.0);
    c = mix(c, mix(mix(PAPER * 0.86, EDGE * 1.3, uDark), mix(uPal[1] * 0.85, uPal[1] + 0.1, uDark), smoothstep(0.004, -0.004, l.x - uProgress)), on);
  }
  return vec4(c, cut(inside + 1.0));
}

vec4 art(vec2 p) {
  float edge = sleeveEdge(p);
  if (edge > 0.6) return vec4(0.0);
  vec3 g = rib(p);
  float count = uSleeve.z / ribOf();
  float order = (g.y + 0.5) / count;
  float a = cut(edge);
  vec3 c;
  if (uChange < 1.0) {
    // Every rib turns on its own axis, one after the other, and has the next picture on its back.
    float go = ease(part(uChange * 1.5 - order * 0.65, 0.0, 0.75));
    float angle_ = go * PI;
    float wide = max(abs(cos(angle_)), 0.02);
    vec3 h = g; h.x = g.x / wide; h.z = h.x * (0.55 + 0.75 * h.x * h.x);
    vec2 at = p; at.x += (h.x - g.x) * ribOf() * 0.5;
    if (abs(h.x) > 1.0) c = vec3(0.16, 0.15, 0.16) + 0.1 * (1.0 - abs(g.x));
    else c = shine(behind(go < 0.5, at, h), h, p.y, sin(angle_) * 0.8) * (0.62 + 0.38 * wide);
  } else {
    // At the tap the glass is pushed in from the side: before it, the picture is plain.
    float in_ = uTap >= 1.0 ? 1.0 : ease(part(uTap * 1.5 - order * 0.6, 0.0, 0.8));
    vec3 h = vec3(g.x, g.y, g.z * (1.0 + 2.6 * (1.0 - in_)));
    c = shine(behind(false, p, h), g, p.y, (1.0 - in_) * 1.4) + 0.5 * (1.0 - in_) * (1.0 - in_);
  }
  if (uAway > 0.0) {
    // The blind opens.
    float go = ease(part(uAway * 1.5 - order * 0.55, 0.0, 0.9));
    float wide = 1.0 - go;
    a *= cut((abs(g.x) - wide) * ribOf() * 0.5) * step(0.001, wide);
    if (wide > 0.02) { vec3 h = g; h.x = g.x / wide; h.z = h.x * (0.55 + 0.75 * h.x * h.x); c = shine(behind(false, p + vec2((h.x - g.x) * ribOf() * 0.5, 0.0), h), h, p.y, go) * (0.7 + 0.3 * wide); }
  }
  return vec4(c, a);
}
`,
};
