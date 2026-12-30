"use client";

import Image from "next/image";
import { useCallback, useEffect, useLayoutEffect, useRef, useState } from "react";
import { CardEffect } from "@/components/card-effect/CardEffect";
import type { ListeningLabels } from "@/components/ListeningCard";
import { ListenAlong, type AlongView } from "@/lib/listen-along";
import { LISTENING_POLL_MS, songEnd, type ListeningCardData } from "@/lib/listening";
import { makeTube } from "@/lib/listening-tube";
import { versions } from "./shaders";

const TICK_MS = 250;
const CLOSED: AlongView = { phase: "closed", song: null, following: false, clear: false, refused: null, stopped: false };
/** How long an earlier cover stays before the real one comes back. */
const VISIT_MS = 4200;
/** Without sound the cover makes room after about as long as YouTube needs. */
const SILENT_CLEAR_MS = 3600;

const songName = (song: ListeningCardData) => [song.title, song.artists].filter(Boolean).join(" – ");
/** Safari, and every browser on an iPhone: only a player that is already there may make sound on the first tap. */
const needsPlayerFirst = () => "GestureEvent" in window;

/** A card that is open without YouTube, because the song may not play on other sites: the looks can be judged all the same. */
interface Silent {
  song: ListeningCardData;
  since: number;
  /** Seconds of the song when it was opened. */
  from: number;
  runs: boolean;
  clear: boolean;
}

/**
 * Fifteen times the music card (components/ListeningCard.tsx), each with its own shader, around one and the same visitor:
 * one ListenAlong, one YouTube player. The player lies on the page and moves to the card that is pressed.
 */
export function Wall({ initial, earlier, labels }: { initial: ListeningCardData | null; earlier: string[]; labels: ListeningLabels }) {
  const [latest, setLatest] = useState(initial);
  const [view, setView] = useState(CLOSED);
  const [silent, setSilent] = useState<Silent | null>(null);
  const [active, setActive] = useState<number | null>(null);
  const [visit, setVisit] = useState<{ card: number; cover: number } | null>(null);
  const [near, setNear] = useState(0);
  const wall = useRef<HTMLDivElement>(null);
  const screen = useRef<HTMLDivElement>(null);
  const first = useRef(initial);
  const session = useRef<{ along: ListenAlong; prepare: (videoId: string) => void } | null>(null);
  const silentNow = useRef<Silent | null>(null);
  const visits = useRef(0);
  const visitTimer = useRef(0);

  const openSilent = useCallback((song: ListeningCardData, from = 0) => {
    const next = { song, since: Date.now(), from: song.status === "now" ? (song.atSec ?? 0) : from, runs: true, clear: false };
    silentNow.current = next;
    setSilent(next);
  }, []);
  const closeSilent = useCallback(() => {
    silentNow.current = null;
    setSilent(null);
  }, []);

  useEffect(() => {
    let timer = 0;
    let gone = false;
    let nowUntil = Date.now() + (first.current?.nowForSec ?? 0) * 1000;

    const ask = async () => {
      window.clearTimeout(timer);
      if (document.visibilityState !== "visible" && !along.busy) return;
      try {
        const response = await fetch("/api/listening?lang=en", { cache: "no-store", signal: AbortSignal.timeout(10_000) });
        if (!response.ok) throw new Error(String(response.status));
        const { card: answer } = (await response.json()) as { card: ListeningCardData | null };
        if (gone) return;
        nowUntil = Date.now() + (answer?.nowForSec ?? 0) * 1000;
        setLatest(answer);
        along.heard(answer);
        // The silent card goes with him too.
        if (answer && silentNow.current?.runs && answer.status === "now" && answer.videoId !== silentNow.current.song.videoId) openSilent(answer);
      } catch {
        if (gone) return;
        if (Date.now() > nowUntil) setLatest((was) => (was?.status === "now" ? { ...was, status: "last", ago: null } : was));
        along.unheard();
      }
      window.clearTimeout(timer);
      timer = window.setTimeout(ask, along.askAgainMs);
    };

    let phase = CLOSED.phase;
    let lastSong: ListeningCardData | null = null;
    const tube = makeTube(() => screen.current, "en", {
      onError: (videoId) => along.error(videoId),
      onHeld: () => along.held(),
      onFail: () => along.fail(),
    });
    const along = new ListenAlong(
      tube,
      (next) => {
        const was = phase;
        phase = next.phase;
        setView(next);
        // YouTube has just refused the song: the card stays open, without sound.
        if (was !== "closed" && next.phase === "closed" && next.refused && lastSong) openSilent(lastSong);
        if (next.song) lastSong = next.song;
        if (next.phase === was) return;
        window.clearTimeout(timer);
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
  }, [openSilent]);

  const progress = useCallback(() => {
    const quiet = silentNow.current;
    if (!quiet) return session.current?.along.progress ?? null;
    const length = quiet.song.joinUntilSec ? songEnd(quiet.song.joinUntilSec) : 240;
    const at = quiet.from + (quiet.runs ? (Date.now() - quiet.since) / 1000 : 0);
    return Math.min(1, at / length);
  }, []);

  const playing = view.song !== null;
  useEffect(() => {
    if (!playing) return;
    const timer = window.setInterval(() => session.current?.along.tick(), TICK_MS);
    return () => window.clearInterval(timer);
  }, [playing]);

  const silentSince = silent?.runs && !silent.clear ? silent.since : null;
  useEffect(() => {
    if (silentSince === null) return;
    const timer = window.setTimeout(() => setSilent((was) => was && { ...was, clear: true }), SILENT_CLEAR_MS);
    return () => window.clearTimeout(timer);
  }, [silentSince]);

  useEffect(() => () => window.clearTimeout(visitTimer.current), []);

  // Apple's browsers: the player waits, silent and stopped, in the sleeve of the card in the middle of the screen.
  useEffect(() => {
    if (!wall.current || !needsPlayerFirst()) return;
    const watcher = new IntersectionObserver(
      (entries) => {
        for (const entry of entries) if (entry.isIntersecting) setNear(Number((entry.target as HTMLElement).dataset.n));
      },
      { rootMargin: "-40% 0px -40% 0px" },
    );
    wall.current.querySelectorAll("[data-n]").forEach((one) => watcher.observe(one));
    return () => watcher.disconnect();
  }, []);
  const canPlay = !!latest && (session.current?.along.canPlay(latest) ?? latest.embeddable !== false);
  const readyFor = canPlay && active === null ? latest.videoId : null;
  useEffect(() => {
    if (readyFor && needsPlayerFirst()) session.current?.prepare(readyFor);
  }, [readyFor]);

  // The one player lies in the sleeve of the card that is open.
  const at = active ?? near;
  useLayoutEffect(() => {
    const box = wall.current;
    if (!box) return;
    const put = () => {
      const sleeve = box.querySelector<HTMLElement>(`[data-n="${at}"] .listening-cover`);
      if (!sleeve || !screen.current) return;
      const from = box.getBoundingClientRect();
      const to = sleeve.getBoundingClientRect();
      const { style } = screen.current;
      style.left = `${to.left - from.left + (to.width - sleeve.offsetWidth) / 2}px`;
      style.top = `${to.top - from.top + (to.height - sleeve.offsetHeight) / 2}px`;
      style.width = `${sleeve.offsetWidth}px`;
      style.height = `${sleeve.offsetHeight}px`;
    };
    put();
    const watcher = new ResizeObserver(put);
    watcher.observe(box);
    return () => watcher.disconnect();
  }, [at, active]);

  const press = (n: number) => {
    const along = session.current?.along;
    if (!along) return;
    if (active === n && silent) {
      const next = silent.runs
        ? { ...silent, runs: false, clear: false, from: silent.from + (Date.now() - silent.since) / 1000 }
        : { ...silent, runs: true, clear: false, since: Date.now() };
      silentNow.current = next;
      setSilent(next);
      return;
    }
    if (active === n && view.phase !== "closed") return along.toggle();
    if (!latest) return;
    endVisit();
    setActive(n);
    if (along.canPlay(latest)) {
      closeSilent();
      along.press(latest);
    } else {
      along.close();
      openSilent(latest);
    }
  };
  const close = () => {
    endVisit();
    closeSilent();
    session.current?.along.close();
    setActive(null);
  };

  const endVisit = () => {
    window.clearTimeout(visitTimer.current);
    setVisit(null);
  };
  /** Shows the change to another song with a cover from before, and then the change back. */
  const nextSong = (n: number) => {
    if (!earlier.length) return;
    const again = visit?.card === n;
    setVisit({ card: n, cover: visits.current++ % earlier.length });
    window.clearTimeout(visitTimer.current);
    visitTimer.current = window.setTimeout(() => setVisit(null), VISIT_MS);
    if (active !== n || again) return;
    // As in real life: a new song starts under its cover, and YouTube's picture comes back after it.
    if (silent) setSilent({ ...silent, clear: false, since: silent.since + 1 });
    else if (view.phase === "playing" && latest) session.current?.along.press(latest);
  };

  if (!latest) return <p className="wall-intro">There is no song on the card right now. Come back when I have had something on.</p>;

  return (
    <>
      {canPlay ? null : (
        <p className="wall-intro wall-silent" role="status">
          The song that is on now may not play on other websites. The cards open without sound until the next one.
        </p>
      )}
      <div className="wall" ref={wall}>
        {versions.map(({ name, note, shader }, i) => {
          const mine = active === i;
          const quiet = mine ? silent : null;
          const phase = mine && !quiet ? view.phase : "closed";
          const song = (mine ? (quiet?.song ?? view.song) : null) ?? latest;
          const open = mine && (!!quiet || view.song !== null);
          const runs = quiet ? quiet.runs : phase === "starting" || phase === "playing";
          const stops = runs || phase === "waiting";
          const clear = quiet ? quiet.clear : mine && view.clear;
          const coverUrl = visit?.card === i ? earlier[visit.cover] : song.coverUrl;
          const isLatest = latest.videoId === song.videoId;
          const isOn = latest.status === "now";
          const news = phase === "waiting" ? labels.waiting : mine && view.stopped && !isOn ? labels.stopped : null;
          return (
            <section className="wall-item" key={shader.id} data-n={i} aria-labelledby={`wall-${shader.id}`}>
              <h2 id={`wall-${shader.id}`}>
                <span className="wall-number">{i + 1}.</span> {name}
              </h2>
              <p className="wall-note">{note}</p>
              <aside className={`listening-card${open ? " is-open" : ""}`} aria-label={`${labels.mine}, ${i + 1}, ${name}`}>
                <CardEffect
                  shader={shader}
                  seed={i * 3.7 + 1}
                  progress={mine ? progress : NOTHING}
                  coverUrl={coverUrl}
                  open={open}
                  runs={runs}
                  clear={clear}
                />
                <span className="handwritten cork-stamp" aria-hidden="true">
                  {labels.mine}
                </span>
                <div className="listening-stage">
                  <span className={`listening-sleeve${open ? "" : " can-play"}`} onClick={open ? undefined : () => press(i)}>
                    <span className={`listening-disc${runs ? " is-turning" : ""}`} aria-hidden="true" />
                    <span className="listening-cover">
                      <span className="listening-screen">
                        {quiet && song.coverUrl ? <Image src={song.coverUrl} alt="" width={212} height={212} unoptimized /> : null}
                      </span>
                      <span className={`listening-art${clear ? " is-away" : ""}`} key={coverUrl} aria-hidden="true">
                        {coverUrl ? <Image src={coverUrl} alt="" width={96} height={96} loading="lazy" unoptimized /> : null}
                      </span>
                    </span>
                  </span>
                </div>
                {open ? (
                  <span className="listening-line" aria-hidden="true">
                    <span />
                  </span>
                ) : null}
                <div className="listening-text" key={song.videoId}>
                  <p className={`listening-state${!news && isLatest && isOn ? " is-now" : ""}`}>
                    {news ? (
                      <span>{news}</span>
                    ) : isLatest ? (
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
                <button
                  type="button"
                  className="listening-button"
                  onClick={() => press(i)}
                  aria-label={stops ? labels.pause : `${labels.play}, ${songName(song)}`}
                  title={stops ? labels.pause : labels.play}
                >
                  <svg aria-hidden="true" width="22" height="22" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.4" strokeLinecap="round" strokeLinejoin="round">
                    {stops ? <path d="M8.5 6v12M15.5 6v12" strokeWidth="3.4" /> : <path d="M8.5 5.5v13l10.5-6.5z" fill="currentColor" />}
                  </svg>
                </button>
                {open ? (
                  <>
                    <p className="listening-on-now">
                      {!quiet && !isLatest && isOn && session.current?.along.canPlay(latest) ? (
                        <button type="button" onClick={() => session.current?.along.press(latest)}>
                          {labels.now}: <bdi>{songName(latest)}</bdi>
                        </button>
                      ) : quiet ? (
                        labels.refused
                      ) : null}
                    </p>
                    <button type="button" className="listening-close" onClick={close} aria-label={labels.close} title={labels.close}>
                      <svg aria-hidden="true" width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.2" strokeLinecap="round">
                        <path d="M6 6l12 12M18 6 6 18" />
                      </svg>
                    </button>
                  </>
                ) : null}
              </aside>
              {earlier.length ? (
                <button type="button" className="wall-next" onClick={() => nextSong(i)}>
                  Next song
                </button>
              ) : null}
            </section>
          );
        })}
        {/* YouTube's player lives in here; React leaves it alone. */}
        <div className={`wall-screen${playing && active !== null ? " is-on" : ""}${view.clear ? " is-clear" : ""}`} ref={screen} inert={!playing} />
      </div>
    </>
  );
}

const NOTHING = () => null;
