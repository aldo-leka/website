# The living page (version B, branch `living-site`)

Aldo, 30 December 2026: "the whole website is one living thing so light reflects (or refracts or whatever) over the entire object (which is the entire website)". This is a prototype for him to judge beside version A (docs/look.md). Without WebGL2, with forced colours, with a wish for more contrast, or when it turns out too slow, the page is simply version A.

## One body

`components/living/Living.tsx` puts two canvases in the page. The lower one lies under everything and *is* the page's material: wall, cards, small beads, buttons. The upper one is thin and see-through and lays the same light over photos and app icons, which stay sharp HTML pictures. All text is HTML.

`engine.ts` measures every card, bead, button, photo and line of text, and draws in two passes (`shaders.ts`):

1. **Shape**, only when something moved: how steep the surface is at every point, how far the nearest edge is, and which colour the glass has.
2. **Light**, every frame: the wall's drawing is looked up through that surface (refraction, a little different for red, green and blue), and **one** light is laid over the result: gloss, a soft glow, thin-film colours, a prism on both sides of the lamp, a bright line on the edges that look at it, a shadow and a caustic behind the glass on the side away from it.

The lamp hangs in one place on the screen. Scrolling moves the page through its light, a mouse or finger draws it along a little, and at rest it wanders slowly. The headline's letters take the light from `--lamp-far`, `--lamp-turn` and `--lamp-size` (`living.css`), the foil of the music card from `livingBody.farFrom()`.

**Scrolling:** the canvases are part of the page and scroll with it by themselves, so glass and text cannot come apart. They are a little higher than the screen and are moved along in steps, ahead of a fast scroll.

**A tap** sends a wave from that place, and so does the music when it begins, from its card. It bends the light, cards ride on it (`translate`, a few pixels), and the drawings on the wall lean piece by piece: `public/art/pieces/*.png` say which piece every point belongs to and where its middle is. While the music plays the light has a soft beat.

**Calm water:** around every text the glass is flat and its colours are held close to the paper, so text stays readable wherever the light is. A small map of all lines of text says where.

## What it may cost

30 pictures a second at rest, 20 after twelve seconds without a touch, every picture of the screen while something moves, none in a hidden tab, one still picture for reduced motion. At most 2.0 million pixels on a phone, 4.2 million on a computer. When pictures come too late, the canvas gets fewer pixels, and below 30% the page goes back to version A.

## For tests

`window.livingBody`: `hand` (a clock of your own; the page then draws only on `paint(time, ms)`), `pin` (hangs the lamp somewhere), `show(name)` (which drawing), `touch(x, y)` (a wave), `measured` (pictures, pixels).
