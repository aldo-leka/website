# The look: one film, one light

Everything on the site is made of the same few things (Aldo, 30 Dec 2026: the elements have to be in harmony on the whole website). A new element takes from here; it does not bring a colour, a corner or a shadow of its own.

## The parts

- **Film.** Every card, tile, panel and sheet is see-through hologram film, like a clear holographic sticker: the drawings on the wall shine through it, colours lie along its edges and run when the page scrolls, very slowly by themselves as well. The middle stays clear, and there is calm paper in the film under the words.
- **Buttons** are small jewels of the same film on ink: dark beads on the light page, pearls on the dark one: the store buttons. The music card has no button on it, it is one (docs/listening.md).
- **Links** are ink with a thin line of foil under them, thicker under the mouse.
- **One accent**, a coral out of the film (`--accent`, and `--coral` where it fills): the brush line under a headline, the handwriting, the small moving bars of "Listening now", the pulse on a map, the newest bar of a graph. Not for links, not for buttons.
- **Graphs** take the cool side of the film (`--bar`, `--bar-foil`).
- **Quiet things to press** (names of other apps, visits, language, periods) are clear paper with a thin line (`--chip`). They do not shine: when everything shines, nothing does.
- **Two corners**: `--corner` for sheets, `--corner-inside` for what lies in them. What you press is round.
- **One shadow** (`--shadow`), and a higher one under the mouse (`--shadow-up`).
- App pictures, phones and icons lie on the film in their own colours.

## The film

`<Film />` (`components/Film.tsx`) is the first thing in a card, and `app/film.css` finds the card by it. A kind of card only sets how dense its film is:

| Variable | What it does |
|---|---|
| `--film-tint` | the card's own colour: `sage`, `butter`, `peach`, or none |
| `--film-veil` | paper in the film under the words, 0 to 1 |
| `--film-sheen` | strength of the colours |
| `--film-from` | where the veil starts, for a card with a picture on top |
| `--film-over` | width of the card's border, the film lies on that too |
| `--film-room` | how far the sheen can run |

Clear on the home cards and the number tiles, denser on graphs and questions, densest under the letter on About and the legal pages.

- **Only the graphics card works.** The sheen is one large, still gradient that moves behind the card's edge (`transform`), the foil edge is two still edges that change over (`opacity`). No `backdrop-filter`, no blend modes, no script. Keep it so: seven cards move at once on a phone.
- **Scrolling** drives it with CSS scroll timelines. A browser without them shows the slow movement only.
- Very long sheets (legal pages) have a sheen of one screen that stays in sight.
- **Less motion**: the sheen stands still. **High contrast, forced colours, print**: the coloured paper of `globals.css`.

## Off

`lib/looks.ts`, `film: false`: the cards are coloured paper again, the buttons plain ink. Nothing else has to change.

## Readable

Text needs 4.5 to 1 (large text 3 to 1), bars, lines and buttons 3 to 1, with the darkest part of a drawing behind them. The site's own tests do not check this: after a change of density or colour, measure on real pictures, light and dark, phone and computer, with the sheen at both ends of its way.
