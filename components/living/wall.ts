/** The drawings on the wall behind everything: which one hangs there, when the next one comes, and how each of its pieces hangs. */
import { texture } from "./gl.ts";

export const DRAWINGS = ["watercolour", "cross-stitch", "constellations"] as const;
export type Drawing = (typeof DRAWINGS)[number];

/** Aldo, 30 December 2026: 15 seconds each. */
const STAND_MS = 15_000;
const FADE_MS = 2_600;

/** One drawing: the picture, and the map that tells for every point which piece it belongs to and where that piece's middle is. */
interface Sheet {
  picture: WebGLTexture;
  pieces: WebGLTexture;
  /** One repeat of it on the wall, and one point of the map, in pixels of the page. */
  width: number;
  point: number;
}

/** The visitor pays for every byte: the first drawing stays. */
const saving = () => !!(navigator as Navigator & { connection?: { saveData?: boolean } }).connection?.saveData;

const ease = (x: number) => x * x * (3 - 2 * x);

export class Wall {
  private readonly sheets = new Map<string, Sheet>();
  private here = 0;
  private next = -1;
  private standSince = 0;
  private fadeSince = 0;
  private asked = false;

  constructor(
    private readonly gl: WebGL2RenderingContext,
    private readonly now: () => number,
    private readonly dark: () => boolean,
    private readonly phone: () => boolean,
  ) {}

  /** The graphics card forgot everything. */
  lost() {
    this.sheets.clear();
  }

  /** This mode and this screen have their own file; the big ones are for computers only. */
  private fileOf(index: number) {
    const name = DRAWINGS[index];
    return `/art/wallpaper/${name}-${this.dark() ? "dark" : "light"}${this.phone() && name !== "cross-stitch" ? "-phone" : ""}.webp`;
  }

  private async load(index: number): Promise<Sheet | null> {
    const file = this.fileOf(index);
    const name = DRAWINGS[index];
    const phone = this.phone();
    const known = this.sheets.get(file);
    if (known) return known;
    const load = async (url: string) => {
      const picture = new Image();
      picture.src = url;
      await picture.decode();
      return picture;
    };
    try {
      const [drawing, map] = await Promise.all([load(file), load(`/art/pieces/${name}.png`)]);
      const { gl } = this;
      if (gl.isContextLost()) return null;
      const picture = texture(gl, gl.LINEAR_MIPMAP_LINEAR, gl.REPEAT);
      gl.pixelStorei(gl.UNPACK_COLORSPACE_CONVERSION_WEBGL, gl.NONE);
      gl.texImage2D(gl.TEXTURE_2D, 0, gl.RGB8, gl.RGB, gl.UNSIGNED_BYTE, drawing);
      gl.generateMipmap(gl.TEXTURE_2D);
      const pieces = texture(gl, gl.NEAREST, gl.REPEAT);
      gl.texImage2D(gl.TEXTURE_2D, 0, gl.RGB8, gl.RGB, gl.UNSIGNED_BYTE, map);
      const width = name === "cross-stitch" ? (phone ? 900 : 1200) : phone ? 800 : 1140;
      const sheet = { picture, pieces, width, point: width / map.naturalWidth };
      this.sheets.set(file, sheet);
      return sheet;
    } catch {
      return null;
    }
  }

  /** The drawing for this mode and screen, there before it is needed. False: it could not be had. */
  async ready() {
    this.next = -1;
    const there = !!(await this.load(this.here));
    this.standSince = this.now();
    return there;
  }

  /** For films and tests: this drawing, now. */
  async show(name: Drawing) {
    const index = DRAWINGS.indexOf(name);
    if (!(await this.load(index))) return;
    this.here = index;
    this.next = -1;
    this.standSince = this.now();
  }

  /** One is coming, or being fetched. */
  get changes() {
    return this.next >= 0 || this.asked;
  }

  /** When the next one is due. */
  get dueAt() {
    return this.standSince + STAND_MS;
  }

  /** The drawings take turns. Gives how far the next one has come, 0 to 1. */
  turn(now: number, still: boolean) {
    if (still || saving()) return 0;
    if (this.next < 0) {
      if (now - this.standSince > STAND_MS && !this.asked) {
        this.asked = true;
        const next = (this.here + 1) % DRAWINGS.length;
        void this.load(next).then((sheet) => {
          this.asked = false;
          this.standSince = this.now();
          if (!sheet) return;
          this.next = next;
          this.fadeSince = this.now();
        });
      }
      return 0;
    }
    const at = (now - this.fadeSince) / FADE_MS;
    if (at < 1) return ease(Math.max(0, at));
    this.here = this.next;
    this.next = -1;
    this.standSince = now;
    return 0;
  }

  /** Hands the shader its drawings, from this texture unit on (four of them). False: not there yet. */
  use(at: (name: string) => WebGLUniformLocation | null, unit: number, fade: number) {
    const { gl } = this;
    const here = this.sheets.get(this.fileOf(this.here));
    if (!here) {
      void this.load(this.here);
      return false;
    }
    const next = (this.next >= 0 && this.sheets.get(this.fileOf(this.next))) || here;
    ([["uDrawing", here.picture], ["uNext", next.picture], ["uPieces", here.pieces], ["uNextPieces", next.pieces]] as const).forEach(([name, one], i) => {
      gl.activeTexture(gl.TEXTURE0 + unit + i);
      gl.bindTexture(gl.TEXTURE_2D, one);
      gl.uniform1i(at(name), unit + i);
    });
    gl.activeTexture(gl.TEXTURE0);
    gl.uniform2f(at("uTile"), here.width, next.width);
    gl.uniform2f(at("uPiece"), here.point, next.point);
    gl.uniform1f(at("uFade"), fade);
    return true;
  }
}

/** Needs LIGHT_SOURCE, WAVING, uCalm, uPage, uPaper and uScroll before it. */
export const WALL = /* glsl */ `
uniform sampler2D uDrawing, uNext, uPieces, uNextPieces;
uniform vec2 uTile;              // the size of one repeat: this drawing, the next one
uniform vec2 uPiece;             // pixels of the page per point of the map of pieces
uniform float uFade;

// How one piece hangs: how far it is pushed aside, its tilt, its size, and how much light is on it.
struct Hang { vec2 aside; float tilt; float size; float lit; };

// middle: of this piece, on the page. id: another number for every piece of the drawing.
Hang hang(vec2 middle, float id) {
  Hang h;
  vec2 slope;
  waves(middle, h.aside, slope);
  h.lit = shineAt(middle - vec2(0.0, uScroll)).glow;
  h.tilt = 0.018 * sin(uTime * 0.55 + id) + 0.1 * h.lit * sin(id * 3.1 + uTime * 0.4) + slope.x * 0.42;
  h.size = 1.0 + 0.05 * h.lit + 0.25 * dot(slope, slope);
  return h;
}

// One drawing at a place p of the page: which piece is it, how does that one hang, and what is on it here.
// bend: how far the glass before it moves the picture; blur: how soft it is behind the glass.
vec4 drawingAt(sampler2D sheet, sampler2D pieces, vec2 p, float size, float point, vec2 bend, float blur) {
  vec2 tall = vec2(size, size * float(textureSize(sheet, 0).y) / float(textureSize(sheet, 0).x));
  vec3 piece = texelFetch(pieces, ivec2(mod(floor(p / point), vec2(textureSize(pieces, 0)))), 0).rgb;
  vec2 to = (piece.xy * 255.0 - 128.0) / 127.0 * 255.0;
  vec2 middle = p + to;
  Hang h = hang(middle, piece.z * 41.0);
  vec2 q = (bend - to + h.aside * 1.3) / h.size;
  float c = cos(h.tilt), n = sin(h.tilt);
  vec2 uv = (middle - h.aside * 2.2 + vec2(c * q.x + n * q.y, -n * q.x + c * q.y)) / tall;
  // A piece that hangs before a map or a graph is not there at all; half a piece would be a stain.
  float gone = smoothstep(0.04, 0.3, texture(uCalm, middle / uPage).g);
  return vec4(mix(textureLod(sheet, uv, blur).rgb, uPaper, gone), h.lit);
}

vec4 drawing(vec2 p, vec2 bend, float blur) {
  vec4 one = drawingAt(uDrawing, uPieces, p, uTile.x, uPiece.x, bend, blur);
  if (uFade > 0.0) one = mix(one, drawingAt(uNext, uNextPieces, p, uTile.y, uPiece.y, bend, blur), uFade);
  return one;
}
`;
