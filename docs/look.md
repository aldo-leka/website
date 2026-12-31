# The look: one body of glass, one light

The whole site is one thing (Aldo, 30 December 2026: "the whole website is one living thing so light reflects over the entire object, which is the entire website"). Wall, cards, labels and buttons are swellings of one sheet of glass, and one light hangs over all of it. How it is drawn: docs/living.md. A new element takes from here; it does not bring a colour, a corner, a shadow or a light of its own.

## The parts

- **Sheets**: every card, tile, panel and letter. `<Film />` is the first thing in it, and that is all: the light finds it by that, and takes its place, tilt and corner from the page. No background, border or shadow of its own.
- **Beads**: small round things (store buttons, the names of other apps, visits, periods). A new kind goes into `BEADS` at the top of `components/living/engine.ts`; dark ones, as the store buttons, into `DARK_BEADS` too.
- **Photos, phones and app icons** stay sharp pictures in their own colours; the same light runs over them (`PHOTOS`).
- **Maps, graphs, tables and big numbers** have no drawing behind them (`CLEAR`): a drawing there makes them hard to read (Aldo, 30 December 2026). A piece of the wall that would hang half behind one is left out.
- **Words** lie on calm glass by themselves, wherever they stand; long texts (`.reading-page`) calmer still.
- **Links** are ink with a thin line of foil under them, thicker under the mouse.
- **One accent**, a coral (`--accent`, and `--coral` where it fills): the brush line under a headline, the handwriting, the small moving bars of "Listening now", the pulse on a map, the newest bar of a graph. Not for links, not for buttons.
- **Graphs** take the cool side of the light (`--bar`, `--bar-foil`). On a map the land is calm grey, and a country is darker the more people there downloaded the app (brighter on the dark page).
- **Two corners**: `--corner` for sheets, `--corner-inside` for what lies in them. What you press is round.
- **Nothing lifts under the mouse.** The light leans towards it, a tap sends a wave.

## Shared links

The picture that a chat shows for a link (`app/share/[slug]/route.tsx`) is one sheet of the same glass with the icon and the name on it, in DM Sans. `app/share/files/glass.jpg` is a photo of the living page itself: 1200 by 630, one empty sheet of 600 by 540 in the middle, the watercolours on the wall. What matters stays in the middle 630 pixels, because some chats cut a square out of it. After a change of the picture the number in `socialImagePath()` goes up, or chats keep the old one.

## Without the light

No WebGL2, high contrast, forced colours, printing, or a graphics card that stops: the page is whole without the light. The cards are then sheets of hologram film in CSS (`app/film.css`), on the same wall, in the same places. Nothing else in the code needs to know which of the two it is.

### The film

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

## Readable

Text needs 4.5 to 1 (large text 3 to 1), bars, lines and buttons 3 to 1, at the brightest moment of the light and with every drawing behind it. The site's own tests do not check this: after a change of light or colour, measure on real pictures, light and dark, phone and computer, with the light hung in several places (`livingBody.pin`) and with a wave running.
