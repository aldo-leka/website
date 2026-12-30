import type { CardShader } from "@/components/card-effect/shader";

/** Paint that floats on water and is drawn with a comb, as for the end papers of old books: the cover is made of it. */
export const marbledPaper: CardShader = {
  id: "marbled-paper",
  still: 12,
  glsl: /* glsl */ `
// A comb pulled through the paint moves it along, most at its teeth and less in between. Read backwards: where did the
// paint that is here come from? (The rule for one tooth is from Jaffer's "Oseen flow in ink marbling", written anew.)
vec2 comb(vec2 p, vec2 way, float gap, float pull, float soft) {
  float across = dot(p, vec2(-way.y, way.x));
  float d = abs(fract(across / gap) - 0.5) * gap;
  float back_ = mod(floor(across / gap), 2.0) * 2.0 - 1.0;
  return p - way * pull * mix(1.0, back_, 0.75) * exp(-d / soft);
}
vec2 combs(vec2 p, float size, float much, float t) {
  p = comb(p, vec2(0.0, 1.0), size, size * 1.5 * much, size * 0.24);
  p = comb(p + vec2(size * 0.5, 0.0), vec2(1.0, 0.0), size * 1.35, size * 1.1 * much, size * 0.3);
  float a = 0.5 * sin(t * 0.7);
  p += much * size * 0.34 * vec2(sin(p.y / size * 1.9 + t), cos(p.x / size * 1.6 - t * 0.8 + a));
  return p;
}

// Drops of paint, one into the other, before the comb.
vec3 stone(vec2 p, float size) {
  vec2 g = p / size;
  vec2 i = floor(g);
  float ring = 9.0, id = 0.0;
  for (int y = -1; y <= 1; y++) for (int x = -1; x <= 1; x++) {
    vec2 c = i + vec2(x, y);
    vec2 h = hash2(c + 21.0);
    float d = length(g - c - 0.2 - 0.6 * h) / (0.55 + 0.5 * h.x);
    if (d < ring) { ring = d; id = h.y; }
  }
  float k = floor(ring * 5.2 + id * 5.0);
  float edge = abs(fract(ring * 5.2 + id * 5.0) - 0.5);
  int n = int(mod(k, 5.0));
  vec3 c = n == 0 ? uPal[1] : n == 1 ? mix(uPal[4], WHITE, 0.5) : n == 2 ? uPal[2] : n == 3 ? mix(uPal[0], uPal[1], 0.25) : mix(uPal[3], uPal[2], 0.35);
  // A thin light line where two colours push each other away.
  return mix(c, mix(c, WHITE, 0.55), smoothstep(0.42, 0.5, edge) * 0.8);
}
vec3 marble(vec2 p, float size, float t) {
  vec3 c = stone(combs(p, size, 1.0, t), size * 1.25);
  return c * (0.95 + 0.1 * noise(p * 1.4)) + 0.02;
}

vec4 back(vec2 p) {
  float inside = cardEdge(p);
  if (inside > 0.0) return vec4(0.0);
  float t = uTime * 0.16;
  float size = mix(13.0, 25.0, uOpen);
  vec3 c = marble(p + 200.0, size, t);
  c = mix(c, PAPER, 0.22 + 0.1 * uDark);

  // A label of the card's own paper for the words, as on the cover of a notebook.
  float down = uOpen > 0.02 ? uLine.y - 7.0 : -40.0;
  vec2 from = uOpen > 0.02 ? vec2(4.0, down) : vec2(uText.x - 9.0, 5.0);
  vec2 to = uOpen > 0.02 ? uCard - 4.0 : uCard - 5.0;
  if (uDir < 0.0 && uOpen < 0.02) { from.x = 5.0; to.x = uText.x + uText.z + 9.0; }
  vec2 half_ = (to - from) * 0.5;
  float label = box(p - from - half_, half_ - 4.0) - 4.0;
  // And a tab of the same paper under the handwritten label.
  if (uStamp.z > 1.0) label = min(label, box(p - vec2(uStamp.x + uStamp.z * 0.5, 0.0), vec2(uStamp.z * 0.5 + 4.0, mix(12.0, 6.0, uOpen))) - 5.0);
  c *= 1.0 - 0.32 * exp(-max(box(p - from - half_ - vec2(0.0, 1.5), half_ - 4.0) - 4.0, 0.0) / 3.0);
  c = mix(c, PAPER, cut(label));
  c = mix(c, mix(PAPER, uPal[1], 0.55), cut(abs(label + 2.8) - 0.45) * 0.8);

  // Shade under the picture and the record.
  c *= 1.0 - 0.34 * exp(-max(sleeveEdge(p - vec2(0.0, 2.0)), 0.0) / 4.0) * step(0.0, label);
  vec2 q = p - uDisc.xy;
  float r = length(q) / uDisc.z;
  c *= 1.0 - 0.3 * exp(-max(length(q - vec2(0.0, 3.0)) - uDisc.z, 0.0) / 4.0) * step(0.0, label);
  if (r < 1.02) {
    // A marbled pressing: paint stirred round the middle, and the grooves over it.
    vec2 s = turn(-uSpin) * q;
    float swirl = 2.6 * (1.0 - r) + 0.4 * sin(r * 9.0);
    vec2 w = turn(swirl) * s;
    vec3 d = stone(combs(w + 60.0, uDisc.z * 0.34, 0.75, 0.6), uDisc.z * 0.5);
    float a = atan(q.y, q.x);
    float shine = pow(abs(cos(a - 0.9)), 14.0) + 0.6 * pow(abs(cos(a - 2.5)), 22.0);
    float ring = 0.5 + 0.5 * sin(length(q) * TAU / 2.6);
    d *= 0.84 + 0.14 * ring - 0.3 * smoothstep(0.012, 0.0, abs(r - 0.6)) - 0.3 * smoothstep(0.012, 0.0, abs(r - 0.8));
    d += (0.1 + 0.16 * ring) * shine;
    if (r < 0.38) {
      d = mix(PAPER, uPal[1], 0.12);
      d = mix(d, INK, 0.65 * cut(abs(r - 0.33) * uDisc.z - 0.5));
      d = mix(d, INK, 0.75 * cut(min(box(s - vec2(0.0, -uDisc.z * 0.2), vec2(uDisc.z * 0.12, 0.7)), box(s - vec2(0.0, -uDisc.z * 0.14), vec2(uDisc.z * 0.07, 0.6)))));
      d = mix(d, INK, cut((r - 0.04) * uDisc.z));
    }
    d *= 1.0 - 0.35 * smoothstep(1.4, 0.2, abs(length(q) - uDisc.z + 0.7));
    c = mix(c, d, cut(length(q) - uDisc.z));
  }
  if (uOpen > 0.02) {
    // A spot of plain paper under the button that closes the card.
    float spot = length(p - vec2(uDir > 0.0 ? uCard.x - 25.0 : 25.0, 25.0)) - 12.0;
    c = mix(c * (1.0 - 0.3 * exp(-max(spot, 0.0) / 2.5) * uOpen), PAPER, cut(spot) * uOpen);
  }
  if (uLine.z > 1.0) {
    vec3 l = songLine(p);
    float on = cut(abs(l.y) - 2.6) * step(0.0, l.x) * step(l.x, 1.0);
    vec3 paint = marble(vec2(p.x, p.y * 2.0) + 40.0, 11.0, t);
    c = mix(c, mix(EDGE, paint * 0.94, l.z), on * (l.z > 0.5 ? 1.0 : cut(abs(l.y) - 1.2)));
  }
  return vec4(c, cut(inside + 1.0));
}

vec4 art(vec2 p) {
  float edge = sleeveEdge(p);
  if (edge > 0.6) return vec4(0.0);
  float w = uSleeve.z;
  vec2 q = p - uSleeve.xy;
  float t = uTime * 0.42;
  float size = w / 6.5;
  // At rest the comb has only just touched the picture, most of all along its sides.
  vec2 uv = q / w;
  float side = smoothstep(0.34, 0.5, max(abs(uv.x - 0.5), abs(uv.y - 0.5)));
  float much = mix(0.075, 0.045, uOpen) + 0.02 * sin(t * 0.7 + uSeed) + 0.5 * side;
  float stir = 0.0;
  if (uTap < 1.0) stir = 1.0 - ease(uTap);
  if (uChange < 1.0) stir = max(stir, sin(PI * uChange));
  much += stir * 1.5;
  vec2 from = combs(q + 300.0, size, much, t) - 300.0;
  from = mix(from, turn(stir * 1.3) * (from - w * 0.5) + w * 0.5, stir);
  vec2 at = from / w;
  // Paint that comes from outside the picture is folded back in.
  at = abs(mod(at + 1.0, 2.0) - 1.0);
  float blur = 0.004 + 0.016 * stir;
  vec3 now = newCover(at, blur);
  vec3 c = now;
  if (uChange < 1.0) {
    float veil = noise(from / w * 7.0 + 5.0) * 0.5;
    c = mix(oldCover(at, blur), now, smoothstep(0.0, 0.1, uChange * 1.6 - 0.55 - veil + 0.2));
  }
  vec3 paint = stone(from + 77.0, size * 1.1);
  float free = sat(stir * 1.25 - 0.3) * 0.75 + 0.55 * side;
  c = mix(c, paint, sat(free) * smoothstep(0.35, 0.6, noise(from / size * 0.8 + 9.0) + 0.3 * stir + 0.25 * side));
  c *= 0.96 + 0.08 * noise(p * 1.4);
  c *= 1.0 - 0.35 * smoothstep(1.4, 0.0, -edge);
  float a = cut(edge);
  if (uAway > 0.0) {
    // The comb pulls the paint aside, tooth by tooth.
    vec2 m = combs(q + 300.0 + vec2(0.0, uAway * w * 0.5), size, 1.0 + uAway, t) - 300.0;
    float x = abs(fract(m.x / size) - 0.5) * 2.0;
    float go = uAway * 1.5 - 0.4 * (1.0 - uv.y) ;
    a *= 1.0 - smoothstep(-0.03, 0.03, go - (1.0 - x) * 0.98);
    c = mix(c, stone(m + 77.0, size * 1.1), smoothstep(0.18, 0.0, abs(go - (1.0 - x) * 0.98)) * 0.9);
    if (uAway >= 1.0) a = 0.0;
  }
  return vec4(c, a);
}
`,
};
