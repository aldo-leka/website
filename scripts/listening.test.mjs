import test from "node:test";
import assert from "node:assert/strict";
import { joinUntil, listeningState, parseListening, startSecond, timeAgo } from "../lib/listening.ts";

const T = 1_798_104_600;
const DAY = 86_400;
const raw = (over = {}, song = {}) => ({
  v: 1,
  updatedAt: T,
  firstSeenAt: T - 60,
  song: {
    videoId: "CZTe-Gq7F3E", title: "Wow", artists: ["INNA"], album: null, durationSec: 190,
    cover: "CZTe-Gq7F3E.jpg", embeddable: true, ...song,
  },
  ...over,
});
const at = (nowSec, over, song) => listeningState(parseListening(raw(over, song)), nowSec);

test("a song that is on: listening now, until it must have ended or the reader goes quiet", () => {
  const state = at(T);
  assert.equal(state.status, "now");
  assert.equal(state.endedAt, null);
  assert.equal(state.nowUntil, T - 60 + 190 + 45);
  assert.equal(at(T, { firstSeenAt: T - 5 }, { durationSec: 3600 }).nowUntil, T + 180);
});

test("just ended: 45 seconds of grace, then last played, counted from its end", () => {
  const end = T - 60 + 190;
  assert.equal(at(end + 44, { updatedAt: end + 44 }).status, "now");
  const state = at(end + 45, { updatedAt: end + 45 });
  assert.equal(state.status, "last");
  assert.equal(state.endedAt, end);
});

test("an unknown length counts as 240 seconds", () => {
  const now = T - 60 + 240;
  assert.equal(at(now + 44, { updatedAt: now }, { durationSec: null }).status, "now");
  assert.equal(at(now + 46, { updatedAt: now }, { durationSec: null }).endedAt, now);
});

test("a stale file never says now", () => {
  assert.equal(at(T + 179, {}, { durationSec: 3600 }).status, "now");
  const state = at(T + 180, {}, { durationSec: 3600 });
  assert.equal(state.status, "last");
  assert.equal(state.endedAt, T); // Not finished on paper: the last time the reader saw it.
  assert.equal(at(T, { updatedAt: T + 4000 }).status, "last"); // A clock that runs ahead proves nothing.
});

test("an unknown start: last played, without a time", () => {
  const state = at(T, { firstSeenAt: null });
  assert.equal(state.status, "last");
  assert.equal(state.endedAt, null);
  assert.equal(at(T + 8 * DAY, { firstSeenAt: null }), null);
});

test("more than seven days after it ended there is no card", () => {
  const end = T - 60 + 190;
  assert.equal(at(end + 7 * DAY).status, "last");
  assert.equal(at(end + 7 * DAY + 1), null);
});

test("broken files are no card", () => {
  for (const bad of [
    null, 1, "x", [], {}, raw({ v: 2 }), raw({ song: null }), raw({ song: "Wow" }), raw({ updatedAt: "now" }),
    raw({ updatedAt: null }), raw({}, { title: "" }), raw({}, { title: " \u0007 " }), raw({}, { title: 5 }),
    raw({}, { videoId: "short" }), raw({}, { videoId: "../../etc/pw" }), raw({}, { videoId: "CZTe-Gq7F3E\n" }),
  ]) {
    assert.equal(parseListening(bad), null, JSON.stringify(bad));
  }
});

test("strange titles become short plain text", () => {
  const { song } = parseListening(raw({}, {
    title: "A\u202eB\n\u0000 <b>C</b>  \ud800D",
    artists: ["  X ", 7, "", "Y\u2066"],
  }));
  assert.equal(song.title, "A B <b>C</b> \ufffdD");
  assert.equal(song.artists, "X, Y");
  const long = parseListening(raw({}, { title: "🎵".repeat(500), artists: "INNA" })).song;
  assert.equal([...long.title].length, 120);
  assert.ok(long.title.endsWith("🎵…"));
  assert.equal(long.artists, "");
});

test("a cover is only ever the song's own; odd values become unknown", () => {
  for (const cover of ["other.jpg", "../CZTe-Gq7F3E.jpg", "https://i.ytimg.com/x.jpg", null, 3]) {
    assert.equal(parseListening(raw({}, { cover })).song.cover, null);
  }
  const { song } = parseListening(raw({}, { embeddable: "yes", durationSec: -4 }));
  assert.equal(song.embeddable, null);
  assert.equal(song.durationSec, null);
});

test("time ago is in the page's language and never zero", () => {
  assert.equal(timeAgo(-5, "en-GB"), "1 min ago");
  assert.equal(timeAgo(20 * 60 + 59, "en-GB"), "20 min ago");
  assert.equal(timeAgo(3 * 3600, "de"), "vor 3 Std.");
  assert.equal(timeAgo(47 * 3600, "sq"), "1 ditë më parë");
  assert.equal(timeAgo(50 * 3600, "he"), "לפני יומיים");
});

test("tuning in: about where Aldo is, and the beginning when that is unknown or almost over", () => {
  const state = at(T, { startedAt: T - 80 });
  assert.equal(state.atSec, 80);
  const card = { status: state.status, atSec: state.atSec, joinUntilSec: joinUntil(state.song) };
  assert.equal(card.joinUntilSec, 175);
  assert.equal(startSecond(card, 0), 80);
  assert.equal(startSecond(card, 12.7), 92);
  assert.equal(startSecond(card, -5), 80, "a clock that jumped back");
  assert.equal(startSecond(card, 95), 175);
  assert.equal(startSecond(card, 96), 0, "too little left");
  assert.equal(at(T, { startedAt: T + 4 }).atSec, 0);
  assert.equal(at(T).atSec, null, "an older reader's file");
  assert.equal(startSecond({ ...card, atSec: null }, 10), 0);
  assert.equal(startSecond({ ...card, status: "last" }, 10), 0);
  assert.equal(at(T + 600, { startedAt: T - 80, updatedAt: T + 600 }).atSec, null, "last played");
  assert.equal(joinUntil({ ...state.song, durationSec: null }), 0);
  assert.equal(joinUntil({ ...state.song, durationSec: 9 }), 0);
});
