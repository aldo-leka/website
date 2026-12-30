"use client";

import dynamic from "next/dynamic";
import Image from "next/image";
import { useCallback, useEffect, useRef, useState, type SyntheticEvent } from "react";
import { ListenAlong, type AlongView } from "@/lib/listen-along";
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
  close: string;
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
  const button = useRef<HTMLButtonElement>(null);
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

  const open = view.song !== null;
  useEffect(() => {
    if (!open) return;
    const timer = window.setInterval(() => {
      const along = session.current?.along;
      along?.tick();
      if (line.current) line.current.style.transform = `scaleX(${along?.progress ?? 0})`;
    }, TICK_MS);
    return () => window.clearInterval(timer);
  }, [open]);

  const song = view.song ?? latest;
  const canPlay = !!song && (session.current?.along.canPlay(song) ?? song.embeddable !== false);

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

  const press = useCallback(() => {
    const along = session.current?.along;
    if (!along) return;
    if (along.view.phase !== "closed") along.toggle();
    else if (latest) along.press(latest);
  }, [latest]);

  const progress = useCallback(() => session.current?.along.progress ?? null, []);

  if (!song) return null;

  const { phase } = view;
  const runs = phase === "starting" || phase === "playing";
  const isLatest = latest?.videoId === song.videoId;
  const isOn = latest?.status === "now";
  const onNow = open && !isLatest && isOn ? latest : null;
  const isNew = song.videoId === initial?.videoId ? "" : " is-new";
  const news =
    phase === "waiting"
      ? labels.waiting
      : view.stopped && !isOn
        ? labels.stopped
        : view.refused === song.videoId
          ? labels.refused
          : null;

  return (
    <aside ref={card} className={`listening-card${open ? " is-open" : ""}`} aria-label={labels.mine}>
      <CardEffect progress={progress} coverUrl={song.coverUrl} open={open} runs={runs} clear={view.clear} />
      <span className="handwritten cork-stamp" aria-hidden="true">
        {labels.mine}
      </span>
      <div className="listening-stage">
        {/* The button does the same for keyboards and screen readers. */}
        <span className={`listening-sleeve${!open && canPlay ? " can-play" : ""}`} onClick={!open && canPlay ? press : undefined}>
          <span className={`listening-disc${runs ? " is-turning" : ""}`} aria-hidden="true" />
          <span className="listening-cover">
            {/* YouTube's player lives in here; React leaves it alone. */}
            <span className="listening-screen" ref={screen} inert={!open} />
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
        <p className={`listening-state${!news && isLatest && isOn ? " is-now" : ""}`}>
          {news ? (
            <span>{news}</span>
          ) : isLatest && latest ? (
            <>
              {isOn ? (
                <span className="listening-bars" aria-hidden="true">
                  <i />
                  <i />
                  <i />
                </span>
              ) : null}
              <span>{isOn ? labels.now : latest.ago ? labels.last.replace("{time}", latest.ago) : labels.lastPlain}</span>
            </>
          ) : null}
        </p>
        <p className="listening-title" title={song.title}>
          <bdi>{song.title}</bdi>
        </p>
        <p className="listening-artist" title={song.artists}>
          <bdi>{song.artists}</bdi>
        </p>
      </div>
      {open || canPlay ? (
        <button
          ref={button}
          type="button"
          className="listening-button"
          onClick={press}
          aria-label={runs || phase === "waiting" ? labels.pause : `${labels.play}, ${songName(song)}`}
          title={runs || phase === "waiting" ? labels.pause : labels.play}
        >
          <svg aria-hidden="true" width="22" height="22" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.4" strokeLinecap="round" strokeLinejoin="round">
            {runs || phase === "waiting" ? (
              <path d="M8.5 6v12M15.5 6v12" strokeWidth="3.4" />
            ) : (
              <path d="M8.5 5.5v13l10.5-6.5z" fill="currentColor" />
            )}
          </svg>
        </button>
      ) : null}
      {open ? (
        <>
          <p className="listening-on-now">
            {phase === "waiting" && isOn && isLatest && !canPlay ? labels.refused : null}
            {onNow && session.current?.along.canPlay(onNow) ? (
              <button type="button" onClick={() => session.current?.along.press(onNow)}>
                {labels.now}: <bdi>{songName(onNow)}</bdi>
              </button>
            ) : onNow ? (
              <>
                {labels.now}: <bdi>{songName(onNow)}</bdi>
              </>
            ) : null}
          </p>
          <button
            type="button"
            className="listening-close"
            onClick={() => {
              session.current?.along.close();
              button.current?.focus({ preventScroll: true });
            }}
            aria-label={labels.close}
            title={labels.close}
          >
            <svg aria-hidden="true" width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.2" strokeLinecap="round">
              <path d="M6 6l12 12M18 6 6 18" />
            </svg>
          </button>
        </>
      ) : null}
      <span className="sr-only" role="status">
        {news}
      </span>
    </aside>
  );
}
