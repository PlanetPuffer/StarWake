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
    ('Storm Fort', 'quarter', (90, 90, 1510, 1037), (1184, 938)),
    ('From behind your ship: the bubble is up', 'distance', (130, 0, 1530, 933), None),
    ('1. A thin thread finds you. Move', 'thread', (330, 120, 1430, 890), (1080, 795)),
    ('2. The bolt. It jumps to a close squadmate', 'bolt', (330, 120, 1430, 890), None),
    ('Walls between rods. Shoot one: a gap', 'walls', None, None),
    ('Inside, between the keep and the ring', 'inside', None, None),
    ('The end: the bubble bursts', 'end', None, None),
    ('Under the Dreadnought, same scale', 'beside', (200, 30, 1500, 1190), None),
]
WORDS = [
    (0.3, 2.2, 'From outside, about half damage'),
    (2.4, 4.6, 'A thread, then the bolt. Move away'),
    (5.0, 6.4, 'It goes for squadmates too'),
    (6.6, 8.9, 'Walls between rods. Shoot one: a gap'),
    (9.2, 11.2, 'Or fly in, through the bubble'),
    (11.5, 14.2, 'Inside, full damage. Arcs cross the lane'),
    (14.4, 16.4, 'The pulse throws you out'),
    (17.6, 20.2, 'The bubble bursts'),
]

if 'sheet' in only:
    rows = []
    for label, name, crop, you in SHEET:
        im = Image.open(f'{src}/storm-{name}.jpg').convert('RGB')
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
    sheet.save(f'{out}/storm-fort.jpg', quality=84)

if 'film' in only:
    enc = subprocess.Popen(['ffmpeg', '-y', '-loglevel', 'error', '-f', 'rawvideo', '-pix_fmt', 'rgb24', '-s', '1280x720', '-r', str(FPS), '-i', '-', '-c:v', 'libx264', '-preset', 'slow', '-pix_fmt', 'yuv420p', '-crf', '29', '-movflags', '+faststart', f'{out}/storm-fort.mp4'], stdin=subprocess.PIPE)
    for n, file in enumerate(sorted(glob.glob(f'{src}/film/*.jpg'))):
        im = Image.open(file).convert('RGB')
        for a, b, words in WORDS:
            if a <= n / FPS < b:
                ImageDraw.Draw(im).text((640, 664), words, font=font(46), fill=PALE, stroke_width=4, stroke_fill=INK, anchor='mm')
        enc.stdin.write(im.tobytes())
    enc.stdin.close()
    enc.wait()
