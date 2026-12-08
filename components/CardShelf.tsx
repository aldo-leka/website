"use client";
import { useCallback, useEffect, useRef, useState } from "react";

// The home page's row of project cards. Native horizontal scrolling with scroll-snap underneath (phones swipe it);
// on desktop, where four cards fit, two quiet arrow buttons move the row one card at a time.
export function CardShelf({ children }: { children: React.ReactNode }) {
  const shelf = useRef<HTMLDivElement>(null);
  const [edges, setEdges] = useState({ start: true, end: false, scrolls: false });

  const measure = useCallback(() => {
    const el = shelf.current;
    if (!el) return;
    const max = el.scrollWidth - el.clientWidth;
    setEdges({ start: el.scrollLeft <= 2, end: el.scrollLeft >= max - 2, scrolls: max > 2 });
  }, []);

  useEffect(() => {
    measure();
    const el = shelf.current;
    if (!el) return;
    const resize = new ResizeObserver(measure);
    resize.observe(el);
    return () => resize.disconnect();
  }, [measure]);

  const move = (direction: 1 | -1) => {
    const el = shelf.current;
    const card = el?.firstElementChild as HTMLElement | null;
    if (!el || !card) return;
    const gap = parseFloat(getComputedStyle(el).columnGap) || 0;
    const smooth = !window.matchMedia("(prefers-reduced-motion: reduce)").matches;
    el.scrollBy({ left: direction * (card.offsetWidth + gap), behavior: smooth ? "smooth" : "auto" });
  };

  return (
    <>
      <div className="shelf-nav" role="group" aria-label="Move through the projects" hidden={!edges.scrolls}>
        <button type="button" aria-controls="app-shelf" aria-label="Previous projects" disabled={edges.start} onClick={() => move(-1)}>
          <svg viewBox="0 0 24 24" aria-hidden="true"><path d="M15 5l-7 7 7 7" /></svg>
        </button>
        <button type="button" aria-controls="app-shelf" aria-label="Next projects" disabled={edges.end} onClick={() => move(1)}>
          <svg viewBox="0 0 24 24" aria-hidden="true"><path d="M9 5l7 7-7 7" /></svg>
        </button>
      </div>
      <div className="app-shelf" id="app-shelf" ref={shelf} onScroll={measure}>
        {children}
      </div>
    </>
  );
}
