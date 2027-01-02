#!/usr/bin/env python3
"""How well each foe is seen in the nebula of its layout against today's: after `CLOSE=seen npm run -s shot -- nebula-place --gpu --out DIR > LOG`,
`python3 tests/tools/seenfoes.py DIR LOG` cuts out every foe at full size into DIR/foes.jpg (two rows a fight: new over today's; from the left at 150,
300 and 500, two of each) and prints how far each stands out: the color difference (Lab) from the same place without it, summed over its crop, in
hundreds; and the mean of that over the pixels it covers. Needs ffmpeg."""
import re, subprocess, sys
folder, log = sys.argv[1:3]
W, H = 200, 130
names, spots = [], []
for line in open(log):
    at = re.match(r'\s+at ((?:\d+,\d+ ?)+)$', line)
    if at: spots.append([tuple(map(int, p.split(','))) for p in at[1].split()])
    shot = re.search(r'nebula-place-(\d+-\w+-(?:new|now))\.png', line)
    if shot: names.append(shot[1])
corner = lambda p: f'crop={W}:{H}:{max(p[0] - W // 2, 0)}:{max(p[1] - H // 2, 0)}'
def pixels(name, p):
    raw = subprocess.run(['ffmpeg', '-v', 'error', '-i', f'{folder}/nebula-place-{name}.png', '-vf', corner(p), '-f', 'rawvideo', '-pix_fmt', 'rgb24', '-'], capture_output=True, check=True).stdout
    return [lab(raw[i:i + 3]) for i in range(0, len(raw), 3)]
LINEAR = [(v / 255 / 12.92 if v < 11 else ((v / 255 + 0.055) / 1.055) ** 2.4) for v in range(256)]
def lab(c):
    r, g, b = (LINEAR[v] for v in c)
    x, y, z = (v ** (1 / 3) if v > 0.008856 else 7.787 * v + 16 / 116 for v in ((0.4124 * r + 0.3576 * g + 0.1805 * b) / 0.9505, 0.2126 * r + 0.7152 * g + 0.0722 * b, (0.0193 * r + 0.1192 * g + 0.9505 * b) / 1.089))
    return 116 * y - 16, 500 * (x - y), 200 * (y - z)
found = {}
for name, at in zip(names, spots):
    row = []
    for p in at:
        off = [sum((a - b) ** 2 for a, b in zip(*q)) ** 0.5 for q in zip(pixels(name, p), pixels(f'{name}-bare', p))]
        on = [d for d in off if d > 7]
        row.append((sum(on) / 100, sum(on) / max(len(on), 1)))
    found[name] = row
    print(f'{name:16}', ' '.join(f'{s:6.0f}/{m:3.0f}' for s, m in row))
tiles, parts = [], []
for i, (name, at) in enumerate(zip(names, spots)):
    tiles += ['-i', f'{folder}/nebula-place-{name}.png']
    parts.append(f'[{i}]split=6' + ''.join(f'[s{i}{k}]' for k in range(6)) + ';' + ';'.join(f'[s{i}{k}]{corner(p)}[c{i}{k}]' for k, p in enumerate(at)) + ';' + ''.join(f'[c{i}{k}]' for k in range(6)) + f'hstack=6[r{i}]')
chain = ';'.join(parts) + ';' + ''.join(f'[r{i}]' for i in range(len(names))) + f'vstack={len(names)}'
subprocess.run(['ffmpeg', '-v', 'error', '-y', *tiles, '-filter_complex', chain, '-q:v', '3', f'{folder}/foes.jpg'], check=True)
