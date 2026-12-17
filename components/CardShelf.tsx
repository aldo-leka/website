"use client";
import { useCallback, useEffect, useRef, useState } from "react";

export type CardShelfLabels = {
  group: string;
  prev: string;
  next: string;
};

// The home page's row of project cards. Native horizontal scrolling with scroll-snap underneath (phones swipe it);
// on desktop, where four cards fit, two quiet arrow buttons move the row one card at a time.
export function CardShelf({
  children,
  labels = {
    group: "Move through the projects",
    prev: "Previous projects",
    next: "Next projects",
  },
}: {
  children: React.ReactNode;
  labels?: CardShelfLabels;
}) {
  const shelf = useRef<HTMLDivElement>(null);
  const [edges, setEdges] = useState({ start: true, end: false, scrolls: false });

  const measure = useCallback(() => {
    const el = shelf.current;
    if (!el) return;
    const max = el.scrollWidth - el.clientWidth;
    const rtl = getComputedStyle(el).direction === "rtl";
    const offset = rtl ? Math.abs(el.scrollLeft) : el.scrollLeft;
    setEdges({ start: offset <= 2, end: offset >= max - 2, scrolls: max > 2 });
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
    const rtl = getComputedStyle(el).direction === "rtl";
    const smooth = !window.matchMedia("(prefers-reduced-motion: reduce)").matches;
    el.scrollBy({
      left: (rtl ? -direction : direction) * (card.offsetWidth + gap),
      behavior: smooth ? "smooth" : "auto",
    });
  };

  return (
    <>
      <div className="shelf-nav" role="group" aria-label={labels.group} hidden={!edges.scrolls}>
        <button type="button" aria-controls="app-shelf" aria-label={labels.prev} disabled={edges.start} onClick={() => move(-1)}>
          <svg viewBox="0 0 24 24" aria-hidden="true"><path d="M15 5l-7 7 7 7" /></svg>
        </button>
        <button type="button" aria-controls="app-shelf" aria-label={labels.next} disabled={edges.end} onClick={() => move(1)}>
          <svg viewBox="0 0 24 24" aria-hidden="true"><path d="M9 5l7 7-7 7" /></svg>
        </button>
      </div>
      <div className="app-shelf" id="app-shelf" ref={shelf} onScroll={measure}>
        {children}
      </div>
    </>
  );
}
