import type { CardShader } from "@/components/card-effect/shader";

/** The card is a piece of linen, and everything on it is sewn, cross by cross. */
export const crossStitch: CardShader = {
  id: "cross-stitch",
  still: 10,
  glsl: /* glsl */ `
float gridOf() { return uSleeve.z / mix(22.0, 46.0, step(150.0, uSleeve.z)); }

// The cloth: threads over and under, and a hole at every corner of the grid.
vec3 cloth(vec2 g) {
  vec2 f = fract(g) - 0.5;
  vec2 t = fract(g * 4.0) - 0.5;
  float weave = 0.5 + 0.5 * cos(t.x * TAU) * cos(t.y * TAU);
  float hole = smoothstep(0.17, 0.05, length(0.5 - abs(f)));
  vec3 c = mix(PAPER - vec3(0.015, 0.027, 0.048), PAPER * 1.35 + 0.03, uDark) - 0.035 * weave * (1.0 - 0.5 * uDark) - 0.02 * noise(g * 2.0);
  return c * (1.0 - mix(0.3, 0.55, uDark) * hole);
}

// One cross: x is how much of the thread is there, y its light. Sewn is 0 to 1: first one leg, then the other.
vec2 cross_(vec2 g, float sewn, float id) {
  vec2 f = fract(g) - 0.5;
  float wide = 0.2 + 0.035 * id;
  vec2 out_ = vec2(0.0, 0.0);
  for (int leg = 0; leg < 2; leg++) {
    float done = part(sewn, 0.5 * float(leg), 0.5 * float(leg) + 0.5);
    if (done <= 0.0) continue;
    vec2 q = leg == 0 ? vec2(f.x + f.y, f.x - f.y) : vec2(f.x - f.y, f.x + f.y);
    q *= 0.7071;
    float d = max(abs(q.y) - wide * (1.0 - 0.35 * pow(abs(q.x) * 1.5, 3.0)), max(abs(q.x) - 0.66, q.x + 0.66 - 1.32 * done));
    float on = cut(d * gridOf());
    float round_ = sqrt(max(1.0 - pow(q.y / wide, 2.0), 0.0));
    float twist = 0.5 + 0.5 * sin((q.x * 1.0 + q.y * 1.3) * 34.0);
    float light = 0.5 + 0.42 * round_ + 0.13 * twist * round_ - (leg == 0 ? 0.14 : 0.0) + 0.1 * (id - 0.5);
    out_ = mix(out_, vec2(1.0, light), on);
  }
  return out_;
}

vec3 thread(vec3 colour, float light) { return clamp(colour * (0.42 + 0.86 * light) + 0.05 * light, 0.0, 1.0); }

vec4 back(vec2 p) {
  float inside = cardEdge(p);
  if (inside > 0.0) return vec4(0.0);
  float size = gridOf();
  // The grid starts at the sleeve, so that picture and cloth are one piece.
  vec2 g = (p - uSleeve.xy) / size, at = floor(g);
  vec2 middle = uSleeve.xy + (at + 0.5) * size;
  vec3 c = cloth(g);
  float id = hash(at);
  vec4 sew = vec4(0.0);

  // A folk border of small diamonds all around; while the song runs it walks.
  vec2 cells = floor((uCard * 0.5 - 3.0) / size);
  vec2 from = floor((middle - uCard * 0.5) / size);
  vec2 far = cells - abs(from) ;
  float rim = min(far.x, far.y);
  float walk = floor(uTime * 1.6 * uPlay * uOpen);
  float along = (far.x < far.y ? from.y * sign(from.x) : from.x * -sign(from.y)) + walk;
  if (rim >= 0.0 && rim < 3.0) {
    float k = mod(along, 8.0);
    float diamond = abs(k - 3.5) + abs(rim - 1.0);
    if (diamond < 1.6) sew = vec4(uPal[1], 1.0);
    else if (diamond > 4.4) sew = vec4(uPal[2] * 0.9, 1.0);
    if (uOpen < 0.5 && rim > 1.0) sew.a = 0.0;
  }

  // The record on the same grid: it turns cross by cross.
  vec2 q = middle - uDisc.xy;
  float r = length(q) / uDisc.z;
  if (r < 1.0) {
    float a = atan(q.y, q.x);
    float light = pow(abs(cos(a - 0.9)), 8.0) + 0.6 * pow(abs(cos(a - 2.5)), 12.0);
    sew = vec4(mix(vec3(0.13, 0.13, 0.155) + 0.13 * uDark, vec3(0.42, 0.42, 0.46) + 0.1 * uDark, light * 0.8) + 0.05 * step(0.5, fract(r * uDisc.z / size * 0.5)), 1.0);
    if (r < 0.42) {
      vec2 s = turn(-floor(uSpin * 4.0) / 4.0) * q;
      float b = atan(s.y, s.x);
      sew = vec4(cos(b * 4.0) > 0.15 ? uPal[1] : mix(uPal[2], WHITE, 0.35), 1.0);
      if (r < 0.1) sew = vec4(WHITE * 0.97, 1.0);
    }
  }
  // The song: a row of crosses. The last one is being sewn right now.
  if (uLine.z > 1.0) {
    float row = floor((uLine.y + uLine.w * 0.5 - uSleeve.y) / size);
    if (at.y == row && middle.x > uLine.x && middle.x < uLine.x + uLine.z) {
      float n = songLine(middle).x * uLine.z / size, done = uProgress * uLine.z / size;
      float sewn = sat(done - n + 0.5);
      vec2 x = cross_(g, sewn, id);
      c = mix(c, thread(luma(uPal[1]) > 0.75 ? uPal[1] * 0.75 : uPal[1], x.y), x.x);
      return vec4(c, cut(inside + 1.0));
    }
  }
  if (sew.a > 0.0) {
    vec2 x = cross_(g, 1.0, id);
    // The thread lies on the cloth and throws a small shade.
    c *= 1.0 - 0.22 * cross_(g - vec2(0.1, 0.14), 1.0, id).x;
    c = mix(c, thread(sew.rgb, x.y), x.x);
  }
  return vec4(c, cut(inside + 1.0));
}

vec4 art(vec2 p) {
  float edge = sleeveEdge(p);
  if (edge > 1.0) return vec4(0.0);
  float size = gridOf();
  vec2 g = (p - uSleeve.xy) / size, at = floor(g);
  vec2 uv = (at + 0.5) * size / uSleeve.zw;
  float id = hash(at + 40.0);
  // Row by row, as one sews; a needle is never quite regular.
  float order = (at.y + 0.6 * fract(at.x / 60.0) + 2.5 * id) * size / uSleeve.w;
  float sewn = uTap >= 1.0 ? 1.0 : part(uTap * 1.5 - order, 0.0, 0.18);
  vec3 now = newCover(uv, size / uSleeve.z * 0.9);
  vec3 colour = now;
  if (uChange < 1.0) {
    float go = uChange * 1.6 - order;
    float undo = part(go, 0.0, 0.12);
    sewn = go < 0.14 ? 1.0 - undo : part(go, 0.16, 0.34);
    if (go < 0.14) colour = oldCover(uv, size / uSleeve.z * 0.9);
  }
  // Wool has fewer colours than a photograph, and stronger ones.
  float l = luma(colour);
  colour = clamp(l + (colour - l) * 1.3, 0.0, 1.0);
  colour = floor(colour * 9.0 + 0.5) / 9.0;
  vec3 c = cloth(g);
  // A light goes over the wool now and then.
  float glint = 0.16 * smoothstep(0.75, 1.0, sin((uv.x + uv.y) * 2.6 - uTime * 0.7 + uSeed));
  vec2 x = cross_(g, sewn, id);
  c *= 1.0 - 0.25 * cross_(g - vec2(0.1, 0.14), sewn, id).x;
  c = mix(c, thread(colour, x.y + glint), x.x);
  float a = cut(edge);
  if (uAway > 0.0) {
    float go = uAway * 1.5 - order;
    x = cross_(g, 1.0 - part(go, 0.0, 0.25), id);
    // First the thread is pulled out, then the cloth opens.
    float open = part(go, 0.2, 0.4);
    c = mix(cloth(g), thread(colour, x.y), x.x);
    vec2 f = abs(fract(g) - 0.5);
    a *= max(x.x, 1.0 - cut((max(f.x, f.y) - 0.52 * open) * size) * step(0.001, open));
    if (uAway >= 1.0) a = 0.0;
  }
  return vec4(c, a);
}
`,
};
