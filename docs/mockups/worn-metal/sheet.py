# The sheet and the film out of draw.mjs's pictures: python3 docs/mockups/worn-metal/sheet.py <pictures>
import subprocess
import sys
from pathlib import Path
from PIL import Image, ImageDraw, ImageFont

src, out = Path(sys.argv[1]), Path(__file__).parent
W, H = 800, 500
font = ImageFont.truetype('/System/Library/Fonts/Helvetica.ttc', 24, index=1)
SHIPS = (('dreadnought', 'Dreadnought', ('compact', 'hegemony')), ('arsenal', 'Arsenal', ('own', 'hegemony')),
         ('vigil', 'Vigil', ('compact', 'hegemony')), ('bombard', 'Bombard', ('hegemony', 'compact')))


def labelled(name, size, text):
    pic = Image.open(src / f'{name}.jpg').convert('RGB').resize(size, Image.LANCZOS)
    ImageDraw.Draw(pic).text((12, size[1] - 38), text, font=font, fill=(240, 242, 246), stroke_width=3, stroke_fill=(0, 0, 0))
    return pic


rows = [[labelled(f'{ship}-{paint}-{view}-{when}', (W, H), f'{title}, {paint} paint, {view}: {when}') for when in ('before', 'after')]
        for ship, title, paints in SHIPS for paint in paints for view in ('whole', 'close', 'sun')]
phones = [labelled(f'low-{ship}-{when}', (400, 866), f'{title}, Low: {when}') for ship, title, _ in SHIPS for when in ('before', 'after')]
sheet = Image.new('RGB', (2 * W + 6, len(rows) * (H + 6) + 2 * 872), (236, 238, 242))
for i, row in enumerate(rows):
    for j, pic in enumerate(row):
        sheet.paste(pic, (j * (W + 6), i * (H + 6)))
for i, pic in enumerate(phones):
    sheet.paste(pic, ((i % 4) * 401, len(rows) * (H + 6) + (i // 4) * 872))
sheet.save(out / 'worn-before-after.jpg', quality=85)
subprocess.run(['ffmpeg', '-y', '-loglevel', 'error', '-framerate', '30', '-i', str(src / 'film-%03d.jpg'), '-vf', 'scale=1200:750', '-c:v', 'libx264', '-crf', '23', '-pix_fmt', 'yuv420p', '-movflags', '+faststart', str(out / 'worn-along-the-side.mp4')], check=True)
