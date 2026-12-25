# The three sheets the owner sees, from draw.mjs's pictures: python3 docs/mockups/ringfort-look/sheets.py <pictures> <out>
import sys
from PIL import Image, ImageDraw, ImageFont

src, out = sys.argv[1], sys.argv[2]
FONT = '/System/Library/Fonts/Helvetica.ttc'
W, BAR, INK, PALE = 1600, 104, (22, 24, 30), (236, 238, 242)
font = lambda size: ImageFont.truetype(FONT, size, index=1)


def picture(name, crop=None, you=None):
    im = Image.open(f'{src}/{name}.jpg').convert('RGB')
    if you:  # a thin ring and a word where your ship is too small to find
        d, (x, y) = ImageDraw.Draw(im), you
        d.ellipse((x - 34, y - 34, x + 34, y + 34), outline=PALE, width=4)
        d.text((x + 46, y), 'You', font=font(50), fill=PALE, anchor='lm')
    if crop:
        im = im.crop(crop)
    return im.resize((W, round(im.height * W / im.width)), Image.LANCZOS)


def labelled(label, im):
    c = Image.new('RGB', (W, im.height + BAR), INK)
    ImageDraw.Draw(c).text((36, BAR // 2), label, font=font(56), fill=PALE, anchor='lm')
    c.paste(im, (0, BAR))
    return c


def sheet(name, rows):
    c = Image.new('RGB', (W, sum(r.height for r in rows)), INK)
    y = 0
    for r in rows:
        c.paste(r, (0, y))
        y += r.height
    c.save(f'{out}/{name}.jpg', quality=88)


sheet('1-star-fort', [
    labelled('1. Star fort', picture('star-quarter', (230, 170, 1370, 870))),
    labelled('From behind your ship', picture('star-distance', (130, 100, 1430, 930))),
    labelled('A battery has turned to you, about to fire', picture('star-attack', (250, 170, 1350, 900))),
    labelled('Both gates in line: the furnace shows', picture('star-gates', (160, 170, 1430, 850))),
    labelled('Under the Dreadnought, same scale', picture('star-beside', (200, 20, 1500, 1040))),
])
sheet('2-siege-ring', [
    labelled('2. Siege ring', picture('siege-quarter', (300, 60, 1440, 990))),
    labelled('From behind your ship', picture('siege-distance', (230, 60, 1430, 980))),
    labelled('The ring has closed round you, about to fire', picture('siege-attack', None, (896, 625))),
    labelled('Under the Dreadnought, same scale', picture('siege-beside', (200, 20, 1500, 1140))),
])
sheet('3-gyroscope', [
    labelled('3. Gyroscope', picture('gyro-quarter', (250, 90, 1410, 870))),
    labelled('From behind your ship', picture('gyro-distance', (180, 220, 1380, 980))),
    labelled('A ring lies level with you, about to fire', picture('gyro-attack', (180, 180, 1440, 960))),
    labelled('A moment later: a flat wheel of shells', picture('gyro-after', None, (928, 919))),
    labelled('Under the Dreadnought, same scale', picture('gyro-beside', (200, 20, 1500, 1080))),
])
