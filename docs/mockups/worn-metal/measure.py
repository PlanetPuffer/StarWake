# What draw.mjs's pictures measure, on the ship's own pixels (where it differs from the empty stage), before and after:
# how light the hull is, and how many of its pixels are near white (NEAR of 255 or more: paint and the rims of lamps' glows) and blown out (BLOWN or
# more), and how many jumped to near white from well under it (under CLEAR), which is what a paint that glares does.
# python3 docs/mockups/worn-metal/measure.py <pictures>
import sys
from pathlib import Path
from PIL import Image, ImageChops, ImageStat

NEAR, BLOWN, CLEAR = 232, 250, 220
src = Path(sys.argv[1])
worse = []
not_lamps = 0
for name in sorted(p.name[:-len('-before.jpg')] for p in src.glob('*-before.jpg') if not p.name.startswith('low-')):
    got, pics = [], []
    for when in ('before', 'after'):
        ship, empty = (Image.open(src / f'{name}-{when}{e}.jpg').convert('RGB') for e in ('', '-empty'))
        mask = ImageChops.difference(ship, empty).convert('L').point(lambda v: 255 if v > 12 else 0)
        hist = ship.convert('L').histogram(mask)
        got.append((ImageStat.Stat(ship.convert('L'), mask).mean[0], sum(hist[NEAR:]), sum(hist[BLOWN:])))
        pics.append(ship.convert('L'))
    (a, was, white), (b, now, whiter) = got
    jumped = ImageChops.multiply(pics[0].point(lambda v: 255 if v < CLEAR else 0), pics[1].point(lambda v: 255 if v >= NEAR else 0)).histogram()[255]
    if whiter > white:
        worse.append(name)
    not_lamps += jumped
    print(f'{name:32s} luma {a:5.1f} -> {b:5.1f} ({100 * (b / a - 1):+5.1f}%)   near white {was:6d} -> {now:6d}   blown {white:6d} -> {whiter:6d}   jumped {jumped}')
print('more blown out after than before:', ', '.join(worse) or 'none')
print('pixels jumped to near white, all pictures:', not_lamps)
