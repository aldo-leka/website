import test from "node:test";
import assert from "node:assert/strict";
import { askAgainMs, correction, isNewPlay, ListenAlong, placeNow, songOnCard } from "../lib/listen-along.ts";

const A = "AAAAAAAAAAA";
const B = "BBBBBBBBBBB";
const C = "CCCCCCCCCCC";

/** A visitor, YouTube's player and Aldo's headphones, on one clock that only moves when told to. */
function table({ delay = 1500, advert = 0 } = {}) {
  const t = { ms: 1_000_000_000, said: [], views: [], delay, advert, loud: 100, refuses: new Set(), hangs: false };
  let song = null;
  // YouTube: after `delay` (and an advert, during which the clock stands still) the song runs until its end.
  t.yt = { id: null, state: -1, at: 0, since: 0, length: 200, startsAt: 0 };
  const clock = () => (t.yt.state === 1 && t.ms >= t.yt.startsAt ? t.yt.at + (t.ms - t.yt.startsAt) / 1000 : t.yt.at);
  const go = (at) => Object.assign(t.yt, { at, state: 3, startsAt: t.ms + (t.hangs ? 1e9 : t.delay + t.advert) });
  t.clock = clock;
  t.tube = {
    load(id) {
      t.said.push(`load ${id[0]}`);
      Object.assign(t.yt, { id });
      go(0);
      if (t.refuses.has(id)) setImmediate(() => t.along.error(id));
    },
    play: () => { t.said.push("play"); if (t.yt.state !== 3) go(t.yt.at); },
    pause: () => { t.said.push("pause"); Object.assign(t.yt, { at: clock(), state: 2 }); },
    seek: (second) => { t.said.push(`seek ${Math.round(second)}`); t.advert = 0; go(second); },
    volume: (percent) => { t.loud = percent; },
    close: () => { t.said.push("close"); t.yt.id = null; },
    read: () => (t.yt.id ? { videoId: t.yt.id, state: t.yt.state, time: clock(), length: t.yt.length } : null),
  };
  t.step = (ms) => {
    for (const end = t.ms + ms; t.ms < end; ) {
      t.ms += 250;
      if (t.yt.state === 3 && t.ms >= t.yt.startsAt - t.advert) t.yt.state = 1;
      if (t.yt.state === 1 && clock() >= t.yt.length) Object.assign(t.yt, { state: 0, at: t.yt.length });
      t.along.tick();
    }
  };
  /** Aldo starts a song now, `ago` seconds in. */
  t.plays = (id, ago = 0, over = {}) => { song = { id, began: t.ms - ago * 1000, length: 200, embeddable: true, known: true, ...over }; };
  t.stops = () => { song = song && { ...song, stopped: true }; };
  t.card = () => {
    if (!song) return null;
    const at = (t.ms - song.began) / 1000;
    const on = !song.stopped && at < song.length + 45;
    return {
      status: on ? "now" : "last", videoId: song.id, title: song.id[0], artists: "", coverUrl: null, embeddable: song.embeddable,
      ago: on ? null : "1 min ago", nowForSec: on ? 60 : 0, atSec: on && song.known ? at : null, joinUntilSec: song.length - 15,
    };
  };
  t.ask = () => t.along.heard(t.card());
  t.begin = () => { t.along = new ListenAlong(t.tube, (view) => t.views.push(view), t.card(), () => t.ms); return t.along; };
  t.phase = () => t.along.view.phase;
  t.until = (phase) => { for (let i = 0; i < 2000 && t.phase() !== phase; i++) t.step(250); assert.equal(t.phase(), phase); };
  return t;
}
const last = (list) => list[list.length - 1];
const place = (t) => t.card().atSec;
const beside = (t) => { t.until("playing"); assert.ok(Math.abs(t.clock() - place(t)) < 2, `${t.clock()} is not beside ${place(t)}`); };

test("where he is, and when a jump is worth it", () => {
  assert.equal(placeNow({ status: "now", atSec: 70 }, 4.5), 74.5);
  assert.equal(placeNow({ status: "now", atSec: 70 }, -3), 70);
  assert.equal(placeNow({ status: "last", atSec: 70 }, 1), null);
  assert.equal(placeNow({ status: "now", atSec: null }, 1), null);
  assert.equal(placeNow(null, 1), null);
  assert.equal(correction(71, 72.9, 185), null, "close enough");
  assert.equal(correction(70, 90, 185), 90.5);
  assert.equal(correction(90, 70, 185), 70.5, "ahead of him counts too");
  assert.equal(correction(0, 190, 185), null, "he is almost done");
  assert.equal(correction(0, null, 185), null);
  assert.equal(correction(0, 50, 0), null, "a song without a length");
});

test("another song is new; the same song only when it has really begun again", () => {
  const heard = { videoId: A, startedAt: 1000 };
  assert.equal(isNewPlay({ status: "now", videoId: B }, null, heard), true);
  assert.equal(isNewPlay({ status: "last", videoId: B }, null, heard), false, "he is not listening to it any more");
  assert.equal(isNewPlay({ status: "now", videoId: A }, 1030, heard), false, "a correction of the reader's");
  assert.equal(isNewPlay({ status: "now", videoId: A }, 900, heard), false, "a start that moved back");
  assert.equal(isNewPlay({ status: "now", videoId: A }, 1200, heard), true, "on repeat");
  assert.equal(isNewPlay({ status: "now", videoId: A }, 1200, { ...heard, startedAt: null }), false);
});

test("asking: every 15 seconds, every 5 when his next song can be there any moment", () => {
  assert.equal(askAgainMs("closed", false, null, 0), 15_000);
  assert.equal(askAgainMs("playing", true, 100, 185), 15_000);
  assert.equal(askAgainMs("playing", true, 201, 185), 5_000);
  assert.equal(askAgainMs("playing", false, 201, 185), 15_000);
  assert.equal(askAgainMs("playing", true, 201, 0), 15_000, "a song without a length");
  assert.equal(askAgainMs("waiting", true, null, 0), 5_000);
});

test("one press: silent from the beginning, then his place at the moment the sound starts", () => {
  const t = table({ delay: 3000 });
  t.plays(A, 70);
  t.begin().press(t.card());
  assert.deepEqual(t.said, ["load A"]);
  assert.equal(t.phase(), "starting");
  t.step(3000);
  t.delay = 500;
  t.step(250);
  assert.equal(last(t.said), "seek 74", "three seconds later he is three seconds further");
  assert.equal(t.loud, 0, "nothing is heard before it is in the right place");
  beside(t);
  t.step(1000);
  assert.equal(t.loud, 100);
  t.step(60_000);
  assert.equal(t.said.length, 2, "put right, and never again");
});

test("the jump itself took long: put right one more time", () => {
  const t = table({ delay: 1000 });
  t.plays(A, 70);
  t.begin().press(t.card());
  t.step(1000);
  t.delay = 2900;
  t.step(250);
  t.delay = 500;
  t.step(3250);
  assert.deepEqual(t.said, ["load A", "seek 72", "seek 75"], "the jump, and one correction");
  beside(t);
  t.step(60_000);
  assert.equal(t.said.length, 3);
});

test("YouTube hangs after a jump: the same jump again, but not all the time", () => {
  const t = table({ delay: 1000 });
  t.plays(A, 70);
  t.begin().press(t.card());
  t.step(1000);
  t.hangs = true;
  t.step(3000);
  assert.equal(t.said.filter((s) => s.startsWith("seek")).length, 1);
  t.step(1000);
  assert.equal(last(t.said), "seek 75");
  t.step(10_000);
  assert.equal(t.said.filter((s) => s.startsWith("seek")).length, 3);
  t.hangs = false;
  t.tube.seek(87);
  beside(t);
});

test("an advert holds the clock still: the visitor sees it, and the place is right after it", () => {
  const t = table({ delay: 1000, advert: 15_000 });
  t.plays(A, 70);
  t.begin().press(t.card());
  t.step(1500);
  assert.equal(t.along.view.clear, false);
  t.step(2500);
  assert.equal(t.along.view.clear, true, "nothing of ours over an advert");
  t.step(14_000);
  assert.equal(last(t.said), "seek 87");
  beside(t);
});

test("the cover lies over the picture until YouTube's signs are gone", () => {
  const t = table({ delay: 1000 });
  t.plays(A, 70);
  t.begin().press(t.card());
  t.step(3000);
  assert.equal(t.phase(), "playing");
  assert.equal(t.along.view.clear, false);
  t.step(6000);
  assert.equal(t.along.view.clear, true);
  t.along.toggle();
  assert.equal(t.along.view.clear, false, "a pause brings YouTube's signs back");
});

test("the story: along with song A, over to song B, a pause, and he stops", () => {
  const t = table();
  t.plays(A, 70);
  t.begin().press(t.card());
  t.step(20_000);
  t.plays(A, 95); // The reader corrected itself by a few seconds.
  t.ask();
  assert.equal(t.said.length, 2, "no jump inside the same song");

  t.plays(B, 20);
  t.ask();
  assert.equal(last(t.said), "load B", "over to his next song");
  assert.equal(t.along.view.song.videoId, B);
  beside(t);
  t.step(10_000);

  t.along.toggle();
  assert.equal(last(t.said), "pause");
  t.step(30_000);
  t.ask();
  assert.equal(t.phase(), "paused", "a pause is a pause");
  t.along.toggle();
  assert.deepEqual(t.said.slice(-2), [`seek ${Math.round(place(t) + 0.5)}`, "play"], "play again: where he is now");
  beside(t);

  t.stops();
  t.ask();
  assert.equal(t.phase(), "playing", "the song goes on to its end");
  t.until("waiting");
  assert.equal(t.along.askAgainMs, 5000);
  t.ask();
  t.step(70_000);
  t.ask();
  assert.equal(t.phase(), "waiting");
  t.step(10_000);
  assert.equal(t.phase(), "waiting", "it only ends on an answer, or on none");
  t.ask();
  assert.equal(t.phase(), "over");
  assert.equal(t.along.view.following, true);

  t.along.toggle();
  assert.equal(last(t.said), "load B", "play there again: once, from the beginning");
  assert.equal(t.along.view.following, false);
});

test("waiting: his next song comes 30 seconds late, and is joined at his place", () => {
  const t = table();
  t.plays(A, 100);
  t.begin().press(t.card());
  t.until("waiting");
  assert.equal(t.along.busy, true, "keeps asking, also in a hidden tab");
  t.ask();
  assert.equal(t.phase(), "waiting", "the song that just ended is not his next one");
  t.step(30_000);
  t.plays(B, 28);
  t.ask();
  assert.equal(last(t.said), "load B");
  beside(t);
});

test("waiting ends without an answer too, and by the visitor's hand", () => {
  const t = table();
  t.plays(A, 100);
  t.begin().press(t.card());
  t.until("waiting");
  t.step(74_000);
  t.along.unheard();
  assert.equal(t.phase(), "waiting");
  t.step(2000);
  t.along.unheard();
  assert.equal(t.phase(), "over");
  assert.equal(t.along.view.stopped, true);

  const u = table();
  u.plays(A, 100);
  u.begin().press(u.card());
  u.until("waiting");
  u.along.toggle();
  assert.equal(u.phase(), "over");
  assert.equal(u.along.view.stopped, false, "the visitor stopped, not he");
  u.plays(B, 30);
  u.ask();
  assert.equal(u.phase(), "over", "stopped by hand: it does not start by itself");
  u.along.toggle();
  assert.equal(last(u.said), "load B");
});

test("he has the same song on repeat", () => {
  const t = table();
  t.plays(A, 100);
  t.begin().press(t.card());
  t.until("waiting");
  t.plays(A, 10);
  t.ask();
  assert.equal(last(t.said), "load A");
});

test("a pause, and he is elsewhere: play again goes to his song", () => {
  const t = table();
  t.plays(A, 70);
  t.begin().press(t.card());
  t.step(10_000);
  t.along.toggle();
  t.plays(B, 40);
  t.ask();
  assert.equal(last(t.said), "pause", "nothing starts by itself");
  assert.equal(t.along.view.song.videoId, A);
  t.along.toggle();
  assert.equal(last(t.said), "load B");
  assert.equal(t.along.view.song.videoId, B);
});

test("a pause, and he has stopped: play again goes on where the visitor was", () => {
  const t = table();
  t.plays(A, 70);
  t.begin().press(t.card());
  t.step(10_000);
  t.along.toggle();
  const at = t.clock();
  t.stops();
  t.step(60_000);
  t.ask();
  t.along.toggle();
  assert.equal(last(t.said), "play");
  t.step(3000);
  assert.equal(t.phase(), "playing");
  assert.ok(t.clock() - at < 3);
  t.plays(B, 20);
  t.ask();
  assert.equal(last(t.said), "load B", "and goes with him when he starts again");
});

test("last played: once, from the beginning, and the card stays on it", () => {
  const t = table();
  t.plays(A, 600);
  t.begin().press(t.card());
  assert.equal(last(t.said), "load A");
  assert.equal(t.along.view.following, false);
  t.step(10_000);
  t.plays(B, 20);
  t.ask();
  assert.equal(t.along.view.song.videoId, A, "he puts something on: the visitor decides");
  assert.equal(t.along.askAgainMs, 15_000);
  t.step(200_000);
  assert.equal(t.phase(), "over", "no waiting");
  t.along.toggle();
  assert.equal(last(t.said), "load A", "the same song once more");
  t.along.press(t.card());
  assert.equal(t.along.view.song.videoId, B, "the line that joins him");
  assert.equal(t.along.view.following, true);
});

test("almost over when it is pressed: from the beginning, then along with him", () => {
  const t = table();
  t.plays(A, 192);
  t.begin().press(t.card());
  assert.equal(last(t.said), "load A");
  t.step(12_000);
  assert.equal(t.phase(), "playing");
  assert.equal(t.said.length, 1, "no jump to his last seconds");
  assert.equal(t.along.askAgainMs, 5000);
  t.plays(B, 20);
  t.ask();
  assert.equal(last(t.said), "load B");
});

test("refused after the press: closed again, said once, and no play button for that song", async () => {
  const t = table();
  t.refuses.add(A);
  t.plays(A, 70);
  t.begin().press(t.card());
  await new Promise(setImmediate);
  assert.equal(t.phase(), "closed");
  assert.equal(t.along.view.refused, A);
  assert.equal(t.along.canPlay(t.card()), false);
  assert.equal(last(t.said), "close");
  t.ask();
  assert.equal(t.along.view.refused, A);
  t.plays(B, 20);
  t.ask();
  assert.equal(t.along.view.refused, null, "his next song is another story");
  assert.equal(t.along.canPlay(t.card()), true);
});

test("refused while the visitor pauses: closed too", () => {
  const t = table();
  t.plays(A, 70);
  t.begin().press(t.card());
  t.along.toggle();
  t.along.error(A);
  assert.equal(t.phase(), "closed");
  assert.equal(t.along.view.refused, A);
});

test("refused before the press: no play button, and nothing is said", () => {
  const t = table();
  t.plays(A, 70);
  t.begin().error(A);
  assert.equal(t.along.canPlay(t.card()), false);
  assert.equal(t.views.length, 1, "the card looks again");
  assert.deepEqual(t.along.view, { phase: "closed", song: null, following: false, clear: false, refused: null, stopped: false });
});

test("refused while following: wait for his next song, as long as this one runs", async () => {
  const t = table();
  t.refuses.add(B);
  t.plays(A, 70);
  t.begin().press(t.card());
  t.step(10_000);
  t.plays(B, 20);
  t.ask();
  await new Promise(setImmediate);
  assert.equal(t.phase(), "waiting");
  assert.equal(t.along.view.song.videoId, B);
  for (let i = 0; i < 34; i++) { t.step(5000); t.ask(); }
  assert.equal(t.phase(), "waiting", "his song runs, 170 seconds later");
  t.plays(C, 20);
  t.ask();
  assert.equal(last(t.said), "load C");
});

test("his next song may not play elsewhere: the visitor's song ends first, then a wait that ends", () => {
  const t = table();
  t.plays(A, 100);
  t.begin().press(t.card());
  t.step(10_000);
  t.plays(B, 20, { embeddable: false });
  t.ask();
  assert.equal(t.phase(), "playing");
  assert.equal(t.along.view.song.videoId, A);
  t.step(95_000);
  assert.equal(t.phase(), "waiting");
  assert.equal(t.along.view.song.videoId, B, "the card shows what he has on");
  for (let i = 0; i < 40 && t.phase() === "waiting"; i++) { t.step(5000); t.ask(); }
  assert.equal(t.phase(), "over");
});

test("the browser wants another press, or nothing comes at all", () => {
  const t = table();
  t.plays(A, 70);
  t.begin().press(t.card());
  t.along.held();
  assert.equal(t.phase(), "paused");
  Object.assign(t.yt, { state: 2 });
  t.along.toggle();
  assert.deepEqual(t.said, ["load A", "seek 71", "play"]);
  beside(t);

  const u = table({ delay: 1e9 });
  u.plays(A, 70);
  u.begin().press(u.card());
  u.step(29_000);
  assert.equal(u.phase(), "starting");
  assert.equal(u.along.view.clear, true, "whatever YouTube shows by now, the visitor may see it");
  u.step(2000);
  assert.equal(u.phase(), "closed");
  assert.equal(u.along.canPlay(u.card()), true, "not the song's fault: the button stays");
});

test("paused and played again from outside: on the picture, or with a key on the headphones", () => {
  const t = table();
  t.plays(A, 70);
  t.begin().press(t.card());
  t.step(10_000);
  Object.assign(t.yt, { at: t.clock(), state: 2 });
  t.step(1000);
  assert.equal(t.phase(), "paused");
  t.step(20_000);
  Object.assign(t.yt, { state: 1, startsAt: t.ms });
  t.step(1000);
  assert.equal(t.said.filter((s) => s.startsWith("seek")).length, 2, "back to where he is");
  beside(t);
});

test("close: silent, and the card is on his song again", () => {
  const t = table();
  t.plays(A, 70);
  t.begin().press(t.card());
  t.step(5000);
  t.along.close();
  assert.equal(last(t.said), "close");
  assert.deepEqual(t.along.view, { phase: "closed", song: null, following: false, clear: false, refused: null, stopped: false });
  assert.equal(t.along.progress, null);
  t.plays(B, 20);
  t.ask();
  assert.equal(last(t.said), "close");
});

test("the whole card is the button: a tap plays, the next one pauses, and the one after goes on", () => {
  const t = table();
  t.plays(A, 70);
  t.begin().tap(t.card());
  assert.equal(t.phase(), "starting");
  beside(t);
  t.along.tap(t.card());
  assert.equal(t.phase(), "paused");
  assert.equal(last(t.said), "pause");
  t.step(3000);
  t.along.tap(t.card());
  beside(t);
  t.along.tap(null);
  assert.equal(t.phase(), "paused", "also when the site has nothing to show any more");
});

test("a song that is over makes room on the card for his newest, and a tap plays that one", () => {
  const t = table();
  t.plays(A);
  t.stops();
  t.begin().tap(t.card());
  assert.equal(songOnCard(t.along.view, t.card()).videoId, A);
  t.until("playing");
  t.plays(B);
  t.stops();
  t.ask();
  assert.equal(songOnCard(t.along.view, t.card()).videoId, A, "the visitor's own song while it runs");
  t.until("over");
  assert.equal(songOnCard(t.along.view, t.card()).videoId, B);
  assert.equal(songOnCard(t.along.view, null).videoId, A);
  t.along.tap(t.card());
  t.until("playing");
  assert.equal(t.along.view.song.videoId, B);
});
