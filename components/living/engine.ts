// The whole site as one body of glass: one surface, one light, one clock (docs/living.md).
import { Program, texture } from "./gl.ts";
import { Over, type Photo, type Place } from "./over.ts";
import { CORNERS, LIGHT, MOST, SHAPE, STREAKS_APART } from "./shaders.ts";
import { Wall, type Drawing } from "./wall.ts";
import { calmWater } from "./water.ts";
import { WAVES, forShaders, newWave, pushAt, type Wave } from "./wave.ts";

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
const CLEAR = ".downloads-map, .downloads-bars, .stats-chart, .stats-chart-empty, .stats-ranking, .stats-tile > strong, .chart-readout, .activity-window, main table";
/** Long texts: here the reading comes first, and the wall steps further back. */
const READING = ".reading-page";

const MOST_PIXELS_PHONE = 2_000_000;
const MOST_PIXELS = 4_200_000;
/** At rest: so long between two pictures; and after a while without a touch, when the light moves too slowly to see it. */
const REST_MS = 1000 / 30;
const QUIET_MS = 50;
const QUIET_AFTER = 12_000;
/** After this long without a touch nothing is drawn any more but the change of the drawings, and later nothing at all. */
const SLEEP_AFTER = 60_000;
const GONE_AFTER = 180_000;
/** A slow computer or phone gets these instead: while something moves, and at rest. */
const SLOW_MS = 1000 / 30;
const SLOW_REST_MS = 90;

type Body = Place & { corner: number; edge: number; level: number; steep: number; stuff: [number, number, number, number] };

const clamp = (x: number, low = 0, high = 1) => Math.min(high, Math.max(low, x));
const ease = (x: number) => x * x * (3 - 2 * x);
/** The way from the nearest of many streaks that lie so far apart. */
const wrap = (x: number, apart: number) => x - apart * Math.round(x / apart);
const nextPicture = () => new Promise<void>((done) => requestAnimationFrame(() => done()));
/** Lets the page go first: whatever the visitor does now comes before the next step. */
const yieldToPage = () => new Promise<void>((done) => window.setTimeout(done, 0));

export class LivingBody {
  /** For measuring. */
  readonly measured = { frames: 0, shapes: 0, paint: 0, between: 0, pixels: 0, bodies: 0, looks: 0, look: 0, quality: 1, tired: 0, spared: 0 };
  /** For filming and tests: a clock that is stepped by hand. */
  hand: number | null = null;
  /** For filming and tests: the light hangs here. */
  pin: { x: number; y: number; turn: number } | null = null;
  /** The waves that run now (wave.ts). */
  waves: Wave[] = [];

  private readonly canvas: HTMLCanvasElement;
  private readonly overCanvas: HTMLCanvasElement;
  private readonly gl: WebGL2RenderingContext;
  private readonly fail: () => void;
  private readonly calmQuery = matchMedia("(prefers-reduced-motion: reduce)");
  private readonly darkQuery = matchMedia("(prefers-color-scheme: dark)");
  private shape!: Program;
  private light!: Program;
  private frameBuffer: WebGLFramebuffer | null = null;
  private targets: WebGLTexture[] = [];
  private noise!: WebGLTexture;
  private calm!: WebGLTexture;
  /** The same calm, small and to be read here: how much of a drawing lies behind words. */
  private quiet: { data: Uint8ClampedArray; w: number; h: number } | null = null;
  private layout = 0;
  private readonly wall: Wall;
  private bodies: Body[] = [];
  private photos: Photo[] = [];
  private title: (Place & { element: HTMLElement })[] = [];
  private over: Over | null = null;
  private riders: { element: HTMLElement; x: number; y: number; pushX: number; pushY: number; moved: boolean }[] = [];
  private page = { w: 1, h: 1 };
  private view = { w: 1, h: 1 };
  private origin = 0;
  private scrolled = { y: 0, at: 0, speed: 0 };
  private height = 0;
  private ratio = 1;
  private quality = 1;
  /** 0: every picture the screen shows; 1: fewer; 2: one still picture, the light lies on the page. */
  private tired = 0;
  /** What the drawings on the wall do: 0 everything, 1 nothing by themselves, 2 no tricks, only the push of a wave. */
  private spared = 0;
  private steady = 0;
  private pardons = 2;
  private dirty = true;
  private measure = true;
  private seen = "";
  private lookedAt = 0;
  private movedAt = 0;
  private measureUntil = 0;
  private touchedAt = 0;
  private nap = 0;
  private clock = 20;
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
  private drawn = false;
  private cleanups: (() => void)[] = [];

  constructor(canvas: HTMLCanvasElement, over: HTMLCanvasElement, fail: () => void) {
    this.canvas = canvas;
    this.overCanvas = over;
    this.fail = fail;
    // Without a real graphics card the ordinary page is better.
    const gl = canvas.getContext("webgl2", { alpha: false, antialias: false, depth: false, stencil: false, powerPreference: "high-performance", failIfMajorPerformanceCaveat: true });
    if (!gl) throw new Error("no WebGL2");
    this.gl = gl;
    this.wall = new Wall(gl, () => this.now(), () => this.darkQuery.matches, () => this.view.w <= 640);
    this.listen();
    const start = () => { if (!this.gone) void this.start(); };
    if ("requestIdleCallback" in window) window.requestIdleCallback(start, { timeout: 1200 });
    else setTimeout(start, 120);
  }

  /** Nothing moves by itself: the visitor asked for that, or this computer cannot keep up. */
  private get still() {
    return this.calmQuery.matches || this.tired > 1;
  }

  /** Everything that is made once, in small steps. */
  private async set() {
    const { gl } = this;
    if (!gl.getExtension("EXT_color_buffer_float") && !gl.getExtension("EXT_color_buffer_half_float")) throw new Error("no fine colours");
    this.shape = new Program(gl, CORNERS, SHAPE);
    this.light = new Program(gl, CORNERS, LIGHT);
    await yieldToPage();
    this.over ??= Over.create(this.overCanvas);
    await yieldToPage();
    gl.bindVertexArray(gl.createVertexArray());
    this.frameBuffer = gl.createFramebuffer();
    this.targets = [];
    this.noise = texture(gl, gl.LINEAR, gl.REPEAT);
    calmWater(gl);
    this.calm = texture(gl, gl.LINEAR, gl.CLAMP_TO_EDGE);
    gl.texImage2D(gl.TEXTURE_2D, 0, gl.RGB8, 1, 1, 0, gl.RGB, gl.UNSIGNED_BYTE, new Uint8Array([0, 0, 0]));
    await yieldToPage();
  }

  private now() {
    return this.hand ?? performance.now();
  }

  private async start() {
    try {
      this.view = { w: document.documentElement.clientWidth, h: window.innerHeight };
      const wall = this.wall.ready();
      await this.set();
      if (!(await wall)) throw new Error("no drawing");
      while (!(this.shape.ready && this.light.ready)) await nextPicture();
      if (this.gone) return;
      this.shape.check();
      this.light.check();
      this.look();
      this.measure = false;
      await yieldToPage();
    } catch (reason) {
      if (this.gone || this.gl.isContextLost()) return;
      console.warn("The page goes on without the light:", reason);
      return this.fail();
    }
    if (this.gone) return;
    this.started = this.touchedAt = this.now();
    this.wake();
  }

  private listen() {
    const on = (target: EventTarget, name: string, run: (event: never) => void, options?: AddEventListenerOptions) => {
      target.addEventListener(name, run as EventListener, options);
      this.cleanups.push(() => target.removeEventListener(name, run as EventListener, options));
    };
    const quiet = { passive: true } as const;
    const busy = (ms: number) => {
      this.touchedAt = performance.now();
      this.busyUntil = Math.max(this.busyUntil, this.touchedAt + ms);
      this.wake();
    };
    on(window, "scroll", () => busy(500), quiet);
    on(window, "resize", () => this.changed(400));
    on(this.darkQuery, "change", () => { void this.turnOver(); });
    on(this.calmQuery, "change", () => this.changed(50));
    on(document, "visibilitychange", () => { this.last = 0; busy(0); });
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
    on(this.canvas, "webglcontextlost", (event: Event) => {
      event.preventDefault();
      cancelAnimationFrame(this.raf);
      this.raf = 0;
      this.started = 0;
      // Not back soon: then the ordinary page, which needs no graphics card.
      window.setTimeout(() => { if (this.gl.isContextLost() && !this.gone) this.fail(); }, 3000);
    });
    on(this.canvas, "webglcontextrestored", () => {
      this.wall.lost();
      this.seen = "";
      this.height = 0;
      void this.start();
    });
    on(this.overCanvas, "webglcontextlost", (event: Event) => { event.preventDefault(); this.over = null; });
    on(this.overCanvas, "webglcontextrestored", () => { this.over = Over.create(this.overCanvas); });
    // A photo that arrives gets its light.
    on(document, "load", () => this.changed(50), { capture: true, passive: true });
    const sizes = new ResizeObserver(() => this.changed(120));
    sizes.observe(document.body);
    // Something came, went, opened or got other words; other words alone do not move anything afterwards.
    const card = new MutationObserver((changes) => this.changed(changes.every((one) => one.type === "characterData") ? 50 : 1100));
    card.observe(document.body, { subtree: true, childList: true, characterData: true, attributes: true, attributeFilter: ["class", "open", "data-plays", "data-rolls"] });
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
    if (this.started) this.started = this.now();
    this.changed(700);
  }

  touch(x: number, y: number, strong = 1) {
    if (this.still) return;
    const wave = newWave(x, y, this.now(), strong);
    this.waves = [...this.waves.slice(1 - WAVES), wave];
    this.wall.hit(wave);
    this.touchedAt = performance.now();
    this.busyUntil = Math.max(this.busyUntil, this.touchedAt + wave.lasts);
    this.wake();
  }

  private async turnOver() {
    // Light or dark changed: this mode's drawing first, then the switch.
    await this.wall.ready();
    this.changed(200);
  }

  wake() {
    window.clearTimeout(this.nap);
    if (!this.raf && !this.gone && this.started && this.hand === null) this.raf = requestAnimationFrame(this.frame);
  }

  private frame = (now: number) => {
    this.raf = 0;
    if (this.gone || !this.started || this.hand !== null || document.hidden) return;
    const moving = now < this.busyUntil || now < this.measureUntil || this.wall.alive(now);
    if (this.still) {
      // The light lies on the page: there is only something to draw when the canvas moves on or the page changes.
      this.last = 0;
      this.place(window.scrollY);
      if (this.dirty || this.measure || now < this.measureUntil || !this.drawn) this.paint(now, REST_MS);
      if (moving) this.raf = requestAnimationFrame(this.frame);
      return;
    }
    const alone = now - this.touchedAt;
    const pace = moving ? (this.tired ? SLOW_MS : 0) : this.tired ? SLOW_REST_MS : alone > QUIET_AFTER && !this.wall.playing(now) ? QUIET_MS : REST_MS;
    const gap = this.last ? now - this.last : pace;
    if (gap < pace - 3) {
      this.raf = requestAnimationFrame(this.frame);
      return;
    }
    if (this.last) this.weigh(gap, pace);
    this.last = now;
    this.paint(now, Math.min(gap, 100));
    this.measured.between = gap;
    if (moving || this.wall.changes || alone < (this.plays ? GONE_AFTER : SLEEP_AFTER)) {
      this.raf = requestAnimationFrame(this.frame);
      return;
    }
    // Nobody has touched it for long: it sleeps until somebody does, or until the next drawing is due.
    this.last = 0;
    if (alone < GONE_AFTER) this.nap = window.setTimeout(() => this.wake(), Math.max(50, this.wall.dueAt - performance.now() + 20));
  };

  /** Too slow: first the drawings do nothing by themselves any more, then they do no tricks, then fewer pixels, then fewer
   * pictures, then a still one. */
  private weigh(gap: number, pace: number) {
    const late = gap - Math.max(pace, 1000 / 60);
    if (performance.now() - this.started < 1200) return;
    this.heavy = late > 28 ? this.heavy + (late > 150 ? 4 : late > 75 ? 2 : 1) : Math.max(0, this.heavy - 0.5);
    if (this.heavy < 24) {
      // It was only a hiccup: after some hundred pictures in time the drawings may play again, twice at most.
      this.steady = late > 8 ? 0 : this.steady + 1;
      if (this.steady > 240 && this.spared && this.pardons && this.quality === 1 && !this.tired) {
        this.steady = 0;
        this.pardons -= 1;
        this.spared = this.measured.spared = 0;
      }
      return;
    }
    this.heavy = this.steady = 0;
    if (this.spared < 2) this.spared += 1;
    else if (this.quality > 0.36) {
      this.quality *= 0.7;
      this.height = 0;
    } else this.tired += 1;
    this.measured.quality = this.quality;
    this.measured.tired = this.tired;
    this.measured.spared = this.spared;
    if (this.still) {
      this.waves = [];
      this.drawn = false;
      this.dirty = true;
      this.ride(performance.now());
    }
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
    if (music && !this.plays) {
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
    const now = JSON.stringify([this.page, this.bodies, this.photos.length]) + document.querySelector("main")?.textContent;
    this.lookedAt = performance.now();
    this.measured.looks += 1;
    if (now === this.seen) return;
    this.seen = now;
    this.movedAt = this.lookedAt;
    this.words(left, top);
    this.dirty = true;
  }

  /**
   * Where there are words the glass is calm (red), and where there is a map, a graph or a number no drawing shows through it
   * (green); long texts are calmer still (blue). One small picture of the whole page.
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
    const texts = document.createTreeWalker(document.body, NodeFilter.SHOW_TEXT);
    for (let text = texts.nextNode(); text; text = texts.nextNode()) {
      if (!text.textContent?.trim() || text.parentElement?.closest("script, style, noscript, option, .phone, .sr-only, .skip-link")) continue;
      // Handwriting stands over a bright edge of the glass: calm, but no wider than needed.
      const more = text.parentElement?.closest(".handwritten") ? 9 : 16;
      words.pen.fillStyle = text.parentElement?.closest(READING) ? "#f0f" : "#f00";
      range.selectNodeContents(text);
      const room = text.parentElement?.closest("[data-rolls]");
      for (const box of room ? [room.getBoundingClientRect()] : range.getClientRects()) if (box.width > 2 && box.height > 2) mark(words.pen, box, more, more * 0.6);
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
    gl.texImage2D(gl.TEXTURE_2D, 0, gl.RGB8, gl.RGB, gl.UNSIGNED_BYTE, both.canvas);
    const few = document.createElement("canvas");
    few.width = Math.max(1, Math.round(wide / 4));
    few.height = Math.max(1, Math.round(high / 4));
    const pen = few.getContext("2d", { willReadFrequently: true })!;
    pen.imageSmoothingQuality = "high";
    pen.drawImage(both.canvas, 0, 0, few.width, few.height);
    this.layout += 1;
    this.quiet = { data: pen.getImageData(0, 0, few.width, few.height).data, w: few.width, h: few.height };
  }

  /** How much of a square of the page has words or a graph over it, from 0 to 1. */
  private readonly covered = (x: number, y: number, half: number) => {
    const { quiet, page } = this;
    if (!quiet) return 0;
    let sum = 0;
    for (let j = -2; j <= 2; j++) for (let i = -2; i <= 2; i++) {
      const across = Math.floor(clamp((x + (i * half) / 2.5) / page.w, 0, 0.999) * quiet.w);
      const down = Math.floor(clamp((y + (j * half) / 2.5) / page.h, 0, 0.999) * quiet.h);
      const at = (down * quiet.w + across) * 4;
      sum += Math.max(quiet.data[at], quiet.data[at + 1]);
    }
    return sum / 25 / 255;
  };

  /** Is there a map, a graph or a number at this place? */
  private readonly cleared = (x: number, y: number) => {
    const { quiet, page } = this;
    if (!quiet || x < 0 || y < 0 || x >= page.w || y >= page.h) return false;
    return quiet.data[(Math.floor((y / page.h) * quiet.h) * quiet.w + Math.floor((x / page.w) * quiet.w)) * 4 + 1] > 44;
  };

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
    this.targets.forEach((one) => gl.deleteTexture(one));
    const { width, height } = this.canvas;
    this.targets = [texture(gl, gl.LINEAR, gl.CLAMP_TO_EDGE), texture(gl, gl.LINEAR, gl.CLAMP_TO_EDGE)];
    gl.bindTexture(gl.TEXTURE_2D, this.targets[0]);
    gl.texStorage2D(gl.TEXTURE_2D, 1, gl.RGBA16F, width, height);
    gl.bindTexture(gl.TEXTURE_2D, this.targets[1]);
    gl.texStorage2D(gl.TEXTURE_2D, 1, gl.RGBA8, width, height);
    gl.bindFramebuffer(gl.FRAMEBUFFER, this.frameBuffer);
    this.targets.forEach((one, i) => gl.framebufferTexture2D(gl.FRAMEBUFFER, gl.COLOR_ATTACHMENT0 + i, gl.TEXTURE_2D, one, 0));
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
    shape.use();
    gl.uniform4f(shape.at("uFrame"), 0, this.origin, canvas.height, this.ratio);
    gl.uniform1i(shape.at("uCount"), near.length);
    if (near.length) {
      gl.uniform4fv(shape.at("uPlace"), near.flatMap((one) => [one.x, one.y, one.w / 2, one.h / 2]));
      gl.uniform4fv(shape.at("uForm"), near.flatMap((one) => [one.corner, Math.cos(one.turn), Math.sin(one.turn), one.edge]));
      gl.uniform4fv(shape.at("uStuff"), near.flatMap((one) => one.stuff));
      gl.uniform2fv(shape.at("uLevel"), near.flatMap((one) => [one.level, one.steep]));
    }
    gl.drawArrays(gl.TRIANGLES, 0, 3);
    this.dirty = false;
    this.measured.shapes += 1;
  }

  /** Where the light hangs: it glides as the page scrolls, leans to the mouse or the finger, and never stands quite still. */
  private hang(time: number, ms: number, scroll: number, still: boolean) {
    const { view, lamp } = this;
    if (still) {
      // On the page, not on the screen: nothing moves when it scrolls.
      Object.assign(lamp, { x: view.w * 0.7, y: Math.min(view.h, 900) * 0.62, turn: 0.95, ready: false });
      if (this.pin) Object.assign(lamp, this.pin);
      return;
    }
    const way = scroll / Math.max(520, view.h * 0.85) + 0.22 * Math.sin(time * 0.24) + 0.4;
    let x = view.w * (0.5 + 0.4 * Math.sin(way * 1.35));
    let y = view.h * (0.42 + 0.2 * Math.sin(way * 0.9 + 1.1));
    const turn = 0.95 + 0.2 * Math.sin(way * 0.7) + 0.05 * Math.sin(time * 0.17);
    const { pointer } = this;
    const fresh = pointer ? pointer.strong * (pointer.strong === 1 ? 1 : clamp(1 - (performance.now() - pointer.at - 300) / 1500)) : 0;
    this.lean += (fresh - this.lean) * (1 - Math.exp(-ms / 260));
    if (pointer) {
      x += (pointer.x - x) * 0.72 * this.lean;
      y += (pointer.y - y) * 0.72 * this.lean;
    }
    const step = lamp.ready ? 1 - Math.exp(-ms / 170) : 1;
    lamp.x += (x - lamp.x) * step;
    lamp.y += (y - lamp.y) * step;
    lamp.turn += (turn - lamp.turn) * step;
    lamp.ready = true;
    if (this.pin) Object.assign(lamp, this.pin);
  }

  /** Where a place lies in the light: 0 in the middle of the streak, in pixels across it. */
  private across(x: number, y: number) {
    const { lamp } = this;
    const far = (x - lamp.x) * Math.cos(lamp.turn) + (y - lamp.y) * Math.sin(lamp.turn);
    return this.still ? wrap(far, STREAKS_APART * this.size) : far;
  }

  private get size() {
    return clamp(Math.sqrt(this.view.w * this.view.h) / 850, 0.68, 1.5);
  }

  /** One picture. */
  paint(now: number, ms: number) {
    const { gl, light, view } = this;
    if (gl.isContextLost()) return;
    const before = performance.now();
    const { still } = this;
    this.clock = still ? 20 : this.hand === null ? this.clock + ms / 1000 : now / 1000;
    const time = this.clock;
    // While something may be moving the page is read again and again: at once when it did move, now and then when not.
    const since = before - this.lookedAt;
    if (this.measure || (before < this.measureUntil && (since > 120 || before - this.movedAt < 250)) || (this.lookedAt < this.measureUntil && before >= this.measureUntil)) {
      this.measure = false;
      this.look();
      this.measured.look = performance.now() - before;
    }
    const scroll = window.scrollY;
    this.place(scroll);
    if (this.dirty) this.form();
    this.hang(time, ms, scroll, still);
    this.ride(now);
    const plays = !still && this.plays;
    const pulse = plays ? Math.exp(-((now % 1250) / 1250) * 3.2) : 0;
    this.beat += (pulse - this.beat) * (1 - Math.exp(-ms / 90));
    const mode = this.darkQuery.matches ? "dark" : "light";

    const { lamp, size, pointer } = this;
    // A still light lies on the page, so for it the screen starts where the page starts.
    const shown = still ? 0 : scroll;
    const comes = still ? 1 : ease(clamp((now - this.started) / 1100));
    const paper = mode === "dark" ? [22 / 255, 23 / 255, 29 / 255] : [254 / 255, 253 / 255, 250 / 255];
    const hung = this.wall.hang(this.wall.turn(now, still), {
      page: this.page.w, top: this.origin, bottom: this.origin + this.height, scroll: shown, time, now,
      light: { x: lamp.x, y: lamp.y, turn: lamp.turn, size }, streaks: still ? STREAKS_APART : 0, layout: this.layout, covered: this.covered, cleared: this.cleared,
      view: view.h, alone: now - this.touchedAt, tricks: this.spared < 2, lively: !this.spared && now - this.started > 1500 && now - this.touchedAt < SLEEP_AFTER,
      mouse: pointer && pointer.strong === 1 && now - pointer.at < 200 ? { x: pointer.x, y: pointer.y + scroll } : null,
    }, {
      shape: this.targets[0], calm: this.calm, origin: this.origin, width: this.page.w, height: this.height,
      pixels: [this.canvas.width, this.canvas.height], page: [this.page.w, this.page.h], paper, dark: mode === "dark", rise: 0.25 + 0.75 * comes,
    });
    if (!hung) return;
    gl.bindFramebuffer(gl.FRAMEBUFFER, null);
    gl.viewport(0, 0, this.canvas.width, this.canvas.height);
    light.use();
    const { at } = light;
    this.wall.use(at, 4);
    ([["uShape", this.targets[0]], ["uStuff", this.targets[1]], ["uNoise", this.noise], ["uCalm", this.calm]] as const).forEach(([name, one], unit) => {
      gl.activeTexture(gl.TEXTURE0 + unit);
      gl.bindTexture(gl.TEXTURE_2D, one);
      gl.uniform1i(at(name), unit);
    });
    gl.activeTexture(gl.TEXTURE0);
    this.waves = this.waves.filter((wave) => now - wave.since < wave.lasts);
    const waves = forShaders(this.waves, now);
    gl.uniform4f(at("uFrame"), 0, this.origin, this.canvas.height, this.ratio);
    gl.uniform2f(at("uCanvas"), this.page.w, this.height);
    gl.uniform2f(at("uPage"), this.page.w, this.page.h);
    gl.uniform1f(at("uScroll"), shown);
    gl.uniform1f(at("uStill"), still ? 1 : 0);
    gl.uniform3fv(at("uPaper"), paper);
    gl.uniform1f(at("uDark"), mode === "dark" ? 1 : 0);
    gl.uniform1f(at("uRise"), 0.25 + 0.75 * comes);
    gl.uniform4f(at("uLight"), lamp.x, lamp.y, Math.cos(lamp.turn), Math.sin(lamp.turn));
    gl.uniform1f(at("uSize"), size);
    gl.uniform1f(at("uTime"), time);
    gl.uniform1f(at("uBeat"), this.beat);
    gl.uniform1i(at("uWaves"), this.waves.length);
    if (waves.length) gl.uniform4fv(at("uWave"), waves);
    gl.drawArrays(gl.TRIANGLES, 0, 3);
    const [from, to] = still ? [this.origin, this.origin + this.height] : [scroll - 60, scroll + view.h + 60];
    this.over?.paint({
      origin: this.origin, width: this.page.w, height: this.height, ratio: Math.min(this.ratio, 1.25), scroll: shown, still, time, beat: this.beat, dark: mode === "dark",
      light: [lamp.x, lamp.y, Math.cos(lamp.turn), Math.sin(lamp.turn)], size, waves,
      photos: this.photos.filter((one) => one.picture?.naturalWidth !== 0 && one.y + one.h > from && one.y - one.h < to).map((one) => {
        const rider = this.riders.find(({ element }) => element === one.rider);
        return { one, x: rider?.pushX ?? 0, y: rider?.pushY ?? 0 };
      }),
    });
    // The letters of the headline take the same light, at the same place.
    for (const { element, x, y, h } of this.title) {
      if (y + h < from || y - h > to) continue;
      const far = -this.across(x, y - shown) - (1 - comes) * 900;
      element.style.setProperty("--lamp-far", `${far.toFixed(1)}px`);
      element.style.setProperty("--lamp-turn", `${(lamp.turn + Math.PI / 2).toFixed(4)}rad`);
      element.style.setProperty("--lamp-size", size.toFixed(3));
    }
    if (!this.drawn) document.documentElement.dataset.living = "lit";
    this.drawn = true;
    this.measured.paint = performance.now() - before;
    this.measured.frames += 1;
  }

  private ride(now: number) {
    for (const one of this.riders) {
      const [x, y] = this.waves.length ? pushAt(this.waves, one.x, one.y, now) : [0, 0];
      const moves = Math.abs(x) + Math.abs(y) > 0.05;
      if (moves) one.element.style.translate = `${x.toFixed(2)}px ${y.toFixed(2)}px`;
      else if (one.moved) one.element.style.translate = "";
      one.moved = moves;
      one.pushX = x;
      one.pushY = y;
    }
  }

  /** For films and tests: this drawing, now. */
  show(name: Drawing) {
    return this.wall.show(name);
  }

  stop() {
    this.gone = true;
    cancelAnimationFrame(this.raf);
    window.clearTimeout(this.nap);
    this.cleanups.forEach((run) => run());
    for (const one of this.riders) one.element.style.translate = "";
  }

  /** For the music card: how far the light is from a place on the screen, in widths of the light. */
  farFrom(x: number, y: number) {
    return this.across(x, y + (this.still ? window.scrollY : 0)) / 700;
  }

  /** For the music card: nothing moves by itself now. */
  get rests() {
    return this.still || !this.raf;
  }
}
