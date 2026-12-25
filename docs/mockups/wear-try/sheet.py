# The sheet and the clip out of draw.mjs's pictures: python3 docs/mockups/wear-try/sheet.py <pictures>
import subprocess
import sys
from pathlib import Path
from PIL import Image, ImageDraw, ImageFont

src, out = Path(sys.argv[1]), Path(__file__).parent
W, H = 1200, 750
font = ImageFont.truetype('/System/Library/Fonts/Helvetica.ttc', 40, index=1)


def labelled(path, text):
    pic = Image.open(path).convert('RGB').resize((W, H), Image.LANCZOS)
    ImageDraw.Draw(pic).text((22, H - 66), text, font=font, fill=(240, 242, 246), stroke_width=4, stroke_fill=(0, 0, 0))
    return pic


rows = [labelled(src / f'{view}-{when}.jpg', f'{title}: {when}') for view, title in (('close', 'Close'), ('fight', 'Fighting distance'), ('far', 'Far')) for when in ('before', 'after')]
sheet = Image.new('RGB', (W, 6 * H + 4 * 2 + 3 * 18), (236, 238, 242))
y = 0
for i, row in enumerate(rows):
    sheet.paste(row, (0, y))
    y += H + (18 if i % 2 else 4)
sheet.save(out / 'wear-before-after.jpg', quality=88)

frames = src / 'labelled'
frames.mkdir(exist_ok=True)
for n, path in enumerate(sorted(src.glob('film-before-*.jpg')) + sorted(src.glob('film-after-*.jpg'))):
    labelled(path, path.name.split('-')[1]).save(frames / f'{n:04d}.jpg', quality=93)
subprocess.run(['ffmpeg', '-y', '-loglevel', 'error', '-framerate', '30', '-i', str(frames / '%04d.jpg'), '-c:v', 'libx264', '-crf', '22', '-pix_fmt', 'yuv420p', '-movflags', '+faststart', str(out / 'wear-along-the-side.mp4')], check=True)
