import type { CardShader } from "@/components/card-effect/shader";

/** The cover cut in steel like the portrait on a banknote: one set of lines that swells where the picture is dark. */
export const engraving: CardShader = {
  id: "engraving",
  negativeInDark: true,
  still: 14,
  glsl: /* glsl */ `
vec3 inkOf(vec3 c) {
  // The ink of this place: the cover's own colour, deep enough to print a line with.
  float l = luma(c);
  vec3 strong = clamp(l + (c - l) * 1.9, 0.0, 1.0);
  return strong * min(1.0, 0.34 / max(luma(strong), 0.05)) * 0.92;
}

float gapOf() { return mix(1.75, 2.5, uOpen); }

// One set of lines. It bends over the picture as over a relief.
float lines(vec2 p, vec2 uv, bool old, float a, float dark, float swell, float relief) {
  float gap = gapOf();
  float high = luma(old ? oldCover(uv, 0.035) : newCover(uv, 0.035));
  vec2 q = turn(a) * p;
  float y = q.y + high * relief * gap + sin(q.x * 0.045 + uTime * 0.35) * 0.9;
  float d = abs(fract(y / gap) - 0.5) * gap;
  return cut(d - gap * 0.5 * dark * swell);
}

vec3 cutIn(bool old, vec2 p, vec2 uv, float swell) {
  vec3 seen = old ? oldCover(uv, 0.004) : newCover(uv, 0.004);
  vec3 wide = old ? oldCover(uv, 0.02) : newCover(uv, 0.02);
  float light = luma(seen) + 0.9 * (luma(seen) - luma(wide));
  float dark = sat(1.0 - pow(sat(light), 0.75));
  float one = lines(p, uv, old, 0.42, 0.1 + 0.88 * dark, swell, 3.2);
  float two = lines(p, uv, old, -0.62, smoothstep(0.5, 1.0, dark) * 0.72, swell, 2.2);
  vec3 ink = inkOf(mix(wide, old ? uPal[0] : uPal[0], 0.15));
  return mix(PAPER, ink, max(one, two));
}

// The fine net of a banknote: waves around waves, that slowly turn into each other.
float net(vec2 p, float t) {
  vec2 q = p - uDisc.xy;
  float r = length(q), a = atan(q.y, q.x);
  float gap = 5.0;
  float wave = 3.6 * sin(a * 12.0 + t) + 2.4 * sin(a * 18.0 - t * 1.4);
  float one = abs(fract((r + wave) / gap) - 0.5) * gap;
  float two = abs(fract((r - wave) / gap) - 0.5) * gap;
  float w = 0.3 / uFrame.w + 0.16;
  return max(cut(one - w), cut(two - w));
}

vec4 back(vec2 p) {
  float inside = cardEdge(p);
  if (inside > 0.0) return vec4(0.0);
  vec4 c = vec4(0.0);
  vec2 q = p - uDisc.xy;
  float r = length(q);
  vec3 one = inkOf(uPal[1]), two = inkOf(uPal[2]);
  float far = max(uCard.x, uCard.y);
  float fade = mix(exp(-max(r - uDisc.z, 0.0) / 60.0), exp(-max(r - uDisc.z, 0.0) / 95.0), uOpen);
  c = vec4(mix(one, two, sat(p.y / uCard.y)), net(p, uTime * 0.12 + uSpin * 0.05) * (0.2 + 0.45 * fade));

  // A double border, as around the value of a note.
  float line = max(cut(abs(inside + 4.0) - 0.35), cut(abs(inside + 6.2) - 0.2));
  c = over(vec4(one, line * 0.75), c);

  if (r < uDisc.z + 1.0) {
    // The record: rings that swell in the shade and thin out where the light lies.
    float a = atan(q.y, q.x);
    float gap = mix(2.0, 2.6, uOpen);
    float light = pow(abs(cos(a - 0.9 - 0.12 * sin(uTime * 0.4))), 6.0) * 0.72 + 0.4 * pow(abs(cos(a - 2.6)), 12.0);
    float d = abs(fract(r / gap) - 0.5) * gap;
    float ring = cut(d - gap * 0.5 * mix(0.97 - light * 0.82, 0.2 + light * 0.45, uNegative));
    vec3 disc = mix(PAPER, inkOf(uPal[0] * 0.7 + 0.05) * 0.7, ring);
    float rr = r / uDisc.z;
    if (rr < 0.4) {
      vec2 s = turn(-uSpin) * q;
      float b = atan(s.y, s.x);
      float rose = r + 2.6 * uDisc.z / 90.0 * sin(b * 9.0) * smoothstep(0.02, 0.3, rr);
      float w = abs(fract(rose / 3.1) - 0.5) * 3.1;
      disc = mix(PAPER, one, cut(w - (0.5 + 0.55 * step(fract(b / TAU * 3.0), 0.5))));
      disc = mix(disc, one, cut(abs(r - uDisc.z * 0.385) - 0.9));
      disc = mix(disc, PAPER, cut(r - uDisc.z * 0.06));
      disc = mix(disc, one, cut(abs(r - uDisc.z * 0.06) - 0.5));
    }
    c = over(vec4(disc, cut(r - uDisc.z)), c);
    c = over(vec4(inkOf(uPal[0]), cut(abs(r - uDisc.z + 0.6) - 0.6)), c);
  }

  if (uLine.z > 1.0) {
    vec3 l = songLine(p);
    float on = step(0.0, l.x) * step(l.x, 1.0);
    // Heard: a guilloche ribbon. Still to come: one hair line.
    float wave = 2.6 * sin(p.x * 0.42 - uTime * 0.9);
    float hair = cut(abs(l.y) - 0.3) * (1.0 - l.z);
    float band = max(max(cut(abs(l.y - wave) - 0.55), cut(abs(l.y + wave) - 0.55)), cut(abs(l.y) - 0.45)) * l.z;
    c = over(vec4(PAPER, cut(abs(l.y) - 5.0) * on), c);
    c = over(vec4(one, max(hair * 0.6, band) * on), c);
  }
  c.a *= cut(inside + 1.0);
  return c;
}

vec4 art(vec2 p) {
  vec2 uv = sleeveUv(p);
  float edge = sleeveEdge(p);
  // The burin starts at one side; the lines come out of nothing and swell.
  float along = uv.x * 0.7 + uv.y * 0.3;
  float swell = uTap >= 1.0 ? 1.0 : ease(part(uTap * 1.6 - along, 0.0, 0.55));
  vec3 c;
  if (uChange < 1.0) {
    float go = part(uChange * 1.7 - along * 0.8, 0.0, 0.9);
    c = go < 0.5 ? cutIn(true, p, uv, 1.0 - ease(go * 2.0)) : cutIn(false, p, uv, ease(go * 2.0 - 1.0));
  } else {
    c = cutIn(false, p, uv, swell);
  }
  c = mix(c, inkOf(uPal[0]), cut(abs(edge + 0.7) - 0.7));
  float a = cut(edge);
  if (uAway > 0.0) {
    // The lines part and the picture behind them comes through.
    vec2 q = turn(0.42) * p;
    float gap = 7.0;
    float open = ease(part(uAway * 1.55 - along * 0.55, 0.0, 1.0));
    float d = abs(fract((q.y + sin(q.x * 0.045 + uTime * 0.35)) / gap) - 0.5) * gap;
    a *= 1.0 - cut(d - gap * 0.51 * open);
    if (uAway >= 1.0) a = 0.0;
  }
  return vec4(c, a);
}
`,
};
