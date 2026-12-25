# The storm fort's sheet and film, from draw.mjs's pictures: python3 docs/mockups/ringfort-look/storm-fort-sheet.py <pictures> <out> [sheet | film]
import glob
import subprocess
import sys
from PIL import Image, ImageDraw, ImageFont

src, out, only = sys.argv[1], sys.argv[2], (sys.argv[3:] or ['sheet', 'film'])
FONT = '/System/Library/Fonts/Helvetica.ttc'
W, BAR, INK, PALE, FPS = 1600, 104, (22, 24, 30), (236, 238, 242), 24
font = lambda size: ImageFont.truetype(FONT, size, index=1)
SHEET = [
    ('A spear gun: a barbed dart on a drum of wire', 'spear', None, None),
    ('Speared: the current comes down the wire', 'shock', None, None),
    ('Ball lightning: shoot it before it reaches you', 'balls', None, None),
    ('A coil shot off: the bubble thins and gutters', 'coil', None, None),
    ('The surge ring: go over it, or under', 'surge', None, None),
    ('Charged gas all round it: what lightning runs along', 'haze', None, None),
]
WORDS = [
    (0.4, 2.6, 'Charged gas'),
    (3.6, 6.4, 'Spear guns'),
    (7.5, 9.1, 'Speared: shocked'),
    (9.2, 11.4, 'Pull away: it snaps'),
    (11.8, 13.2, 'Gas first'),
    (13.3, 14.2, 'Then the bolt'),
    (14.6, 18.9, 'Ball lightning'),
    (19.6, 22.6, 'Shoot a rod'),
    (23.6, 26.4, 'Break the coils'),
    (27.2, 29.2, 'Ring spins up'),
    (29.4, 32, 'Surge: go over'),
    (34.4, 36.8, 'Fly inside'),
    (37.2, 40.6, 'Arcs cross'),
    (41.4, 43.1, 'Thrown out'),
    (43.5, 45.9, 'Squadmate speared'),
    (46.3, 48.6, 'Bubble gone'),
]

if 'sheet' in only:
    rows = []
    for label, name, crop, you in SHEET:
        im = Image.open(f'{src}/storm2-{name}.jpg').convert('RGB')
        if you:  # a word by your ship where it is small, or one of two
            ImageDraw.Draw(im).text((you[0], you[1] + 34), 'You', font=font(40), fill=PALE, anchor='mt')
        im = im.crop(crop) if crop else im
        im = im.resize((W, round(im.height * W / im.width)), Image.LANCZOS)
        row = Image.new('RGB', (W, im.height + BAR), INK)
        ImageDraw.Draw(row).text((36, BAR // 2), label, font=font(56), fill=PALE, anchor='lm')
        row.paste(im, (0, BAR))
        rows.append(row)
    sheet, y = Image.new('RGB', (W, sum(r.height for r in rows)), INK), 0
    for r in rows:
        sheet.paste(r, (0, y))
        y += r.height
    sheet.save(f'{out}/storm-fort-2.jpg', quality=84)

if 'film' in only:
    enc = subprocess.Popen(['ffmpeg', '-y', '-loglevel', 'error', '-f', 'rawvideo', '-pix_fmt', 'rgb24', '-s', '1280x720', '-r', str(FPS), '-i', '-', '-c:v', 'libx264', '-preset', 'slow', '-pix_fmt', 'yuv420p', '-crf', '29', '-movflags', '+faststart', f'{out}/storm-fort-2.mp4'], stdin=subprocess.PIPE)
    for n, file in enumerate(sorted(glob.glob(f'{src}/film/*.jpg'))):
        im = Image.open(file).convert('RGB')
        for a, b, words in WORDS:
            if a <= n / FPS < b:
                ImageDraw.Draw(im).text((640, 664), words, font=font(46), fill=PALE, stroke_width=4, stroke_fill=INK, anchor='mm')
        enc.stdin.write(im.tobytes())
    enc.stdin.close()
    enc.wait()
