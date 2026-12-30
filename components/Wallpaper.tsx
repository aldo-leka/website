"use client";

import { useEffect, useRef } from "react";

const DRAWINGS = ["watercolour", "cross-stitch", "constellations"];
const STAND_MS = 15_000;
/** The same as the transition of .wallpaper .is-in in globals.css. */
const FADE_MS = 2_000;
/** The next picture is fetched this long before its turn: by then the page itself is done. */
const EARLY_MS = 6_000;
/** Time to draw the coming picture while it is still see-through, so the fade itself only blends. */
const DRAW_MS = 400;
/** A fade starts when the page has not moved for this long: scrolling comes first. */
const STILL_MS = 400;

const wait = (ms: number) => new Promise<void>((done) => window.setTimeout(done, ms));

/** The style sheet picks the file: light or dark, phone or computer. */
const pictureOf = (layer: Element) => getComputedStyle(layer).backgroundImage.match(/url\("(.+?)"\)/)?.[1];

/** The drawings behind every page (docs/wallpaper.md). Without JavaScript the first one simply stays. */
export function Wallpaper() {
  const wall = useRef<HTMLDivElement>(null);

  useEffect(() => {
    // The living page draws the wall itself.
    if (document.documentElement.dataset.living !== undefined) return;
    const layers = [...wall.current!.children];
    const still = window.matchMedia("(prefers-reduced-motion: reduce)");
    const otherFiles = [window.matchMedia("(prefers-color-scheme: dark)"), window.matchMedia("(max-width: 640px)")];
    const { connection } = navigator as Navigator & { connection?: { saveData?: boolean } };
    // Kept, so a picture that comes round again is not asked for again.
    const pictures = new Map<string, HTMLImageElement>();
    let here = 0;
    let turn = 0;
    let fading = false;
    let gone = false;
    let scrolledAt = -Infinity;

    const load = async (layer: Element) => {
      const url = pictureOf(layer);
      if (!url) return false;
      let picture = pictures.get(url);
      if (!picture) {
        picture = new Image();
        picture.fetchPriority = "low";
        picture.src = url;
      }
      try {
        await picture.decode();
      } catch {
        pictures.delete(url);
        return false;
      }
      pictures.set(url, picture);
      return true;
    };

    const stand = async () => {
      if (gone || fading) return;
      const mine = ++turn;
      if (document.hidden || still.matches || connection?.saveData) return;
      await wait(STAND_MS - EARLY_MS);
      if (mine !== turn) return;
      const next = (here + 1) % layers.length;
      const [arrived] = await Promise.all([load(layers[next]), wait(EARLY_MS)]);
      while (mine === turn && performance.now() - scrolledAt < STILL_MS) await wait(100);
      if (mine !== turn) return;
      if (arrived) {
        fading = true;
        layers[next].classList.add("is-coming");
        await wait(DRAW_MS);
        layers[next].classList.add("is-in");
        await wait(FADE_MS + 100);
        layers[here].classList.remove("is-here");
        layers[next].classList.replace("is-coming", "is-here");
        layers[next].classList.remove("is-in");
        here = next;
        fading = false;
      }
      void stand();
    };

    // The device went light or dark, or the page got another width: the drawing on the wall is another file now.
    // It comes up softly when it is there.
    const change = async () => {
      const layer = layers[here];
      if (!pictures.has(pictureOf(layer) ?? "")) {
        layer.classList.add("is-late");
        await load(layer);
        layer.classList.remove("is-late");
      }
      void stand();
    };

    const scrolled = () => {
      scrolledAt = performance.now();
    };

    void load(layers[here]);
    void stand();
    otherFiles.forEach((media) => media.addEventListener("change", change));
    still.addEventListener("change", stand);
    document.addEventListener("visibilitychange", stand);
    window.addEventListener("scroll", scrolled, { passive: true });
    return () => {
      gone = true;
      turn++;
      otherFiles.forEach((media) => media.removeEventListener("change", change));
      still.removeEventListener("change", stand);
      document.removeEventListener("visibilitychange", stand);
      window.removeEventListener("scroll", scrolled);
    };
  }, []);

  return (
    <div className="wallpaper" ref={wall} aria-hidden="true">
      {DRAWINGS.map((name, index) => (
        <span key={name} className={index === 0 ? `${name} is-here` : name} />
      ))}
    </div>
  );
}
