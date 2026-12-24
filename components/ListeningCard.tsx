"use client";

import Image from "next/image";
import { useEffect, useRef, useState, type SyntheticEvent } from "react";
import { LISTENING_POLL_MS, startSecond, type ListeningCardData } from "@/lib/listening";

const YOUTUBE = "https://www.youtube-nocookie.com";

export interface ListeningLabels {
  mine: string;
  now: string;
  last: string;
  lastPlain: string;
  play: string;
  close: string;
  privacy: string;
}

const songName = (song: ListeningCardData) => [song.title, song.artists].filter(Boolean).join(" – ");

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

  const song = playing ?? latest;
  if (!song) return null;

  const isLatest = latest?.videoId === song.videoId;
  const onNow = !isLatest && latest?.status === "now" ? latest : null;
  const canPlay = song.embeddable !== false;
  const isNew = song.videoId === initial?.videoId ? "" : " is-new";

  const toggle = () => {
    // Tune in about where Aldo is, like a radio.
    if (!playing) setStartSec(startSecond(song, (Date.now() - answeredAt.current) / 1000));
    setPlaying(playing ? null : song);
  };

  return (
    <aside className={`listening-card${playing ? " is-open" : ""}`} aria-label={labels.mine}>
      <span className="handwritten cork-stamp" aria-hidden="true">
        {labels.mine}
      </span>
      <div className="listening-stage">
        {playing ? (
          <iframe
            key={playing.videoId}
            src={playerUrl(playing, startSec, locale)}
            title={songName(playing)}
            allow="autoplay; encrypted-media; picture-in-picture; fullscreen"
            referrerPolicy="strict-origin-when-cross-origin"
            allowFullScreen
          />
        ) : (
          // The button does the same for keyboards and screen readers.
          <span
            className={`listening-sleeve${canPlay ? " can-play" : ""}${isNew}`}
            key={song.videoId}
            aria-hidden="true"
            onClick={canPlay ? toggle : undefined}
          >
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
        )}
      </div>
      <div className={`listening-text${isNew}`} key={song.videoId}>
        <p className={`listening-state${isLatest && latest?.status === "now" ? " is-now" : ""}`}>
          {isLatest && latest ? (
            <>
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
      {playing ? (
        <p className="listening-on-now">
          {onNow ? (
            <>
              {labels.now}: <bdi>{songName(onNow)}</bdi>
            </>
          ) : null}
        </p>
      ) : null}
    </aside>
  );
}

/** YouTube's own player with its own controls; when a song may not play here, YouTube says so itself. */
function playerUrl(song: ListeningCardData, startSec: number, locale: string) {
  const query = new URLSearchParams({
    autoplay: "1",
    playsinline: "1",
    rel: "0",
    hl: locale,
    ...(startSec > 0 ? { start: String(startSec) } : {}),
  });
  return `${YOUTUBE}/embed/${song.videoId}?${query}`;
}
