# What Aldo is listening to

The card under the home headline shows the song Aldo has on in YouTube Music. A reader on Jimmy-PC writes one small file every 15 to 60 seconds; the website only reads it.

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

## Playing

Nothing of YouTube or Google loads before the visitor presses play; the cover comes from this site. Play opens YouTube's own player from `youtube-nocookie.com` and mutes the radio; turning the radio on removes the player. While Aldo is listening, the player starts about where he is in the song, like tuning in to a radio (a pause or a jump of his cannot be seen); with less than 15 seconds left, after his song, or when the start is unknown, it starts at the beginning. The card stays on the visitor's song until they close it. The player's errors arrive through the messages YouTube's iframe API uses, so no YouTube script runs on the page. A song that cannot be embedded gets the "Open in YouTube Music" link instead.

The site has no privacy page of its own, so the sentence about this is on `/stats` (linked from every footer) and on the play button's tooltip. Keep it true.

## Checks

`npm run test:listening` covers the rules and `npm run test:listening-api` the built routes. YouTube may refuse to play on `localhost`; map `aldoleka.com` to the local server in the test browser instead. YouTube stops music after about 60 seconds, and never starts past that point, in a browser driven by automation (Playwright, headless or not); check starting mid-song in an ordinary browser window.
