/** Where the drawings act. The few that are up to something are cut out like paper puppets and drawn here, each in its own
 * small patch, into one picture as large as the canvas: how the ink of the wall changes there. The glass then bends and lights
 * that picture together with the wall (wall.ts), so they stay behind it. */
import { MOST_ACTS } from "./drawings.ts";
import { Program, texture } from "./gl.ts";
import { PRISM } from "./prism.ts";
import { BEAM, BITS, COIN, EYES, NOTES, POP, PUFFS, RINGS, STARS } from "./tricks.ts";

/** The textures of one wallpaper, one repeat of it in its own units, and how large a unit is on the page. */
export interface Set { picture: WebGLTexture; pieces: WebGLTexture; parts: WebGLTexture; units: readonly [number, number]; unit: number }
/** What lies over the wall: the surface and the calm map, where the canvas is on the page, and how large both are. */
export interface Glass { shape: WebGLTexture; calm: WebGLTexture; origin: number; width: number; height: number; pixels: readonly [number, number]; page: readonly [number, number]; paper: readonly number[]; dark: boolean; rise: number }

export class Stage {
  /** The picture of all that act now. */
  readonly picture: WebGLTexture;
  private readonly program: Program;
  private readonly frame: WebGLFramebuffer;
  private readonly table: WebGLTexture;
  private size = "";
  private checked = false;
  private fails = false;

  constructor(private readonly gl: WebGL2RenderingContext) {
    this.program = new Program(gl, PATCH, ACT);
    this.frame = gl.createFramebuffer()!;
    this.picture = texture(gl, gl.LINEAR, gl.CLAMP_TO_EDGE);
    this.table = texture(gl, gl.NEAREST, gl.CLAMP_TO_EDGE);
    gl.texStorage2D(gl.TEXTURE_2D, 1, gl.RGBA32F, BITS, MOST_ACTS);
  }

  /** Nobody waits for it: until it can draw, and where it cannot, the drawings only hang there. */
  get ready() {
    if (this.checked || this.fails) return this.checked;
    if (!this.program.ready) return false;
    try {
      this.program.check();
      this.checked = true;
    } catch (reason) {
      console.warn("The drawings on the wall stay where they are:", reason);
      this.fails = true;
    }
    return this.checked;
  }

  private fit([width, height]: readonly [number, number]) {
    const { gl } = this;
    gl.bindFramebuffer(gl.FRAMEBUFFER, this.frame);
    if (this.size === `${width} ${height}`) return;
    this.size = `${width} ${height}`;
    gl.bindTexture(gl.TEXTURE_2D, this.picture);
    gl.texImage2D(gl.TEXTURE_2D, 0, gl.RGBA16F, width, height, 0, gl.RGBA, gl.HALF_FLOAT, null);
    gl.framebufferTexture2D(gl.FRAMEBUFFER, gl.COLOR_ATTACHMENT0, gl.TEXTURE_2D, this.picture, 0);
  }

  /** `acts`: which drawings, on which wallpaper, and how clearly that one is there. */
  play(table: Float32Array, count: number, acts: { set: Set; from: number; count: number; clear: number }[], glass: Glass) {
    const { gl, program } = this;
    this.fit(glass.pixels);
    gl.viewport(0, 0, ...glass.pixels);
    gl.clearColor(0, 0, 0, 0);
    gl.clear(gl.COLOR_BUFFER_BIT);
    gl.bindTexture(gl.TEXTURE_2D, this.table);
    gl.texSubImage2D(gl.TEXTURE_2D, 0, 0, 0, BITS, count, gl.RGBA, gl.FLOAT, table);
    program.use();
    const { at } = program;
    gl.enable(gl.BLEND);
    gl.blendFunc(gl.ONE, gl.ONE);
    gl.blendEquationSeparate(gl.FUNC_ADD, gl.MAX);
    gl.uniform4f(at("uCanvas"), 0, glass.origin, glass.width, glass.height);
    gl.uniform2f(at("uPage"), ...glass.page);
    gl.uniform3fv(at("uPaper"), glass.paper);
    gl.uniform1f(at("uDark"), glass.dark ? 1 : 0);
    gl.uniform1f(at("uRise"), glass.rise);
    for (const { set, from, count: many, clear } of acts) {
      if (!many) continue;
      ([["uTable", this.table], ["uShape", glass.shape], ["uCalm", glass.calm], ["uSheet", set.picture], ["uPieces", set.pieces], ["uParts", set.parts]] as const).forEach(([name, one], i) => {
        gl.activeTexture(gl.TEXTURE0 + i);
        gl.bindTexture(gl.TEXTURE_2D, one);
        gl.uniform1i(at(name), i);
      });
      gl.uniform1i(at("uFrom"), from);
      gl.uniform2f(at("uUnits"), ...set.units);
      gl.uniform1f(at("uUnit"), set.unit);
      gl.uniform1f(at("uClear"), clear);
      gl.drawArraysInstanced(gl.TRIANGLE_STRIP, 0, 4, many);
    }
    gl.activeTexture(gl.TEXTURE0);
    gl.blendEquation(gl.FUNC_ADD);
    gl.disable(gl.BLEND);
  }
}

const TOLD = /* glsl */ `
uniform highp sampler2D uTable;  // everything about those that act (write() in tricks.ts), one in each row
vec2 turned(vec2 p, float by) { float c = cos(by), s = sin(by); return vec2(c * p.x - s * p.y, s * p.x + c * p.y); }
`;

/** One drawing: its patch of the page, turned and stretched with it. */
const PATCH = /* glsl */ `#version 300 es
precision highp float;
precision highp int;
uniform vec4 uCanvas;            // where the canvas starts on the page, its size there
uniform float uUnit;             // the units of the wallpaper in one pixel of the page
uniform int uFrom;
out vec2 vAt, vPage;             // from the middle of the drawing, in units of the wallpaper; and on the page
flat out int vRow;
${TOLD}
void main() {
  vRow = uFrom + gl_InstanceID;
  vec4 home = texelFetch(uTable, ivec2(0, vRow), 0), patch_ = texelFetch(uTable, ivec2(1, vRow), 0);
  vec4 a = texelFetch(uTable, ivec2(3, vRow), 0), b = texelFetch(uTable, ivec2(4, vRow), 0);
  vAt = mix(patch_.xy, patch_.zw, vec2(gl_VertexID & 1, gl_VertexID >> 1));
  vPage = home.xy + (a.xy + turned(vAt * b.xy, a.z)) / uUnit;
  vec2 at = (vPage - uCanvas.xy) / uCanvas.zw;
  gl_Position = vec4(at.x * 2.0 - 1.0, 1.0 - at.y * 2.0, 0.0, 1.0);
}
`;

const ACT = /* glsl */ `#version 300 es
precision highp float;
precision highp int;
uniform sampler2D uSheet, uPieces, uParts, uShape, uCalm;
uniform vec4 uCanvas;
uniform vec2 uPage;
uniform vec3 uPaper;
uniform vec2 uUnits;             // one repeat of the wallpaper, in its own units
uniform float uDark, uRise, uClear;
in vec2 vAt, vPage;
flat in int vRow;
out vec4 outInk;                 // how it changes the ink on the wall, and how much light is on it
${TOLD}
${PRISM}
vec4 told(int n) { return texelFetch(uTable, ivec2(n, vRow), 0); }
float chance(float n) { return fract(sin(n * 127.1 + 11.7) * 43758.5453); }

// What is drawn along with a trick: light, sound, stars, smoke, notes. The colour, and how much of it.
vec4 extra(vec4 a, vec4 b, vec2 q) {
  int kind = int(a.x + 0.5);
  if (kind == 0 || b.z <= 0.0) return vec4(0.0);
  float t = a.y, much = b.z, is = 0.0;
  vec2 e = (q - a.zw) / b.y;
  if (dot(e, e) > (kind == ${BEAM} ? 1.4 : 4.0)) return vec4(0.0);
  vec2 way = vec2(cos(b.x), sin(b.x));
  vec3 tone = vec3(0.93, 0.42, 0.34);
  if (kind == ${BEAM}) {
    // The lamp turns: the light is long to the side, and a flash when it looks at you.
    float side = abs(way.x), x = e.x * sign(way.x), at = clamp(x / max(side, 0.05), 0.0, 1.0);
    is = smoothstep(1.0, 0.55, abs(e.y) / mix(0.045, 0.34, at)) * smoothstep(1.0, 0.25, at) * step(0.0, x) * smoothstep(0.0, 0.3, side);
    float eye = pow(max(way.y, 0.0), 5.0);
    is += eye * (1.5 * exp(-dot(e, e) * 26.0) + exp(-abs(e.x) * 7.0 - abs(e.y) * 60.0) + exp(-abs(e.y) * 9.0 - abs(e.x) * 60.0));
    tone = vec3(1.0, 0.83, 0.3);
  } else if (kind == ${RINGS}) {
    float far = length(e), off = acos(clamp(dot(e, way) / max(far, 1e-3), -1.0, 1.0));
    for (int i = 0; i < 3; i++) {
      float r = 0.22 + 0.95 * fract(t / 3.0 + float(i) / 3.0);
      is += smoothstep(0.034, 0.014, abs(far - r)) * smoothstep(1.17, 0.7, r);
    }
    is *= smoothstep(0.62, 0.5, off);
  } else if (kind == ${STARS}) {
    for (int i = 0; i < 11; i++) {
      float n = float(i), h = chance(n), g = chance(n + 40.0), by = b.x + (n / 10.0 - 0.5) * 2.3 + (h - 0.5) * 0.3;
      vec2 at = vec2(cos(by), sin(by)) * (0.55 + 0.55 * g) * (1.0 - (1.0 - t) * (1.0 - t)) + vec2(0.0, 0.42 * t * t);
      vec2 d = abs(turned(e - at, t * 5.0 + n));
      float star = d.x + d.y + 3.5 * sqrt(d.x * d.y + 1e-6) * 0.6, big = (0.075 + 0.05 * h) * smoothstep(0.0, 0.12, t) * smoothstep(1.0, 0.6, t);
      if (big < 0.004) continue;
      float hit = smoothstep(big, big * 0.7, star);
      if (hit > is) { is = hit; tone = mix(prism(h), vec3(0.96, 0.6, 0.12), 0.35); }
    }
  } else if (kind == ${PUFFS}) {
    for (int i = 0; i < 5; i++) {
      float at = t * 2.2 - float(i) * 0.26, h = chance(float(i) + 3.0);
      if (at <= 0.0 || at >= 1.0) continue;
      vec2 d = e - way * (0.12 + 0.9 * at) - vec2(0.0, (h - 0.6) * 0.5 * at - 0.35 * at * at);
      float r = 0.09 + 0.2 * at, far = length(d);
      is = max(is, (smoothstep(r, r - 0.05, far) * 0.4 + smoothstep(0.03, 0.012, abs(far - r)) * 0.8) * smoothstep(1.0, 0.5, at));
    }
    tone = vec3(0.5, 0.48, 0.47);
  } else if (kind == ${NOTES}) {
    for (int i = 0; i < 4; i++) {
      float at = t * 1.55 - float(i) * 0.2, h = chance(float(i) + 9.0);
      if (at <= 0.0 || at >= 1.0) continue;
      float by = b.x + (h - 0.5) * 1.3;
      vec2 d = e - vec2(cos(by), sin(by)) * (0.1 + 1.0 * at) - vec2(0.05 * sin(at * 14.0 + h * 6.0), -0.12 * at);
      d = turned(d, 0.3 * sin(at * 9.0 + h * 5.0)) / (0.75 + 0.6 * h);
      vec2 head = turned(d, 0.35) / vec2(0.075, 0.055);
      float note = smoothstep(1.0, 0.75, length(head));
      note = max(note, step(abs(d.x - 0.062), 0.013) * step(-0.27, d.y) * step(d.y, 0.0));
      note = max(note, smoothstep(0.03, 0.018, abs(d.y + 0.25 - (d.x - 0.06) * 0.7)) * step(0.05, d.x) * step(d.x, 0.17));
      is = max(is, note * smoothstep(0.0, 0.1, at) * smoothstep(1.0, 0.7, at));
    }
    tone = mix(vec3(0.25, 0.3, 0.5), vec3(0.5, 0.62, 1.0), uDark);
  } else if (kind == ${POP}) {
    float far = length(e), cell = fract(atan(e.y, e.x) / 6.2831853 * 11.0) - 0.5;
    float from = 0.62 + 0.42 * (1.0 - (1.0 - t) * (1.0 - t)), to = from + 0.26 * (1.0 - t) + 0.02;
    is = smoothstep(0.026, 0.014, abs(cell) * far * 0.571) * step(from, far) * step(far, to) * smoothstep(1.0, 0.6, t);
  } else if (kind == ${COIN}) {
    float side = cos(b.x), far = length(vec2(e.x / max(abs(side), 0.09), e.y));
    is = smoothstep(1.0, 0.94, far);
    tone = mix(vec3(0.96, 0.8, 0.42), vec3(0.6, 0.42, 0.16), max(smoothstep(0.86, 0.93, far), smoothstep(0.05, 0.02, abs(far - 0.66)) * 0.6));
    tone += 0.25 * smoothstep(0.35, 0.0, abs(e.x + e.y - 1.2 * sin(b.x))) * step(far, 0.86);
    return vec4(tone * mix(1.0, 0.72, uDark), is * much);
  } else if (kind == ${EYES}) {
    vec2 d = vec2(abs(e.x) - 1.0, e.y);
    float white = length(d / vec2(0.5, 0.56));
    float black = length((d - vec2(0.04 * sign(e.x), -0.06)) / vec2(0.27, 0.36));
    is = smoothstep(1.0, 0.86, white);
    tone = mix(vec3(0.98, 0.93, 0.62), vec3(0.12, 0.1, 0.1), max(smoothstep(1.0, 0.8, black), smoothstep(0.78, 0.9, white)));
    tone = mix(tone, vec3(1.0), smoothstep(0.13, 0.08, length(d - vec2(0.1, -0.2))));
    return vec4(tone, is * much);
  }
  return vec4(mix(tone, sqrt(tone), uDark), clamp(is, 0.0, 1.0) * much * mix(0.85, 0.8, uDark));
}

void main() {
  vec2 home = told(0).zw, q = vAt;
  int id = int(told(2).x + 0.5);
  float awake = told(3).w, light = told(4).z;
  vec4 wobble = told(5);
  vec2 way = vec2(cos(wobble.x), sin(wobble.x));
  q += vec2(-way.y, way.x) * wobble.y * sin(dot(q, way) * wobble.z - wobble.w);

  // How soft it is behind the glass, the same as in shaders.ts. What comes before words on its way is only a shadow of itself.
  vec2 words = texture(uCalm, vPage / uPage).rg;
  float calm = max(words.r, words.g), hush = 1.0 - calm;
  vec2 at = (vPage - uCanvas.xy) / uCanvas.zw;
  vec2 near = texture(uShape, vec2(at.x, 1.0 - at.y)).zw;
  float inside = clamp(1.0 - min(near.x, near.y), 0.0, 1.0) * uRise;
  float blur = inside * mix(0.6, 2.6, calm) + (1.0 - inside) * calm * 1.6;

  // Awake it has more colour.
  awake *= hush;
  float wake = 1.0 + awake * mix(0.8, 0.5, uDark);
  // It takes its own piece of paper along, not a strip of its neighbour.
  bool here = int(texelFetch(uPieces, ivec2(fract(home + q / uUnits) * vec2(textureSize(uPieces, 0))), 0).b * 255.0 + 0.5) == id;
  vec3 c = here ? uPaper + (textureLod(uSheet, home + q / uUnits, blur).rgb - uPaper) * wake : uPaper;
  vec3 cut = texture(uParts, home + q / uUnits).rgb;
  if (here) for (int i = 0; i < 3; i++) {
    float gone = smoothstep(0.0, 0.35, cut[i]) * told(7 + i * 3).w;
    if (gone <= 0.0) continue;
    vec4 fill = told(8 + i * 3);
    vec3 left = fill.x > 5e3 ? uPaper : uPaper + (textureLod(uSheet, home + fill.xy / uUnits, 3.5).rgb - uPaper) * wake;
    c = mix(c, fill.z > 0.5 ? mix(uPaper, left, cut.b) : left, gone);
  }
  vec4 more = extra(told(15), told(16), q);
  c = mix(c, more.rgb, more.a * (0.2 + 0.8 * hush));
  for (int i = 0; i < 3; i++) {
    vec4 f = told(7 + i * 3);
    if (f.w < 0.5 || f.z <= 0.0) continue;
    vec4 joint = told(6 + i * 3), kind = told(8 + i * 3);
    vec2 o = joint.xy + turned(q - joint.xy - joint.zw, -f.x) / f.y;
    float is = smoothstep(0.35, 0.9, texture(uParts, home + o / uUnits)[i]) * f.z;
    if (is <= 0.0 || int(texelFetch(uPieces, ivec2(fract(home + o / uUnits) * vec2(textureSize(uPieces, 0))), 0).b * 255.0 + 0.5) != id) continue;
    vec3 part = textureLod(uSheet, home + o / uUnits, blur).rgb;
    vec3 ink = abs(part - uPaper);
    if (kind.w < 0.5) is *= clamp(max(ink.r, max(ink.g, ink.b)) * 14.0, 0.0, 1.0);
    if (kind.z > 0.5 && kind.z < 1.5) is *= 1.0 - cut.b;
    c = mix(c, uPaper + (part - uPaper) * wake, is);
  }
  more = extra(told(17), told(18), q);
  c = mix(c, more.rgb, more.a * (0.2 + 0.8 * hush));

  vec3 ink = clamp(c, 0.0, 1.0) - uPaper;
  float is = clamp(max(abs(ink.r), max(abs(ink.g), abs(ink.b))) * 14.0, 0.0, 1.0);
  outInk = vec4(ink, max(light, awake * 0.72) * is) * uClear;
}
`;
