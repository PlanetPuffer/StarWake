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
    ('A wall: rods off the bastion, one line through them all', 'string', None, None),
    ('They open, the wires spread, the current comes last', 'live', None, None),
]
WORDS = [
    (0.8, 2.6, 'Spear guns'),
    (2.8, 4.6, 'Gas, then the bolt'),
    (5.4, 7.0, 'Squadmate speared'),
    (8.3, 10.1, 'Rods leave the fort'),
    (10.2, 12.3, 'Strung on one line'),
    (12.5, 13.7, 'Then the current'),
    (13.8, 15.6, 'Shoot a rod'),
    (18.9, 21.2, 'One for your squad'),
    (21.6, 24.2, 'Cut the cable'),
]

if 'sheet' in only:
    rows = []
    for label, name, crop, you in SHEET:
        im = Image.open(f'{src}/storm3-{name}.jpg').convert('RGB')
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
    sheet.save(f'{out}/storm-fort-3.jpg', quality=84)

if 'film' in only:
    enc = subprocess.Popen(['ffmpeg', '-y', '-loglevel', 'error', '-f', 'rawvideo', '-pix_fmt', 'rgb24', '-s', '1280x720', '-r', str(FPS), '-i', '-', '-c:v', 'libx264', '-preset', 'slow', '-pix_fmt', 'yuv420p', '-crf', '29', '-movflags', '+faststart', f'{out}/storm-fort-3.mp4'], stdin=subprocess.PIPE)
    for n, file in enumerate(sorted(glob.glob(f'{src}/film/*.jpg'))):
        im = Image.open(file).convert('RGB')
        for a, b, words in WORDS:
            if a <= n / FPS < b:
                ImageDraw.Draw(im).text((640, 664), words, font=font(46), fill=PALE, stroke_width=4, stroke_fill=INK, anchor='mm')
        enc.stdin.write(im.tobytes())
    enc.stdin.close()
    enc.wait()
