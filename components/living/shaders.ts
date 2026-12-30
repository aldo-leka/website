// The body of the site in two programs (docs/living.md). SHAPE works out the surface, only when the page or the canvas has
// moved to another place; LIGHT draws the picture from it, every time.

/** The most elements one canvas can hold. */
export const MOST = 48;
export const WAVES = 4;

export const CORNERS = /* glsl */ `#version 300 es
void main() { gl_Position = vec4(vec2((gl_VertexID << 1) & 2, gl_VertexID & 2) * 2.0 - 1.0, 0.0, 1.0); }
`;

/** One surface: every card, button and bead is a swelling of the wall. */
export const SHAPE = /* glsl */ `#version 300 es
precision highp float;
precision highp int;
uniform vec4 uFrame;             // where the canvas starts on the page, its height in pixels, pixels per CSS pixel
uniform int uCount;
uniform vec4 uPlace[${MOST}];    // middle, half the size
uniform vec4 uForm[${MOST}];     // corner, cosine and sine of the tilt, width of the rounded edge
uniform vec4 uStuff[${MOST}];    // colour in the glass, how much of it
uniform vec2 uLevel[${MOST}];    // 0 on the wall, 1 on a card; how steep
layout(location = 0) out vec4 outShape;   // slope, distance to the nearest thing on the wall, on a card
layout(location = 1) out vec4 outStuff;

void main() {
  vec2 p = vec2(uFrame.x + gl_FragCoord.x / uFrame.w, uFrame.y + (uFrame.z - gl_FragCoord.y) / uFrame.w);
  vec2 slope = vec2(0.0);
  vec2 near = vec2(400.0);
  vec4 stuff = vec4(0.0);
  for (int i = 0; i < uCount; i++) {
    vec4 at = uPlace[i], form = uForm[i];
    vec2 r = p - at.xy;
    vec2 q = vec2(form.y * r.x + form.z * r.y, -form.z * r.x + form.y * r.y);
    vec2 d = abs(q) - at.zw + form.x;
    float corner = length(max(d, 0.0));
    float sd = corner + min(max(d.x, d.y), 0.0) - form.x;
    if (sd > 400.0) continue;
    // Which way is out. In the middle of a flat side it is the side's own direction.
    vec2 out_ = corner > 0.0 ? max(d, 0.0) / max(corner, 1e-4) : (d.x > d.y ? vec2(1.0, 0.0) : vec2(0.0, 1.0));
    out_ *= vec2(q.x < 0.0 ? -1.0 : 1.0, q.y < 0.0 ? -1.0 : 1.0);
    out_ = vec2(form.y * out_.x - form.z * out_.y, form.z * out_.x + form.y * out_.y);
    int level = int(uLevel[i].x);
    float steep = uLevel[i].y;
    if (level == 0) near.x = min(near.x, sd); else near.y = min(near.y, sd);
    float cover = clamp(0.5 - sd * uFrame.w, 0.0, 1.0);
    float in_ = clamp(1.0 + sd / form.w, 0.0, 1.0);
    // The wall bends up to it, and then the edge itself, steep outside and flat on top.
    float foot = clamp(1.0 - sd / (4.0 + form.w * 0.5), 0.0, 1.0);
    vec2 inside = out_ * steep * in_ * in_ * (0.35 + 0.65 * in_);
    vec2 outside = slope + out_ * steep * 0.13 * foot * foot;
    slope = mix(outside, inside, cover);
    stuff = mix(stuff, uStuff[i], cover);
  }
  outShape = vec4(slope, near);
  outStuff = stuff;
}
`;

/** The light, the same for everything that is lit: used by the picture and by the shine over the photos. */
export const LIGHT_SOURCE = /* glsl */ `
uniform vec4 uLight;     // where it hangs over the screen, its direction (cosine, sine)
uniform float uSize;     // how large it is
uniform float uTime, uBeat;

vec3 rainbow(float x) { return 0.5 + 0.5 * cos(6.2831853 * (x + vec3(0.0, 0.67, 0.33))); }

struct Shine { float gloss; float glow; vec3 hue; float film; };

// The colours of the hologram film, once: rose on the inside, violet on the outside.
vec3 prism(float t) {
  vec3 c = mix(vec3(1.0, 0.36, 0.56), vec3(1.0, 0.72, 0.36), smoothstep(0.0, 0.28, t));
  c = mix(c, vec3(0.5, 0.95, 0.74), smoothstep(0.26, 0.5, t));
  c = mix(c, vec3(0.34, 0.74, 1.0), smoothstep(0.46, 0.72, t));
  return mix(c, vec3(0.68, 0.46, 1.0), smoothstep(0.68, 1.0, t));
}

// One long bright window. White in the middle, and on both sides, once, the colours that a hologram makes of it.
Shine shineAt(vec2 q) {
  vec2 r = q - uLight.xy;
  r = vec2(uLight.z * r.x + uLight.w * r.y, -uLight.w * r.x + uLight.z * r.y) / uSize;
  float u = r.x + r.y * r.y * 0.00026;
  float along = exp(-r.y * r.y / 900000.0);
  float side = abs(u);
  Shine s;
  s.gloss = (exp(-u * u / 520.0) + 0.45 * exp(-(u - 50.0) * (u - 50.0) / 40.0)) * along;
  s.glow = exp(-u * u / 70000.0) * along;
  float t = (side - 46.0) / 250.0;
  s.film = smoothstep(0.0, 0.18, t) * smoothstep(1.12, 0.7, t) * along * (u > 0.0 ? 1.0 : 0.62);
  s.hue = prism(clamp(t, 0.0, 1.0));
  return s;
}
`;

const WAVING = /* glsl */ `
uniform int uWaves;
uniform vec4 uWave[${WAVES}];    // where, how far it has run, how strong
// A wave is a ring that runs outward: how far it pushes a place aside, and how the surface slopes there.
float waves(vec2 p, out vec2 push, out vec2 slope) {
  push = slope = vec2(0.0);
  float crest = 0.0;
  for (int i = 0; i < uWaves; i++) {
    vec2 r = p - uWave[i].xy;
    float d = length(r) + 1e-3, x = d - uWave[i].z;
    float ring = exp(-x * x / 9800.0) * uWave[i].w;
    vec2 away = r / d;
    push += away * ring * sin(x * 0.036) * 9.0;
    slope += away * ring * cos(x * 0.036) * 0.55;
    crest += ring * sin(x * 0.036);
  }
  return crest;
}

`;

export const LIGHT = /* glsl */ `#version 300 es
precision highp float;
precision highp int;
uniform sampler2D uShape, uStuff, uNoise, uCalm, uDrawing, uNext, uPieces, uNextPieces;
uniform vec4 uFrame;
uniform vec2 uCanvas;            // the size of the canvas, in CSS pixels
uniform vec2 uPage;              // the size of the page
uniform float uScroll;
uniform vec3 uPaper;             // the wall in the drawings
uniform vec4 uTile;              // the size of one repeat: this drawing, the next one
uniform vec2 uPiece;             // pixels of the page per point of the map of pieces
uniform float uFade, uDark, uRise;
out vec4 outColour;
${LIGHT_SOURCE}

float luma(vec3 c) { return dot(c, vec3(0.299, 0.587, 0.114)); }
float grain(vec2 p) { return fract(52.9829189 * fract(dot(p, vec2(0.06711056, 0.00583715)))); }

${WAVING}
// One drawing on the wall. Every piece hangs by itself: it leans when the light or a wave passes.
vec4 drawingAt(sampler2D sheet, sampler2D pieces, vec2 p, float size, float point, vec2 bend, float blur) {
  vec2 tall = vec2(size, size * float(textureSize(sheet, 0).y) / float(textureSize(sheet, 0).x));
  vec3 piece = texelFetch(pieces, ivec2(mod(floor(p / point), vec2(textureSize(pieces, 0)))), 0).rgb;
  vec2 to = (piece.xy * 255.0 - 128.0) / 127.0 * 255.0;
  vec2 middle = p + to, push, slope;
  waves(middle, push, slope);
  float id = piece.z * 41.0;
  Shine s = shineAt(middle - vec2(0.0, uScroll));
  float lean = 0.018 * sin(uTime * 0.55 + id) + 0.1 * s.glow * sin(id * 3.1 + uTime * 0.4) + slope.x * 0.42;
  float grow = 1.0 + 0.05 * s.glow + 0.25 * dot(slope, slope);
  vec2 q = (bend - to + push * 1.3) / grow;
  float c = cos(lean), n = sin(lean);
  vec2 uv = (middle - push * 2.2 + vec2(c * q.x + n * q.y, -n * q.x + c * q.y)) / tall;
  // A piece that hangs before a map or a graph is not there at all; half a piece would be a stain.
  float gone = smoothstep(0.04, 0.3, texture(uCalm, middle / uPage).g);
  return vec4(mix(textureLod(sheet, uv, blur).rgb, uPaper, gone), s.glow);
}

vec4 drawing(vec2 p, vec2 bend, float blur) {
  vec4 one = drawingAt(uDrawing, uPieces, p, uTile.x, uPiece.x, bend, blur);
  if (uFade > 0.0) one = mix(one, drawingAt(uNext, uNextPieces, p, uTile.y, uPiece.y, bend, blur), uFade);
  return one;
}

void main() {
  vec2 p = vec2(uFrame.x + gl_FragCoord.x / uFrame.w, uFrame.y + (uFrame.z - gl_FragCoord.y) / uFrame.w);
  vec2 onScreen = p - vec2(0.0, uScroll);

  // The surface: what the page made it, the slow breath of the body, and the waves.
  vec2 push, wave;
  float crest = waves(p, push, wave);
  vec2 at = (p - push - uFrame.xy) / uCanvas;
  at.y = 1.0 - at.y;
  vec4 shape = texture(uShape, at);
  vec4 stuff = texture(uStuff, at);
  shape.xy *= uRise * (1.0 + 0.12 * uBeat + 0.05 * sin(uTime * 0.8));
  vec4 a = texture(uNoise, p / 1180.0 + vec2(uTime * 0.0051, uTime * -0.0037));
  vec4 b = texture(uNoise, p / 610.0 + vec2(uTime * -0.0083, uTime * 0.0061) + 0.37);
  vec2 breath = (a.xy - 0.5) * 0.36 + (b.xy - 0.5) * 0.17;
  float focus = (a.z - 0.5) + 0.8 * (b.z - 0.5) + crest * 0.9;
  vec2 slope = shape.xy + breath + wave;

  float onCard = clamp(0.5 - shape.z * uFrame.w, 0.0, 1.0) * uRise;
  float onBead = clamp(0.5 - shape.w * uFrame.w, 0.0, 1.0) * uRise;
  float inside = max(onCard, onBead);
  float edge = length(shape.xy);
  // Words: calm glass. A map, a graph, a number: clear glass too, without a drawing behind it.
  vec2 words = texture(uCalm, p / uPage).rg;
  float calm = max(words.r, words.g);

  // What the surface shows of the light: a steeper place looks further aside, so the window bends round every edge.
  vec2 seen = onScreen + shape.xy * 300.0 + (breath + wave) * 380.0;
  Shine s = shineAt(seen);
  s.film *= 1.0 - 0.6 * words.g;
  Shine red = shineAt(seen + shape.xy * 22.0), blue = shineAt(seen - shape.xy * 22.0);
  vec3 gloss = vec3(red.gloss, s.gloss, blue.gloss);

  // Where the light comes from, seen from here.
  vec2 from = uLight.xy - onScreen;
  vec2 to = from / (length(from) + 140.0);

  // The wall through the glass.
  float rim = smoothstep(0.02, 0.5, edge);
  float frost = inside * mix(0.6, 2.6, calm) + (1.0 - inside) * calm * 1.6;
  vec2 bend = -shape.xy * 46.0 - (breath + wave) * 20.0;
  vec4 behind = drawing(p, bend, frost);
  if (rim > 0.02) {
    behind.r = drawing(p, bend * 0.8, frost).r;
    behind.b = drawing(p, bend * 1.22, frost).b;
  }
  float faint = mix(1.0, mix(0.34, 0.55, inside), calm) * smoothstep(0.92, 0.12, words.g);

  // The shadow and the coloured light that the glass throws on what lies under it, on the side away from the light.
  vec2 off = to * mix(34.0, 15.0, onCard);
  vec2 throwAt = vec2(1.0, -1.0) / uCanvas;
  vec4 s1 = texture(uShape, at + off * 0.4 * throwAt), s2 = texture(uShape, at + off * throwAt);
  float d0 = mix(shape.z, shape.w, onCard), d1 = mix(s1.z, s1.w, onCard), d2 = mix(s2.z, s2.w, onCard);
  float away = clamp((d0 - d2) / (length(off) + 1.0), 0.0, 1.0);
  float under = (1.0 - mix(onCard, onBead, onCard)) * uRise;
  float shadow = exp(-max(d1, 0.0) / mix(15.0, 7.0, onCard)) * (0.35 + 0.65 * away) * under;
  float spread = clamp(d0 / mix(34.0, 15.0, onCard), 0.0, 1.0);
  vec3 caustic = (0.25 + prism(spread)) * (1.0 - spread) * (1.0 - spread) * away * under;

  // The rim shows the whole room: bright towards the light, dark away from it, and the colours of the film.
  float facing = dot(shape.xy, to) / max(edge, 1e-3);
  float top = onBead > 0.5 ? shape.w : shape.z;
  float line = exp(-pow((top + 0.9) / 1.35, 2.0)) * min(inside * 1.6, 1.0);
  vec3 film = rainbow(dot(seen, vec2(0.0016, 0.0021)) + facing * 0.22 + 0.05 * uTime * 0.2);

  vec3 c;
  if (uDark < 0.5) {
    vec3 ink = clamp(behind.rgb / uPaper, 0.0, 1.0);
    ink = mix(vec3(1.0), ink, faint);
    c = vec3(0.953, 0.949, 0.943) + vec3(0.032, 0.032, 0.03) * s.glow;
    c += 0.03 * focus * (0.3 + s.glow);
    c *= 1.0 - shadow * vec3(0.17, 0.165, 0.14);
    c = mix(c, vec3(0.998, 0.996, 0.992), inside * 0.55);
    c *= ink;
    // Clear colour, as in a soap skin: it takes away from the white.
    c *= 1.0 - (1.0 - s.hue) * s.film * mix(0.2, 0.24, inside);
    c = mix(c, c * 0.6 + 0.42 * (0.25 + prism(spread)), clamp(max(caustic.r, caustic.b) * (0.12 + 0.4 * s.glow), 0.0, 1.0));
    // The edge of the glass: clear, a little darker away from the light, and with the light in it.
    c *= 1.0 - rim * (0.13 - 0.17 * facing) * vec3(1.0, 0.97, 0.9);
    c *= 1.0 - (1.0 - film) * rim * (0.08 + 0.14 * s.glow);
    c = mix(c, vec3(1.0), line * (0.5 + 0.4 * facing));
    c = mix(c, vec3(1.0), clamp(gloss, 0.0, 1.0) * mix(0.75, 0.96, max(rim, inside * 0.5)));
    // Coloured glass: buttons.
    vec3 glass = stuff.rgb * (0.9 + 0.7 * s.glow) + s.hue * s.film * 0.22 + (0.35 + 0.65 * film) * rim * (0.1 + 0.34 * max(facing, 0.0));
    glass += clamp(gloss, 0.0, 1.0) * 0.6 * (1.0 - calm * 0.75) + line * 0.3;
    c = mix(c, glass, stuff.a);
  } else {
    vec3 lit = behind.rgb - uPaper;
    c = vec3(0.046, 0.048, 0.064);
    vec3 glowing = vec3(0.075, 0.08, 0.13);
    c += glowing * s.glow * (1.0 + 0.7 * focus);
    c += s.hue * s.film * 0.1 + vec3(0.05, 0.055, 0.085) * max(crest, 0.0);
    c *= 1.0 - shadow * 0.26;
    c += inside * (vec3(0.026, 0.027, 0.036) + glowing * s.glow * 0.35);
    c += lit * faint * (0.55 + 1.2 * behind.a) * mix(vec3(1.0), 0.75 + 0.5 * s.hue, s.film * 0.6);
    c += caustic * (0.05 + 0.4 * s.glow);
    c += (0.3 + 0.7 * film) * rim * (0.035 + 0.16 * max(facing, 0.0) + 0.12 * s.glow);
    c += s.hue * s.film * rim * 0.28;
    c += (film * 0.4 + 0.6) * line * (0.12 + 0.42 * max(facing, 0.0) + 0.2 * s.glow);
    c += gloss * mix(vec3(0.27, 0.28, 0.33), vec3(0.8), max(rim, inside * 0.1));
    vec3 glass = stuff.rgb * (0.86 + 0.16 * s.glow) - (1.0 - s.hue) * s.film * 0.2 - (1.0 - film) * rim * 0.26 + gloss * 0.3 + line * 0.2;
    c = mix(c, glass, stuff.a);
  }

  // Words always stay easy to read: under them the picture stays near the brightness of the paper.
  float bright = luma(c);
  if (stuff.a < 0.5) {
    if (uDark < 0.5) c += max(0.885 - bright, 0.0) * calm;
    else c *= mix(1.0, min(1.0, (0.13 + 0.09 * (1.0 - exp(-max(bright - 0.13, 0.0) / 0.2))) / max(bright, 1e-3)), calm * step(0.13, bright));
  }
  // At the upper end of the page it is the colour of the browser's own bar.
  c = mix(mix(vec3(0.957, 0.953, 0.945), vec3(0.051, 0.055, 0.075), uDark), c, smoothstep(0.0, 110.0, p.y));
  c += (grain(gl_FragCoord.xy) - 0.5) / 160.0;
  outColour = vec4(clamp(c, 0.0, 1.0), 1.0);
}
`;

/** The same light on the photos: they lie under a plate of the same glass. Drawn over the page, one photo at a time. */
export const PLATE_CORNERS = /* glsl */ `#version 300 es
uniform vec4 uPlace, uForm;      // middle and half the size; corner, cosine and sine of the tilt, width of the edge
uniform vec4 uFrame;             // where the canvas starts, its size in CSS pixels
out vec2 vAt, vPage;
void main() {
  vec2 side = vec2(gl_VertexID & 1, gl_VertexID >> 1) * 2.0 - 1.0;
  vAt = side * (uPlace.zw + 1.0);
  vPage = uPlace.xy + vec2(uForm.y * vAt.x - uForm.z * vAt.y, uForm.z * vAt.x + uForm.y * vAt.y);
  vec2 at = (vPage - uFrame.xy) / uFrame.zw;
  gl_Position = vec4(at.x * 2.0 - 1.0, 1.0 - at.y * 2.0, 0.0, 1.0);
}
`;

export const PLATE = /* glsl */ `#version 300 es
precision highp float;
precision highp int;
uniform sampler2D uNoise;
uniform vec4 uPlace, uForm, uCut;   // uCut: what may be seen of it, in its own card: middle, half the size
uniform vec2 uCutTurn;
uniform float uScroll, uDark, uSharp;
in vec2 vAt, vPage;
out vec4 outColour;
${LIGHT_SOURCE}
${WAVING}
void main() {
  vec2 d = abs(vAt) - uPlace.zw + uForm.x;
  float corner = length(max(d, 0.0));
  float sd = corner + min(max(d.x, d.y), 0.0) - uForm.x;
  vec2 away = corner > 0.0 ? max(d, 0.0) / max(corner, 1e-4) : (d.x > d.y ? vec2(1.0, 0.0) : vec2(0.0, 1.0));
  away *= vec2(vAt.x < 0.0 ? -1.0 : 1.0, vAt.y < 0.0 ? -1.0 : 1.0);
  away = vec2(uForm.y * away.x - uForm.z * away.y, uForm.z * away.x + uForm.y * away.y);
  vec2 r = vPage - uCut.xy;
  vec2 e = abs(vec2(uCutTurn.x * r.x + uCutTurn.y * r.y, -uCutTurn.y * r.x + uCutTurn.x * r.y)) - uCut.zw;
  float cover = clamp(0.5 - sd * uSharp, 0.0, 1.0) * clamp(0.5 - max(e.x, e.y) * uSharp, 0.0, 1.0);
  float in_ = clamp(1.0 + sd / uForm.w, 0.0, 1.0);
  vec2 slope = away * in_ * in_ * 0.9, push, wave;
  waves(vPage, push, wave);
  vec4 a = texture(uNoise, vPage / 1180.0 + vec2(uTime * 0.0051, uTime * -0.0037));
  vec4 b = texture(uNoise, vPage / 610.0 + vec2(uTime * -0.0083, uTime * 0.0061) + 0.37);
  vec2 breath = (a.xy - 0.5) * 0.36 + (b.xy - 0.5) * 0.17;
  vec2 onScreen = vPage - vec2(0.0, uScroll);
  Shine s = shineAt(onScreen + slope * 300.0 + (breath + wave) * 380.0);
  vec2 from = uLight.xy - onScreen;
  float facing = dot(away, from / (length(from) + 140.0));
  float line = exp(-pow((sd + 1.5) / 1.2, 2.0));
  float gloss = min(s.gloss, 1.0) * mix(0.42, 0.36, uDark);
  float film = s.film * mix(0.15, 0.13, uDark) * (1.0 + in_);
  float bright = line * (0.16 + 0.4 * max(facing, 0.0) + 0.2 * s.glow);
  vec3 c = vec3(gloss + bright) + s.hue * film;
  outColour = vec4(min(c, 1.0), min(gloss + bright + film, 1.0)) * cover;
}
`;
