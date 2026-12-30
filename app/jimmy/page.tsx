import type { Metadata } from "next";
import { getMessages } from "@/lib/i18n-server";
import { getListeningCard } from "@/lib/listening-server";
import { earlierCovers } from "./covers";
import "./wall.css";
import { Wall } from "./Wall";

// A page for Aldo to choose from: fifteen shaders on the music card. Not linked, not in the sitemap, and to be deleted
// together with this folder once he has chosen (docs/listening.md).
export const dynamic = "force-dynamic";

export const metadata: Metadata = {
  title: "Fifteen music cards",
  description: "Fifteen looks for the music card.",
  robots: { index: false, follow: false },
  alternates: null,
  openGraph: null,
  twitter: null,
};

export default async function JimmyPage() {
  const song = await getListeningCard("en");
  const text = getMessages("en");
  const earlier = await earlierCovers(song?.videoId ?? null);
  return (
    <div className="cork-page wrap wall-page" lang="en" dir="ltr">
      <h1>Fifteen music cards</h1>
      <p className="wall-intro">
        Press play on a card, then press <b>Next song</b> to see its cover change. Every card has a number: that is all I need to
        know which one you like.
      </p>
      <Wall
        initial={song}
        earlier={earlier.map((_, n) => `/jimmy/cover/${n}`)}
        labels={{
          mine: text["home.listeningMine"],
          now: text["home.listeningNow"],
          last: text["home.listeningLast"],
          lastPlain: text["home.listeningLastPlain"],
          play: text["home.listeningPlay"],
          pause: text["home.listeningPause"],
          close: text["home.listeningClose"],
          waiting: text["home.listeningWaiting"],
          stopped: text["home.listeningStopped"],
          refused: text["home.listeningRefused"],
        }}
      />
    </div>
  );
}
