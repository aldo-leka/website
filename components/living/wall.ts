/** The wallpaper behind everything: which one hangs there, when the next one comes, and how the shader finds each of its drawings. */
import { Drawings, PIECES, type Scene } from "./drawings.ts";
import { texture } from "./gl.ts";
import type { Wave } from "./wave.ts";

export const DRAWINGS = ["watercolour", "cross-stitch", "constellations"] as const;
export type Drawing = (typeof DRAWINGS)[number];

/** Aldo, 30 December 2026: 15 seconds each. */
const STAND_MS = 15_000;
const FADE_MS = 2_600;

/** One wallpaper: the picture, the map that tells for every point which drawing it belongs to, and the parts of them that move. */
interface Sheet {
  name: Drawing;
  picture: WebGLTexture;
  pieces: WebGLTexture;
  parts: WebGLTexture;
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
  private readonly drawings = new Drawings();
  private table: WebGLTexture | null = null;

  constructor(
    private readonly gl: WebGL2RenderingContext,
    private readonly now: () => number,
    private readonly dark: () => boolean,
    private readonly phone: () => boolean,
  ) {}

  /** The graphics card forgot everything. */
  lost() {
    this.sheets.clear();
    this.table = null;
  }

  /** A wave: every drawing it passes does its trick. */
  hit(wave: Wave) {
    this.drawings.hit(wave);
  }

  /** Is any drawing moving, or about to? */
  alive(now: number) {
    return this.drawings.alive(now);
  }

  /** Is one playing by itself? */
  playing(now: number) {
    return this.drawings.playing(now);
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
      const [drawing, map, cut] = await Promise.all([load(file), load(`/art/pieces/${name}.png`), load(`/art/pieces/${name}-parts.png`)]);
      const { gl } = this;
      if (gl.isContextLost()) return null;
      const picture = texture(gl, gl.LINEAR_MIPMAP_LINEAR, gl.REPEAT);
      gl.pixelStorei(gl.UNPACK_COLORSPACE_CONVERSION_WEBGL, gl.NONE);
      gl.texImage2D(gl.TEXTURE_2D, 0, gl.RGB8, gl.RGB, gl.UNSIGNED_BYTE, drawing);
      gl.generateMipmap(gl.TEXTURE_2D);
      const pieces = texture(gl, gl.NEAREST, gl.REPEAT);
      gl.texImage2D(gl.TEXTURE_2D, 0, gl.RGB8, gl.RGB, gl.UNSIGNED_BYTE, map);
      const parts = texture(gl, gl.LINEAR, gl.REPEAT);
      gl.texImage2D(gl.TEXTURE_2D, 0, gl.RGB8, gl.RGB, gl.UNSIGNED_BYTE, cut);
      const width = name === "cross-stitch" ? (phone ? 900 : 1200) : phone ? 800 : 1140;
      const sheet = { name, picture, pieces, parts, width, point: width / map.naturalWidth };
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

  /** Hands the shader its drawings and how each of them hangs now, from this texture unit on (seven of them). False: not there yet. */
  use(at: (name: string) => WebGLUniformLocation | null, unit: number, fade: number, scene: Scene) {
    const { gl, drawings } = this;
    const here = this.sheets.get(this.fileOf(this.here));
    if (!here) {
      void this.load(this.here);
      return false;
    }
    const next = (this.next >= 0 && this.sheets.get(this.fileOf(this.next))) || here;
    drawings.begin(scene);
    const first = drawings.add(here.name, here.width, scene);
    const second = fade > 0 && next !== here ? drawings.add(next.name, next.width, scene) : first;
    if (!this.table) {
      this.table = texture(gl, gl.NEAREST, gl.CLAMP_TO_EDGE);
      gl.texStorage2D(gl.TEXTURE_2D, 1, gl.RGBA32F, drawings.wide, drawings.high);
    }
    gl.bindTexture(gl.TEXTURE_2D, this.table);
    gl.texSubImage2D(gl.TEXTURE_2D, 0, 0, 0, drawings.wide, drawings.rows, gl.RGBA, gl.FLOAT, drawings.table);
    ([["uDrawing", here.picture], ["uNext", next.picture], ["uPieces", here.pieces], ["uNextPieces", next.pieces], ["uParts", here.parts], ["uNextParts", next.parts], ["uTable", this.table]] as const).forEach(([name, one], i) => {
      gl.activeTexture(gl.TEXTURE0 + unit + i);
      gl.bindTexture(gl.TEXTURE_2D, one);
      gl.uniform1i(at(name), unit + i);
    });
    gl.activeTexture(gl.TEXTURE0);
    gl.uniform2f(at("uTile"), here.width, next.width);
    gl.uniform2f(at("uPiece"), here.point, next.point);
    gl.uniform4fv(at("uWall"), first.wall);
    gl.uniform4fv(at("uNextWall"), second.wall);
    gl.uniform4f(at("uFirst"), ...first.first, ...second.first);
    gl.uniform1f(at("uBusy"), drawings.busy ? 1 : 0);
    gl.uniform1f(at("uFade"), fade);
    return true;
  }
}

/** Needs LIGHT_SOURCE, uCalm, uPage, uPaper, uDark and uScroll before it. */
export const WALL = /* glsl */ `
uniform sampler2D uDrawing, uNext, uPieces, uNextPieces, uParts, uNextParts;
uniform highp sampler2D uTable;  // how every drawing hangs now (drawings.ts)
uniform vec2 uTile;              // the size of one repeat: this wallpaper, the next one
uniform vec2 uPiece;             // pixels of the page per point of the map of pieces
uniform vec4 uWall, uNextWall;   // one repeat in units of the wallpaper; how many beside each other in the table, its first row there
uniform vec4 uFirst;             // the first repeat in the table: this wallpaper, the next one
uniform float uBusy;             // is any drawing doing something
uniform float uFade;
${PIECES}
// The wallpaper at a place p of the page: which drawing is it, how does that one hang, and what is on it here.
// aside: how far a wave pushes this place; bend: how far the glass before it moves the picture; blur: how soft it is behind the glass.
vec4 wallAt(sampler2D sheet, sampler2D pieces, sampler2D parts, vec2 p, vec2 aside, float size, float point, vec4 wall, vec2 first, vec2 bend, float blur) {
  ivec2 ids = ivec2(texelFetch(pieces, ivec2(mod(floor(p / point), vec2(textureSize(pieces, 0)))), 0).rg * 255.0 + 0.5);
  vec4 one;
  if (ids.x > 0) one = piece(sheet, pieces, parts, ids.x, p, bend, size, wall, first, blur, true);
  // The borders and the loose stars hang on nothing: they go with the wave.
  else one = vec4(textureLod(sheet, (p + bend - aside * 1.6) * wall.x / size / wall.xy, blur).rgb, shineAt(p - vec2(0.0, uScroll)).glow);
  // A neighbour that is up to something may come over here, with its own light.
  if (uBusy > 0.5 && ids.y > 0) {
    vec4 other = piece(sheet, pieces, parts, ids.y, p, bend, size, wall, first, blur, false);
    vec3 ink = other.rgb - uPaper;
    one.a = mix(one.a, max(one.a, other.a), clamp(max(abs(ink.r), max(abs(ink.g), abs(ink.b))) * 14.0, 0.0, 1.0));
    one.rgb = clamp(one.rgb + ink, 0.0, 1.0);
  }
  return one;
}

vec4 drawing(vec2 p, vec2 aside, vec2 bend, float blur) {
  vec4 one = wallAt(uDrawing, uPieces, uParts, p, aside, uTile.x, uPiece.x, uWall, uFirst.xy, bend, blur);
  if (uFade > 0.0) one = mix(one, wallAt(uNext, uNextPieces, uNextParts, p, aside, uTile.y, uPiece.y, uNextWall, uFirst.zw, bend, blur), uFade);
  return one;
}
`;
