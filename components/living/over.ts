/** The light on the photos and icons, on a thin canvas over the page. Without it the page is whole, only its photos stay dry. */
import { Program, texture } from "./gl.ts";
import { PLATE, PLATE_CORNERS } from "./shaders.ts";
import { calmWater } from "./water.ts";

/** Something on the page: its middle, its size, its tilt. */
export type Place = { x: number; y: number; w: number; h: number; turn: number };
/** cut: what is seen of it, in its own card. rider: the element that a wave pushes along, with the photo on it. */
export type Photo = Place & { picture: HTMLImageElement | null; corner: number; edge: number; cut: Place; rider: HTMLElement | null };

export interface Shown {
  origin: number;
  width: number;
  height: number;
  ratio: number;
  scroll: number;
  still: boolean;
  time: number;
  beat: number;
  dark: boolean;
  light: number[];
  size: number;
  waves: number[];
  /** Every photo, and how far a wave pushes it. */
  photos: { one: Photo; x: number; y: number }[];
}

export class Over {
  private readonly program: Program;
  private readonly noise: WebGLTexture;
  private checked = false;
  private broken = false;

  private constructor(private readonly canvas: HTMLCanvasElement, private readonly gl: WebGL2RenderingContext) {
    this.program = new Program(gl, PLATE_CORNERS, PLATE);
    gl.bindVertexArray(gl.createVertexArray());
    this.noise = texture(gl, gl.LINEAR, gl.REPEAT);
    calmWater(gl);
  }

  static create(canvas: HTMLCanvasElement) {
    const gl = canvas.getContext("webgl2", { alpha: true, premultipliedAlpha: true, antialias: false, depth: false, stencil: false });
    return gl && new Over(canvas, gl);
  }

  paint(shown: Shown) {
    const { canvas, gl, program } = this;
    if (this.broken || gl.isContextLost() || !program.ready) return;
    if (!this.checked) {
      this.checked = true;
      try {
        program.check();
      } catch (reason) {
        this.broken = true;
        console.warn("The photos stay dry:", reason);
        return;
      }
    }
    const width = Math.round(shown.width * shown.ratio);
    const height = Math.round(shown.height * shown.ratio);
    if (canvas.width !== width || canvas.height !== height) {
      canvas.width = width;
      canvas.height = height;
      canvas.style.width = `${shown.width}px`;
      canvas.style.height = `${shown.height}px`;
    }
    const { at } = program;
    gl.viewport(0, 0, width, height);
    gl.clearColor(0, 0, 0, 0);
    gl.clear(gl.COLOR_BUFFER_BIT);
    if (!shown.photos.length) return;
    program.use();
    gl.enable(gl.BLEND);
    gl.blendFunc(gl.ONE, gl.ONE_MINUS_SRC_ALPHA);
    gl.bindTexture(gl.TEXTURE_2D, this.noise);
    gl.uniform4f(at("uFrame"), 0, shown.origin, shown.width, shown.height);
    gl.uniform4fv(at("uLight"), shown.light);
    gl.uniform1f(at("uSize"), shown.size);
    gl.uniform1f(at("uTime"), shown.time);
    gl.uniform1f(at("uScroll"), shown.scroll);
    gl.uniform1f(at("uStill"), shown.still ? 1 : 0);
    gl.uniform1f(at("uBeat"), shown.beat);
    gl.uniform1f(at("uDark"), shown.dark ? 1 : 0);
    gl.uniform1f(at("uSharp"), shown.ratio);
    gl.uniform1i(at("uWaves"), shown.waves.length / 4);
    if (shown.waves.length) gl.uniform4fv(at("uWave"), shown.waves);
    for (const { one, x, y } of shown.photos) {
      gl.uniform4f(at("uPlace"), one.x + x, one.y + y, one.w / 2, one.h / 2);
      gl.uniform4f(at("uForm"), one.corner, Math.cos(one.turn), Math.sin(one.turn), one.edge);
      gl.uniform4f(at("uCut"), one.cut.x + x, one.cut.y + y, one.cut.w / 2, one.cut.h / 2);
      gl.uniform2f(at("uCutTurn"), Math.cos(one.cut.turn), Math.sin(one.cut.turn));
      gl.drawArrays(gl.TRIANGLE_STRIP, 0, 4);
    }
  }
}
