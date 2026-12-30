import type { CardShader } from "@/components/card-effect/shader";

/** The cover as a church window: panes in lead, the record as a rose window, and coloured light on the paper. */
export const stainedGlass: CardShader = {
  id: "stained-glass",
  still: 12,
  glsl: /* glsl */ `
// The pane at this place. xy: its middle, z: distance to the lead between two panes, w: its number.
vec4 pane(vec2 g) {
  vec2 i = floor(g), best = vec2(0.0), way = vec2(0.0);
  float near = 9.0;
  for (int y = -1; y <= 1; y++) for (int x = -1; x <= 1; x++) {
    vec2 c = vec2(x, y) + i;
    vec2 d = c + 0.14 + 0.72 * hash2(c + 7.0) - g;
    float l = dot(d, d);
    if (l < near) { near = l; way = d; best = c; }
  }
  float lead = 9.0;
  for (int y = -2; y <= 2; y++) for (int x = -2; x <= 2; x++) {
    vec2 c = best + vec2(x, y);
    vec2 d = c + 0.14 + 0.72 * hash2(c + 7.0) - g;
    vec2 apart = d - way;
    if (dot(apart, apart) > 1e-4) lead = min(lead, dot(0.5 * (d + way), normalize(apart)));
  }
  return vec4(g + way, lead, hash(best + 90.0));
}

float panes() { return mix(6.5, 11.0, step(150.0, uSleeve.z)); }

vec3 glass(vec3 colour, vec2 p, float id, float sun) {
  // Old glass: never flat, never the same twice.
  float l = luma(colour);
  colour = clamp(l + (colour - l) * 1.7, 0.0, 1.0);
  colour = 0.1 + colour * (0.95 + 0.3 * (id - 0.5));
  float bubble = noise(p * 0.55) * 0.6 + noise(p * 0.17 + id * 30.0) * 0.4;
  float streak = noise(vec2(p.x * 0.5 + p.y * 0.2, p.y * 0.05) + id * 50.0);
  return colour * (0.74 + 0.34 * bubble + 0.22 * streak) * (0.82 + 0.62 * sun) + 0.12 * sun * sun;
}

vec3 leadOf(float d, float half_, vec2 p) {
  float round_ = sqrt(max(1.0 - pow(d / half_, 2.0), 0.0));
  return vec3(0.15, 0.155, 0.17) + 0.05 * uDark + (0.2 + 0.1 * uDark) * round_ * round_ * (0.6 + 0.6 * noise(p * 0.7));
}

float sunAt(vec2 p) {
  vec2 at = uSleeve.xy + uSleeve.zw * vec2(0.5 + 0.42 * sin(uTime * 0.23 + uSeed), 0.36 + 0.3 * cos(uTime * 0.17));
  float d = length(p - at) / uSleeve.z;
  return exp(-d * d * 3.2);
}

vec4 back(vec2 p) {
  float inside = cardEdge(p);
  if (inside > 0.0) return vec4(0.0);
  vec4 c = vec4(0.0);

  // The window's light falls through onto the paper, long and slanted, and moves with the sun.
  float slow = uTime * 0.05;
  vec2 fall = vec2(mix(0.62, 0.32, uOpen) + 0.06 * sin(slow * 3.0), mix(0.16, 0.52, uOpen)) * uSleeve.z;
  vec2 q = p - fall;
  q.x -= (q.y - uSleeve.y) * 0.22 * (1.0 + 0.3 * sin(slow * 2.0));
  vec2 uv = (q - uSleeve.xy) / (uSleeve.zw * vec2(1.25, 1.12));
  vec4 w = pane(uv * panes() * 0.8 + 3.0);
  vec2 at = (w.xy - 3.0) / (panes() * 0.8);
  float in_ = smoothstep(0.62, 0.36, max(abs(uv.x - 0.5), abs(uv.y - 0.5)));
  vec3 fallen = mix(oldCover(at, 0.1), newCover(at, 0.1), step(w.w, uChange));
  float l = luma(fallen);
  fallen = clamp(mix(l + (fallen - l) * 2.6, mix(uPal[1], uPal[2], w.w), 0.4), 0.0, 1.0);
  fallen /= max(max(fallen.r, fallen.g), max(fallen.b, 0.3));
  c = vec4(mix(PAPER, fallen, 0.75), in_ * smoothstep(0.02, 0.16, w.z) * mix(0.62, 0.34, uDark) * ease(uTap));

  // The lead frame around the picture.
  float frame = sleeveEdge(p);
  c = over(vec4(leadOf(frame - 1.2, 2.2, p), cut(abs(frame - 0.8) - 2.0)), c);

  vec2 d = p - uDisc.xy;
  float r = length(d) / uDisc.z;
  if (r < 1.02) {
    // The rose window.
    vec2 s = turn(-uSpin * 0.5) * d;
    float a = atan(s.y, s.x) / TAU + 0.5;
    float px = uDisc.z;
    float ring = r < 0.13 ? 0.0 : r < 0.36 ? 1.0 : r < 0.68 ? 2.0 : 3.0;
    float count = ring == 0.0 ? 1.0 : ring == 1.0 ? 8.0 : ring == 2.0 ? 12.0 : 24.0;
    float shift = ring == 2.0 ? 0.5 : 0.0;
    float k = floor(a * count + shift);
    float side = abs(fract(a * count + shift) - 0.5);
    // Rounded tops, like petals.
    float outer = ring == 1.0 ? 0.36 : ring == 2.0 ? 0.68 : 0.965;
    float inner = ring == 1.0 ? 0.13 : ring == 2.0 ? 0.36 : 0.68;
    float spoke = ring == 0.0 ? 9.0 : (0.5 - side) / count * TAU * r * px;
    float arc = min(abs(r - 0.13), min(abs(r - 0.36), min(abs(r - 0.68), abs(r - 0.965)))) * px;
    float petal = ring < 1.0 ? 9.0 : (outer - r) * px - pow(side * 2.0, 3.0) * (outer - inner) * px * 0.42;
    float lead = min(min(spoke, arc), abs(petal) + 0.3);
    float id = hash(vec2(k, ring) + 3.0);
    float pick = mod(k + ring, 3.0);
    vec3 colour = pick < 0.5 ? uPal[1] : pick < 1.5 ? uPal[2] : mix(uPal[3], uPal[1], 0.4);
    if (petal < 0.0) colour = mix(uPal[0], uPal[2], 0.45);
    if (ring == 0.0) colour = uPal[4];
    vec3 g = glass(colour, s + 50.0, id, sunAt(p + vec2(-uDisc.z * 0.6, 0.0)) * 0.6 + 0.5 * exp(-pow(length(d - uDisc.z * 0.5 * vec2(cos(uTime * 0.3), sin(uTime * 0.3))) / uDisc.z * 1.6, 2.0)));
    float half_ = mix(0.9, 1.5, uOpen);
    g = mix(g, leadOf(lead, half_, p), cut(lead - half_));
    c = over(vec4(0.1, 0.07, 0.05, 0.22 * exp(-pow(max(length(d - vec2(1.0, 4.0)) - uDisc.z, 0.0) / 5.0, 2.0))), c);
    c = over(vec4(g, cut(length(d) - uDisc.z)), c);
  }

  if (uLine.z > 1.0) {
    vec3 l2 = songLine(p);
    float on = cut(abs(l2.y) - 3.4) * step(0.0, l2.x) * step(l2.x, 1.0);
    if (on > 0.0) {
      float n = l2.x * uLine.z / 15.0;
      float id = hash(vec2(floor(n), 5.0));
      float lead = min(min(fract(n), 1.0 - fract(n)) * 15.0, 3.4 - abs(l2.y));
      vec3 lit = glass(mix(uPal[1], uPal[2], step(0.55, id)), p, id, 0.55);
      vec3 dim = mix(mix(PAPER * 0.93, PAPER * 1.7, uDark), lit, 0.1);
      vec3 g = mix(dim, lit, smoothstep(-0.15, 0.15, uProgress * uLine.z / 15.0 - floor(n) - 0.5));
      c = over(vec4(mix(g, vec3(0.2, 0.2, 0.22) + 0.12 * uDark, cut(lead - 0.7)), on), c);
    }
  }
  c.a *= cut(inside + 1.0);
  return c;
}

vec4 art(vec2 p) {
  float edge = sleeveEdge(p);
  if (edge > 0.6) return vec4(0.0);
  vec2 uv = sleeveUv(p);
  float n = panes();
  vec4 w = pane(uv * n);
  vec2 middle = clamp(w.xy / n, 0.0, 1.0);
  float px = uSleeve.z / n;
  float lead = min(w.z * px, -edge + 0.4);
  float half_ = mix(0.95, 1.6, uOpen);
  float order = 0.55 * w.w + 0.45 * length(middle - 0.5) * 1.4;

  float turn_ = uChange >= 1.0 ? 1.0 : part(uChange * 1.45 - order, 0.0, 0.4);
  // Enough of the picture is painted on the glass to know it.
  vec3 now = mix(newCover(middle, 0.09), newCover(uv, 0.008), 0.62);
  vec3 was = mix(oldCover(middle, 0.09), oldCover(uv, 0.008), 0.62);
  vec3 colour = turn_ < 0.5 ? was : now;
  float lit = uTap >= 1.0 ? 1.0 : part(uTap * 1.5 - order, 0.0, 0.4);
  float flash = uChange < 1.0 ? exp(-pow((turn_ - 0.5) / 0.22, 2.0)) : 0.0;
  // The sun wanders behind the window, and every pane takes it differently.
  float own = 0.5 + 0.5 * sin(uTime * (0.4 + 0.5 * w.w) + w.w * 40.0);
  vec3 c = glass(colour, p - uSleeve.xy, w.w, sunAt(p) * 0.85 + 0.2 * own) + flash * 0.35;
  c = mix(c * 0.16, c, lit);
  float bevel = smoothstep(half_ + 2.4, half_, lead);
  c *= 1.0 - 0.28 * bevel;
  float a = cut(edge);
  vec3 bar = leadOf(lead, half_, p);
  if (uAway > 0.0) {
    // The panes are taken out one by one; the lead goes last.
    float go = part(uAway * 1.6 - order, 0.0, 0.45);
    a *= max(1.0 - ease(go), cut(lead - half_) * (1.0 - ease(part(uAway, 0.72, 1.0))));
    c += 0.3 * go;
  }
  return vec4(mix(c, bar, cut(lead - half_)), a);
}
`,
};
