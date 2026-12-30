import type { CardShader } from "@/components/card-effect/shader";

/** The card has been near a fire: its edges are burnt and still glow here and there, and the song is a fuse. */
export const embers: CardShader = {
  id: "embers",
  still: 9,
  ownsPaper: true,
  glsl: /* glsl */ `
float torn(vec2 p) { return (fbm(p * 0.05) - 0.5) * 9.0 + (noise(p * 0.33) - 0.5) * 2.6 + (noise(p * 1.1) - 0.5) * 1.1; }

vec3 fire(float x) { return clamp(vec3(1.7, 0.62, 0.13) * x + vec3(0.6, 0.62, 0.42) * x * x * x, 0.0, 1.4); }

// The glow creeps: a slow field decides where the edge is alive.
float alive(vec2 p) {
  float n = noise(p * 0.028 + vec2(uTime * 0.13, -uTime * 0.09) + uSeed) * 0.65 + noise(p * 0.085 - uTime * 0.17) * 0.35;
  return smoothstep(0.5, 0.74, n) * (0.7 + 0.3 * noise(p * 0.5 + uTime * 1.7));
}

// Paper that is burnt from this distance on: brown, then black, then a thin glowing line, then nothing.
vec4 burnt(vec3 paper, float d, vec2 p, float heat) {
  vec3 c = paper;
  float brown = smoothstep(-13.0, -1.5, d);
  c = mix(c, c * vec3(0.72, 0.47, 0.26), brown * 0.9);
  c = mix(c, vec3(0.085, 0.055, 0.045), smoothstep(-4.6, -1.6, d + (noise(p * 0.6) - 0.5) * 2.0));
  float glow = exp(-pow((d + 0.9) / 0.85, 2.0));
  c += fire(1.0) * glow * heat + vec3(0.55, 0.16, 0.03) * exp(-pow((d + 1.5) / 3.6, 2.0)) * heat * 0.75;
  return vec4(c, cut(d));
}

vec4 back(vec2 p) {
  float inside = cardEdge(p);
  float t = torn(p);
  float eaten = mix(2.2, 3.4, uOpen);
  float d = inside + eaten + t * mix(0.5, 0.75, uOpen);
  float heat = alive(p) * (0.75 + 0.25 * uPlay);
  vec4 c = over(vec4(1.0, 0.42, 0.1, 0.3 * heat * exp(-max(d, 0.0) / 5.0)), shadow(cardEdge(p - vec2(0.0, 6.0)) + eaten, 13.0, 0.12));
  c = over(burnt(PAPER, d, p, heat), c);

  // The picture has scorched the paper it lies on.
  float near = sleeveEdge(p) + torn(p + 60.0) * 0.45;
  float scorch = exp(-max(near, 0.0) / mix(5.0, 8.0, uOpen));
  c.rgb = mix(c.rgb, c.rgb * vec3(0.62, 0.38, 0.22), scorch * 0.85 * step(d, 0.0));
  c.rgb += vec3(0.6, 0.19, 0.04) * scorch * 0.5 * alive(p + 90.0) * step(d, 0.0);

  // The record burns from the outside in: what has been heard is ash, and a thin ring of fire goes ahead.
  vec2 q = p - uDisc.xy;
  float r = length(q) / uDisc.z;
  if (r < 1.02) {
    vec4 disc = record(p, vec3(0.075, 0.07, 0.072), uPal[1], WHITE);
    float at = mix(0.985, 0.42, uProgress);
    vec2 s = turn(-uSpin) * q;
    float ragged = (noise(s * 0.16 + 9.0) - 0.5) * 0.07 + (noise(s * 0.6) - 0.5) * 0.02;
    float front = (r - at + ragged) * uDisc.z;
    vec3 ash = mix(vec3(0.3, 0.28, 0.27), vec3(0.58, 0.55, 0.53), noise(s * 0.4) * 0.6 + 0.4 * noise(s * 1.4)) * (0.72 + 0.28 * sin(r * uDisc.z * TAU / 5.2));
    float live = smoothstep(0.62, 0.8, noise(s * 0.12 + uTime * 0.22));
    ash += fire(0.75) * live * smoothstep(0.55, 0.8, noise(s * 0.9)) * 0.7 * exp(-max(front, 0.0) / 24.0);
    disc.rgb = mix(disc.rgb, ash, smoothstep(0.0, 2.5, front) * step(0.4, r) * uOpen);
    disc.rgb += (fire(1.0) * exp(-pow(front / 1.1, 2.0)) + vec3(0.6, 0.18, 0.03) * exp(-pow(front / 5.0, 2.0))) * (0.55 + 0.45 * noise(s * 0.3 + uTime)) * step(0.4, r) * uOpen * step(0.001, uProgress);
    c.rgb *= 1.0 - 0.28 * exp(-pow(max(length(q - vec2(1.0, 4.0)) - uDisc.z, 0.0) / 6.0, 2.0));
    c = over(vec4(disc.rgb, disc.a * step(d, 1.0)), c);
  }

  if (uLine.z > 1.0) {
    // The fuse: a twisted cord that is still to burn, and ash behind the spark.
    vec3 l = songLine(p);
    float x = l.x * uLine.z, at = uProgress * uLine.z;
    float bend = (noise(vec2(p.x * 0.05, 4.0)) - 0.5) * 2.4;
    float y = l.y - bend;
    float on = step(0.0, l.x) * step(l.x, 1.0);
    float twist = 0.5 + 0.5 * sin((x + y * 1.4) * 1.5);
    vec3 cord = mix(vec3(0.45, 0.33, 0.22), vec3(0.8, 0.66, 0.47), twist) * mix(vec3(1.0), uPal[1] + 0.35, 0.35);
    float ahead = smoothstep(-1.0, 1.0, x - at);
    vec3 grey = vec3(0.4, 0.38, 0.37) + 0.16 * noise(p * 0.8);
    float thick = mix(1.0 + 0.7 * noise(p * 0.5), 1.7, ahead);
    c = over(vec4(mix(grey, cord, ahead), cut(abs(y) - thick) * on * mix(0.75, 1.0, ahead)), c);
    float far = length(vec2(x - at, y));
    float flare = (0.8 + 0.2 * hash(vec2(floor(uTime * 14.0), 1.0))) * step(0.002, uProgress) * mix(0.35, 1.0, uPlay);
    c = over(vec4(clamp(fire(1.2), 0.0, 1.0), sat(1.4 * exp(-far * far / 5.0) + 0.42 * exp(-far / 5.0)) * flare), c);
    // A few sparks fly back and go out.
    for (int i = 0; i < 5; i++) {
      float life = fract(uTime * 0.8 + float(i) * 0.2);
      float n = floor(uTime * 0.8 + float(i) * 0.2) + float(i) * 31.0;
      vec2 way = vec2(-6.0 - 16.0 * hash(vec2(n, 1.0)), (hash(vec2(n, 2.0)) - 0.7) * 22.0) * vec2(uDir, 1.0);
      vec2 pos = way * life + vec2(0.0, 14.0 * life * life);
      vec2 rel = vec2((x - at) * uDir, y) - pos;
      c = over(vec4(1.0, 0.72, 0.3, exp(-dot(rel, rel) / 0.55) * (1.0 - life) * flare), c);
    }
  }
  return c;
}

vec4 art(vec2 p) {
  float edge = sleeveEdge(p);
  if (edge > 0.6) return vec4(0.0);
  vec2 uv = sleeveUv(p);
  float w = uSleeve.z;
  vec2 q = p - uSleeve.xy;
  float t = torn(q + 30.0) * mix(0.45, 0.8, uOpen);
  vec3 bed = PAPER * vec3(0.32, 0.2, 0.13);
  vec3 now = newCover(uv, 0.002), was = uChange < 1.0 ? oldCover(uv, 0.002) : now;
  float size = mix(0.55, 1.0, uOpen);
  float d = (edge + 1.4) / size + t * 1.5;
  float heat = alive(q * mix(1.7, 1.0, uOpen) + 50.0) * 1.1;
  vec4 c;
  // Where the fire is on its way: from a few places, along the grain of the paper.
  float n = fbm(q / w * 3.4 + 11.0);
  if (uChange < 1.0) {
    float go = (n * 0.85 + 0.35 * length(uv - vec2(0.2, 0.85)) - 0.12 - uChange * 1.12) * w * 0.55;
    vec4 top = burnt(was, -go / size, p, 1.0);
    c = over(top, burnt(now, d, p, heat));
    c = over(c, vec4(bed, 1.0));
  } else {
    c = burnt(now, d, p, heat);
    c = over(c, vec4(bed, 1.0));
    if (uTap < 1.0) {
      // The picture comes back out of its own ashes.
      float go = (n * 0.85 + 0.35 * length(uv - 0.5) - 0.12 - uTap * 1.12) * w * 0.55;
      vec3 ash = mix(vec3(0.2, 0.18, 0.175), vec3(0.46, 0.43, 0.41), noise(q * 0.3) * 0.7 + 0.3 * noise(q * 1.3)) * (0.45 + 0.9 * luma(now));
      float hot = exp(-pow(go / (1.3 * size), 2.0)) + 0.35 * exp(-pow(go / (5.0 * size), 2.0));
      c.rgb = mix(c.rgb, ash, smoothstep(-1.0, 3.0, go / size)) + fire(0.8) * hot * 0.75;
    }
  }
  float a = cut(edge);
  if (uAway > 0.0) {
    // A hole burns through the picture, and behind it the song is there.
    float go = uAway * 1.2 - n * 0.85 - 0.3 * length(uv - vec2(0.62, 0.38)) + 0.05;
    vec4 left = burnt(c.rgb, go * w * 0.55 / size, p, 1.0);
    c.rgb = left.rgb;
    a *= left.a;
    if (uAway >= 1.0) a = 0.0;
  }
  return vec4(c.rgb, a);
}
`,
};
