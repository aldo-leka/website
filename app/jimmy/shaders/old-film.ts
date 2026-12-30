import type { CardShader } from "@/components/card-effect/shader";

/** A projector instead of a record player: the reel turns, the picture trembles in its gate, the next song is the next frame. */
export const oldFilm: CardShader = {
  id: "old-film",
  still: 5.4,
  glsl: /* glsl */ `
float beat(float fps) { return floor(uTime * fps); }

// Black film with its holes; x across the strip from -1 to 1, y along it in pixels.
vec4 strip(vec2 q, float wide, float moved) {
  float d = abs(q.x) - wide;
  float pitch_ = wide * 0.42;
  float y = mod(q.y + moved, pitch_) - pitch_ * 0.5;
  float hole = box(vec2(abs(q.x) - wide * 0.84, y), vec2(wide * 0.07, pitch_ * 0.24)) - wide * 0.02;
  return vec4(vec3(0.075, 0.07, 0.068) + 0.03 * noise(q * 0.6), cut(d) * (1.0 - cut(hole)));
}

vec4 back(vec2 p) {
  float inside = cardEdge(p);
  if (inside > 0.0) return vec4(0.0);
  vec4 c = vec4(0.0);
  // Warm light falls out of the gate and trembles a little.
  float flick = 0.92 + 0.08 * hash(vec2(beat(12.0), 3.0));
  float from = max(sleeveEdge(p), 0.0);
  vec3 near = mix(oldCover(clamp(sleeveUv(p), 0.05, 0.95), 0.2), newCover(clamp(sleeveUv(p), 0.05, 0.95), 0.2), uChange);
  vec3 warm = clamp(mix(near, vec3(1.0, 0.8, 0.5), 0.5) * 1.15, 0.0, 1.0);
  c = vec4(warm, 0.62 * flick * exp(-from / mix(15.0, 42.0, uOpen)) * mix(1.0, 0.6, uDark));

  // The film: it runs through behind the picture from top to bottom, with a piece of the last and the next frame.
  float moved = -uSpin * 9.0 - uTime * 0.6;
  float mid = uSleeve.x + uSleeve.z * 0.5;
  float wide = uSleeve.z * 0.5 + mix(4.0, 5.0, uOpen);
  vec4 film = strip(vec2((p.x - mid) / 1.0, p.y - uSleeve.y), wide, moved);
  float gate = abs(p.y - uSleeve.y - uSleeve.w * 0.5) - uSleeve.w * 0.5;
  float window_ = step(abs(p.x - mid), wide * 0.72) * step(3.5, gate);
  vec2 uv = vec2(sleeveUv(p).x, p.y < uSleeve.y ? 1.0 + sleeveUv(p).y : sleeveUv(p).y - 1.0);
  film.rgb = mix(film.rgb, newCover(uv, 0.01) * vec3(0.95, 0.85, 0.68), window_ * 0.85);
  float runs = step(gate, mix(20.0, 11.0, uOpen));
  if (film.a * runs > 0.0) c = over(vec4(film.rgb, film.a * runs), c);

  // The reel.
  vec2 q = p - uDisc.xy;
  float r = length(q) / uDisc.z;
  if (r < 1.05) {
    vec2 s = turn(-uSpin * 0.8) * q / uDisc.z;
    float a = atan(s.y, s.x);
    float third = mod(a + PI / 5.0, TAU / 5.0) - PI / 5.0;
    vec2 w = vec2(cos(third), sin(third)) * length(s);
    // Five windows with round corners, a hub, and a rim with small holes.
    float window2 = max(abs(length(s) - 0.62) - 0.2, abs(third) * length(s) - 0.215 * smoothstep(0.1, 0.9, length(s)) - 0.06) - 0.0;
    float small = mod(a, TAU / 30.0) - TAU / 60.0;
    float pin = length(vec2(small * length(s), length(s) - 0.92)) - 0.018;
    float b = atan(q.y, q.x);
    float light = 0.5 + 0.5 * cos(b * 2.0 - 1.8);
    vec3 metal = mix(vec3(0.44, 0.43, 0.42), vec3(0.9, 0.89, 0.86), pow(light, 2.2)) * (0.93 + 0.1 * noise(vec2(length(q) * 2.2, 3.0)));
    metal *= mix(vec3(1.0), uPal[1] + 0.35, 0.25);
    // Behind the windows lies the wound film; there is less of it as the song goes on.
    float wound = mix(0.86, 0.42, uProgress);
    float turns = 0.5 + 0.5 * sin(length(q) * TAU / 2.3);
    vec3 roll = mix(vec3(0.085, 0.075, 0.07), vec3(0.3, 0.24, 0.2), turns * (0.25 + 0.75 * pow(light, 3.0)));
    vec3 hollow = mix(PAPER * 0.8, vec3(0.1), uDark * 0.4);
    vec3 inside2 = length(s) < wound ? roll : hollow;
    float hole = min(window2, pin) * uDisc.z;
    vec3 d = mix(metal, inside2, cut(hole));
    d *= 1.0 - 0.45 * smoothstep(0.0, 2.4, 2.4 - abs(hole)) * step(hole, 0.0);
    d = mix(d, uPal[1] * 0.9 + 0.05, cut((length(s) - 0.24) * uDisc.z));
    d = mix(d, metal, cut((abs(length(s) - 0.24) - 0.016) * uDisc.z));
    float key = min(length(s) - 0.055, box(vec2(abs(s.x), s.y) - vec2(0.075, 0.0), vec2(0.03, 0.02)));
    d = mix(d, vec3(0.1), cut(key * uDisc.z));
    d *= 1.0 - 0.3 * smoothstep(1.6, 0.2, abs(length(q) - uDisc.z + 0.8));
    c = over(vec4(0.1, 0.08, 0.06, 0.28 * exp(-pow(max(length(q - vec2(1.0, 4.0)) - uDisc.z, 0.0) / 6.0, 2.0))), c);
    c = over(vec4(d, cut(length(q) - uDisc.z)), c);
  }

  if (uLine.z > 1.0) {
    // The song is a thin film too: exposed as far as it has been heard.
    vec3 l = songLine(p);
    float on = step(0.0, l.x) * step(l.x, 1.0) * cut(abs(l.y) - 4.4);
    float x = mod(p.x + uTime * 5.0 * uPlay, 5.0) - 2.5;
    float hole = box(vec2(x, abs(l.y) - 3.3), vec2(1.1, 0.55));
    float frame = box(vec2(mod(p.x + uTime * 5.0 * uPlay, 15.0) - 7.5, l.y), vec2(6.6, 1.7));
    vec3 f = mix(vec3(0.09), mix(vec3(0.3, 0.27, 0.24), mix(uPal[1], vec3(1.0, 0.84, 0.6), 0.25), l.z), cut(frame));
    c = over(vec4(f, on * (1.0 - cut(hole)) * mix(0.55, 1.0, l.z)), c);
  }
  c.a *= cut(inside + 1.0);
  return c;
}

vec4 art(vec2 p) {
  float edge = sleeveEdge(p);
  if (edge > 0.6) return vec4(0.0);
  float w = uSleeve.z;
  float k = beat(12.0);
  vec2 weave = vec2(hash(vec2(k, 1.0)) - 0.5, hash(vec2(k, 2.0)) - 0.5) * mix(0.7, 1.4, uOpen) + vec2(0.0, 0.9 * sin(uTime * 1.7));
  vec2 uv = sleeveUv(p + weave);
  float roll = 0.0, smear = 0.003;
  bool old = false;
  if (uChange < 1.0) {
    // The film jumps on: two frames too far, and then it falls into place.
    float go = ease(uChange) * 3.0 + 0.1 * sin(uChange * 22.0) * (1.0 - uChange);
    uv.y -= go;
    old = uv.y > -1.0;
    smear = 0.003 + 0.07 * sin(PI * uChange);
    roll = floor(uv.y);
    uv.y = fract(uv.y);
  }
  vec3 c = old && roll > -2.0 ? oldCover(uv, smear) : newCover(uv, smear);
  if (uChange < 1.0) c *= smoothstep(0.0, 0.035, min(uv.y, 1.0 - uv.y));
  // Old stock: soft blacks, warm lights, thick grain.
  float l = luma(c);
  c = mix(vec3(l), c, 0.62);
  c = mix(vec3(0.085, 0.062, 0.05), vec3(1.0, 0.94, 0.82), smoothstep(0.0, 1.0, c * 1.06));
  float grain = noise(p * 1.7 + hash2(vec2(k, 9.0)) * 90.0) - 0.5;
  c += grain * 0.17 * (0.35 + 0.65 * (1.0 - abs(2.0 * l - 1.0)));
  c *= 0.9 + 0.1 * hash(vec2(beat(12.0), 3.0)) + 0.04 * sin(uTime * 2.1);
  // Scratches that stay for a second, hairs and dust that are gone at once.
  vec2 q = p - uSleeve.xy;
  for (int i = 0; i < 3; i++) {
    float n = floor(uTime * (0.7 + 0.2 * float(i))) + float(i) * 17.0;
    float x = hash(vec2(n, 5.0)) * w + 1.5 * sin(q.y * 0.02 + n) + (hash(vec2(k, n)) - 0.5) * 1.2;
    float on = step(0.4, hash(vec2(n, 6.0))) * (0.35 + 0.65 * noise(vec2(q.y * 0.05, n)));
    c += 0.34 * on * smoothstep(0.7, 0.0, abs(q.x - x)) * (i == 1 ? -1.0 : 1.0);
  }
  for (int i = 0; i < 3; i++) {
    vec2 at = hash2(vec2(k, float(i) + 30.0)) * w;
    float dust = length((q - at) * vec2(1.0, 0.6 + hash(vec2(k, 40.0)))) - (0.6 + 1.6 * hash(vec2(k, float(i) + 50.0))) * mix(0.7, 1.0, uOpen);
    c = mix(c, vec3(i == 0 ? 0.95 : 0.05), cut(dust) * 0.8);
  }
  float r = length(uv - 0.5);
  c *= 1.0 - 0.55 * smoothstep(0.36, 0.78, r);
  c += vec3(0.5, 0.2, 0.05) * 0.5 * smoothstep(0.6, 1.0, noise(vec2(uTime * 0.5, 7.0))) * smoothstep(0.35, 0.0, uv.x) * (0.5 + 0.5 * sin(uv.y * 3.0 + uTime));

  // The countdown before the film: a hand goes round once.
  if (uTap < 1.0) {
    vec2 o = q - w * 0.5 + weave;
    float a = fract(atan(o.x, -o.y) / TAU + 1.0);
    float swept = part(uTap, 0.04, 0.72);
    vec3 lead = mix(vec3(0.72, 0.69, 0.62), vec3(0.5, 0.48, 0.43), step(a, swept));
    float rings = min(abs(length(o) - w * 0.4), abs(length(o) - w * 0.33));
    float lines = min(abs(o.x), abs(o.y));
    lead = mix(lead, vec3(0.12), max(cut(rings - 0.7), max(cut(lines - 0.35), 0.0)));
    lead += grain * 0.25;
    lead = mix(lead, vec3(0.12), cut(abs(dot(o, vec2(cos(swept * TAU), sin(swept * TAU)))) - 0.7) * step(0.0, dot(o, vec2(sin(swept * TAU), -cos(swept * TAU)))));
    lead *= 1.0 - 0.4 * smoothstep(0.36, 0.78, r);
    c = mix(lead, c, step(0.74, uTap));
    c += 0.6 * exp(-pow((uTap - 0.75) / 0.05, 2.0));
  }
  float frame = box(q - w * 0.5, vec2(w * 0.5 - mix(1.5, 3.0, uOpen))) ;
  c = mix(c, vec3(0.055), sat(frame + mix(1.5, 4.0, uOpen)) * cut(-frame - mix(1.5, 4.0, uOpen)));
  float a = cut(edge);
  if (uAway > 0.0) {
    // Light leaks in and burns the frame out.
    float leak = uAway * 1.75 - 0.45 * noise(q / w * 2.6 + 4.0) - 0.42 * length(uv - vec2(0.95, 0.1));
    c = mix(c, vec3(1.0, 0.62, 0.25), smoothstep(-0.05, 0.3, leak));
    c = mix(c, vec3(1.0, 0.95, 0.8), smoothstep(0.15, 0.45, leak));
    a *= 1.0 - smoothstep(0.42, 0.68, leak);
    if (uAway >= 1.0) a = 0.0;
  }
  return vec4(c, a);
}
`,
};
