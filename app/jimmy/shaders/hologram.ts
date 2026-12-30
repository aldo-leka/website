import type { CardShader } from "@/components/card-effect/shader";

/** The cover pressed in holographic foil, like a rare sticker: the colours run when the card moves on the screen. */
export const hologram: CardShader = {
  id: "hologram",
  still: 10,
  glsl: /* glsl */ `
// The colours of light on a grating: a full circle, bright and soft.
vec3 rainbow(float x) { return 0.68 + 0.3 * cos(TAU * (x + vec3(0.0, 0.67, 0.33))); }

// The light stands above the screen; scrolling moves the card under it.
float tilt() { return uView * 1.1 + 0.32 * sin(uTime * 0.4 + uSeed) + 0.2 * sin(uTime * 0.23); }

// Pressed with a pattern of small facets: each has its own direction and lights up at its own moment.
vec3 foil(vec2 p, float grain) {
  float size = mix(5.0, 9.0, uOpen);
  vec2 g = turn(0.785) * p / size;
  vec2 at = floor(g), f = fract(g) - 0.5;
  float id = hash(at);
  float facet = abs(f.x) > abs(f.y) ? (f.x > 0.0 ? 0.0 : 0.5) : (f.y > 0.0 ? 0.25 : 0.75);
  float swirl = noise(p * 0.012 + 3.0) * 1.6;
  float phase = p.x * 0.006 + p.y * 0.0095 + swirl + tilt();
  vec3 c = rainbow(phase + facet * 0.16 + id * 0.1);
  float beam = pow(0.5 + 0.5 * cos((phase * 1.15 + facet * 0.5 + id * 0.22) * TAU), 5.0);
  c = mix(c, vec3(1.0), beam * 0.62);
  float star = step(0.93, id) * pow(0.5 + 0.5 * cos((phase * 2.0 + id * 9.0) * TAU), 16.0);
  c += star * exp(-min(abs(f.x), abs(f.y)) * 26.0) * exp(-length(f) * 4.0) * 1.8;
  float groove = smoothstep(0.0, 0.08, min(0.5 - abs(f.x), 0.5 - abs(f.y)));
  // Silver, with the cover's own colour in it.
  c = mix(c, mix(vec3(luma(c)), uPal[1] + 0.25, 0.3), 0.22);
  return c * (0.93 + 0.07 * groove) + grain * 0.05 * (noise(p * 2.0) - 0.5);
}

vec3 disc(vec2 p) {
  // The record is pressed in the same foil: its rings break the light into spokes.
  vec2 q = p - uDisc.xy;
  float r = length(q) / uDisc.z, a = atan(q.y, q.x);
  float spoke = abs(sin(a * 1.0 + tilt() * 1.4 + 0.4));
  float ring = 0.5 + 0.5 * sin(r * uDisc.z * TAU / 2.4);
  float beam = pow(spoke, 26.0) + 0.6 * pow(abs(sin(a + 1.15 - tilt())), 40.0);
  vec3 c = mix(vec3(0.115, 0.115, 0.135), rainbow(r * 1.6 + a * 0.32 + tilt()) * 0.62, 0.34 + 0.12 * ring);
  c += rainbow(r * 2.3 - tilt() * 0.7 + a * 0.2) * beam * (0.75 + 0.25 * ring);
  c *= 1.0 - 0.3 * (smoothstep(0.012, 0.0, abs(r - 0.6)) + smoothstep(0.012, 0.0, abs(r - 0.82)));
  if (r < 0.385) {
    vec2 s = turn(-uSpin) * q;
    c = mix(uPal[1], foil(s * 1.4 + 90.0, 1.0), 0.3 + 0.5 * step(abs(r - 0.33), 0.022));
    c = mix(c, WHITE, cut(box(s - vec2(0.0, -uDisc.z * 0.2), vec2(uDisc.z * 0.12, 1.2))));
    c = mix(c, WHITE, cut(box(s - vec2(0.0, -uDisc.z * 0.14), vec2(uDisc.z * 0.07, 1.0))));
    c = mix(c, PAPER, cut((r - 0.045) * uDisc.z));
  }
  return c;
}

vec4 back(vec2 p) {
  float inside = cardEdge(p);
  if (inside > 0.0) return vec4(0.0);
  vec3 f = foil(p, 1.0);
  // A foil edge, a hair line inside it, and a breath of colour on the paper.
  float border = cut(abs(inside + 2.6) - 1.9) + 0.8 * cut(abs(inside + 6.6) - 0.4);
  float near = exp(-max(sleeveEdge(p), 0.0) / mix(18.0, 40.0, uOpen));
  float sheen = pow(0.5 + 0.5 * cos((p.x * 0.004 + p.y * 0.006 + tilt() * 0.8) * TAU), 6.0);
  vec4 c = vec4(rainbow(p.x * 0.004 + p.y * 0.006 + tilt() * 0.8), (0.05 + 0.15 * sheen + 0.2 * near) * mix(1.0, 0.55, uDark));
  c = over(vec4(f * 0.94, sat(border)), c);
  c = over(shadow(sleeveEdge(p - vec2(0.0, 3.0)), 6.0, 0.24), c);
  vec2 q = p - uDisc.xy;
  c = over(vec4(0.15, 0.1, 0.12, 0.25 * exp(-pow(max(length(q - vec2(1.0, 4.0)) - uDisc.z, 0.0) / 6.0, 2.0))), c);
  if (length(q) < uDisc.z + 1.0) c = over(vec4(disc(p), cut(length(q) - uDisc.z)), c);
  if (uLine.z > 1.0) {
    vec3 l = songLine(p);
    float on = cut(abs(l.y) - 1.9) * step(0.0, l.x) * step(l.x, 1.0);
    c = over(vec4(mix(EDGE, clamp(f * 0.9, 0.0, 1.0) * vec3(0.92, 0.86, 0.95), l.z), on), c);
  }
  c.a *= cut(inside + 1.0);
  return c;
}

vec4 art(vec2 p) {
  float edge = sleeveEdge(p);
  if (edge > 0.6) return vec4(0.0);
  vec2 uv = sleeveUv(p);
  float across = (uv.x + uv.y) * 0.5;
  vec3 now = newCover(uv, 0.002), was = uChange < 1.0 ? oldCover(uv, 0.002) : now;
  // A bar of light goes over the foil and leaves the new picture behind it.
  float bar = uChange < 1.0 ? uChange * 1.5 - 0.25 : uTap < 1.0 ? uTap * 1.5 - 0.25 : 9.0;
  float gone = smoothstep(0.03, -0.03, across - bar);
  vec3 c = uChange < 1.0 ? mix(was, now, gone) : now;
  vec3 f = foil(p, 1.0);
  float l = luma(c);
  // Metal shows most in the light parts; the dark ones are printed on top of it.
  float ink = 0.3 + 0.7 * (1.0 - smoothstep(0.05, 0.85, l));
  vec3 metal = f * (0.3 + 0.85 * l);
  vec3 seen = mix(metal, c, 0.42 + 0.3 * ink);
  seen += f * f * 0.13 * (0.4 + l);
  // Pressed in: every edge of the picture has a light and a dark side.
  vec2 px = vec2(1.1) / uSleeve.zw;
  float slope = uChange < 1.0 ? 0.0 : luma(newCover(uv - px, 0.006)) - luma(newCover(uv + px, 0.006));
  seen += clamp(slope * 1.1, -0.22, 0.3);
  if (uTap < 1.0 && uChange >= 1.0) seen = mix(clamp(f * 1.02, 0.0, 1.0), seen, gone);
  seen += vec3(1.0) * exp(-pow((across - bar) / 0.05, 2.0)) * 0.8;
  seen = mix(seen, clamp(f * 1.05, 0.0, 1.0), cut(abs(edge + 1.6) - 1.4) * 0.85);
  float a = cut(edge);
  if (uAway > 0.0) {
    // The foil is pulled off from corner to corner; its edge curls and catches the light.
    float at = across + 0.06 * sin((uv.x - uv.y) * 5.0) - uAway * 1.45 + 0.18;
    a *= smoothstep(-0.004, 0.004, at);
    float curl = exp(-pow((at - 0.035) / 0.035, 2.0));
    seen = mix(seen, clamp(rainbow(uv.x - uv.y + uAway * 2.0) * 1.15 + 0.15, 0.0, 1.0), curl * 0.9);
    seen *= 1.0 - 0.35 * exp(-pow((at - 0.09) / 0.03, 2.0));
    if (uAway >= 1.0) a = 0.0;
  }
  return vec4(seen, a);
}
`,
};
