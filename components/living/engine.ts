// The whole site as one body of glass: one surface, one light, one clock (docs/living.md).
import { CORNERS, LIGHT, MOST, PLATE, PLATE_CORNERS, SHAPE, WAVES } from "./shaders.ts";

const DRAWINGS = ["watercolour", "cross-stitch", "constellations"] as const;
/** Everything that is a swelling of the wall, and everything that is a bead. */
const PLATES = ":has(> .film):not(.button), .cork-sticky, .policy-intro";
const BEADS = ".cork-mini-chip, .visit-counter, .button, .stats-periods";
const DARK_BEADS = ".button";
/** These are pushed along by a wave, in one piece. */
const RIDERS = ".cork-hero-copy, .site-header nav, .visit-counter, .button, :has(> .film):not(.reading-page)";

/** Photos and icons: HTML, with the light over them. What is seen of them ends at the second one. */
const PHOTOS = ".cork-art-icon img, .cork-card-art .phone, .cork-card-art .tile-illustration, .cork-corner-icon, .product-visual .phone, .product-visual > img";
const PHOTO_ROOM = ".cork-card-art, .product-visual";

/** To be read as a picture or a number: no drawings behind these, only clear glass, and the light. */
const CLEAR = ".downloads-map, .downloads-bars, .stats-chart, .stats-chart-empty, .stats-ranking, .stats-tile > strong, .chart-readout, main table";

const MOST_PIXELS_PHONE = 2_000_000;
const MOST_PIXELS = 4_200_000;
const REST_MS = 1000 / 30;
const STAND_MS = 15_000;
const FADE_MS = 2_600;
const WAVE_SPEED = 0.62;
const WAVE_MS = 2_600;

type Place = { x: number; y: number; w: number; h: number; turn: number };
type Body = Place & { corner: number; edge: number; level: number; steep: number; stuff: [number, number, number, number] };
type Photo = Place & { picture: HTMLImageElement | null; corner: number; edge: number; cut: Place; rider: HTMLElement | null };
type Wave = { x: number; y: number; since: number; strong: number };
type Sheet = { texture: WebGLTexture; pieces: WebGLTexture; width: number; point: number };

const clamp = (x: number, low = 0, high = 1) => Math.min(high, Math.max(low, x));
const ease = (x: number) => x * x * (3 - 2 * x);

export class LivingBody {
  /** For measuring. */
  readonly measured = { frames: 0, shapes: 0, paint: 0, between: 0, pixels: 0, bodies: 0 };
  /** For filming and tests: a clock that is stepped by hand. */
  hand: number | null = null;
  /** For filming and tests: the light hangs here. */
  pin: { x: number; y: number; turn: number } | null = null;

  private readonly canvas: HTMLCanvasElement;
  private readonly overCanvas: HTMLCanvasElement;
  private readonly gl: WebGL2RenderingContext;
  private readonly fail: () => void;
  private readonly calmQuery = matchMedia("(prefers-reduced-motion: reduce)");
  private readonly darkQuery = matchMedia("(prefers-color-scheme: dark)");
  private shape!: WebGLProgram;
  private light!: WebGLProgram;
  private places = new Map<WebGLProgram, Map<string, WebGLUniformLocation | null>>();
  private frameBuffer: WebGLFramebuffer | null = null;
  private targets: WebGLTexture[] = [];
  private noise!: WebGLTexture;
  private calm!: WebGLTexture;
  private sheets = new Map<string, Sheet>();
  private here = 0;
  private next = -1;
  private fadeSince = 0;
  private standSince = 0;
  private bodies: Body[] = [];
  private photos: Photo[] = [];
  private title: (Place & { element: HTMLElement })[] = [];
  private over: Over | null = null;
  private riders: { element: HTMLElement; x: number; y: number; pushX: number; pushY: number; moved: boolean }[] = [];
  private waves: Wave[] = [];
  private page = { w: 1, h: 1 };
  private view = { w: 1, h: 1 };
  private origin = 0;
  private scrolled = { y: 0, at: 0, speed: 0 };
  private height = 0;
  private ratio = 1;
  private quality = 1;
  private dirty = true;
  private measure = true;
  private seen = "";
  private measureUntil = 0;
  private raf = 0;
  private last = 0;
  private started = 0;
  private busyUntil = 0;
  private heavy = 0;
  private lamp = { x: 0, y: 0, turn: 0.95, ready: false };
  private pointer: { x: number; y: number; at: number; strong: number } | null = null;
  private lean = 0;
  private beat = 0;
  private plays = false;
  private gone = false;
  private cleanups: (() => void)[] = [];

  constructor(canvas: HTMLCanvasElement, over: HTMLCanvasElement, fail: () => void) {
    this.canvas = canvas;
    this.overCanvas = over;
    this.fail = fail;
    const gl = canvas.getContext("webgl2", { alpha: false, antialias: false, depth: false, stencil: false, powerPreference: "high-performance" });
    if (!gl) throw new Error("no WebGL2");
    this.gl = gl;
    this.set();
    this.over = Over.create(over);
    this.listen();
    void this.start();
  }

  private set() {
    const { gl } = this;
    if (!gl.getExtension("EXT_color_buffer_float") && !gl.getExtension("EXT_color_buffer_half_float")) throw new Error("no fine colours");
    this.places.clear();
    this.shape = this.program(SHAPE);
    this.light = this.program(LIGHT);
    gl.bindVertexArray(gl.createVertexArray());
    this.frameBuffer = gl.createFramebuffer();
    this.targets = [];
    this.noise = this.texture(gl.LINEAR, gl.REPEAT);
    gl.texImage2D(gl.TEXTURE_2D, 0, gl.RGBA8, 256, 256, 0, gl.RGBA, gl.UNSIGNED_BYTE, calmWater(256));
    this.calm = this.texture(gl.LINEAR, gl.CLAMP_TO_EDGE);
    gl.texImage2D(gl.TEXTURE_2D, 0, gl.RG8, 1, 1, 0, gl.RG, gl.UNSIGNED_BYTE, new Uint8Array([0, 0]));
  }

  private program(fragment: string) {
    const { gl } = this;
    const program = gl.createProgram()!;
    for (const [kind, text] of [[gl.VERTEX_SHADER, CORNERS], [gl.FRAGMENT_SHADER, fragment]] as const) {
      const shader = gl.createShader(kind)!;
      gl.shaderSource(shader, text);
      gl.compileShader(shader);
      if (!gl.getShaderParameter(shader, gl.COMPILE_STATUS) && !gl.isContextLost()) throw new Error(gl.getShaderInfoLog(shader) ?? "shader");
      gl.attachShader(program, shader);
    }
    gl.linkProgram(program);
    if (!gl.getProgramParameter(program, gl.LINK_STATUS) && !gl.isContextLost()) throw new Error(gl.getProgramInfoLog(program) ?? "program");
    this.places.set(program, new Map());
    return program;
  }

  private at(program: WebGLProgram, name: string) {
    const known = this.places.get(program)!;
    if (!known.has(name)) known.set(name, this.gl.getUniformLocation(program, name));
    return known.get(name)!;
  }

  private texture(filter: number, wrap: number) {
    const { gl } = this;
    const texture = gl.createTexture()!;
    gl.bindTexture(gl.TEXTURE_2D, texture);
    gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MIN_FILTER, filter);
    gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MAG_FILTER, filter === gl.NEAREST ? gl.NEAREST : gl.LINEAR);
    gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_WRAP_S, wrap);
    gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_WRAP_T, wrap);
    return texture;
  }

  /** The drawing of this mode and this screen; the big ones are for computers only. */
  private async sheet(index: number): Promise<Sheet | null> {
    const name = DRAWINGS[index];
    const phone = this.view.w <= 640;
    const mode = this.darkQuery.matches ? "dark" : "light";
    const file = `/art/wallpaper/${name}-${mode}${phone && name !== "cross-stitch" ? "-phone" : ""}.webp`;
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
      if (this.gone) return null;
      const { gl } = this;
      const texture = this.texture(gl.LINEAR_MIPMAP_LINEAR, gl.REPEAT);
      gl.pixelStorei(gl.UNPACK_COLORSPACE_CONVERSION_WEBGL, gl.NONE);
      gl.texImage2D(gl.TEXTURE_2D, 0, gl.RGB8, gl.RGB, gl.UNSIGNED_BYTE, drawing);
      gl.generateMipmap(gl.TEXTURE_2D);
      const pieces = this.texture(gl.NEAREST, gl.REPEAT);
      gl.texImage2D(gl.TEXTURE_2D, 0, gl.RGB8, gl.RGB, gl.UNSIGNED_BYTE, map);
      const width = name === "cross-stitch" ? (phone ? 900 : 1200) : phone ? 800 : 1140;
      const sheet = { texture, pieces, width, point: width / map.naturalWidth };
      this.sheets.set(file, sheet);
      return sheet;
    } catch {
      return null;
    }
  }

  private now() {
    return this.hand ?? performance.now();
  }

  private async start() {
    this.look();
    const first = await this.sheet(this.here);
    if (this.gone) return;
    if (!first) return this.fail();
    this.started = this.standSince = this.now();
    this.wake();
  }

  private listen() {
    const on = (target: EventTarget, name: string, run: (event: never) => void, options?: AddEventListenerOptions) => {
      target.addEventListener(name, run as EventListener, options);
      this.cleanups.push(() => target.removeEventListener(name, run as EventListener, options));
    };
    const quiet = { passive: true } as const;
    const busy = (ms: number) => {
      this.busyUntil = Math.max(this.busyUntil, performance.now() + ms);
      this.wake();
    };
    on(window, "scroll", () => busy(500), quiet);
    on(window, "resize", () => this.changed(400));
    on(this.darkQuery, "change", () => { void this.turnOver(); });
    on(this.calmQuery, "change", () => this.changed(50));
    on(document, "visibilitychange", () => { this.last = 0; this.wake(); });
    on(window, "pointermove", (event: PointerEvent) => {
      this.pointer = { x: event.clientX, y: event.clientY, at: performance.now(), strong: event.pointerType === "mouse" ? 1 : 0.8 };
      busy(900);
    }, quiet);
    on(window, "touchmove", (event: TouchEvent) => {
      const finger = event.touches[0];
      if (finger) this.pointer = { x: finger.clientX, y: finger.clientY, at: performance.now(), strong: 0.7 };
      busy(900);
    }, quiet);
    on(document.documentElement, "pointerleave", () => { this.pointer = null; });
    // A tap, not a click: Safari on a phone keeps quiet about clicks on things that are not links.
    let down: { x: number; y: number; at: number } | null = null;
    on(window, "pointerdown", (event: PointerEvent) => { down = { x: event.clientX, y: event.clientY, at: performance.now() }; }, quiet);
    on(window, "pointercancel", () => { down = null; }, quiet);
    on(window, "pointerup", (event: PointerEvent) => {
      if (down && Math.hypot(event.clientX - down.x, event.clientY - down.y) < 12 && performance.now() - down.at < 600) this.touch(event.clientX, event.clientY + window.scrollY);
      down = null;
    }, quiet);
    on(this.canvas, "webglcontextlost", (event: Event) => { event.preventDefault(); cancelAnimationFrame(this.raf); this.raf = 0; });
    on(this.canvas, "webglcontextrestored", () => {
      this.sheets.clear();
      this.seen = "";
      this.set();
      this.height = 0;
      this.changed(50);
      void this.start();
    });
    const sizes = new ResizeObserver(() => this.changed(120));
    sizes.observe(document.body);
    const card = new MutationObserver(() => this.changed(1100));
    const main = document.querySelector("main");
    if (main) card.observe(main, { subtree: true, childList: true, attributes: true, attributeFilter: ["class", "open", "data-plays"] });
    this.cleanups.push(() => sizes.disconnect(), () => card.disconnect());
    void document.fonts?.ready.then(() => this.changed(50));
  }

  /** Something on the page moved: look again, for as long as it may still be moving. */
  changed(ms: number) {
    this.measure = true;
    this.measureUntil = Math.max(this.measureUntil, performance.now() + ms);
    this.wake();
  }

  /** Another page: the body takes its new form. */
  turnPage() {
    this.started = this.now();
    this.changed(700);
  }

  touch(x: number, y: number, strong = 1) {
    if (this.calmQuery.matches) return;
    this.waves = [...this.waves.slice(1 - WAVES), { x, y, since: this.now(), strong }];
    this.busyUntil = performance.now() + WAVE_MS;
    this.wake();
  }

  private async turnOver() {
    // Light or dark changed: this mode's drawing first, then the switch.
    this.next = -1;
    this.standSince = this.now();
    await this.sheet(this.here);
    this.changed(200);
  }

  wake() {
    if (!this.raf && !this.gone && this.hand === null) this.raf = requestAnimationFrame(this.frame);
  }

  private frame = (now: number) => {
    this.raf = 0;
    if (this.gone || !this.started || this.hand !== null) return;
    const still = this.calmQuery.matches;
    const gap = this.last ? now - this.last : REST_MS;
    const busy = now < this.busyUntil || now < this.measureUntil;
    // Nobody has touched it for a while: the light moves so slowly then that twenty pictures a second are the same.
    const rest = now - this.busyUntil > 12_000 ? 50 : REST_MS;
    if (!busy && !still && gap < rest - 3) {
      this.raf = requestAnimationFrame(this.frame);
      return;
    }
    this.last = now;
    this.weigh(gap, busy);
    this.paint(now, Math.min(gap, 100));
    this.measured.between = gap;
    if (!still || busy) this.raf = requestAnimationFrame(this.frame);
    else this.last = 0;
  };

  /** Too slow: fewer pixels. */
  private weigh(gap: number, busy: boolean) {
    if (document.hidden) return;
    this.heavy = gap > (busy ? 46 : 75) ? this.heavy + 1 : Math.max(0, this.heavy - 0.5);
    if (this.heavy < 24) return;
    this.heavy = 0;
    if (this.quality <= 0.3) return this.fail();
    this.quality *= 0.7;
    this.height = 0;
  }

  /** Reads the page: where everything lies, without the push of a wave. */
  private look() {
    this.view = { w: document.documentElement.clientWidth, h: window.innerHeight };
    this.page = { w: this.view.w, h: document.body.offsetHeight };
    const riding = new Map(this.riders.filter((one) => one.moved).map((one) => [one.element, one]));
    for (const one of riding.values()) one.element.style.translate = "";
    const top = window.scrollY;
    const left = window.scrollX;
    const placeOf = (element: HTMLElement): Place => {
      const box = element.getBoundingClientRect();
      let turn = 0;
      for (let at: HTMLElement | null = element; at && at !== document.body; at = at.parentElement) {
        const { transform } = getComputedStyle(at);
        if (transform === "none") continue;
        const [a, b] = transform.slice(7).split(",").map(Number);
        turn += Math.atan2(b, a);
      }
      return { x: box.left + left + box.width / 2, y: box.top + top + box.height / 2, w: element.offsetWidth, h: element.offsetHeight, turn };
    };
    const dark = this.darkQuery.matches;
    this.bodies = [];
    for (const element of document.querySelectorAll<HTMLElement>(`${PLATES}, ${BEADS}`)) {
      const place = placeOf(element);
      if (!place.w || !place.h) continue;
      const bead = element.matches(BEADS);
      const least = Math.min(place.w, place.h) / 2;
      const corner = Math.min(parseFloat(getComputedStyle(element).borderTopLeftRadius) || 0, least);
      const strong = element.matches(DARK_BEADS);
      this.bodies.push({
        ...place,
        corner,
        edge: bead ? Math.min(least, 22) : Math.min(least, this.view.w <= 640 ? 24 : 30),
        level: element.parentElement?.closest(PLATES) ? 1 : 0,
        steep: bead ? 0.95 : 1,
        stuff: strong ? (dark ? [0.93, 0.91, 0.88, 1] : [0.1, 0.1, 0.13, 1]) : [0, 0, 0, 0],
      });
    }
    // The music begins: the wave starts at its card.
    const music = document.querySelector<HTMLElement>(".listening-card[data-plays]");
    if (music && !this.plays && !this.calmQuery.matches) {
      const { x, y } = placeOf(music);
      this.touch(x, y, 1.25);
    }
    this.plays = !!music;
    this.riders = [...document.querySelectorAll<HTMLElement>(RIDERS)]
      .filter((element) => !element.parentElement?.closest(RIDERS))
      .map((element) => {
        const { x, y } = placeOf(element);
        return { element, x, y, pushX: 0, pushY: 0, moved: false };
      });
    this.photos = [...document.querySelectorAll<HTMLElement>(PHOTOS)].map((element) => {
      const place = placeOf(element);
      const room = element.closest<HTMLElement>(PHOTO_ROOM);
      const corner = Math.min(parseFloat(getComputedStyle(element).borderTopLeftRadius) * (getComputedStyle(element).borderTopLeftRadius.endsWith("%") ? place.w / 100 : 1) || 0, place.w / 2, place.h / 2);
      return { ...place, picture: element instanceof HTMLImageElement ? element : element.querySelector("img"), corner, edge: Math.min(18, place.w / 5), cut: room ? placeOf(room) : { ...place, w: place.w * 2, h: place.h * 2 }, rider: element.closest<HTMLElement>(RIDERS) };
    }).filter((one) => one.w && one.h);
    // Safari paints the underlined words by themselves, so they get their own light, at the same place.
    this.title = [...document.querySelectorAll<HTMLElement>("main h1, main h1 .underlined")].map((element) => ({ element, ...placeOf(element) }));
    this.measured.bodies = this.bodies.length;
    const now = JSON.stringify([this.page, this.bodies, this.photos.length]);
    if (now === this.seen) return;
    this.seen = now;
    this.words(left, top);
    this.dirty = true;
  }

  /**
   * Where there are words the glass is calm (red), and where there is a map, a graph or a number no drawing shows through it
   * (green). One small picture of the whole page.
   */
  private words(left: number, top: number) {
    const wide = Math.max(1, Math.ceil(this.page.w / 6));
    const high = Math.max(1, Math.min(4096, Math.ceil(this.page.h / 6)));
    const across = wide / this.page.w;
    const down = high / this.page.h;
    const sheet = (width: number, height: number) => {
      const canvas = document.createElement("canvas");
      canvas.width = Math.max(1, Math.round(width));
      canvas.height = Math.max(1, Math.round(height));
      const pen = canvas.getContext("2d")!;
      pen.imageSmoothingQuality = "high";
      return { canvas, pen };
    };
    const words = sheet(wide, high);
    const clear = sheet(wide, high);
    const mark = (pen: CanvasRenderingContext2D, box: DOMRect, x: number, y: number) =>
      pen.fillRect((box.left + left - x) * across, (box.top + top - y) * down, (box.width + 2 * x) * across, (box.height + 2 * y) * down);
    const range = document.createRange();
    words.pen.fillStyle = "#f00";
    const texts = document.createTreeWalker(document.body, NodeFilter.SHOW_TEXT);
    for (let text = texts.nextNode(); text; text = texts.nextNode()) {
      if (!text.textContent?.trim() || text.parentElement?.closest("script, style, noscript, option, .phone, .sr-only, .skip-link")) continue;
      // Handwriting stands over a bright edge of the glass: calm, but no wider than needed.
      const more = text.parentElement?.closest(".handwritten") ? 9 : 16;
      range.selectNodeContents(text);
      for (const box of range.getClientRects()) if (box.width > 2 && box.height > 2) mark(words.pen, box, more, more * 0.6);
    }
    clear.pen.fillStyle = "#0f0";
    for (const element of document.querySelectorAll(CLEAR)) mark(clear.pen, element.getBoundingClientRect(), 22, 18);
    // Soft edges: smaller and larger again, because Safari's canvas has no blur. The drawings melt away over a wider strip.
    const both = sheet(wide, high);
    both.pen.fillStyle = "#000";
    both.pen.fillRect(0, 0, wide, high);
    both.pen.globalCompositeOperation = "lighter";
    for (const [one, soft] of [[words, 3], [clear, 5]] as const) {
      const small = sheet(wide / soft, high / soft);
      small.pen.drawImage(one.canvas, 0, 0, small.canvas.width, small.canvas.height);
      both.pen.drawImage(small.canvas, 0, 0, wide, high);
    }
    const { gl } = this;
    gl.bindTexture(gl.TEXTURE_2D, this.calm);
    gl.texImage2D(gl.TEXTURE_2D, 0, gl.RG8, gl.RG, gl.UNSIGNED_BYTE, both.canvas);
  }

  /** The canvas lies in the page and goes with it. It is moved along in steps, and only then the surface is worked out again. */
  private place(scroll: number) {
    const { view, page, canvas } = this;
    const room = Math.round(Math.min(view.h * (view.w <= 640 ? 0.4 : 0.28), 340));
    const height = Math.min(page.h, view.h + 2 * room);
    const screen = Math.min(window.devicePixelRatio || 1, 2.5);
    const ratio = Math.min(screen, Math.sqrt((page.w <= 640 ? MOST_PIXELS_PHONE : MOST_PIXELS) / (page.w * height))) * Math.sqrt(this.quality);
    if (Math.abs(height - this.height) > 1 || Math.abs(ratio - this.ratio) > 0.01 || canvas.width !== Math.round(page.w * ratio)) {
      this.height = height;
      this.ratio = ratio;
      canvas.width = Math.round(page.w * ratio);
      canvas.height = Math.round(height * ratio);
      canvas.style.width = `${page.w}px`;
      canvas.style.height = `${height}px`;
      this.measured.pixels = canvas.width * canvas.height;
      this.fields();
      this.origin = -1e6;
    }
    // A fast scroll: the canvas runs ahead of it, or the page would be bare for a moment on that side.
    const now = performance.now();
    const speed = clamp((scroll - this.scrolled.y) / Math.max(4, now - this.scrolled.at), -12, 12);
    this.scrolled = { y: scroll, at: now, speed: speed || this.scrolled.speed * 0.7 };
    const ahead = clamp(this.scrolled.speed * 150, -room * 0.9, room * 0.9);
    const above = scroll - this.origin;
    const below = this.origin + this.height - scroll - view.h;
    const wanted = clamp(scroll - (this.height - view.h) / 2 + ahead, 0, page.h - this.height);
    const short = above < room * 0.4 + Math.max(0, -ahead) * 0.7 || below < room * 0.4 + Math.max(0, ahead) * 0.7;
    if (short && Math.abs(wanted - this.origin) > 1) {
      this.origin = Math.round(wanted);
      canvas.style.transform = this.overCanvas.style.transform = `translate3d(0, ${this.origin}px, 0)`;
      this.dirty = true;
    }
  }

  private fields() {
    const { gl } = this;
    this.targets.forEach((texture) => gl.deleteTexture(texture));
    const { width, height } = this.canvas;
    this.targets = [this.texture(gl.LINEAR, gl.CLAMP_TO_EDGE), this.texture(gl.LINEAR, gl.CLAMP_TO_EDGE)];
    gl.bindTexture(gl.TEXTURE_2D, this.targets[0]);
    gl.texStorage2D(gl.TEXTURE_2D, 1, gl.RGBA16F, width, height);
    gl.bindTexture(gl.TEXTURE_2D, this.targets[1]);
    gl.texStorage2D(gl.TEXTURE_2D, 1, gl.RGBA8, width, height);
    gl.bindFramebuffer(gl.FRAMEBUFFER, this.frameBuffer);
    this.targets.forEach((texture, i) => gl.framebufferTexture2D(gl.FRAMEBUFFER, gl.COLOR_ATTACHMENT0 + i, gl.TEXTURE_2D, texture, 0));
    gl.drawBuffers([gl.COLOR_ATTACHMENT0, gl.COLOR_ATTACHMENT1]);
  }

  private form() {
    const { gl, shape, canvas } = this;
    const near = this.bodies.filter((one) => {
      const reach = Math.hypot(one.w, one.h) / 2 + 60;
      return one.y + reach > this.origin && one.y - reach < this.origin + this.height;
    }).slice(0, MOST);
    gl.bindFramebuffer(gl.FRAMEBUFFER, this.frameBuffer);
    gl.viewport(0, 0, canvas.width, canvas.height);
    gl.useProgram(shape);
    gl.uniform4f(this.at(shape, "uFrame"), 0, this.origin, canvas.height, this.ratio);
    gl.uniform1i(this.at(shape, "uCount"), near.length);
    if (near.length) {
      gl.uniform4fv(this.at(shape, "uPlace"), near.flatMap((one) => [one.x, one.y, one.w / 2, one.h / 2]));
      gl.uniform4fv(this.at(shape, "uForm"), near.flatMap((one) => [one.corner, Math.cos(one.turn), Math.sin(one.turn), one.edge]));
      gl.uniform4fv(this.at(shape, "uStuff"), near.flatMap((one) => one.stuff));
      gl.uniform2fv(this.at(shape, "uLevel"), near.flatMap((one) => [one.level, one.steep]));
    }
    gl.drawArrays(gl.TRIANGLES, 0, 3);
    this.dirty = false;
    this.measured.shapes += 1;
  }

  /** Where the light hangs: it glides as the page scrolls, leans to the mouse or the finger, and never stands quite still. */
  private hang(time: number, ms: number, scroll: number, still: boolean) {
    const { view, lamp } = this;
    const way = still ? 0.4 : scroll / Math.max(520, view.h * 0.85) + 0.22 * Math.sin(time * 0.24) + 0.4;
    let x = view.w * (0.5 + 0.4 * Math.sin(way * 1.35));
    let y = view.h * (0.42 + 0.2 * Math.sin(way * 0.9 + 1.1));
    const turn = 0.95 + 0.2 * Math.sin(way * 0.7) + (still ? 0 : 0.05 * Math.sin(time * 0.17));
    const { pointer } = this;
    const fresh = pointer && !still ? pointer.strong * (pointer.strong === 1 ? 1 : clamp(1 - (performance.now() - pointer.at - 300) / 1500)) : 0;
    this.lean += (fresh - this.lean) * (1 - Math.exp(-ms / 260));
    if (pointer) {
      x += (pointer.x - x) * 0.72 * this.lean;
      y += (pointer.y - y) * 0.72 * this.lean;
    }
    const step = still || !lamp.ready ? 1 : 1 - Math.exp(-ms / 170);
    lamp.x += (x - lamp.x) * step;
    lamp.y += (y - lamp.y) * step;
    lamp.turn += (turn - lamp.turn) * step;
    lamp.ready = true;
    if (this.pin) Object.assign(lamp, this.pin);
  }

  /** One picture. */
  paint(now: number, ms: number) {
    const { gl, light, view } = this;
    if (gl.isContextLost()) return;
    const before = performance.now();
    const still = this.calmQuery.matches;
    const time = still ? 20 : now / 1000;
    if (this.measure || performance.now() < this.measureUntil) {
      this.measure = false;
      this.look();
    }
    const scroll = window.scrollY;
    this.place(scroll);
    if (this.dirty) this.form();
    this.hang(time, ms, scroll, still);
    this.ride(now);
    const plays = !still && this.plays;
    const pulse = plays ? Math.exp(-((now % 1250) / 1250) * 3.2) : 0;
    this.beat += (pulse - this.beat) * (1 - Math.exp(-ms / 90));
    const fade = this.fade(now, still);
    const mode = this.darkQuery.matches ? "dark" : "light";
    const find = (index: number) => [...this.sheets].find(([file]) => file.includes(`${DRAWINGS[index]}-${mode}`) && (view.w <= 640) === (file.includes("-phone") || file.includes("cross-stitch")))?.[1]
      ?? [...this.sheets].find(([file]) => file.includes(`${DRAWINGS[index]}-${mode}`))?.[1];
    const drawing = find(this.here);
    if (!drawing) return;
    const next = (this.next >= 0 && find(this.next)) || drawing;

    gl.bindFramebuffer(gl.FRAMEBUFFER, null);
    gl.viewport(0, 0, this.canvas.width, this.canvas.height);
    gl.useProgram(light);
    const at = (name: string) => this.at(light, name);
    [["uShape", this.targets[0]], ["uStuff", this.targets[1]], ["uNoise", this.noise], ["uCalm", this.calm], ["uDrawing", drawing.texture], ["uNext", next.texture], ["uPieces", drawing.pieces], ["uNextPieces", next.pieces]].forEach(([name, texture], unit) => {
      gl.activeTexture(gl.TEXTURE0 + unit);
      gl.bindTexture(gl.TEXTURE_2D, texture as WebGLTexture);
      gl.uniform1i(at(name as string), unit);
    });
    gl.activeTexture(gl.TEXTURE0);
    const { lamp } = this;
    const alive = this.waves.filter((wave) => now - wave.since < WAVE_MS);
    this.waves = alive;
    const flat = alive.flatMap((wave) => [wave.x, wave.y, (now - wave.since) * WAVE_SPEED, this.strength(wave, now)]);
    const size = clamp(Math.sqrt(view.w * view.h) / 850, 0.68, 1.5);
    gl.uniform4f(at("uFrame"), 0, this.origin, this.canvas.height, this.ratio);
    gl.uniform2f(at("uCanvas"), this.page.w, this.height);
    gl.uniform2f(at("uPage"), this.page.w, this.page.h);
    gl.uniform1f(at("uScroll"), scroll);
    gl.uniform3fv(at("uPaper"), mode === "dark" ? [22 / 255, 23 / 255, 29 / 255] : [254 / 255, 253 / 255, 250 / 255]);
    gl.uniform4f(at("uTile"), drawing.width, next.width, 0, 0);
    gl.uniform2f(at("uPiece"), drawing.point, next.point);
    gl.uniform1f(at("uFade"), fade);
    gl.uniform1f(at("uDark"), mode === "dark" ? 1 : 0);
    gl.uniform1f(at("uRise"), still ? 1 : 0.25 + 0.75 * ease(clamp((now - this.started) / 900)));
    gl.uniform4f(at("uLight"), lamp.x, lamp.y, Math.cos(lamp.turn), Math.sin(lamp.turn));
    gl.uniform1f(at("uSize"), size);
    gl.uniform1f(at("uTime"), time);
    gl.uniform1f(at("uBeat"), this.beat);
    gl.uniform1i(at("uWaves"), alive.length);
    if (flat.length) gl.uniform4fv(at("uWave"), flat);
    gl.drawArrays(gl.TRIANGLES, 0, 3);
    this.over?.paint({
      origin: this.origin, width: this.page.w, height: this.height, ratio: Math.min(this.ratio, 1.25), scroll, time, beat: this.beat, dark: mode === "dark",
      light: [lamp.x, lamp.y, Math.cos(lamp.turn), Math.sin(lamp.turn)], size, waves: flat,
      photos: this.photos.filter((one) => one.picture?.naturalWidth !== 0 && one.y + one.h > scroll - 60 && one.y - one.h < scroll + view.h + 60).map((one) => {
        const rider = this.riders.find(({ element }) => element === one.rider);
        return { one, x: rider?.pushX ?? 0, y: rider?.pushY ?? 0 };
      }),
    });
    // The letters of the headline take the same light, at the same place.
    for (const { element, x, y, h } of this.title) {
      if (y + h < scroll || y - h > scroll + view.h) continue;
      const far = (lamp.x - x) * Math.cos(lamp.turn) + (lamp.y - (y - scroll)) * Math.sin(lamp.turn);
      element.style.setProperty("--lamp-far", `${far.toFixed(1)}px`);
      element.style.setProperty("--lamp-turn", `${(lamp.turn + Math.PI / 2).toFixed(4)}rad`);
      element.style.setProperty("--lamp-size", size.toFixed(3));
    }
    this.canvas.dataset.on = "";
    this.measured.paint = performance.now() - before;
    this.measured.frames += 1;
  }

  private strength(wave: Wave, now: number) {
    const age = (now - wave.since) / WAVE_MS;
    return wave.strong * clamp(age * 9) * (1 - age) ** 1.6;
  }

  private ride(now: number) {
    for (const one of this.riders) {
      let x = 0;
      let y = 0;
      for (const wave of this.waves) {
        const dx = one.x - wave.x;
        const dy = one.y - wave.y;
        const far = Math.hypot(dx, dy) + 1e-3;
        const at = far - (now - wave.since) * WAVE_SPEED;
        const push = Math.exp((-at * at) / 9800) * Math.sin(at * 0.036) * 9 * this.strength(wave, now) * Math.min(1, far / 90);
        x += (dx / far) * push;
        y += (dy / far) * push;
      }
      const moves = Math.abs(x) + Math.abs(y) > 0.05;
      if (moves) one.element.style.translate = `${x.toFixed(2)}px ${y.toFixed(2)}px`;
      else if (one.moved) one.element.style.translate = "";
      one.moved = moves;
      one.pushX = x;
      one.pushY = y;
    }
  }

  /** The three drawings take turns, as on the ordinary wall. */
  private fade(now: number, still: boolean) {
    if (still) return 0;
    if (this.next < 0) {
      if (now - this.standSince > STAND_MS) {
        this.standSince = now;
        const next = (this.here + 1) % DRAWINGS.length;
        void this.sheet(next).then((sheet) => {
          if (!sheet || this.gone) return;
          this.next = next;
          this.fadeSince = this.now();
        });
      }
      return 0;
    }
    const at = (now - this.fadeSince) / FADE_MS;
    if (at < 1) return ease(clamp(at));
    this.here = this.next;
    this.next = -1;
    this.standSince = now;
    return 0;
  }

  /** For films and tests: this drawing, now. */
  async show(name: (typeof DRAWINGS)[number]) {
    const index = DRAWINGS.indexOf(name);
    if (await this.sheet(index)) {
      this.here = index;
      this.next = -1;
      this.standSince = this.now();
    }
  }

  stop() {
    this.gone = true;
    cancelAnimationFrame(this.raf);
    this.cleanups.forEach((run) => run());
    for (const one of this.riders) one.element.style.translate = "";
    delete this.canvas.dataset.on;
  }

  /** For the music card: how far the light is from a place on the screen, in widths of the light. */
  farFrom(x: number, y: number) {
    const { lamp } = this;
    return ((x - lamp.x) * Math.cos(lamp.turn) + (y - lamp.y) * Math.sin(lamp.turn)) / 700;
  }
}

interface Shown {
  origin: number;
  width: number;
  height: number;
  ratio: number;
  scroll: number;
  time: number;
  beat: number;
  dark: boolean;
  light: number[];
  size: number;
  waves: number[];
  photos: { one: Photo; x: number; y: number }[];
}

/** The light on the photos, on a thin canvas over the page. Without it the page is whole, only its photos stay dry. */
class Over {
  private constructor(
    private readonly canvas: HTMLCanvasElement,
    private readonly gl: WebGL2RenderingContext,
    private readonly program: WebGLProgram,
    private readonly noise: WebGLTexture,
    private readonly places = new Map<string, WebGLUniformLocation | null>(),
  ) {}

  static create(canvas: HTMLCanvasElement) {
    const gl = canvas.getContext("webgl2", { alpha: true, premultipliedAlpha: true, antialias: false, depth: false, stencil: false });
    if (!gl) return null;
    const program = gl.createProgram()!;
    for (const [kind, text] of [[gl.VERTEX_SHADER, PLATE_CORNERS], [gl.FRAGMENT_SHADER, PLATE]] as const) {
      const shader = gl.createShader(kind)!;
      gl.shaderSource(shader, text);
      gl.compileShader(shader);
      if (!gl.getShaderParameter(shader, gl.COMPILE_STATUS)) console.warn(gl.getShaderInfoLog(shader));
      gl.attachShader(program, shader);
    }
    gl.linkProgram(program);
    if (!gl.getProgramParameter(program, gl.LINK_STATUS)) return null;
    gl.bindVertexArray(gl.createVertexArray());
    const noise = gl.createTexture()!;
    gl.bindTexture(gl.TEXTURE_2D, noise);
    gl.texImage2D(gl.TEXTURE_2D, 0, gl.RGBA8, 256, 256, 0, gl.RGBA, gl.UNSIGNED_BYTE, calmWater(256));
    gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MIN_FILTER, gl.LINEAR);
    return new Over(canvas, gl, program, noise);
  }

  paint(shown: Shown) {
    const { canvas, gl, program } = this;
    if (gl.isContextLost()) return;
    const width = Math.round(shown.width * shown.ratio);
    const height = Math.round(shown.height * shown.ratio);
    if (canvas.width !== width || canvas.height !== height) {
      canvas.width = width;
      canvas.height = height;
      canvas.style.width = `${shown.width}px`;
      canvas.style.height = `${shown.height}px`;
    }
    const at = (name: string) => {
      if (!this.places.has(name)) this.places.set(name, gl.getUniformLocation(program, name));
      return this.places.get(name)!;
    };
    gl.viewport(0, 0, width, height);
    gl.clearColor(0, 0, 0, 0);
    gl.clear(gl.COLOR_BUFFER_BIT);
    if (!shown.photos.length) return;
    gl.useProgram(program);
    gl.enable(gl.BLEND);
    gl.blendFunc(gl.ONE, gl.ONE_MINUS_SRC_ALPHA);
    gl.bindTexture(gl.TEXTURE_2D, this.noise);
    gl.uniform4f(at("uFrame"), 0, shown.origin, shown.width, shown.height);
    gl.uniform4fv(at("uLight"), shown.light);
    gl.uniform1f(at("uSize"), shown.size);
    gl.uniform1f(at("uTime"), shown.time);
    gl.uniform1f(at("uScroll"), shown.scroll);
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

/** Calm water that repeats: its slope in two directions, how it gathers the light, and its height. */
function calmWater(size: number) {
  let seed = 7;
  const random = () => ((seed = (seed * 16807) % 2147483647) / 2147483647);
  const swell = Array.from({ length: 26 }, () => {
    const x = Math.round((random() - 0.5) * 9);
    const y = Math.round((random() - 0.5) * 9);
    const far = Math.hypot(x, y);
    return { x, y, at: random() * Math.PI * 2, strong: far ? 1 / far ** 1.25 : 0 };
  });
  const field = new Float32Array(size * size * 4);
  const most = [0, 0, 0, 0];
  for (let j = 0; j < size; j++) {
    for (let i = 0; i < size; i++) {
      const k = (j * size + i) * 4;
      for (const { x, y, at, strong } of swell) {
        const turn = (2 * Math.PI * (x * i + y * j)) / size + at;
        const s = Math.sin(turn) * strong;
        field[k] += x * s;
        field[k + 1] += y * s;
        field[k + 2] += (x * x + y * y) * Math.cos(turn) * strong;
        field[k + 3] += Math.cos(turn) * strong;
      }
      for (let n = 0; n < 4; n++) most[n] = Math.max(most[n], Math.abs(field[k + n]));
    }
  }
  return Uint8Array.from(field, (value, k) => Math.round(127.5 + (127 * value) / most[k % 4]));
}
