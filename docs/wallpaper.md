# The wall: three drawings, light and dark

## What a visitor sees

Behind every page hang drawings of what Aldo likes: watercolour, then cross-stitch with Albanian kilim borders, then
constellations, then round again (Aldo, 30 Dec 2026). Each stands for 15 seconds and fades into the next in 2.

- The wall scrolls with the page and repeats without a seam.
- The next picture is fetched 6 seconds before its turn and decoded before its fade. When it does not arrive, the present
  one stays and it is tried again a turn later.
- A fade waits while somebody scrolls, and a hidden tab stands still. With reduced motion, data saver or without JavaScript only the first drawing is loaded.
- Only files of the mode in use are loaded, and phones get smaller ones.

Dark mode follows the visitor's device, also when it changes while the page is open. There is no switch on the site (Aldo,
30 Dec 2026). Printing is always light.

## How it works

In the living page (docs/living.md) `components/living/wall.ts` draws the wall, from the same files. What follows is the wall without it.


- `components/Wallpaper.tsx`: one layer per drawing, two during a fade. The style sheet says which file a layer shows.
- The pictures lie on the wall's own colour (`--paper`), so a fade changes the see-throughness of one layer only, which
  the browser does without drawing the page again. **When `--paper` changes, the pictures must be made again.**
- `app/globals.css`, `:root`: every colour as `var(--light, …) var(--dark, …)`. New colours go there, or the same way in
  their rule. `--paper` is the wall, `--sheet` is white paper hanging on it.
- `app/layout.tsx` gives the browser's own bar the wall's colour in both modes (`theme-color`).
- Small text that lies on the wall itself has a soft edge in the wall's colour (`--halo`), so a drawing never runs through it.

## The files

`public/art/wallpaper/`, 2280 pixels wide (phones 1600) for 1140 (800) on the page. Cross-stitch is 300 by 364 stitches of
8 pixels, stored without loss, one file for every screen. Browsers keep these files for a year, so a changed drawing
needs a new file name. The large originals with a see-through background are not in Git.
