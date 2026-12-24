"use client";

import Image from "next/image";
import { useEffect, useRef, useState, type SyntheticEvent } from "react";
import {
  LISTENING_POLL_MS,
  RADIO_PLAYS_EVENT,
  SONG_PLAYS_EVENT,
  startSecond,
  type ListeningCardData,
} from "@/lib/listening";
import { Arrow } from "./Marks";

const YOUTUBE = "https://www.youtube-nocookie.com";

export interface ListeningLabels {
  mine: string;
  now: string;
  last: string;
  lastPlain: string;
  play: string;
  close: string;
  open: string;
  privacy: string;
}

const songName = (song: ListeningCardData) => [song.title, song.artists].filter(Boolean).join(" – ");
const musicUrl = (song: ListeningCardData) => `https://music.youtube.com/watch?v=${song.videoId}`;

// Not inline: next/image loads the picture again whenever this function changes.
const hideCover = (event: SyntheticEvent<HTMLImageElement>) => {
  event.currentTarget.style.visibility = "hidden";
};

/** What Aldo himself has on (docs/listening.md). Nothing of YouTube loads before the visitor presses play. */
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
  // The song a visitor started: the card stays on it until they close it.
  const [playing, setPlaying] = useState<ListeningCardData | null>(null);
  const [startSec, setStartSec] = useState(0);
  const [refused, setRefused] = useState<string | null>(null);
  const nowForSec = useRef(initial?.nowForSec ?? 0);
  const answeredAt = useRef(0);

  useEffect(() => {
    let timer = 0;
    let gone = false;
    let nowUntil = Date.now() + nowForSec.current * 1000;
    answeredAt.current = Date.now();

    const ask = async () => {
      window.clearTimeout(timer);
      if (document.visibilityState !== "visible") return;
      try {
        const response = await fetch(`/api/listening?lang=${locale}`, {
          cache: "no-store",
          signal: AbortSignal.timeout(10_000),
        });
        if (!response.ok) throw new Error(String(response.status));
        const { card } = (await response.json()) as { card: ListeningCardData | null };
        if (gone) return;
        nowUntil = Date.now() + (card?.nowForSec ?? 0) * 1000;
        answeredAt.current = Date.now();
        setLatest(card);
      } catch {
        // No answer: keep the card, but stop saying "now" once that can no longer be known.
        if (gone) return;
        if (Date.now() > nowUntil) {
          setLatest((card) => (card?.status === "now" ? { ...card, status: "last", ago: null } : card));
        }
      }
      window.clearTimeout(timer);
      timer = window.setTimeout(ask, LISTENING_POLL_MS);
    };

    timer = window.setTimeout(ask, LISTENING_POLL_MS);
    document.addEventListener("visibilitychange", ask);
    return () => {
      gone = true;
      window.clearTimeout(timer);
      document.removeEventListener("visibilitychange", ask);
    };
  }, [locale]);

  // Someone turned the radio on: our song stops, never two at once.
  useEffect(() => {
    const stop = () => setPlaying(null);
    window.addEventListener(RADIO_PLAYS_EVENT, stop);
    return () => window.removeEventListener(RADIO_PLAYS_EVENT, stop);
  }, []);

  const song = playing ?? latest;
  if (!song) return null;

  const isLatest = latest?.videoId === song.videoId;
  const onNow = !isLatest && latest?.status === "now" ? latest : null;
  const canPlay = song.embeddable !== false && refused !== song.videoId;

  const toggle = () => {
    if (!playing) {
      window.dispatchEvent(new Event(SONG_PLAYS_EVENT));
      // Tune in about where Aldo is, like a radio.
      setStartSec(startSecond(song, (Date.now() - answeredAt.current) / 1000));
    }
    setPlaying(playing ? null : song);
  };

  return (
    <aside className={`listening-card${playing ? " is-open" : ""}`} aria-label={labels.mine}>
      <span className="cork-pin-tape" aria-hidden="true" />
      <span className="handwritten cork-stamp" aria-hidden="true">
        {labels.mine}
      </span>
      <div className="listening-row">
        <div className={`listening-song${song.videoId === initial?.videoId ? "" : " is-new"}`} key={song.videoId}>
          <span className="listening-sleeve" aria-hidden="true">
            <span className="listening-disc" />
            <span className="listening-cover">
              {song.coverUrl ? (
                <Image
                  src={song.coverUrl}
                  alt=""
                  width={96}
                  height={96}
                  loading="eager"
                  unoptimized
                  onError={hideCover}
                />
              ) : null}
            </span>
          </span>
          <div className="listening-text">
            {isLatest && latest ? (
              <p className={`listening-state${latest.status === "now" ? " is-now" : ""}`}>
                {latest.status === "now" ? (
                  <span className="listening-bars" aria-hidden="true">
                    <i />
                    <i />
                    <i />
                  </span>
                ) : null}
                <span>
                  {latest.status === "now"
                    ? labels.now
                    : latest.ago
                      ? labels.last.replace("{time}", latest.ago)
                      : labels.lastPlain}
                </span>
              </p>
            ) : null}
            <p className="listening-title" title={song.title}>
              <bdi>{song.title}</bdi>
            </p>
            {song.artists ? (
              <p className="listening-artist" title={song.artists}>
                <bdi>{song.artists}</bdi>
              </p>
            ) : null}
            <a className={`listening-link${canPlay ? "" : " is-only"}`} href={musicUrl(song)} target="_blank" rel="noopener">
              <span>{labels.open}</span> <Arrow diagonal />
            </a>
          </div>
        </div>
        {playing || canPlay ? (
          <button
            type="button"
            className="listening-button"
            onClick={toggle}
            aria-label={playing ? labels.close : `${labels.play}, ${songName(song)}`}
            title={playing ? labels.close : labels.privacy}
          >
            <svg aria-hidden="true" width="22" height="22" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.4" strokeLinecap="round" strokeLinejoin="round">
              {playing ? <path d="M6 6l12 12M18 6 6 18" /> : <path d="M8.5 5.5v13l10.5-6.5z" fill="currentColor" />}
            </svg>
          </button>
        ) : null}
      </div>
      {playing ? (
        <>
          <div className="listening-player">
            {canPlay ? (
              <YouTubePlayer
                key={playing.videoId}
                song={playing}
                startSec={startSec}
                locale={locale}
                onRefused={() => setRefused(playing.videoId)}
              />
            ) : (
              <a className="listening-instead" href={musicUrl(playing)} target="_blank" rel="noopener">
                {labels.open} <Arrow diagonal />
              </a>
            )}
          </div>
          <p className="listening-on-now">
            {onNow ? (
              <>
                {labels.now}: <bdi>{songName(onNow)}</bdi>
              </>
            ) : null}
          </p>
        </>
      ) : null}
    </aside>
  );
}

/**
 * YouTube's own player with its own controls. It is asked for errors with the messages its iframe API uses,
 * so no YouTube script runs on this page.
 */
function YouTubePlayer({
  song,
  startSec,
  locale,
  onRefused,
}: {
  song: ListeningCardData;
  startSec: number;
  locale: string;
  onRefused: () => void;
}) {
  const frame = useRef<HTMLIFrameElement>(null);
  const greeting = useRef(0);
  const refusedRef = useRef(onRefused);
  useEffect(() => {
    refusedRef.current = onRefused;
  });

  const say = (message: object) =>
    frame.current?.contentWindow?.postMessage(JSON.stringify({ ...message, id: 1, channel: "widget" }), YOUTUBE);

  useEffect(() => {
    const onMessage = (event: MessageEvent) => {
      if (event.origin !== YOUTUBE || event.source !== frame.current?.contentWindow) return;
      window.clearInterval(greeting.current);
      try {
        if (JSON.parse(event.data).event === "onError") refusedRef.current();
      } catch {
        // Not one of the player's messages.
      }
    };
    window.addEventListener("message", onMessage);
    return () => {
      window.clearInterval(greeting.current);
      window.removeEventListener("message", onMessage);
    };
  }, []);

  const greet = () => {
    let tries = 0;
    window.clearInterval(greeting.current);
    greeting.current = window.setInterval(() => {
      if (++tries > 20) window.clearInterval(greeting.current);
      say({ event: "listening" });
      say({ event: "command", func: "addEventListener", args: ["onError"] });
    }, 250);
  };

  const query = new URLSearchParams({
    autoplay: "1",
    playsinline: "1",
    rel: "0",
    enablejsapi: "1",
    origin: window.location.origin,
    hl: locale,
    ...(startSec > 0 ? { start: String(startSec) } : {}),
  });
  return (
    <iframe
      ref={frame}
      src={`${YOUTUBE}/embed/${song.videoId}?${query}`}
      title={songName(song)}
      allow="autoplay; encrypted-media; picture-in-picture; fullscreen"
      referrerPolicy="strict-origin-when-cross-origin"
      allowFullScreen
      onLoad={greet}
    />
  );
}
