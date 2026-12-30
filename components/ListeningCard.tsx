"use client";

import dynamic from "next/dynamic";
import Image from "next/image";
import { useCallback, useEffect, useRef, useState, type SyntheticEvent } from "react";
import { Film } from "@/components/Film";
import { ListenAlong, songOnCard, type AlongView } from "@/lib/listen-along";
import { LISTENING_POLL_MS, type ListeningCardData } from "@/lib/listening";
import { makeTube } from "@/lib/listening-tube";

/** The hologram on the card: only in the browser, and the card is the ordinary one until it is there. */
const CardEffect = dynamic(() => import("./card-effect/Chosen"), { ssr: false });

const TICK_MS = 250;
const CLOSED: AlongView = { phase: "closed", song: null, following: false, clear: false, refused: null, stopped: false };

export interface ListeningLabels {
  mine: string;
  now: string;
  last: string;
  lastPlain: string;
  play: string;
  pause: string;
  on: string;
  waiting: string;
  stopped: string;
  refused: string;
}

const songName = (song: ListeningCardData) => [song.title, song.artists].filter(Boolean).join(" – ");

// Not inline: next/image loads the picture again whenever this function changes.
const hideCover = (event: SyntheticEvent<HTMLImageElement>) => {
  event.currentTarget.style.visibility = "hidden";
};

/** Safari, and every browser on an iPhone: only a player that is already there may make sound on the first tap. */
const needsPlayerFirst = () => "GestureEvent" in window;

/** What Aldo himself has on, and listening along with him (docs/listening.md). The rules are in lib/listen-along.ts. */
/**
 * A line that can always be read to its end (Aldo, 30 December 2026: never a bare "…"): the title may take a second line,
 * and what is longer still rolls by, slowly.
 */
function Whole({ className, text }: { className: string; text: string }) {
  const line = useRef<HTMLParagraphElement>(null);
  useEffect(() => {
    const room = line.current;
    const words = room?.firstElementChild;
    if (!room || !words) return;
    const fit = () => {
      delete room.dataset.rolls;
      const over = Math.max(words.getBoundingClientRect().height - room.getBoundingClientRect().height, room.scrollHeight - room.clientHeight);
      if (over < 4 && room.scrollWidth <= room.clientWidth + 1) return;
      room.dataset.rolls = "";
      // 16: the soft ends of the line.
      const way = (words as HTMLElement).offsetWidth - room.clientWidth + 16;
      room.style.setProperty("--way", `${Math.round(getComputedStyle(room).direction === "rtl" ? way : -way)}px`);
      room.style.setProperty("--roll", `${Math.round(way / 22) + 5}s`);
    };
    const sizes = new ResizeObserver(fit);
    sizes.observe(room.parentElement!);
    void document.fonts?.ready.then(fit);
    return () => sizes.disconnect();
  }, [text]);
  return (
    <p ref={line} className={className}>
      <bdi>{text}</bdi>
    </p>
  );
}

export function ListeningCard({
  initial,
  locale,
  labels,
}: {
  initial: ListeningCardData | null;
  locale: string;
  labels: ListeningLabels;
}) {
  const [latest, setLatest] = useState(initial);
  const [view, setView] = useState(CLOSED);
  const [inSight, setInSight] = useState(false);
  const card = useRef<HTMLElement>(null);
  const screen = useRef<HTMLSpanElement>(null);
  const line = useRef<HTMLSpanElement>(null);
  const first = useRef(initial);
  const session = useRef<{ along: ListenAlong; prepare: (videoId: string) => void } | null>(null);

  useEffect(() => {
    let timer = 0;
    let gone = false;
    let nowUntil = Date.now() + (first.current?.nowForSec ?? 0) * 1000;

    const ask = async () => {
      window.clearTimeout(timer);
      if (document.visibilityState !== "visible" && !along.busy) return;
      try {
        const response = await fetch(`/api/listening?lang=${locale}`, {
          cache: "no-store",
          signal: AbortSignal.timeout(10_000),
        });
        if (!response.ok) throw new Error(String(response.status));
        const { card: answer } = (await response.json()) as { card: ListeningCardData | null };
        if (gone) return;
        nowUntil = Date.now() + (answer?.nowForSec ?? 0) * 1000;
        setLatest(answer);
        along.heard(answer);
      } catch {
        // No answer: keep the card, but stop saying "now" once that can no longer be known.
        if (gone) return;
        if (Date.now() > nowUntil) {
          setLatest((was) => (was?.status === "now" ? { ...was, status: "last", ago: null } : was));
        }
        along.unheard();
      }
      window.clearTimeout(timer);
      timer = window.setTimeout(ask, along.askAgainMs);
    };

    let phase = CLOSED.phase;
    const tube = makeTube(() => screen.current, locale, {
      onError: (videoId) => along.error(videoId),
      onHeld: () => along.held(),
      onFail: () => along.fail(),
    });
    const along = new ListenAlong(
      tube,
      (next) => {
        setView(next);
        if (next.phase === phase) return;
        phase = next.phase;
        window.clearTimeout(timer);
        // A fresh answer before the sound is there, so its place is right; and at once when his next song is due.
        if (phase === "starting" || phase === "waiting") void ask();
        else timer = window.setTimeout(ask, along.askAgainMs);
      },
      first.current,
    );
    session.current = { along, prepare: tube.prepare };

    timer = window.setTimeout(ask, LISTENING_POLL_MS);
    document.addEventListener("visibilitychange", ask);
    return () => {
      gone = true;
      window.clearTimeout(timer);
      document.removeEventListener("visibilitychange", ask);
      along.close();
      tube.close();
      session.current = null;
    };
  }, [locale]);

  const song = songOnCard(view, latest);
  const canPlay = !!song && (session.current?.along.canPlay(song) ?? song.embeddable !== false);
  const { phase } = view;
  const runs = phase === "starting" || phase === "playing";
  const waits = phase === "waiting";
  /** The visitor has a song on, running or not. */
  const open = runs || waits || phase === "paused";

  useEffect(() => {
    if (!open) return;
    const timer = window.setInterval(() => {
      const along = session.current?.along;
      along?.tick();
      if (line.current) line.current.style.transform = `scaleX(${along?.progress ?? 0})`;
    }, TICK_MS);
    return () => window.clearInterval(timer);
  }, [open]);

  const hasCard = song !== null;
  useEffect(() => {
    if (!hasCard || !card.current || !needsPlayerFirst()) return;
    const watcher = new IntersectionObserver(([entry]) => setInSight(entry.isIntersecting));
    watcher.observe(card.current);
    return () => watcher.disconnect();
  }, [hasCard]);
  const readyFor = inSight && !open && canPlay ? song.videoId : null;
  useEffect(() => {
    if (readyFor) session.current?.prepare(readyFor);
  }, [readyFor]);

  const press = useCallback(() => session.current?.along.tap(latest), [latest]);

  const progress = useCallback(() => session.current?.along.progress ?? null, []);

  if (!song) return null;

  const isLatest = latest?.videoId === song.videoId;
  const isOn = latest?.status === "now";
  const onNow = open && !isLatest && isOn ? latest : null;
  const isNew = song.videoId === initial?.videoId ? "" : " is-new";
  const news = waits
    ? // His own song may be one that does not play here: then it is about the one after it.
      isOn && isLatest && !canPlay
      ? labels.refused
      : labels.waiting
    : view.stopped && !isOn
      ? labels.stopped
      : view.refused === song.videoId
        ? labels.refused
        : null;
  const plays = phase === "playing";
  const looks = `${runs ? " is-running" : ""}${view.clear ? " is-clear" : ""}`;

  return (
    <aside ref={card} className={`listening-card${looks}`} data-plays={plays ? "" : undefined} aria-label={labels.mine}>
      <Film />
      {runs ? (
        <span className="listening-gleam" aria-hidden="true">
          <i />
        </span>
      ) : null}
      <CardEffect progress={progress} coverUrl={song.coverUrl} open={open} runs={runs} clear={view.clear} />
      <span className="handwritten cork-stamp" aria-hidden="true">
        {labels.mine}
      </span>
      {/* The whole card is this one button. Only YouTube's picture, while it can be seen, and the link to Aldo's song lie above it. */}
      {open || canPlay ? (
        <button
          type="button"
          className="listening-press"
          onClick={press}
          aria-pressed={runs || waits}
          aria-label={`${labels.play}, ${songName(song)}`}
          title={songName(song)}
        />
      ) : null}
      <div className="listening-stage">
        <span className="listening-sleeve">
          <span className={`listening-disc${runs ? " is-turning" : ""}`} aria-hidden="true" />
          <span className="listening-cover">
            {/* YouTube's player lives in here; React leaves it alone. */}
            <span className="listening-screen" ref={screen} inert={!view.clear} />
            <span className={`listening-art${view.clear ? " is-away" : ""}${isNew}`} key={song.videoId} aria-hidden="true">
              {song.coverUrl ? (
                <Image src={song.coverUrl} alt="" width={96} height={96} loading="eager" unoptimized onError={hideCover} />
              ) : null}
            </span>
          </span>
        </span>
      </div>
      {open ? (
        <span className="listening-line" aria-hidden="true">
          <span ref={line} />
        </span>
      ) : null}
      <div className={`listening-text${isNew}`} key={song.videoId}>
        <p className={`listening-state${!news && !onNow && (plays || (isLatest && isOn)) ? " is-now" : ""}`}>
          {news ? (
            <span>{news}</span>
          ) : onNow && session.current?.along.canPlay(onNow) ? (
            <button type="button" className="listening-join" onClick={() => session.current?.along.press(onNow)}>
              {labels.now}: <bdi>{songName(onNow)}</bdi>
            </button>
          ) : onNow ? (
            <span>
              {labels.now}: <bdi>{songName(onNow)}</bdi>
            </span>
          ) : plays || isLatest ? (
            <>
              {plays || isOn ? (
                <span className="listening-bars" aria-hidden="true">
                  <i />
                  <i />
                  <i />
                </span>
              ) : null}
              <span>
                {plays ? labels.on : isOn ? labels.now : latest?.ago ? labels.last.replace("{time}", latest.ago) : labels.lastPlain}
              </span>
            </>
          ) : null}
        </p>
        <Whole className="listening-title" text={song.title} />
        <Whole className="listening-artist" text={song.artists} />
      </div>
      <span className="sr-only" role="status">
        {news}
      </span>
    </aside>
  );
}
