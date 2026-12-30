import type { CardShader } from "@/components/card-effect/shader";

/** Four printing plates, each with its own screen of dots, that never lie quite on top of each other. */
export const loosePrint: CardShader = {
  id: "loose-print",
  negativeInDark: true,
  still: 11,
  glsl: /* glsl */ `
const vec3 CYAN = vec3(0.0, 0.62, 0.86), MAGENTA = vec3(0.9, 0.09, 0.47), YELLOW = vec3(1.0, 0.86, 0.05), KEY = vec3(0.12, 0.12, 0.14);

float pitch() { return mix(2.9, 3.9, uOpen); }

// How much of each ink a colour needs.
vec4 plates(vec3 c) {
  c = pow(c, vec3(0.92));
  float k = 1.0 - max(max(c.r, c.g), c.b);
  vec3 cmy = (1.0 - c - k * 0.8) / max(1.0 - k * 0.8, 0.02);
  return clamp(vec4(cmy * 1.06, smoothstep(0.25, 1.0, k) * 1.02), 0.0, 1.0);
}

// Every plate slides a little on its own, all the time; right after a tap or a new song it still has to find its place.
vec2 slip(int plate, float arriving) {
  float i = float(plate);
  float a = i * 2.4 + uTime * (0.16 + 0.05 * i) + uSeed;
  vec2 loose = vec2(cos(a), sin(a * 0.83 + i)) * mix(0.75, 1.5, uOpen);
  if (plate == 3) loose *= 0.25;
  float late = 1.0 - ease(part(arriving, 0.16 * i, 0.16 * i + 0.5));
  return loose + late * late * uSleeve.z * 0.5 * vec2(cos(i * 1.9 + 0.6), sin(i * 1.9 + 0.6));
}

float angle(int plate) { return plate == 0 ? 0.26 : plate == 1 ? 1.31 : plate == 2 ? 0.0 : 0.785; }

// The dot at this place of a plate: how big it is comes from the picture in the middle of its cell.
vec2 cell(vec2 p, int plate) {
  mat2 t = turn(angle(plate));
  return transpose(t) * ((floor(t * p / pitch()) + 0.5) * pitch());
}
float dot_(vec2 p, vec2 middle, float ink) {
  float r = sqrt(max(ink, 0.0) / PI) * 1.12 * pitch();
  // Full tones close up: beyond a certain size the paper is only the small diamonds in between.
  return ink < 0.012 ? 0.0 : cut(length(p - middle) - r) ;
}
vec3 press(vec4 dots) {
  vec3 c = PAPER;
  c *= mix(vec3(1.0), YELLOW, dots.z * 0.94);
  c *= mix(vec3(1.0), MAGENTA, dots.y * 0.92);
  c *= mix(vec3(1.0), CYAN, dots.x * 0.94);
  return c * mix(vec3(1.0), KEY, dots.w * 0.96);
}

// What is printed around the picture, before it becomes dots: colour that fades out of its edge, and the record.
vec3 around(vec2 p) {
  float e = max(sleeveEdge(p), 0.0);
  vec2 uv = clamp(sleeveUv(p), 0.04, 0.96);
  vec3 near = mix(oldCover(uv, 0.12), newCover(uv, 0.12), uChange);
  float reach = mix(20.0, 34.0, uOpen);
  vec3 c = mix(PAPER, mix(near, uPal[1], 0.35), exp(-e / reach * 1.5) * 0.85 * smoothstep(reach * 2.4, reach, e));
  vec2 q = p - uDisc.xy;
  float r = length(q) / uDisc.z, a = atan(q.y, q.x);
  if (r < 1.0) {
    float light = pow(abs(cos(a - 0.9 - 0.15 * sin(uTime * 0.5))), 10.0) + 0.6 * pow(abs(cos(a - 2.5)), 14.0);
    c = mix(mix(uPal[0] * 0.4 + 0.03, vec3(0.84), uNegative), vec3(mix(0.62, 0.45, uNegative)), light * (0.75 - 0.2 * step(0.5, fract(r * 5.5))));
    if (r < 0.39) {
      vec2 s = turn(-uSpin) * q / uDisc.z;
      c = mix(uPal[1], uPal[2], step(0.0, s.x * s.y));
      c = mix(c, PAPER, step(abs(r - 0.35), 0.015));
    }
    if (r < 0.05) c = PAPER;
  }
  return c;
}

vec4 back(vec2 p) {
  float inside = cardEdge(p);
  if (inside > 0.0) return vec4(0.0);
  vec4 dots = vec4(0.0);
  for (int i = 0; i < 4; i++) {
    vec2 at = p - slip(i, 1.0);
    vec2 middle = cell(at, i);
    dots[i] = dot_(at, middle, plates(min(around(middle) / PAPER, 1.0))[i]);
  }
  float ink = max(max(dots.x, dots.y), max(dots.z, dots.w));
  vec3 c = press(dots);

  // The printer's own marks: a cross in the corner and the four inks, each where its plate lies now.
  if (uCard.y > 150.0) {
    vec2 corner = uCard - vec2(15.0, 14.0);
    for (int i = 0; i < 4; i++) {
      vec2 q = p - corner - slip(i, 1.0) * 0.9;
      float cross_ = cut(min(box(q, vec2(6.5, 0.3)), box(q, vec2(0.3, 6.5)))) + cut(abs(length(q) - 4.0) - 0.35);
      vec3 colour = i == 0 ? CYAN : i == 1 ? MAGENTA : i == 2 ? YELLOW : KEY;
      c *= mix(vec3(1.0), colour, sat(cross_) * 0.9);
      ink = max(ink, sat(cross_));
      q = p - vec2(corner.x - 24.0 - float(3 - i) * 11.0, corner.y) - slip(i, 1.0) * 0.6;
      float patch_ = cut(box(q, vec2(4.2)));
      c *= mix(vec3(1.0), colour, patch_ * 0.92);
      ink = max(ink, patch_);
    }
  }

  // The song in three passes of the press, one beside the other.
  if (uLine.z > 1.0) {
    vec3 track = songLine(p);
    float rest = onLine(p);
    c = mix(c, EDGE * 0.97, rest * (1.0 - track.z));
    ink = max(ink, rest);
    for (int i = 0; i < 3; i++) {
      vec3 l = songLine(p - slip(i, 1.0) * 1.1);
      float on = cut(abs(l.y) - 1.9) * step(0.0, l.x) * l.z;
      c *= mix(vec3(1.0), i == 0 ? CYAN : i == 1 ? MAGENTA : YELLOW, on * 0.95);
      ink = max(ink, on);
    }
  }
  return vec4(c, ink * cut(inside + 1.0));
}

vec4 art(vec2 p) {
  float edge = sleeveEdge(p);
  vec4 dots = vec4(0.0);
  for (int i = 0; i < 4; i++) {
    // Yellow is printed first, black last.
    int turn_ = i == 3 ? 3 : 2 - i;
    vec2 at = p - slip(i, 1.0) - (slip(turn_, uTap) - slip(turn_, 1.0));
    vec2 middle = cell(at, i);
    vec2 uv = sleeveUv(middle);
    float blur = pitch() / uSleeve.z * 0.8;
    float on = step(max(abs(uv.x - 0.5), abs(uv.y - 0.5)), 0.5);
    float ink = plates(newCover(uv, blur))[i];
    if (uChange < 1.0) {
      // The old plate leaves, the new one comes in: one ink after the other.
      float go = part(uChange, 0.18 * float(turn_), 0.18 * float(turn_) + 0.42);
      vec2 far = vec2(0.0, uSleeve.w * 1.1);
      vec2 a = p - slip(i, 1.0) + far * ease(go), b = p - slip(i, 1.0) - far * (1.0 - ease(go));
      vec2 ma = cell(a, i), mb = cell(b, i), ua = sleeveUv(ma), ub = sleeveUv(mb);
      float da = step(max(abs(ua.x - 0.5), abs(ua.y - 0.5)), 0.5) * plates(oldCover(ua, blur))[i];
      float db = step(max(abs(ub.x - 0.5), abs(ub.y - 0.5)), 0.5) * plates(newCover(ub, blur))[i];
      dots[i] = max(dot_(a, ma, da), dot_(b, mb, db));
      continue;
    }
    dots[i] = dot_(at, middle, ink * on);
  }
  vec3 c = press(dots);
  c -= 0.02 * noise(p * 1.7);
  // The picture leaves as it came: in dots, from one corner to the other.
  float a = cut(edge);
  if (uAway > 0.0) {
    vec2 middle = (floor(p / pitch() / 1.6) + 0.5) * pitch() * 1.6;
    vec2 uv = sleeveUv(middle);
    float wave = part(uAway * 1.7 - (uv.x + uv.y) * 0.35, 0.0, 1.0);
    a *= 1.0 - cut(length(p - middle) - wave * pitch() * 1.6 * 0.78);
    if (uAway >= 1.0) a = 0.0;
  }
  return vec4(c, a);
}
`,
};
