# How the living page is drawn

What it should look like, and what a new element has to do: docs/look.md. Without WebGL2, with forced colours or with a wish for more contrast the page never starts it (`first.ts`), and nothing is missing then.

| File in `components/living/` | What it is |
|---|---|
| `Living.tsx`, `first.ts`, `living.css` | puts the canvases in the page, decides before the first picture whether it can run, and takes the ordinary paper away |
| `engine.ts` | reads the page, keeps the time, moves the lamp, draws |
| `shaders.ts` | the surface (SHAPE), the light (LIGHT), the shine on photos (PLATE) |
| `wall.ts` | the wallpaper behind everything, and how each of its drawings hangs |
| `drawings.ts`, `tricks.ts`, `places.ts` | which drawing is up to something, what each of the 42 can do, and where they hang (made by `scripts/wall-pieces.py`) |
| `stage.ts` | draws those that are up to something |
| `wave.ts` | the wave of a tap: where it began, when, how fast, how strong, and what it pushes |
| `over.ts`, `gl.ts`, `prism.ts`, `water.ts` | the canvas over the photos; WebGL helpers; the colours of the film; the slow swell |

## One body

`components/living/Living.tsx` puts two canvases in the page. The lower one lies under everything and *is* the page's material: wall, cards, small beads, buttons. The upper one is thin and see-through and lays the same light over photos and app icons, which stay sharp HTML pictures. All text is HTML.

`engine.ts` measures every card, bead, button, photo and line of text, and draws in two passes (`shaders.ts`):

1. **Shape**, only when something moved: how steep the surface is at every point, how far the nearest edge is, and which colour the glass has.
2. **Light**, every frame: the wall's drawing is looked up through that surface (refraction, a little different for red, green and blue), and **one** light is laid over the result: gloss, a soft glow, thin-film colours, a prism on both sides of the lamp, a bright line on the edges that look at it, a shadow and a caustic behind the glass on the side away from it.

The lamp hangs in one place on the screen. Scrolling moves the page through its light, a mouse or finger draws it along a little, and at rest it wanders slowly. The headline's letters take the light from `--lamp-far`, `--lamp-turn` and `--lamp-size` (`living.css`), the foil of the music card from `livingBody.farFrom()`.

**Scrolling:** the canvases are part of the page and scroll with it by themselves, so glass and text cannot come apart. They are a little higher than the screen and are moved along in steps, ahead of a fast scroll.

**A tap** sends a wave from that place, and so does the music when it begins, from its card. It bends the light, cards ride on it (`translate`, a few pixels), and every drawing on the wall that it passes does its trick (below). While the music plays the light has a soft beat.

**Calm water:** around every text the glass is flat and its colours are held close to the paper, so text stays readable wherever the light is. A small map of all lines of text says where.

## The wall

`wall.ts` shows the three wallpapers of docs/wallpaper.md in turn. `public/art/pieces/<name>.png` tells for every point of a wallpaper which of the 42 drawings it belongs to (blue, 0 is a border or a loose star) and where the middle of that drawing is (red and green: the way to it). `drawings.ts` works out for every drawing how it hangs now: aside, tilt, and the light on it. The shader looks that up, so one drawing leans and its neighbour does not.

**Tricks.** When the wave of a tap reaches a drawing it is pushed, and it does its own trick: the lighthouse turns its light, the cat loses its sunglasses, the coin is tossed. It is the wave of `wave.ts`, there is no second one.

- `tricks.ts` has one short function for each of the 42. It moves up to three parts of the drawing (turn, shift, grow) and adds up to two things that are drawn along with it (light, rings of sound, stars, puffs, notes, a coin). Where the parts and their joints are stands in `PAINT` (watercolours) and `LINE` (cross-stitch and constellations); their outlines are in `scripts/wall-pieces.json`.
- `stage.ts` draws the drawings that are up to something, each in its own small patch, into one picture as large as the canvas: how the ink on the wall changes there. The light pass adds that to the wall, so they lie behind the same glass and in the same light. The others cost no more than before.
- A drawing that is busy with its trick only gets the push of the next wave.
- **Behind words, graphs and numbers** (more than 14 % of its square, `IN_FRONT`) a drawing is only pushed a little: no trick, no extra light, not larger. In the middle of a map, a graph or a number it does not hang there at all.
- On a phone the push and the tricks are a third larger.
- **By themselves:** when the page has stood still for a moment one free drawing after the other plays, softer than with a tap. Every 240 pixels of scrolling wake one, the drawing under the mouse plays too, and scrolling makes them all swing on their pins.

After a change to a wallpaper or to an outline: `python3 scripts/wall-pieces.py` (needs numpy, scipy and Pillow) makes the maps and `places.ts` again.

## What it may cost

- 30 pictures a second at rest, 20 after twelve seconds without a touch. After a minute only the change of drawings is still drawn, after three minutes nothing. While something moves: every picture the screen shows. In a hidden tab nothing.
- At most 2.0 million pixels on a phone, 4.2 million on a computer.
- **Too slow**, it turns itself down step by step (`weigh`): first nothing on the wall plays by itself any more, then the drawings do no tricks (the wave stays; both come back, twice at most, when it was only a hiccup), then fewer pixels four times over, then 30 pictures a second and 11 at rest, then one still picture. In the still picture the light lies on the page as streaks, one after the other, so nothing has to be drawn while it scrolls. Reduced motion is the same still picture.
- The page never waits for it. `<html data-living>` says that it will come: everything already lies in its place, on the ordinary wall and the ordinary cards. The shaders are worked out beside the page. With the first picture it becomes `data-living="lit"`, and the light comes up over them in 0.8 seconds.
- **A lost graphics card** gets three seconds to come back; after that the page goes on without the light.

## For tests

`window.livingBody`: `hand` (a clock of your own; the page then draws only on `paint(time, ms)`), `pin` (hangs the lamp somewhere), `show(name)` (which drawing), `touch(x, y)` (a wave), `measured` (pictures, pixels).
