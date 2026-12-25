# The turret pictures put into sheets that read on a phone: python3 docs/mockups/turret-look/sheets.py <pictures> docs/mockups
import shutil
import sys
from PIL import Image, ImageDraw, ImageFont

src, out = sys.argv[1], f'{sys.argv[2]}/turret-look'
W, GAP = 1200, 8
font = lambda size: ImageFont.truetype('/System/Library/Fonts/Helvetica.ttc', size, index=1)


def banner(text, size=38):
    b = Image.new('RGB', (W, size + 28), (24, 28, 38))
    ImageDraw.Draw(b).text((20, 12), text, font=font(size), fill=(236, 238, 242))
    return b


def row(*names, labels=None):
    w = (W - GAP * (len(names) - 1)) // len(names)
    r = Image.new('RGB', (W, w), (236, 238, 242))
    for i, n in enumerate(names):
        r.paste(Image.open(f'{src}/{n}.jpg').convert('RGB').resize((w, w), Image.LANCZOS), (i * (w + GAP), 0))
        if labels:
            d = ImageDraw.Draw(r)
            d.text((i * (w + GAP) + 14, w - 44), labels[i], font=font(30), fill=(236, 238, 242), stroke_width=3, stroke_fill=(0, 0, 0))
    return r


def stack(path, parts):
    sheet = Image.new('RGB', (W, sum(p.height for p in parts) + GAP * (len(parts) - 1)), (236, 238, 242))
    y = 0
    for p in parts:
        sheet.paste(p, (0, y))
        y += p.height + GAP
    sheet.save(path, quality=88)


def table(title, rows):
    """Triangles a gun, as columns that read on a phone."""
    t = Image.new('RGB', (W, 52 * len(rows) + 8), (24, 28, 38))
    d = ImageDraw.Draw(t)
    for i, row_ in enumerate(rows):
        for x, cell in zip((20, 520, 680, 850, 1020), row_):
            d.text((x, 12 + 52 * i), cell, font=font(28), fill=(236, 238, 242) if i else (150, 160, 180))
    return [banner(title), t]


# budgets, then what `draw.mjs <out> counts` measured (Compact / Hegemony, the larger shown)
BUDGETS = [
    ('Gun', 'today', 'near', 'far', 'budget'),
    ('Light, raiders', '704', '1432', '564', '1500 / 600'),
    ('Light, point defence (x12 or x18)', '2404', '1408', '616', '1500 / 650'),
    ('Medium, carrier', '1944', '2480', '796', '2600 / 800'),
    ('Heavy, terrace gun (x4)', '3332', '3680', '1236', '3800 / 1300'),
    ('Heavy, main battery (x6 or x9)', '792', '3168', '956', '3200 / 1000'),
    ('All of Meridian', '48,000', '40,000', '15,500', ''),
    ('All of Bastion', '49,300', '60,100', '20,400', ''),
]
stack(f'{out}/family.jpg', [
    banner('At their true sizes: light, medium, terrace gun, main battery', 30),
    Image.open(f'{src}/f-sizes.jpg').convert('RGB').resize((W, 520), Image.LANCZOS),
    banner('Light: raiders, and capital point defence'),
    row('f-light-compact', 'f-light-hegemony', 'f-light-rogue', labels=['Compact', 'Hegemony', 'Rogue']),
    row('f-pd-compact', 'f-pd-hegemony', labels=['Compact, four barrels', 'Hegemony, four barrels']),
    banner('Medium: the carrier'),
    row('f-medium-compact', 'f-medium-hegemony', labels=['Compact', 'Hegemony']),
    banner('Heavy: capital terrace guns and main batteries'),
    row('f-heavy-compact', 'f-heavy-hegemony', labels=['Compact', 'Hegemony']),
    *table('Triangles a gun', BUDGETS),
])

SHEETS = {
    'on-ships-1': [('gunboat-compact', 'Gunboat, Compact'), ('gunboat-hegemony', 'Gunboat, Hegemony'), ('gunboat-rogue', 'Gunboat, rogue'), ('dropship', 'Dropship')],
    'on-ships-2': [('reaver', 'Reaver, its stolen gun'), ('carrier', 'Carrier'), ('meridian-pd', 'Meridian: point defence'), ('meridian-main', 'Meridian: main battery')],
    'on-ships-3': [('bastion-pd', 'Bastion: point defence'), ('bastion-terrace', 'Bastion: terrace gun'), ('bastion-main', 'Bastion: main battery')],
}
for name, pairs in SHEETS.items():
    parts = []
    for key, label in pairs:
        parts += [banner(f'{label}.   Left today, right new.', 32), row(f'c-{key}-today', f'c-{key}-new')]
    stack(f'{out}/{name}.jpg', parts)
shutil.copy(f'{src}/guns-following.mp4', f'{out}/guns-following.mp4')
