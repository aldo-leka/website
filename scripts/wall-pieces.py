#!/usr/bin/env python3
"""The wallpapers cut into their drawings, for the tricks (docs/living.md).

    python3 scripts/wall-pieces.py          (needs numpy, scipy and Pillow)

Reads scripts/wall-pieces.json: where the middle of every drawing is, and the outline of the parts of it that move.
Writes for every wallpaper public/art/pieces/<name>.png (red and green: the way to the middle of the nearest drawing, blue:
its number, 0 is a border or a loose star) and <name>-parts.png (one colour for each moving part), and
components/living/places.ts. Run it again after a change to the wallpapers or to the outlines.
"""
import json
import math
from pathlib import Path

import numpy as np
from PIL import Image, ImageDraw
from scipy import ndimage

ROOT = Path(__file__).resolve().parent.parent
data = json.loads((ROOT / "scripts/wall-pieces.json").read_text())
CELL = 3          # css pixels for one point of the map
FAR = 256         # so many units of the wallpaper are 127 steps of red and green (wall.ts)
places = {}

for name, wall in data["drawings"].items():
    wide, high = wall["units"]
    pieces = wall["pieces"]
    sheet = Image.open(ROOT / f"public/art/wallpaper/{name}-light.webp").convert("RGB")
    across, down = round(wide / 2 / CELL), round(high / 2 / CELL)
    fine = np.asarray(sheet.resize((across * 3, down * 3), Image.LANCZOS)).astype(float)
    paper = np.median(fine.reshape(-1, 3), axis=0)
    ink = np.abs(fine - paper).max(2) > 9

    # Every spot of ink belongs to the drawing around it, or to nobody.
    label, count = ndimage.label(ndimage.binary_dilation(np.tile(ink, (3, 3)), iterations=3))
    spots = ndimage.find_objects(label)
    owner = np.zeros(count + 1, int)
    unit = wide / (across * 3)
    for i, box in enumerate(spots, 1):
        tall_, wide_ = (s.stop - s.start for s in box)
        x, y = ((s.start + s.stop) / 2 * unit for s in (box[1], box[0]))
        far = [(math.hypot((x - p[1] + wide / 2) % wide - wide / 2, (y - p[2] + high / 2) % high - high / 2), k) for k, p in enumerate(pieces, 1)]
        near, k = min(far)
        if near < 105 and max(tall_, wide_) * unit < 300:
            owner[i] = k
    mine = np.where(np.tile(ink, (3, 3)), owner[label], -1)[1::3, 1::3]
    away = []
    for k in range(len(pieces) + 1):
        d = ndimage.distance_transform_edt(mine != k) if (mine == k).any() else np.full(mine.shape, 1e9)
        away.append(d[down:2 * down, across:2 * across])
    away = np.array(away)
    first = away.argmin(0)
    middles = np.array([(0, 0)] + [(p[1], p[2]) for p in pieces], float)[first]
    here = np.stack(np.meshgrid((np.arange(across) + 0.5) * wide / across, (np.arange(down) + 0.5) * high / down), -1)
    way = middles - here
    size = np.array((wide, high))
    way = (way + size / 2) % size - size / 2
    # So far from its middle a drawing has nothing any more: plain wall.
    lost = np.abs(way).max(2) >= FAR
    assert not (lost & (mine[down:2 * down, across:2 * across] > 0)).any(), "a drawing is larger than the map can tell"
    first[lost] = 0
    way[first == 0] = 0
    assert all(2 < p[1] < wide - 2 and 2 < p[2] < high - 2 for p in pieces), "a middle on the seam"
    red, green = np.moveaxis(np.round(way / FAR * 127 + 128), -1, 0)
    Image.fromarray(np.dstack([red, green, first]).astype("uint8")).save(ROOT / f"public/art/pieces/{name}.png", optimize=True)

    # The moving parts, four times too fine and then softened.
    kind = "paint" if name == "watercolour" else "line"
    w, h = round(wide / 3), round(high / 3)
    channels = []
    for n in range(3):
        layer = Image.new("L", (w * 4, h * 4))
        pen = ImageDraw.Draw(layer)
        for title, x, y, size, turn in pieces:
            outlines = data["parts"][kind].get(title, [])
            for outline in outlines[n] if n < len(outlines) else []:
                middle = 32 if kind == "line" else 0
                points = []
                for a, b in outline:
                    a, b = (a - middle) * size, (b - middle) * size
                    points.append((x + a * math.cos(turn) - b * math.sin(turn), y + a * math.sin(turn) + b * math.cos(turn)))
                for ox in (-wide, 0, wide):
                    for oy in (-high, 0, high):
                        pen.polygon([((a + ox) * w * 4 / wide, (b + oy) * h * 4 / high) for a, b in points], fill=255)
        channels.append(layer.resize((w, h), Image.BOX))
    Image.merge("RGB", channels).quantize(64, dither=Image.Dither.NONE).convert("RGB").save(ROOT / f"public/art/pieces/{name}-parts.png", optimize=True)
    places[name] = wall
    print(name, len(pieces), "drawings,", int((owner == 0).sum() - 1), "loose spots")

lines = ["// Made by scripts/wall-pieces.py: where every drawing hangs on the three wallpapers. Name, middle, size of its unit, tilt.", "export type Place = readonly [name: string, x: number, y: number, unit: number, turn: number];", "export const PLACES: Record<string, { units: readonly [number, number]; pieces: readonly Place[] }> = {"]
for name, wall in places.items():
    lines.append(f"  {json.dumps(name)}: {{ units: {json.dumps(wall['units'])}, pieces: [")
    lines += [f"    {json.dumps(p)}," for p in wall["pieces"]]
    lines.append("  ] },")
lines.append("};")
(ROOT / "components/living/places.ts").write_text("\n".join(lines) + "\n")
