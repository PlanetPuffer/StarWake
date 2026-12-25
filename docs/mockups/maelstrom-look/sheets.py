# The sheets the owner sees, from draw.mjs's pictures: python3 docs/mockups/maelstrom-look/sheets.py <pictures> <mockups>
import shutil
import sys
from PIL import Image, ImageDraw, ImageFont

src, out = sys.argv[1], sys.argv[2]
FONT = '/System/Library/Fonts/Helvetica.ttc'
W, BAR, INK = 1200, 84, (22, 24, 30)


def picture(name, crop=None):
    im = Image.open(f'{src}/{name}.jpg').convert('RGB')
    if crop:
        im = im.crop(crop)
    return im.resize((W, round(im.height * W / im.width)), Image.LANCZOS)


def labelled(label, im):
    c = Image.new('RGB', (im.width, im.height + BAR), INK)
    ImageDraw.Draw(c).text((28, BAR // 2), label, font=ImageFont.truetype(FONT, 44, index=1), fill=(236, 238, 242), anchor='lm')
    c.paste(im, (0, BAR))
    return c


def stack(path, rows):
    c = Image.new('RGB', (W, sum(r.height for r in rows)), INK)
    y = 0
    for r in rows:
        c.paste(r, (0, y))
        y += r.height
    c.save(path, quality=90)


stack(f'{out}/maelstrom-look/maelstrom.jpg', [
    labelled('Maelstrom, arms closed', picture('m-shut')),
    labelled('Orbs drawn in, arms open: the lines first', picture('m-lines')),
    labelled('Three beams, from your seat', picture('m-three')),
    labelled('Six, when it is hurt', picture('m-six')),
    labelled('Thirteen, near the end', picture('m-thirteen')),
    labelled('Fifteen, over a dark sky', picture('m-fifteen')),
    labelled('Fifteen, over a bright sky', picture('m-fifteen-bright')),
    labelled('Three beams, from off its bow', picture('m-open')),
    labelled('Arms close: all nine orbs come back out', picture('m-back')),
    labelled('From the side', picture('m-side', (0, 90, 1200, 710))),
    labelled('From behind and above', picture('m-behind')),
    labelled('One clamp broken: its arm hangs', picture('m-loose')),
])
stack(f'{out}/maelstrom-look/turrets.jpg', [
    labelled('One gun house, barrels level', picture('t-0')),
    labelled('Raised', picture('t-45')),
    labelled('Straight up', picture('t-88')),
    labelled('Firing at a ship off its flank', picture('t-broadside', (60, 40, 1140, 860))),
])
stack(f'{out}/ovarch-look/ovarch.jpg', [
    labelled('Ovarch, from the front', picture('o-front')),
    labelled('From the side', picture('o-side', (0, 90, 1200, 710))),
    labelled('From behind and above', picture('o-behind')),
    labelled('From below: doors open, brood out', picture('o-below')),
    labelled('Belly swelling, about to burst', picture('o-swell')),
    labelled('One plate gone: the gland is bare', picture('o-gone')),
    labelled('Beside the Hive-ark, same scale', picture('o-kin', (0, 120, 1200, 760))),
])
stack(f'{out}/maelstrom-look/beside-the-dreadnought.jpg', [
    labelled('Dreadnought, Maelstrom, Ovarch: same scale', picture('sizes', (60, 60, 1140, 1240))),
])
shutil.copy(f'{src}/moving.mp4', f'{out}/maelstrom-look/bosses-moving.mp4')
shutil.copy(f'{src}/turrets-and-orbs.mp4', f'{out}/maelstrom-look/turrets-and-orbs.mp4')
