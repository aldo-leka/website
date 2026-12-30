"use client";

import { useEffect, useRef } from "react";
import "./card-effect.css";
import { CardPicture, runner, type Showing } from "./runner";
import type { CardShader } from "./shader";

/**
 * A shader on the music card: goes in as the first child of `.listening-card` and draws in place of its cover, record and
 * line (docs/listening.md). Without WebGL the card stays the ordinary one.
 */
export function CardEffect({
  shader,
  seed = 1,
  progress,
  coverUrl,
  open,
  runs,
  clear,
}: Showing & {
  shader: CardShader;
  seed?: number;
  /** How far the song is, from 0 to 1. Must stay the same function. */
  progress: () => number | null;
}) {
  const back = useRef<HTMLCanvasElement>(null);
  const art = useRef<HTMLCanvasElement>(null);
  const picture = useRef<CardPicture | null>(null);

  useEffect(() => {
    const card = back.current?.closest<HTMLElement>(".listening-card");
    if (!card || !back.current || !art.current) return;
    const one = new CardPicture(card, back.current, art.current, shader, seed, progress);
    picture.current = one;
    const remove = runner.add(one);
    return () => {
      remove();
      picture.current = null;
    };
  }, [shader, seed, progress]);

  useEffect(() => {
    picture.current?.show({ coverUrl, open, runs, clear });
  }, [shader, seed, progress, coverUrl, open, runs, clear]);

  return (
    <>
      <canvas ref={back} width={0} height={0} className="effect-back" aria-hidden="true" />
      <canvas ref={art} width={0} height={0} className="effect-art" aria-hidden="true" />
    </>
  );
}
