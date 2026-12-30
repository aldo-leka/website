// The one WebGL context of the page. It paints a card's layer in its own hidden canvas and copies the result into the
// ordinary 2D canvas on the card: browsers, iPhones above all, allow only a handful of WebGL canvases at a time.
import { COLOURS, POSTLUDE, PRELUDE, type CardShader, type Look, type Rgb } from "./shader.ts";

const NOISE = 128;
const FLOATS = ["uTime", "uOpen", "uTap", "uAway", "uPlay", "uSpin", "uProgress", "uChange", "uView", "uSeed", "uDir"] as const;
const VERTEX = `#version 300 es
void main() { gl_Position = vec4(gl_VertexID == 1 ? 3.0 : -1.0, gl_VertexID == 2 ? 3.0 : -1.0, 0.0, 1.0); }`;

/** A cover that is ready to be drawn, with its five colours. */
export interface Cover {
  picture: ImageBitmap | HTMLImageElement | HTMLCanvasElement;
  colours: Float32Array;
}

/** Where a canvas lies on its card, in CSS pixels. */
export interface Frame {
  x: number;
  y: number;
  width: number;
  height: number;
  /** Device pixels per CSS pixel. */
  ratio: number;
}

interface Program {
  program: WebGLProgram;
  at: Record<string, WebGLUniformLocation | null>;
  checked: boolean;
}

function noiseSheet(): Float32Array {
  const sheet = new Float32Array(NOISE * NOISE * 4);
  let seed = 20261230;
  for (let i = 0; i < sheet.length; i++) {
    // mulberry32 (Tommy Ettinger, public domain): the same sheet for everybody.
    seed = (seed + 0x6d2b79f5) | 0;
    let t = Math.imul(seed ^ (seed >>> 15), 1 | seed);
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
    sheet[i] = ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  }
  return sheet;
}

/** The negative of the five colours; the lightest is the darkest then. */
function negativeOf(colours: Float32Array): Float32Array {
  const out = colours.map((c) => 1 - c);
  for (let i = 0; i < 3; i++) [out[i], out[12 + i]] = [out[12 + i], out[i]];
  return out;
}

export class Painter {
  readonly canvas: HTMLCanvasElement;
  private readonly gl: WebGL2RenderingContext;
  private programs = new Map<string, Program>();
  private maps = new Map<string, WebGLTexture>();
  private making = new Map<string, Generator<void, Float32Array>>();
  private covers = new Map<Cover, WebGLTexture>();
  private noise: WebGLTexture | null = null;
  private vertex: WebGLShader | null = null;
  private quick: { COMPLETION_STATUS_KHR: number } | null = null;
  lost = false;

  /** Null when this browser has no WebGL 2, or draws it without a graphics card (far too slow): the card stays the ordinary one. */
  static create(onLost: () => void, onBack: () => void): Painter | null {
    const canvas = document.createElement("canvas");
    const gl = canvas.getContext("webgl2", {
      alpha: true,
      antialias: false,
      depth: false,
      stencil: false,
      premultipliedAlpha: true,
      failIfMajorPerformanceCaveat: true,
    });
    if (!gl) return null;
    // Not every browser admits it: the name of its graphics card does.
    const names = gl.getExtension("WEBGL_debug_renderer_info");
    const card = String(gl.getParameter(names ? names.UNMASKED_RENDERER_WEBGL : gl.RENDERER));
    if (/swiftshader|llvmpipe|softpipe|software|basic render/i.test(card)) return null;
    return new Painter(canvas, gl, onLost, onBack);
  }

  private constructor(canvas: HTMLCanvasElement, gl: WebGL2RenderingContext, onLost: () => void, onBack: () => void) {
    this.canvas = canvas;
    this.gl = gl;
    canvas.addEventListener("webglcontextlost", (event) => {
      event.preventDefault(); // Asks the browser to give it back.
      this.lost = true;
      onLost();
    });
    canvas.addEventListener("webglcontextrestored", () => {
      this.programs.clear();
      this.maps.clear();
      this.covers.clear();
      this.lost = false;
      this.begin();
      onBack();
    });
    this.begin();
  }

  private begin() {
    const { gl } = this;
    this.quick = gl.getExtension("KHR_parallel_shader_compile");
    this.vertex = this.compile(gl.VERTEX_SHADER, VERTEX);
    this.noise = this.texture(gl.REPEAT);
    gl.texImage2D(gl.TEXTURE_2D, 0, gl.RGBA16F, NOISE, NOISE, 0, gl.RGBA, gl.FLOAT, noiseSheet());
    gl.disable(gl.BLEND);
    gl.pixelStorei(gl.UNPACK_COLORSPACE_CONVERSION_WEBGL, gl.NONE);
  }

  private compile(kind: number, source: string): WebGLShader | null {
    const shader = this.gl.createShader(kind);
    if (!shader) return null;
    this.gl.shaderSource(shader, source);
    this.gl.compileShader(shader);
    return shader;
  }

  private texture(wrap: number): WebGLTexture | null {
    const { gl } = this;
    const texture = gl.createTexture();
    gl.bindTexture(gl.TEXTURE_2D, texture);
    gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_WRAP_S, wrap);
    gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_WRAP_T, wrap);
    gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MIN_FILTER, gl.LINEAR);
    gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MAG_FILTER, gl.LINEAR);
    return texture;
  }

  /** True once this shader can be drawn without holding up the page. */
  ready(shader: CardShader): boolean {
    if (this.lost) return false;
    const { gl } = this;
    let known = this.programs.get(shader.id);
    if (!known) {
      const program = gl.createProgram();
      const fragment = this.compile(gl.FRAGMENT_SHADER, PRELUDE + shader.glsl + POSTLUDE);
      if (!program || !fragment || !this.vertex) return false;
      gl.attachShader(program, this.vertex);
      gl.attachShader(program, fragment);
      gl.linkProgram(program);
      known = { program, at: {}, checked: false };
      this.programs.set(shader.id, known);
      if (this.quick) return false;
    }
    if (known.checked) return known.at.uFrame !== undefined && this.mapped(shader);
    if (this.quick && !gl.getProgramParameter(known.program, this.quick.COMPLETION_STATUS_KHR)) return false;
    known.checked = true;
    if (!gl.getProgramParameter(known.program, gl.LINK_STATUS)) {
      if (!gl.isContextLost()) {
        const words = (gl.getAttachedShaders(known.program) ?? []).map((one) => gl.getShaderInfoLog(one)).join("");
        console.error(`Card shader "${shader.id}" does not work here: ${words}`);
      }
      return false;
    }
    for (const name of ["uFrame", "uLayer", "uCard", "uSleeve", "uDisc", "uLine", "uText", "uStamp", "uPal", "uCover", "uPrev", "uNoise", "uMap", "uPaper", "uInk", "uEdge", "uDark", "uLiving", "uNegative", ...FLOATS]) {
      known.at[name] = gl.getUniformLocation(known.program, name);
    }
    return this.mapped(shader);
  }

  /** Works on the shader's map for a few thousandths of a second, so that the page never stops for it. */
  private mapped({ id, map }: CardShader): boolean {
    if (!map || this.maps.has(id)) return true;
    const making = this.making.get(id) ?? map.make();
    this.making.set(id, making);
    const until = performance.now() + 10;
    let step = making.next();
    while (!step.done && performance.now() < until) step = making.next();
    if (!step.done) return false;
    this.making.delete(id);
    const { gl } = this;
    const texture = this.texture(gl.REPEAT);
    if (texture) this.maps.set(id, texture);
    gl.texImage2D(gl.TEXTURE_2D, 0, gl.RGBA16F, map.size, map.size, 0, gl.RGBA, gl.FLOAT, step.value);
    return true;
  }

  /** Forgets the covers that no card shows any more. */
  keep(covers: Set<Cover>) {
    for (const [cover, texture] of this.covers) {
      if (covers.has(cover)) continue;
      this.gl.deleteTexture(texture);
      this.covers.delete(cover);
    }
  }

  private bind(unit: number, texture: WebGLTexture | null, at: WebGLUniformLocation | null) {
    const { gl } = this;
    gl.activeTexture(gl.TEXTURE0 + unit);
    gl.bindTexture(gl.TEXTURE_2D, texture);
    gl.uniform1i(at, unit);
  }

  private cover(cover: Cover): WebGLTexture | null {
    const known = this.covers.get(cover);
    if (known) return known;
    const { gl } = this;
    gl.activeTexture(gl.TEXTURE0);
    const texture = this.texture(gl.CLAMP_TO_EDGE);
    if (!texture) return null;
    gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MIN_FILTER, gl.LINEAR_MIPMAP_LINEAR);
    gl.texImage2D(gl.TEXTURE_2D, 0, gl.RGBA8, gl.RGBA, gl.UNSIGNED_BYTE, cover.picture);
    gl.generateMipmap(gl.TEXTURE_2D);
    this.covers.set(cover, texture);
    return texture;
  }

  /** Paints one layer (0 behind the words, 1 the cover) and puts it on the card's canvas. */
  paint(to: CanvasRenderingContext2D, layer: 0 | 1, shader: CardShader, frame: Frame, look: Look, now: Cover, before: Cover) {
    const { gl, canvas } = this;
    const known = this.programs.get(shader.id);
    if (this.lost || !known?.at.uFrame) return;
    const width = Math.round(frame.width * frame.ratio);
    const height = Math.round(frame.height * frame.ratio);
    if (canvas.width < width || canvas.height < height) {
      canvas.width = Math.max(canvas.width, width);
      canvas.height = Math.max(canvas.height, height);
    }
    const { at } = known;
    const coverNow = this.cover(now);
    const coverBefore = this.cover(before);
    gl.useProgram(known.program);
    gl.viewport(0, 0, width, height);
    this.bind(0, coverNow, at.uCover);
    this.bind(1, coverBefore, at.uPrev);
    this.bind(2, this.noise, at.uNoise);
    this.bind(3, this.maps.get(shader.id) ?? this.noise, at.uMap);
    gl.uniform4f(at.uFrame, frame.x, frame.y, height, frame.ratio);
    gl.uniform1i(at.uLayer, layer);
    gl.uniform2f(at.uCard, ...look.card);
    gl.uniform4f(at.uSleeve, ...look.sleeve);
    gl.uniform3f(at.uDisc, ...look.disc);
    gl.uniform4f(at.uLine, ...look.line);
    gl.uniform4f(at.uText, ...look.text);
    gl.uniform4f(at.uStamp, ...look.stamp);
    const dark = 0.3 * look.paper[0] + 0.59 * look.paper[1] + 0.11 * look.paper[2] < 0.5;
    const negative = dark && shader.negativeInDark === true;
    const turned = (colour: Rgb): Rgb => (negative ? [1 - colour[0], 1 - colour[1], 1 - colour[2]] : colour);
    gl.uniform3f(at.uPaper, ...turned(look.paper));
    gl.uniform3f(at.uInk, ...turned(look.ink));
    gl.uniform3f(at.uEdge, ...turned(look.edge));
    gl.uniform1f(at.uDark, Number(dark));
    gl.uniform1f(at.uLiving, document.documentElement.dataset.living === undefined ? 0 : 1);
    gl.uniform1f(at.uNegative, Number(negative));
    gl.uniform3fv(at.uPal, negative ? negativeOf(look.colours) : look.colours, 0, COLOURS * 3);
    for (const name of FLOATS) gl.uniform1f(at[name], look[(name[1].toLowerCase() + name.slice(2)) as keyof Look] as number);
    gl.drawArrays(gl.TRIANGLES, 0, 3);

    if (to.canvas.width !== width || to.canvas.height !== height) {
      to.canvas.width = width;
      to.canvas.height = height;
    } else {
      to.clearRect(0, 0, width, height);
    }
    to.drawImage(canvas, 0, canvas.height - height, width, height, 0, 0, width, height);
  }
}
