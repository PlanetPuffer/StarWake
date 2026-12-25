# The sheets the owner sees, from the pictures: LOOK=prism-look node docs/mockups/ironmaw-look/draw.mjs <pictures>,
# then python3 docs/mockups/prism-look/sheets.py <pictures> <out>
import sys
from PIL import Image, ImageDraw, ImageFont

src, out = sys.argv[1], sys.argv[2]
FONT = '/System/Library/Fonts/Helvetica.ttc'
W, BAR = 1200, 84


def labelled(label, name, crop=None):
    im = Image.open(f'{src}/{name}.jpg').convert('RGB')
    if crop:
        im = im.crop(crop)
    im = im.resize((W, round(im.height * W / im.width)), Image.LANCZOS)
    c = Image.new('RGB', (W, im.height + BAR), (22, 24, 30))
    ImageDraw.Draw(c).text((28, BAR // 2), label, font=ImageFont.truetype(FONT, 46, index=1), fill=(236, 238, 242), anchor='lm')
    c.paste(im, (0, BAR))
    return c


def stack(name, rows):
    c = Image.new('RGB', (W, sum(r.height for r in rows)), (22, 24, 30))
    y = 0
    for r in rows:
        c.paste(r, (0, y))
        y += r.height
    c.save(f'{out}/{name}.jpg', quality=90)


stack('prism', [
    labelled('Locked: one ship', 'locked', (60, 40, 1140, 720)),
    labelled('Opening', 'opening'),
    labelled('Side', 'side', (30, 200, 1170, 600)),
    labelled('Behind', 'behind', (200, 120, 1100, 720)),
    labelled('From above', 'top', (180, 150, 1020, 650)),
])
stack('the-three', [
    labelled('Lancer, free: the lance, a hull behind it', 'lancer-front', (150, 150, 1200, 780)),
    labelled('Splinter: short barrels, many', 'splinter-front', (150, 130, 1050, 720)),
    labelled('Guard: broad, mirrors in front', 'guard-front', (160, 90, 1110, 720)),
    labelled('Guard from behind: bare', 'guard-back', (220, 100, 1060, 720)),
])
stack('beside-the-dreadnought', [labelled('Dreadnought above, Prism below', 'sizes', (90, 0, 1110, 900))])
