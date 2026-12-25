# The sheets and the clip out of draw.mjs's pictures: python3 docs/mockups/wear-try/sheet.py <pictures>
import subprocess
import sys
from pathlib import Path
from PIL import Image, ImageDraw, ImageFont

src, out = Path(sys.argv[1]), Path(__file__).parent
W, H = 1200, 750
font = ImageFont.truetype('/System/Library/Fonts/Helvetica.ttc', 40, index=1)


def labelled(name, text):
    pic = Image.open(src / f'{name}.jpg').convert('RGB').resize((W, H), Image.LANCZOS)
    ImageDraw.Draw(pic).text((22, H - 66), text, font=font, fill=(240, 242, 246), stroke_width=4, stroke_fill=(0, 0, 0))
    return pic


def sheet(name, groups):
    """Each group of rows close together, a wider gap between groups."""
    rows = sum(len(g) for g in groups)
    pic = Image.new('RGB', (W, rows * H + 4 * (rows - len(groups)) + 18 * (len(groups) - 1)), (236, 238, 242))
    y = 0
    for group in groups:
        for row in group:
            pic.paste(row, (0, y))
            y += H + 4
        y += 14
    pic.save(out / f'{name}.jpg', quality=88)


sheet('wear-three-way', [[labelled(f'{view}-{when}', f'{title}: {said}') for when, said in (('before', 'before'), ('first', 'first round'), ('second', 'second round'))]
                         for view, title in (('close', 'Close'), ('fight', 'Fighting distance'), ('far', 'Far'))])
sheet('wear-cruisers', [[labelled(f'{ship}-{view}-{worn}', f'{title}, {view}: {"worn" if worn else "as it is"}') for worn in (0, 1)]
                        for ship, title in (('bombard', 'Bombard (Hegemony)'), ('vigil', 'Vigil (Compact)')) for view in ('close', 'fight')])
subprocess.run(['ffmpeg', '-y', '-loglevel', 'error', '-framerate', '30', '-i', str(src / 'film-%03d.jpg'), '-c:v', 'libx264', '-crf', '22', '-pix_fmt', 'yuv420p', '-movflags', '+faststart', str(out / 'wear-along-the-side.mp4')], check=True)
