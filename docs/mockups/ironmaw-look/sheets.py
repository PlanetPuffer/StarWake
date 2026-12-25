# The sheets the owner sees, from draw.mjs's pictures: python3 docs/mockups/ironmaw-look/sheets.py <pictures> <out>
import sys
from PIL import Image, ImageDraw, ImageFont

src, out = sys.argv[1], sys.argv[2]
FONT = '/System/Library/Fonts/Helvetica.ttc'
W, BAR = 1200, 84


def picture(name, crop=None, width=W):
    im = Image.open(f'{src}/{name}.jpg').convert('RGB')
    if crop:
        im = im.crop(crop)
    return im.resize((width, round(im.height * width / im.width)), Image.LANCZOS)


def labelled(label, im, size=46):
    c = Image.new('RGB', (im.width, im.height + BAR), (22, 24, 30))
    ImageDraw.Draw(c).text((28, BAR // 2), label, font=ImageFont.truetype(FONT, size, index=1), fill=(236, 238, 242), anchor='lm')
    c.paste(im, (0, BAR))
    return c


def stack(name, rows):
    c = Image.new('RGB', (max(r.width for r in rows), sum(r.height for r in rows)), (22, 24, 30))
    y = 0
    for r in rows:
        c.paste(r, (0, y))
        y += r.height
    c.save(f'{out}/{name}.jpg', quality=90)


# Each version: from the front quarter shut and open, from the side, from behind and above.
for n, title in [(1, 'Version 1'), (2, 'Version 2'), (3, 'Version 3')]:
    stack(f'version-{n}', [
        labelled(f'{title}, shut', picture(f'v{n}-shut', (90, 50, 1150, 705))),
        labelled(f'{title}, open', picture(f'v{n}-open', (90, 50, 1150, 705))),
        labelled(f'{title}, side', picture(f'v{n}-side', (90, 160, 1110, 640))),
        labelled(f'{title}, behind', picture(f'v{n}-behind', (130, 40, 1070, 700))),
    ])

# The three side by side from your seat, and today's small under them.
today = labelled('Today', picture('head-today', (80, 90, 720, 720), 400), 36)
# On a phone, one under another reads bigger than three abreast.
stack('head-on', [labelled(f'Version {n}, from your seat', picture(f'head-v{n}', (80, 90, 720, 720))) for n in (1, 2, 3)] + [today])

stack('beside-the-dreadnought', [labelled('Dreadnought, then 1, 2, 3', picture('sizes', (60, 0, 1100, 1480)))])

# The chosen one's throw, step by step, close.
STEPS = ['Loading: the shuttle carries a blade to the rail', 'Spinning up: the edges run hot', 'Firing: dead straight, the rail kicks back', 'Loading again from the rack']
stack('launcher', [labelled(label, picture(f'launch-{i}', (0, 0, 900, 600))) for i, label in enumerate(STEPS)])
