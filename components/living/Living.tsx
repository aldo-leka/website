"use client";

import { usePathname } from "next/navigation";
import { useEffect, useRef } from "react";
import "./living.css";
import { LivingBody } from "./engine";

declare global {
  interface Window {
    livingBody?: LivingBody;
  }
}

/** The body of the whole site (docs/living.md). When it cannot run, the page is the ordinary one. */
export function Living() {
  const canvas = useRef<HTMLCanvasElement>(null);
  const over = useRef<HTMLCanvasElement>(null);
  const body = useRef<LivingBody | null>(null);
  const path = usePathname();
  const first = useRef(path);

  useEffect(() => {
    const root = document.documentElement;
    if (!canvas.current || !over.current || root.dataset.living === undefined) return;
    const giveUp = () => {
      body.current?.stop();
      body.current = null;
      delete root.dataset.living;
    };
    try {
      body.current = window.livingBody = new LivingBody(canvas.current, over.current, giveUp);
    } catch (reason) {
      console.warn("The living page stays still:", reason);
      giveUp();
    }
    return () => {
      body.current?.stop();
      body.current = null;
    };
  }, []);

  useEffect(() => {
    if (first.current === path) return;
    first.current = path;
    body.current?.turnPage();
  }, [path]);

  return (
    <>
      <div className="living" aria-hidden="true">
        <canvas ref={canvas} width={1} height={1} />
      </div>
      <div className="living is-over" aria-hidden="true">
        <canvas ref={over} width={1} height={1} />
      </div>
    </>
  );
}
