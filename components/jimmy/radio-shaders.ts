export type RadioShaderId =
  | "ink-bleed"
  | "liquid-glass"
  | "halftone-print"
  | "crt-warmth"
  | "prism-echo"
  | "tape-dusk";

export interface RadioShaderPreset {
  id: RadioShaderId;
  label: string;
  short: string;
  hint: string;
}

export const RADIO_SHADERS: ReadonlyArray<RadioShaderPreset> = [
  { id: "ink-bleed", label: "Ink Bleed", short: "Ink", hint: "Watercolor ripples into paper" },
  { id: "liquid-glass", label: "Liquid Glass", short: "Glass", hint: "Refractive fluid wave lens" },
  { id: "halftone-print", label: "Halftone Print", short: "Print", hint: "Audio-reactive risograph dots" },
  { id: "crt-warmth", label: "CRT Warmth", short: "CRT", hint: "Curved glass, scanlines & bloom" },
  { id: "prism-echo", label: "Prism Echo", short: "Prism", hint: "Golden-hour leaks & halos" },
  { id: "tape-dusk", label: "Tape Dusk", short: "Tape", hint: "Analog VHS warmth & jitter" },
];

export const VERTEX_SHADER_SRC = `
attribute vec2 a_pos;
varying vec2 v_uv;
void main() {
  v_uv = a_pos * 0.5 + 0.5;
  gl_Position = vec4(a_pos, 0.0, 1.0);
}
`;

const COMMON_GLSL = `
precision highp float;
varying vec2 v_uv;

uniform sampler2D u_tex0;
uniform sampler2D u_tex1;
uniform float u_blend;
uniform vec2 u_res;
uniform vec2 u_texSize0;
uniform vec2 u_texSize1;
uniform float u_time;
uniform float u_bass;
uniform float u_mid;
uniform float u_high;
uniform float u_energy;
uniform vec4 u_bands0;
uniform vec4 u_bands1;
uniform vec3 u_accent;
uniform vec3 u_paper;
uniform float u_dark;
uniform float u_reduced;
uniform float u_unmuted;
uniform float u_idleZoom;

float hash21(vec2 p) {
  p = fract(p * vec2(123.34, 456.21));
  p += dot(p, p + 45.32);
  return fract(p.x * p.y);
}

float noise(vec2 p) {
  vec2 i = floor(p);
  vec2 f = fract(p);
  vec2 u = f * f * (3.0 - 2.0 * f);
  return mix(
    mix(hash21(i + vec2(0.0, 0.0)), hash21(i + vec2(1.0, 0.0)), u.x),
    mix(hash21(i + vec2(0.0, 1.0)), hash21(i + vec2(1.0, 1.0)), u.x),
    u.y
  );
}

float fbm(vec2 p) {
  float v = 0.0;
  float a = 0.5;
  mat2 rot = mat2(0.80, 0.60, -0.60, 0.80);
  for (int i = 0; i < 4; i++) {
    v += a * noise(p);
    p = rot * p * 2.03 + vec2(1.7, 9.2);
    a *= 0.5;
  }
  return v;
}

vec2 coverUv(vec2 uv, vec2 res, vec2 texSize, float zoom) {
  vec2 p = uv - 0.5;
  p.y = -p.y;
  float boxAspect = max(0.001, res.x / max(1.0, res.y));
  float imgAspect = max(0.001, texSize.x / max(1.0, texSize.y));
  if (imgAspect > boxAspect) {
    p.x *= boxAspect / imgAspect;
  } else {
    p.y *= imgAspect / boxAspect;
  }
  p /= max(0.5, zoom);
  return clamp(p + 0.5, 0.002, 0.998);
}

vec3 sampleScene(vec2 uv, float zoomBoost) {
  float zoom = u_idleZoom + zoomBoost;
  vec2 uv0 = coverUv(uv, u_res, u_texSize0, zoom);
  vec3 c0 = texture2D(u_tex0, uv0).rgb;
  if (u_blend <= 0.002) return c0;
  vec2 uv1 = coverUv(uv, u_res, u_texSize1, zoom);
  vec3 c1 = texture2D(u_tex1, uv1).rgb;
  return mix(c0, c1, u_blend);
}

float luma(vec3 c) {
  return dot(c, vec3(0.299, 0.587, 0.114));
}

float paperEdgeMask(vec2 uv, float softness) {
  vec2 d = (uv - 0.5) * 2.0;
  float ell = length(d * vec2(0.95, 1.04));
  float m = 1.0 - smoothstep(0.68 - softness, 1.02, ell);
  float fx = smoothstep(0.0, 0.14, uv.x) * smoothstep(0.0, 0.14, 1.0 - uv.x);
  float fy = smoothstep(0.0, 0.16, uv.y) * smoothstep(0.0, 0.16, 1.0 - uv.y);
  return clamp(m * mix(0.65, 1.0, fx * fy), 0.0, 1.0);
}

vec3 warmEditorialGrade(vec3 c, float boost) {
  float lum = luma(c);
  c = mix(vec3(lum), c, 0.96 + boost * 0.18);
  vec3 tint = mix(vec3(1.03, 0.99, 0.94), u_accent, 0.11 + boost * 0.08);
  c *= mix(vec3(1.0), tint, 0.55);
  return clamp(c, 0.0, 1.0);
}
`;

export const SHADER_FRAGMENT_SOURCES: Record<RadioShaderId, string> = {
  "ink-bleed": `
${COMMON_GLSL}
float sdRoundBox(vec2 pt, vec2 b, float r) {
  vec2 d = abs(pt) - b + vec2(r);
  return length(max(d, 0.0)) + min(max(d.x, d.y), 0.0) - r;
}

float samplePerimeterBand(float t) {
  float bf = clamp(t, 0.0, 1.0) * 6.0;
  float v = mix(u_bands0.x, u_bands0.y, clamp(bf - 0.0, 0.0, 1.0));
  v = mix(v, u_bands0.z, clamp(bf - 1.0, 0.0, 1.0));
  v = mix(v, u_bands0.w, clamp(bf - 2.0, 0.0, 1.0));
  v = mix(v, u_bands1.x, clamp(bf - 3.0, 0.0, 1.0));
  v = mix(v, u_bands1.y, clamp(bf - 4.0, 0.0, 1.0));
  v = mix(v, u_bands1.z, clamp(bf - 5.0, 0.0, 1.0));
  return v;
}

void main() {
  float motion = 1.0 - u_reduced;
  float live = motion * u_unmuted;
  float aspect = max(0.001, u_res.x / max(1.0, u_res.y));
  vec2 p = (v_uv - 0.5) * vec2(aspect, 1.0);
  vec2 halfBox = vec2(0.5 * aspect, 0.5);
  float dist = length(p);
  float ang = dist > 0.0001 ? atan(p.y, p.x) : 0.0;

  // Calm and still when muted; alive with the music when unmuted.
  float t = u_time * (0.48 + u_energy * 0.28) * live;

  // Perimeter frequency band lookup (seam-free symmetric wrap).
  float seamFree = abs(ang) / 3.14159265;
  float bandVal = samplePerimeterBand(seamFree);

  // Layered watercolor fbm noise (organic lobes even when calm, animated when live).
  float n1 = fbm(p * 3.2 + vec2(t * 0.45, -t * 0.32));
  float n2 = fbm(p * 6.2 - vec2(t * 0.38, t * 0.52) + n1 * 1.35);

  // Gentle bass ripple & mid/high texture warp inside the image when live.
  float wave = sin(dist * 15.0 - u_time * (2.8 + u_bass * 2.6) * live) * 0.5 + 0.5;
  float rippleAmt = (0.003 + u_bass * 0.017 + u_energy * 0.007) * live;
  vec2 dir = dist > 0.001 ? normalize(p) : vec2(0.0);
  vec2 warp = dir * (wave - 0.5) * rippleAmt * smoothstep(0.06, 0.68, dist);
  warp += (vec2(n1, n2) - 0.5) * (0.004 + u_mid * 0.016 + u_high * 0.006) * live;

  vec3 col = sampleScene(v_uv + warp, u_bass * 0.035 * live);
  col = warmEditorialGrade(col, u_energy * live);

  // Rounded-rectangle SDF matching the 16:9 stage so ~78-84% stays crisp and unmistakable.
  float cornerR = 0.085;
  float bassBloom = u_bass * 0.022 * live;
  vec2 innerHalf = halfBox - vec2(max(0.044, 0.066 - bassBloom));
  float sdfBase = sdRoundBox(p, innerHalf, cornerR);

  // Organic watercolor tendrils modulated around the perimeter by real 7-band audio.
  float edgeNoise = fbm(p * 5.2 + vec2(t * 0.28, -t * 0.22) + n2 * 0.85);
  float tendrilNoise = fbm(p * 9.5 + vec2(-t * 0.42, t * 0.36));
  float perimWave =
    sin(ang * 5.0 + u_time * 1.7 * live) * u_mid * 0.010 +
    cos(ang * 9.0 - u_time * 2.5 * live) * u_high * 0.007;
  float bandPush = (bandVal * 0.018 + perimWave) * live;
  float perturb =
    (edgeNoise - 0.5) * (0.044 + u_mid * 0.018 * live) +
    (tendrilNoise - 0.5) * (0.016 + u_high * 0.014 * live) +
    bandPush;

  float sdf = sdfBase - perturb;

  // Tight organic bleed band: crisp solid interior, feathery true watercolor edge into transparency.
  float alpha = 1.0 - smoothstep(-0.006, 0.038, sdf);

  // Capillary wet-ink pooling rim strictly along the inner edge, pulsing with bass/mid/high/bands.
  float rimWidth = 0.021 + 0.013 * u_bass * live;
  float rimD = (sdf + 0.008) / rimWidth;
  float rim = exp(-(rimD * rimD));
  vec3 inkEdge = mix(u_accent * 0.65 + vec3(0.14, 0.09, 0.07), u_accent, u_dark * 0.65);
  float rimStrength = 0.32 + (u_bass * 0.26 + u_mid * 0.16 + u_high * 0.14 + bandVal * 0.24) * live;
  col = mix(col, mix(col * inkEdge, inkEdge, 0.26), rim * clamp(rimStrength, 0.0, 0.72));

  // Dual soft concentric accent pigment rings traveling outward through the ink on live bass hits.
  float p1 = fract(u_time * 0.34 * live);
  float p2 = fract(u_time * 0.34 * live + 0.5);
  float r1D = (dist - p1 * 0.96) / 0.056;
  float r2D = (dist - p2 * 0.96) / 0.046;
  float ring1 = exp(-(r1D * r1D)) * (1.0 - p1 * 0.65);
  float ring2 = exp(-(r2D * r2D)) * (1.0 - p2 * 0.75);
  float ringAmt = (ring1 + ring2 * 0.55) * (u_bass * 0.44 + u_energy * 0.18) * live;
  col = mix(col, mix(col, u_accent * 1.12, 0.34), clamp(ringAmt, 0.0, 0.48));

  // Delicate cold-press paper tooth strictly inside outAlpha.
  float paperGrain = (noise(v_uv * u_res * 0.45) - 0.5) * 0.036;
  col = clamp(col + paperGrain, 0.0, 1.0);

  // Guarantee pure rgba(0,0,0,0) on outer canvas pixels (zero box clip, zero white halo).
  float safeX = smoothstep(0.0, 0.016, min(v_uv.x, 1.0 - v_uv.x));
  float safeY = smoothstep(0.0, 0.028, min(v_uv.y, 1.0 - v_uv.y));
  float outAlpha = clamp(alpha * safeX * safeY, 0.0, 1.0);

  // Pure premultiplied alpha output: NEVER mix(u_paper, col, outAlpha).
  gl_FragColor = vec4(col * outAlpha, outAlpha);
}
`,

  "liquid-glass": `
${COMMON_GLSL}
void main() {
  float motion = 1.0 - u_reduced;
  vec2 p = (v_uv - 0.5) * vec2(u_res.x / max(1.0, u_res.y), 1.0);
  float r = length(p);
  float t = u_time * 0.85 * motion;

  float swell = (0.012 + u_bass * 0.036 + u_energy * 0.014) * motion;
  float nx = fbm(p * 3.8 + vec2(t * 0.48, -t * 0.31));
  float ny = fbm(p * 3.8 - vec2(t * 0.33, t * 0.44));
  float lens = sin(r * 13.0 - t * 2.4) * exp(-r * 1.45);
  vec2 dir = r > 0.001 ? p / r : vec2(0.0);

  vec2 offset = (vec2(nx, ny) - 0.5) * swell * 1.45 + dir * lens * swell * 0.9;
  float chroma = (0.002 + u_bass * 0.009 + u_high * 0.004) * motion;

  vec3 colR = sampleScene(v_uv + offset + dir * chroma, u_bass * 0.03 * motion);
  vec3 colG = sampleScene(v_uv + offset, u_bass * 0.03 * motion);
  vec3 colB = sampleScene(v_uv + offset - dir * chroma, u_bass * 0.03 * motion);
  vec3 col = vec3(colR.r, colG.g, colB.b);
  col = warmEditorialGrade(col, u_energy * motion + 0.08);

  // Soft caustic specular ribbon catching a curved glass surface.
  float h1 = sin(p.x * 5.2 + p.y * 3.1 + nx * 4.5 - t * 0.85);
  float spec = pow(max(0.0, h1), 6.0) * (0.14 + u_high * 0.22) * (1.0 - r * 0.65);
  float rimSheen = smoothstep(0.55, 0.92, r) * (0.12 + u_mid * 0.14);
  vec3 glow = mix(vec3(1.0, 0.96, 0.9), u_accent * 1.15, 0.35);
  col += glow * (spec + rimSheen * 0.45);

  float alpha = paperEdgeMask(v_uv, 0.18);
  gl_FragColor = vec4(clamp(col, 0.0, 1.0) * alpha, alpha);
}
`,

  "halftone-print": `
${COMMON_GLSL}
float dotGrid(vec2 fragPx, float angle, float cell, float ink) {
  float c = cos(angle);
  float s = sin(angle);
  vec2 rot = mat2(c, -s, s, c) * fragPx;
  vec2 gv = fract(rot / cell) - 0.5;
  float dist = length(gv);
  float radius = sqrt(clamp(ink, 0.0, 1.0)) * (0.48 + u_bass * 0.06 * (1.0 - u_reduced));
  return 1.0 - smoothstep(radius - 0.08, radius + 0.08, dist);
}

void main() {
  float motion = 1.0 - u_reduced;
  vec2 fragPx = v_uv * u_res;
  vec2 p = v_uv - 0.5;
  float r = length(p * vec2(1.0, 1.08));
  float bandX = v_uv.x * 7.0;
  float bandVal = u_bands0.x;
  if (bandX >= 6.0) bandVal = u_bands1.z;
  else if (bandX >= 5.0) bandVal = u_bands1.y;
  else if (bandX >= 4.0) bandVal = u_bands1.x;
  else if (bandX >= 3.0) bandVal = u_bands0.w;
  else if (bandX >= 2.0) bandVal = u_bands0.z;
  else if (bandX >= 1.0) bandVal = u_bands0.y;

  float cell = mix(6.0, 8.2, 1.0 - clamp(u_res.x / 700.0, 0.0, 1.0));
  cell += (bandVal - 0.25) * 1.4 * motion * u_unmuted;
  cell = max(4.6, cell);

  // Tiny tactile risograph misregistration pulsing with bass.
  float misreg = (1.1 + u_bass * 2.2) * motion / max(1.0, u_res.x);
  vec3 src = sampleScene(v_uv, u_bass * 0.025 * motion);
  vec3 srcShift = sampleScene(v_uv + vec2(misreg, -misreg * 0.6), u_bass * 0.025 * motion);
  vec3 base = warmEditorialGrade(mix(src, srcShift, 0.25), u_energy * motion);

  float inkK = clamp(1.0 - luma(base) * 1.02 + 0.06, 0.0, 1.0);
  float inkWarm = clamp((base.r - base.b * 0.72) * 1.15 + 0.14 + u_energy * 0.12, 0.0, 1.0);
  float inkCool = clamp((base.b - base.r * 0.68) * 1.1 + 0.1, 0.0, 1.0);

  float dK = dotGrid(fragPx, 0.785, cell, inkK * 0.88);
  float dW = dotGrid(fragPx + vec2(1.4, 0.8), 0.262, cell, inkWarm * 0.82);
  float dC = dotGrid(fragPx - vec2(1.2, 0.9), 1.309, cell, inkCool * 0.68);

  vec3 paperBg = mix(u_paper, vec3(0.985, 0.96, 0.91), (1.0 - u_dark) * 0.65);
  vec3 risoCoral = mix(vec3(0.91, 0.39, 0.32), u_accent, 0.55);
  vec3 risoTeal = mix(vec3(0.24, 0.42, 0.44), vec3(0.76, 0.62, 0.42), u_dark);
  vec3 risoInk = mix(vec3(0.16, 0.15, 0.17), vec3(0.96, 0.91, 0.82), u_dark);

  vec3 printed = paperBg;
  if (u_dark > 0.5) {
    // On dark paper, print glowing cream/coral/amber dots over warm espresso.
    printed = mix(printed, risoTeal, dC * 0.45);
    printed = mix(printed, risoCoral, dW * 0.72);
    printed = mix(printed, risoInk, clamp(luma(base), 0.0, 1.0) * dK * 0.35 + (1.0 - inkK) * 0.5);
    printed = mix(base * 0.9, printed, 0.68);
  } else {
    printed = mix(printed, risoTeal, dC * 0.34);
    printed = mix(printed, risoCoral, dW * 0.56);
    printed = mix(printed, risoInk, dK * 0.58);
    // Keep photographic readability high while letting Ben-Day halftone sing.
    printed = mix(base, printed, 0.62 + 0.14 * smoothstep(0.15, 0.72, r));
  }

  float edgeBreak = (noise(fragPx * 0.06) - 0.5) * 0.16;
  float mask = paperEdgeMask(v_uv + vec2(edgeBreak * 0.08), 0.14);
  gl_FragColor = vec4(clamp(printed, 0.0, 1.0) * mask, mask);
}
`,

  "crt-warmth": `
${COMMON_GLSL}
void main() {
  float motion = 1.0 - u_reduced;
  vec2 uv = v_uv - 0.5;
  // Gentle Braun / Sony curved glass barrel warp.
  float warpAmt = 0.14 + u_bass * 0.04 * motion;
  vec2 curved = uv * (1.0 + dot(uv, uv) * warpAmt);
  vec2 texUv = curved + 0.5;

  float inside =
    smoothstep(0.0, 0.04, texUv.x) *
    smoothstep(0.0, 0.04, 1.0 - texUv.x) *
    smoothstep(0.0, 0.05, texUv.y) *
    smoothstep(0.0, 0.05, 1.0 - texUv.y);

  // Rounded CRT corner radius.
  vec2 cDist = abs(curved) - vec2(0.42, 0.41);
  float roundBox = length(max(cDist, 0.0)) + min(max(cDist.x, cDist.y), 0.0);
  float bezelMask = 1.0 - smoothstep(0.035, 0.078, roundBox);
  float alpha = clamp(inside * bezelMask, 0.0, 1.0);

  // Subtle bass-driven phosphor RGB offset.
  float ca = (0.0022 + u_bass * 0.0075) * motion;
  vec3 col;
  col.r = sampleScene(texUv + vec2(ca, 0.0), 0.02 + u_bass * 0.015 * motion).r;
  col.g = sampleScene(texUv, 0.02 + u_bass * 0.015 * motion).g;
  col.b = sampleScene(texUv - vec2(ca, 0.0), 0.02 + u_bass * 0.015 * motion).b;
  col = warmEditorialGrade(col, u_energy * motion);

  // Fine horizontal phosphor scanlines & gentle rolling beam bar.
  float scan = sin(texUv.y * max(160.0, u_res.y * 0.92) * 3.14159);
  float scanMask = 1.0 - (0.075 + 0.035 * u_mid * motion) * (0.5 + 0.5 * scan);
  float roll = exp(-pow(fract(texUv.y - u_time * 0.08 * motion) - 0.5, 2.0) / 0.015);
  col *= scanMask;
  col += vec3(1.0, 0.93, 0.8) * roll * 0.055 * motion;

  // Warm phosphor triad & amber edge bloom.
  float vig = 1.0 - smoothstep(0.32, 0.72, length(curved * vec2(1.05, 1.0)));
  vec3 tubeGlow = mix(vec3(1.0, 0.89, 0.74), u_accent, 0.35);
  col = col * (0.86 + 0.22 * vig) + tubeGlow * (1.0 - vig) * (0.08 + u_bass * 0.1 * motion);
  col = mix(col, col * vec3(1.04, 1.0, 0.94) + vec3(0.02, 0.01, 0.0), 0.4);

  // Glass glare arc across top-left.
  float glare = exp(-pow((curved.x + curved.y * 0.65 + 0.36) / 0.12, 2.0)) * smoothstep(-0.45, 0.1, -curved.y);
  col += vec3(1.0, 0.98, 0.94) * glare * 0.095;

  gl_FragColor = vec4(clamp(col, 0.0, 1.0) * alpha, alpha);
}
`,

  "prism-echo": `
${COMMON_GLSL}
void main() {
  float motion = 1.0 - u_reduced;
  vec2 p = (v_uv - 0.5) * vec2(u_res.x / max(1.0, u_res.y), 1.0);
  float dist = length(p);
  float t = u_time * 0.55 * motion;

  // Subtle angled optical prism dispersion.
  vec2 prismDir = vec2(cos(t * 0.35), sin(t * 0.35));
  float split = (0.002 + u_energy * 0.0085 + u_high * 0.005) * motion * smoothstep(0.05, 0.65, dist);
  vec3 col;
  col.r = sampleScene(v_uv + prismDir * split, u_bass * 0.028 * motion).r;
  col.g = sampleScene(v_uv, u_bass * 0.028 * motion).g;
  col.b = sampleScene(v_uv - prismDir * split, u_bass * 0.028 * motion).b;
  col = warmEditorialGrade(col, u_energy * motion + 0.05);

  // Golden-hour light leak ribbons drifting across edges.
  float leakA = exp(-pow((v_uv.x - 0.16 - sin(t * 0.7) * 0.08) / 0.22, 2.0)) * smoothstep(0.0, 0.8, 1.0 - v_uv.y);
  float leakB = exp(-pow((v_uv.x - 0.85 + cos(t * 0.55) * 0.08) / 0.25, 2.0)) * smoothstep(0.2, 1.0, v_uv.y);
  vec3 gold = vec3(1.0, 0.79, 0.49);
  vec3 rose = mix(vec3(0.98, 0.52, 0.46), u_accent, 0.45);
  col += gold * leakA * (0.28 + u_mid * 0.24 * motion);
  col += rose * leakB * (0.24 + u_bass * 0.24 * motion);

  // Expanding concentric audio-reactive soundwave halos radiating into the paper.
  float phase1 = fract(u_time * 0.26 * motion);
  float phase2 = fract(u_time * 0.26 * motion + 0.5);
  float ring1 = exp(-pow((dist - phase1 * 0.86) / 0.032, 2.0)) * (1.0 - phase1);
  float ring2 = exp(-pow((dist - phase2 * 0.86) / 0.032, 2.0)) * (1.0 - phase2);
  float haloStrength = (0.3 + u_bass * 0.44 + u_energy * 0.24) * (0.65 + 0.35 * u_unmuted) * motion;
  vec3 haloColor = mix(rose, gold, 0.45);

  float frameMask = paperEdgeMask(v_uv, 0.2);
  float haloA = clamp((ring1 + ring2) * haloStrength, 0.0, 0.75) * (1.0 - frameMask * 0.45);
  vec3 outPremul = clamp(haloColor * haloA + clamp(col, 0.0, 1.0) * frameMask * (1.0 - haloA), 0.0, 1.0);
  float outAlpha = clamp(haloA + frameMask * (1.0 - haloA), 0.0, 1.0);
  gl_FragColor = vec4(outPremul, outAlpha);
}
`,

  "tape-dusk": `
${COMMON_GLSL}
void main() {
  float motion = 1.0 - u_reduced;
  vec2 uv = v_uv;
  float bandY = floor(uv.y * 42.0);
  float tick = floor(u_time * 14.0 * motion);

  // Horizontal VHS tracking jitter kicked subtly by snare/mid energy.
  float lineNoise = hash21(vec2(bandY, tick)) - 0.5;
  float trackBand = smoothstep(0.92, 1.0, sin(uv.y * 9.0 - u_time * 1.15 * motion));
  float jitter = lineNoise * (0.002 + u_mid * 0.013 + u_high * 0.006) * motion;
  jitter += sin(uv.y * 90.0 + u_time * 9.0 * motion) * 0.004 * trackBand * motion;

  vec2 sUv = vec2(uv.x + jitter, uv.y);
  float bleed = (0.004 + u_bass * 0.006) * motion;
  // Classic analog chroma smear (warm amber/red lead, cool lag).
  vec3 col;
  col.r = sampleScene(sUv + vec2(bleed, 0.0), 0.015).r;
  col.g = sampleScene(sUv, 0.015).g;
  col.b = sampleScene(sUv - vec2(bleed * 1.3, 0.0), 0.015).b;

  // Matte lifted blacks & warm amber dusk fade.
  col = warmEditorialGrade(col, u_energy * motion);
  col = col * vec3(1.02, 0.96, 0.87) + vec3(0.055, 0.036, 0.022);
  col = mix(vec3(luma(col)), col, 0.82 + u_energy * 0.22);

  // Delicate tracking snow bar + animated film grain.
  float snow = hash21(uv * u_res + vec2(tick * 13.7, tick * 5.3));
  col += (snow - 0.5) * (0.06 + u_high * 0.045 * motion);
  col += vec3(1.0, 0.92, 0.78) * trackBand * (0.04 + u_mid * 0.09) * motion;

  // Warm edge light leak on the left like exposed 35mm leader.
  float burn = (1.0 - smoothstep(0.0, 0.28, uv.x)) * (0.35 + 0.15 * sin(u_time * 1.2 * motion));
  col = mix(col, vec3(0.95, 0.52, 0.28), burn * 0.26);

  float mask = paperEdgeMask(v_uv, 0.16);
  gl_FragColor = vec4(clamp(col, 0.0, 1.0) * mask, mask);
}
`,
};

// Full-bleed natural stop-motion photo shader for the production corkboard polaroid radio.
// Keeps photographs crisp with subtle warm film grade and gentle live audio-reactive glow,
// without halftone grids or circular paper cutouts.
export const NATURAL_PHOTO_FRAGMENT_SHADER = `
${COMMON_GLSL}
void main() {
  float motion = 1.0 - u_reduced;
  vec2 p = v_uv - 0.5;
  float dist = length(p * vec2(1.0, 1.15));
  float t = u_time * 0.48 * motion;

  float breathZoom = (u_bass * 0.026 + u_energy * 0.01) * motion * u_unmuted;
  vec2 drift = vec2(sin(t * 0.55), cos(t * 0.42)) * 0.004 * motion;
  vec3 col = sampleScene(v_uv + drift, breathZoom);
  col = warmEditorialGrade(col, (u_energy * 0.65 + 0.06) * motion);

  // Subtle sunlit warmth lifting shadows slightly on the beat while keeping full photographic clarity.
  float glowRing = exp(-pow((dist - 0.56) / 0.28, 2.0));
  vec3 warmGlow = mix(vec3(1.0, 0.9, 0.78), u_accent, 0.35);
  col += warmGlow * glowRing * (0.04 + (u_bass * 0.09 + u_energy * 0.04) * u_unmuted) * motion;

  // Delicate photographic corner softening (keeps corners bright and intact).
  float vig = 1.0 - smoothstep(0.45, 0.95, dist) * 0.14;
  col *= vig;

  // Micro film grain so stills feel like developed analog prints.
  float grain = (noise(v_uv * u_res * 0.52 + vec2(floor(u_time * 8.0 * motion) * 7.1, 3.7)) - 0.5) * 0.022;
  col = clamp(col + grain, 0.0, 1.0);

  gl_FragColor = vec4(col, 1.0);
}
`;
