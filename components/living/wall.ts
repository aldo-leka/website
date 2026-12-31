/** The wallpaper behind everything: which one hangs there, when the next one comes, and how the shader finds each of its drawings. */
import { Drawings, type Found, type Scene } from "./drawings.ts";
import { texture } from "./gl.ts";
import { Stage, type Glass, type Set } from "./stage.ts";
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
  /** One repeat of it on the wall, in pixels of the page. */
  width: number;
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
  private stage: Stage | null = null;
  private table: WebGLTexture | null = null;
  /** What `hang` found out for this picture. */
  private hung: { here: Sheet; next: Sheet; first: Found; second: Found; fade: number; acts: boolean } | null = null;

  constructor(
    private readonly gl: WebGL2RenderingContext,
    private readonly now: () => number,
    private readonly dark: () => boolean,
    private readonly phone: () => boolean,
  ) {}

  /** The graphics card forgot everything. */
  lost() {
    this.sheets.clear();
    this.table = this.stage = this.hung = null;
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
      const sheet = { name, picture, pieces, parts, width };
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

  /** How everything hangs now; those that act are drawn, each in its own patch. False: the wallpaper is not there yet. */
  hang(fade: number, scene: Scene, glass: Glass) {
    const { gl, drawings } = this;
    const here = this.sheets.get(this.fileOf(this.here));
    this.hung = null;
    if (!here) {
      void this.load(this.here);
      return false;
    }
    this.stage ??= new Stage(gl);
    const next = (this.next >= 0 && this.sheets.get(this.fileOf(this.next))) || here;
    drawings.begin(scene, this.stage.ready);
    const first = drawings.add(here.name, here.width, scene);
    const second = fade > 0 && next !== here ? drawings.add(next.name, next.width, scene) : first;
    if (!this.table) {
      this.table = texture(gl, gl.NEAREST, gl.CLAMP_TO_EDGE);
      gl.texStorage2D(gl.TEXTURE_2D, 1, gl.RGBA32F, drawings.wide, drawings.high);
    }
    gl.bindTexture(gl.TEXTURE_2D, this.table);
    gl.texSubImage2D(gl.TEXTURE_2D, 0, 0, 0, drawings.wide, drawings.rows, gl.RGBA, gl.FLOAT, drawings.table);
    const acts = drawings.acting > 0;
    if (acts) {
      const set = (sheet: Sheet, { wall }: Found): Set => ({ picture: sheet.picture, pieces: sheet.pieces, parts: sheet.parts, units: [wall[0], wall[1]], unit: wall[0] / sheet.width });
      this.stage.play(drawings.acts, drawings.acting, [
        { set: set(here, first), from: first.acts[0], count: first.acts[1], clear: 1 - fade },
        ...(second === first ? [] : [{ set: set(next, second), from: second.acts[0], count: second.acts[1], clear: fade }]),
      ], glass);
    }
    this.hung = { here, next, first, second, fade, acts };
    return true;
  }

  /** Hands the shader what `hang` made, from this texture unit on (six of them). */
  use(at: (name: string) => WebGLUniformLocation | null, unit: number) {
    const { gl, hung } = this;
    if (!hung) return;
    const { here, next, first, second } = hung;
    ([["uDrawing", here.picture], ["uNext", next.picture], ["uPieces", here.pieces], ["uNextPieces", next.pieces], ["uHung", this.table], ["uActed", this.stage!.picture]] as const).forEach(([name, one], i) => {
      gl.activeTexture(gl.TEXTURE0 + unit + i);
      gl.bindTexture(gl.TEXTURE_2D, one);
      gl.uniform1i(at(name), unit + i);
    });
    gl.activeTexture(gl.TEXTURE0);
    gl.uniform2f(at("uTile"), here.width, next.width);
    gl.uniform4fv(at("uWall"), first.wall);
    gl.uniform4fv(at("uNextWall"), second.wall);
    gl.uniform4f(at("uFirst"), ...first.first, ...second.first);
    gl.uniform1f(at("uActs"), hung.acts ? 1 : 0);
    gl.uniform1f(at("uFade"), hung.fade);
  }
}

/** From a place to the middle of its drawing, in the map of pieces: 1 is so many units of the wallpaper (scripts/wall-pieces.py). */
const FAR = 256;

/** Needs LIGHT_SOURCE, uFrame, uCanvas, uPaper and uScroll before it. */
export const WALL = /* glsl */ `
uniform sampler2D uDrawing, uNext, uPieces, uNextPieces;
uniform highp sampler2D uHung;   // how every drawing hangs now (drawings.ts)
uniform sampler2D uActed;        // the few that are up to something (stage.ts)
uniform vec2 uTile;              // the size of one repeat: this wallpaper, the next one
uniform vec4 uWall, uNextWall;   // one repeat in units of the wallpaper; how many beside each other in the table, its first row there
uniform vec4 uFirst;             // the first repeat in the table: this wallpaper, the next one
uniform float uActs, uFade;

// The wallpaper at a place p of the page: which drawing is it, how does that one hang, and what is on it here.
// aside: how far a wave pushes this place; bend: how far the glass before it moves the picture; blur: how soft it is behind the glass.
vec4 wallAt(sampler2D sheet, sampler2D pieces, vec2 p, vec2 aside, float size, vec4 wall, vec2 first, vec2 bend, float blur) {
  float unit = wall.x / size;
  vec2 many = vec2(textureSize(pieces, 0)), at = p * unit, cell = floor(at / wall.xy * many);
  vec3 one = texelFetch(pieces, ivec2(mod(cell, many)), 0).rgb * 255.0;
  // The borders and the loose stars hang on nothing: they go with the wave.
  if (one.b < 0.5) return vec4(textureLod(sheet, (at + (bend - aside * 1.6) * unit) / wall.xy, blur).rgb, shineAt(p - vec2(0.0, uScroll)).glow);
  vec2 middle = (cell + 0.5) * wall.xy / many + (one.rg - 128.0) / 127.0 * ${FAR}.0;
  vec2 tile = floor(middle / wall.xy) - first;
  vec4 a = texelFetch(uHung, ivec2(int(one.b + 0.5), int(wall.w + tile.y * wall.z + tile.x + 0.5)), 0);
  if (a.w < 0.0) return vec4(uPaper, 0.0);
  vec2 q = (at + bend * unit - middle - a.xy) / (1.0 + 0.05 * a.w);
  float c = cos(a.z), s = sin(a.z);
  return vec4(textureLod(sheet, (middle + vec2(c * q.x + s * q.y, c * q.y - s * q.x)) / wall.xy, blur).rgb, a.w);
}

vec4 drawing(vec2 p, vec2 aside, vec2 bend, float blur) {
  vec4 one = wallAt(uDrawing, uPieces, p, aside, uTile.x, uWall, uFirst.xy, bend, blur);
  if (uFade > 0.0) one = mix(one, wallAt(uNext, uNextPieces, p, aside, uTile.y, uNextWall, uFirst.zw, bend, blur), uFade);
  if (uActs > 0.5) {
    vec2 at = (p + bend - uFrame.xy) / uCanvas;
    vec4 more = textureLod(uActed, vec2(at.x, 1.0 - at.y), 0.0);
    one = vec4(clamp(one.rgb + more.rgb, 0.0, 1.0), max(one.a, more.a));
  }
  return one;
}
`;
