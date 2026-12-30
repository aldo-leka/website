# What Aldo is listening to

The card beside the home headline (a strip under it on phones) shows the song Aldo has on in YouTube Music. A reader on Jimmy-PC writes one small file every 15 to 60 seconds; the website only reads it.

## The folder

`LISTENING_DIR` (default `/app/data/listening`, mounted read-only from `./data/listening`) holds `now.json` and square covers named `<videoId>.jpg`:

```json
{"v":1,"updatedAt":1798104522,"firstSeenAt":1798104519,"startedAt":1798104498,"song":{"videoId":"CZTe-Gq7F3E","title":"Wow","artists":["INNA"],"album":null,"durationSec":190,"cover":"CZTe-Gq7F3E.jpg","embeddable":true}}
```

Times are epoch seconds. `firstSeenAt` is null when the song was already there when the reader started. `startedAt` is the reader's guess of when Aldo pressed play, good to about ten seconds, or null. Write the cover first, then replace `now.json` with a rename, so the site never reads half a file.

## What the card may say (`lib/listening.ts`)

YouTube reports neither pause nor stop.

- **Listening now:** the file is under 3 minutes old, the start is known, and the song (240 seconds when its length is unknown) ended less than 45 seconds ago.
- **Last played:** everything else, with the time since the song's end, or no time when the start is unknown. If the file went stale mid-song, the time counts from the last update.
- **No card:** no file, a broken file, no song, or a song that ended more than 7 days ago.

`GET /api/listening?lang=<locale>` returns that state in the page's language, never the raw file. `GET /api/listening/cover/<videoId>.jpg` serves only the cover of the song on the card. The page is rendered with the card in it, then asks again every 15 seconds while the tab is visible.

## Listening along

One press on play, and the visitor hears what Aldo hears, at his place in the song. The rules are in `lib/listen-along.ts` (pure, no browser), YouTube's player is in `lib/listening-tube.ts` (their official IFrame API, `youtube-nocookie.com`), and `components/ListeningCard.tsx` only shows what the rules say.

- **Where a song starts:** at Aldo's place at the moment the sound starts. Every song is loaded from its beginning, muted, jumps to his place as soon as the video's own clock moves, and is heard from there (started in the middle, YouTube let some songs hang for 20 seconds in Safari). If the jump itself took so long that the song is more than 2 seconds off, it is put right one time. An advert holds the video's clock still, so the jump comes after it. On the press the card asks the site again, so his place is fresh. When YouTube hangs after a jump, the same jump is made again after 3 and after 9 seconds. With less than 15 seconds left, or when his place is unknown, the song starts at the beginning.
- **Going with him:** when his next song shows up, the player goes over to it by itself, at his place. Inside the same song it never jumps, unless its start moved by more than 45 seconds (he has it on repeat).
- **Waiting:** we hear of his next song 15 to 45 seconds late. When the visitor's song ends first, the card says so and asks every 5 seconds. After 75 seconds without a new song it stops and says that he has stopped. While his own song is one that may not play here, it waits for the one after it.
- **Pause** is a pause: nothing starts by itself. Play goes to where Aldo is now, or on where the visitor was when he is not listening.
- **Last played:** play starts the song at the beginning, once, without following. If Aldo puts something on, "Listening now: ..." under the song is a button that joins him.
- **Refused:** a song known not to play on other sites has no play button. When YouTube refuses one after the press, the card closes again and says so in one line.
- **A hidden tab** keeps asking while something plays or waits, as far as the browser lets it.

A pause or a jump of Aldo's own cannot be seen, so his place is a good guess, not the truth.

## What the visitor sees

Our own buttons, no YouTube controls (`controls=0`). The picture of the player is always in the sleeve, 212 by 212 pixels (YouTube asks for at least 200 by 200), and nothing of ours lies on it while it is shown. The cover lies over it for the first 4.7 seconds after a start or a jump, because YouTube draws its spinner and title there, and again during a pause. When YouTube shows something else, such as an advert, the cover goes away at once.

## What is loaded from YouTube, and when

- **Every browser but Apple's:** nothing of YouTube or Google before the visitor presses play. The cover comes from this site.
- **Safari, and every browser on an iPhone or iPad:** YouTube's player is loaded, silent and stopped, as soon as the card is in sight and its song can be played. These browsers only allow sound on the first tap when the player is already there (tested 30 December 2026: a player made at the tap is refused and asks for a second one).

Closing the card removes the player.

## Checks

`npm run test:listening` covers the rules, with a made-up evening of songs, and `npm run test:listening-api` the built routes. YouTube may refuse to play on `localhost` or on a bare IP address; map `aldoleka.com` to the local server in the test browser instead. YouTube stops music after about 60 seconds, and never starts past that point, in a browser driven by automation (Playwright, headless or not); use an ordinary browser window with remote debugging. YouTube's songs do not load at all in the iPhone Simulator (iOS 27.0), not even on their own player after a second tap: only the tap itself can be checked there.

## Shaders on the card (being chosen)

`/jimmy` shows the card with fifteen shaders, for Aldo to choose one. It is not linked, not in the sitemap and has `noindex`. The home page has none of it. `components/card-effect/` is the engine: one WebGL canvas for the whole page (`painter.ts`), one clock (`runner.ts`: 30 pictures a second, only cards in sight, one still picture for reduced motion, fewer pixels when a computer is slow, the ordinary card without WebGL or without a real graphics card), and what every shader gets to know (`shader.ts`: where sleeve, record and line are, the cover's colours, the card's own `--sheet` (or `--paper`), `--ink` and `--line`, so light and dark both work). `app/jimmy/shaders/` has one file for each.

When he has chosen, for example, ink bleed:

1. `git mv app/jimmy/shaders/ink-bleed.ts components/card-effect/ && git rm -r app/jimmy`: the page and the other fourteen are gone.
2. Make `components/card-effect/Chosen.tsx`, `export default` a component that returns `<CardEffect shader={inkBleed} {...props} />`. In `components/ListeningCard.tsx` load it with `const CardEffect = dynamic(() => import("./card-effect/Chosen"), { ssr: false })`, add `const progress = useCallback(() => session.current?.along.progress ?? null, [])` above `if (!song) return null`, and put `<CardEffect progress={progress} coverUrl={song.coverUrl} open={open} runs={runs} clear={view.clear} />` first inside the `<aside>`.
3. Take this section out, and say in "What the visitor sees" what the shader does.
