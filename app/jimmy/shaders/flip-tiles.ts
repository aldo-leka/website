import type { CardShader } from "@/components/card-effect/shader";

/** A departure board: the cover is cut into small flaps, and the next song rattles over it. */
export const flipTiles: CardShader = {
  id: "flip-tiles",
  still: 9,
  glsl: /* glsl */ `
float tiles() { return mix(8.0, 13.0, step(150.0, uSleeve.z)); }

// The light on a flap that has fallen this far: 0 it stands up, 0.5 it lies flat towards us, 1 it is down.
float shadeOf(float go) { return go < 0.5 ? 1.0 - 0.75 * go * 2.0 : 0.3 + 0.75 * (go - 0.5) * 2.0; }

// Every tile has an upper and a lower half. While it flips, the upper half of the old picture falls down over the new one.
vec3 picture(int which, vec2 uv, float blur) {
  return which == 0 ? oldCover(uv, blur) : which == 1 ? newCover(uv, blur) : mix(uPal[0] * 0.8, vec3(0.12), 0.4) + 0.02;
}
vec3 flap(vec2 g, float go, int from, int to, float n) {
  vec2 at = floor(g), f = fract(g);
  float half_ = f.y - 0.5;
  bool up = half_ < 0.0;
  float blur = 0.004;
  vec3 c = up ? picture(to, g / n, blur) : picture(from, g / n, blur);
  if (up && go < 0.5) {
    float k = cos(go * PI);
    if (-half_ < 0.5 * k) c = picture(from, vec2(g.x, at.y + 0.5 + half_ / k) / n, blur) * shadeOf(go);
    else c *= 0.55 + 0.45 * go * 2.0;
  } else if (!up && go >= 0.5) {
    float k = -cos(go * PI);
    if (half_ < 0.5 * k) c = picture(to, vec2(g.x, at.y + 0.5 + half_ / k) / n, blur) * shadeOf(go);
    else c *= 0.6;
  }
  return c;
}

// The rims, the gap in the middle and the light from above.
vec3 board(vec3 c, vec2 g, float px, float id) {
  vec2 f = fract(g);
  float e = min(min(f.x, 1.0 - f.x), min(f.y, 1.0 - f.y)) * px;
  float mid = abs(f.y - 0.5) * px;
  float y = f.y < 0.5 ? f.y * 2.0 : f.y * 2.0 - 1.0;
  c *= 1.05 - 0.2 * y + 0.05 * (id - 0.5);
  c += 0.07 * smoothstep(1.4, 0.4, abs(mid - 1.3)) * step(0.5, f.y);
  c = mix(c, vec3(0.045), max(cut(e - mix(0.35, 0.65, uOpen)), cut(mid - mix(0.28, 0.45, uOpen))));
  return c;
}

float idle(vec2 at) {
  // Now and then a single flap turns, just to show that it can.
  float every = 7.0 + 9.0 * hash(at + 3.0);
  float t = uTime + hash(at + 8.0) * every;
  float n = floor(t / every);
  return step(0.45, hash(at + n * 7.0)) * part(fract(t / every) * every, 0.0, 0.55);
}

vec4 back(vec2 p) {
  float inside = cardEdge(p);
  if (inside > 0.0) return vec4(0.0);
  float px = uSleeve.z / tiles();
  vec2 g = (p - uSleeve.xy) / px, at = floor(g);
  vec4 c = vec4(0.0);
  // The empty flaps of the board go on under the whole card, only just printed on the paper.
  vec2 f = fract(g);
  float e = min(min(f.x, 1.0 - f.x), min(f.y, 1.0 - f.y)) * px;
  float id = hash(at + 60.0);
  vec2 middle = uSleeve.xy + (at + 0.5) * px;
  float from = max(sleeveEdge(middle), 0.0);
  float wave = 0.5 + 0.5 * sin(dot(at, vec2(0.45, 0.3)) - uTime * 0.7);
  float near = exp(-from / mix(30.0, 58.0, uOpen));
  float full = smoothstep(0.25, 0.75, near * (0.65 + 0.5 * id) + 0.22 * wave * step(0.6, id) * uOpen);
  vec3 colour = mix(mix(uPal[1], uPal[2], step(0.5, hash(at + 77.0))), PAPER, 0.15);
  c = vec4(mix(mix(PAPER, INK, 0.12), colour, full), (0.35 + 0.6 * full) * cut(-(e - 0.9)) );
  c.rgb *= 1.0 - 0.1 * step(0.5, f.y) - 0.25 * cut(abs(f.y - 0.5) * px - 0.4);

  vec2 q = p - uDisc.xy;
  if (length(q) < uDisc.z + px * 1.5) {
    // The record on the same board: each flap shows the angle at which it last fell.
    vec2 m = at;
    float lag = 0.18 * hash(m + 5.0) + 0.16;
    float spin = uSpin - mod(uSpin, 0.5) ;
    float go = part(mod(uSpin, 0.5) / 0.5, lag, lag + 0.42);
    vec2 h = p;
    bool up = f.y < 0.5;
    float half_ = f.y - 0.5;
    float show = spin + 0.5;
    if (up && go < 0.5) { float k = cos(go * PI); if (-half_ < 0.5 * k) { h.y = uSleeve.y + (at.y + 0.5 + half_ / k) * px; show = spin; } }
    else if (!up) { float k = -cos(go * PI); show = spin; if (go >= 0.5 && half_ < 0.5 * k) { h.y = uSleeve.y + (at.y + 0.5 + half_ / k) * px; show = spin + 0.5; } }
    vec2 o = h - uDisc.xy;
    float r = length(o) / uDisc.z;
    vec2 s = turn(-show) * o / uDisc.z;
    float a = atan(o.y, o.x), b = atan(s.y, s.x);
    float shine = pow(abs(cos(a - 0.9)), 12.0) + 0.6 * pow(abs(cos(a - 2.5)), 20.0);
    float ring = 0.5 + 0.5 * sin(length(o) * TAU / 2.8);
    vec3 d = vec3(0.085, 0.085, 0.1) + 0.03 * uDark + 0.035 * ring + (0.1 + 0.12 * ring) * shine;
    vec3 label = sin(b * 3.0) > 0.0 ? uPal[1] : mix(uPal[2], WHITE, 0.25);
    label = mix(label, WHITE, step(abs(r - 0.33), 0.02));
    d = mix(d, label, cut((r - 0.39) * uDisc.z));
    d = mix(d, WHITE, cut((r - 0.05) * uDisc.z));
    float in_ = cut(length(o) - uDisc.z);
    d = board(d, g, px, id);
    c = over(vec4(d, in_ * cut(length(q) - uDisc.z - 0.5)), c);
  }
  c = over(shadow(sleeveEdge(p - vec2(0.0, 2.0)), 4.0, 0.3), c);

  if (uLine.z > 1.0) {
    vec3 l = songLine(p);
    float n = floor(uLine.z / 9.0);
    float k = l.x * n;
    float on = step(0.0, l.x) * step(l.x, 1.0) * cut(abs(l.y) - 4.6) * cut(-(min(fract(k), 1.0 - fract(k)) * 9.0 - 0.6));
    float fall = part(uProgress * n - floor(k), 0.0, 0.25);
    float y = l.y / 4.6;
    float edge = 1.0 - 2.0 * fall;
    vec3 lit = mix(uPal[1], uPal[2], 0.35 * hash(vec2(floor(k), 9.0)));
    vec3 off = mix(PAPER, INK, 0.16);
    vec3 d = (y < edge ? off : lit) * (y < 0.0 ? 1.0 : 0.88);
    if (fall >= 1.0) d = lit * (y < 0.0 ? 1.0 : 0.88);
    d = mix(d, vec3(0.1), cut(abs(l.y) - 0.3) * 0.7);
    c = over(vec4(d, on), c);
  }
  c.a *= cut(inside + 1.0);
  return c;
}

vec4 art(vec2 p) {
  float edge = sleeveEdge(p);
  if (edge > 0.6) return vec4(0.0);
  float n = tiles(), px = uSleeve.z / n;
  vec2 g = clamp((p - uSleeve.xy) / px, 0.001, n - 0.001), at = floor(g);
  float id = hash(at + 60.0);
  float order = (at.x + at.y * 0.6) / (n * 1.6);
  vec3 c;
  if (uChange < 1.0) {
    // It rattles past an empty flap before the new picture stays.
    float go = uChange * 1.35 - order * 0.62 - 0.16 * id;
    float one = part(go, 0.0, 0.19), two = part(go, 0.22, 0.45);
    c = go < 0.21 ? flap(g, one, 0, 2, n) : flap(g, two, 2, 1, n);
  } else if (uTap < 1.0) {
    c = flap(g, part(uTap * 1.4 - order * 0.65 - 0.2 * id, 0.0, 0.42), 2, 1, n);
  } else {
    c = flap(g, idle(at), 1, 1, n);
  }
  c = board(c, g, px, id);
  float a = cut(edge);
  if (uAway > 0.0) {
    // The flaps fold up and stay up.
    float go = part(uAway * 1.45 - order * 0.5 - 0.14 * id, 0.0, 0.75);
    float k = 1.0 - ease(go);
    vec2 f = fract(g) - 0.5;
    if (k <= 0.01 || abs(f.y) > 0.5 * k) a = 0.0;
    else c = board(newCover(vec2(g.x, at.y + 0.5 + f.y / k) / n, 0.004), vec2(g.x, at.y + 0.5 + f.y / k), px, id) * (0.45 + 0.55 * k);
    if (uAway >= 1.0) a = 0.0;
  }
  return vec4(c, a);
}
`,
};
