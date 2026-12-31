# How the living page is drawn

What it should look like, and what a new element has to do: docs/look.md. Without WebGL2, with forced colours or with a wish for more contrast the page never starts it (`first.ts`), and nothing is missing then.

| File in `components/living/` | What it is |
|---|---|
| `Living.tsx`, `first.ts`, `living.css` | puts the canvases in the page, decides before the first picture whether it can run, and takes the ordinary paper away |
| `engine.ts` | reads the page, keeps the time, moves the lamp, draws |
| `shaders.ts` | the surface (SHAPE), the light (LIGHT), the shine on photos (PLATE) |
| `wall.ts` | the drawings behind everything, and how each piece of them hangs |
| `wave.ts` | the wave of a tap: where it began, when, how fast, how strong, and what it pushes |
| `over.ts`, `gl.ts`, `water.ts` | the canvas over the photos; WebGL helpers; the slow swell |

## One body

`components/living/Living.tsx` puts two canvases in the page. The lower one lies under everything and *is* the page's material: wall, cards, small beads, buttons. The upper one is thin and see-through and lays the same light over photos and app icons, which stay sharp HTML pictures. All text is HTML.

`engine.ts` measures every card, bead, button, photo and line of text, and draws in two passes (`shaders.ts`):

1. **Shape**, only when something moved: how steep the surface is at every point, how far the nearest edge is, and which colour the glass has.
2. **Light**, every frame: the wall's drawing is looked up through that surface (refraction, a little different for red, green and blue), and **one** light is laid over the result: gloss, a soft glow, thin-film colours, a prism on both sides of the lamp, a bright line on the edges that look at it, a shadow and a caustic behind the glass on the side away from it.

The lamp hangs in one place on the screen. Scrolling moves the page through its light, a mouse or finger draws it along a little, and at rest it wanders slowly. The headline's letters take the light from `--lamp-far`, `--lamp-turn` and `--lamp-size` (`living.css`), the foil of the music card from `livingBody.farFrom()`.

**Scrolling:** the canvases are part of the page and scroll with it by themselves, so glass and text cannot come apart. They are a little higher than the screen and are moved along in steps, ahead of a fast scroll.

**A tap** sends a wave from that place, and so does the music when it begins, from its card. It bends the light, cards ride on it (`translate`, a few pixels), and the drawings on the wall lean piece by piece: `public/art/pieces/*.png` say which piece every point belongs to and where its middle is. While the music plays the light has a soft beat.

**Calm water:** around every text the glass is flat and its colours are held close to the paper, so text stays readable wherever the light is. A small map of all lines of text says where.

## The wall

`wall.ts` shows the three drawings of docs/wallpaper.md in turn. `public/art/pieces/<drawing>.png` tells for every point of a drawing which piece it belongs to (blue) and where that piece's middle is (red and green: the way to it, 128 is none). The shader function `hang(middle, id)` then gives every piece its own place, tilt, size and light, so one piece leans and its neighbour does not. When a drawing changes, its map has to be made again: one number per piece, the pieces grown until they meet.

## What it may cost

- 30 pictures a second at rest, 20 after twelve seconds without a touch. After a minute only the change of drawings is still drawn, after three minutes nothing. While something moves: every picture the screen shows. In a hidden tab nothing.
- At most 2.0 million pixels on a phone, 4.2 million on a computer.
- **Too slow**, it turns itself down step by step (`weigh`): fewer pixels four times over, then 30 pictures a second and 11 at rest, then one still picture. In the still picture the light lies on the page as streaks, one after the other, so nothing has to be drawn while it scrolls. Reduced motion is the same still picture.
- The page never waits for it. `<html data-living>` says that it will come: everything already lies in its place, on the ordinary wall and the ordinary cards. The shaders are worked out beside the page. With the first picture it becomes `data-living="lit"`, and the light comes up over them in 0.8 seconds.
- **A lost graphics card** gets three seconds to come back; after that the page goes on without the light.

## For tests

`window.livingBody`: `hand` (a clock of your own; the page then draws only on `paint(time, ms)`), `pin` (hangs the lamp somewhere), `show(name)` (which drawing), `touch(x, y)` (a wave), `measured` (pictures, pixels).
