"use client";

import { useState, type PointerEvent, type ReactNode } from "react";

interface Tip {
  date: string;
  count: string;
  x: number;
  y: number;
}

/** The little label over the square under the mouse. A finger has no hover: there a tap just follows the link. */
export function ActivityHover({ children }: { children: ReactNode }) {
  const [tip, setTip] = useState<Tip | null>(null);

  const follow = (event: PointerEvent<HTMLDivElement>) => {
    if (event.pointerType === "touch") return;
    const square = (event.target as Element).closest<SVGRectElement>("rect[data-date]");
    // Between two squares the last label stays, so it doesn't flicker.
    if (!square) return;
    const { date = "", count = "" } = square.dataset;
    if (tip?.date === date) return;
    const box = event.currentTarget.getBoundingClientRect();
    const at = square.getBoundingClientRect();
    const middle = at.left + at.width / 2 - box.left;
    // Half a label of room on both sides (.activity-tip is at most 200px wide).
    const x = Math.max(100, Math.min(box.width - 100, middle));
    setTip({ date, count, x, y: at.top - box.top });
  };

  return (
    <div className="activity-hover" onPointerMove={follow} onPointerLeave={() => setTip(null)}>
      {children}
      {tip ? (
        <span className="activity-tip" style={{ left: tip.x, top: tip.y }} aria-hidden="true">
          <strong dir="auto">{tip.count}</strong>
          <span dir="auto">{tip.date}</span>
        </span>
      ) : null}
    </div>
  );
}
