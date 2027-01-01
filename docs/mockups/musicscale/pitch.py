"""Are the notes in tune: pitch.py <folder of stems> <score.mjs> [instrument ...]. Each written note's pitch in its own stem, in cents
from where it is written, by its first overtones; only notes of 0.35 s or more, after any slide. Needs numpy, node."""
import json, subprocess, sys
import numpy as np
from check_io import RATE

folder, score, *only = sys.argv[1:]
says = (f'const s=await import("./{score}");const out={{}};for(const [k,v] of Object.entries(s.parts())){{const n=[v.held??v,v.trem??[]].flat(3);'
        'if(n[0]?.midi&&n[0].to)out[k]=n}console.log(JSON.stringify({out,long:s.LENGTH}))')
read = json.loads(subprocess.run(['node', '--input-type=module', '-e', says], capture_output=True, text=True, check=True).stdout)
size = read['long'] * RATE
for name, notes in read['out'].items():
    if only and name not in only:
        continue
    x = np.fromfile(f'{folder}/{name}.f32', np.float32)[:size].astype(float)
    off = []
    for n in notes:
        a, b = n['at'] + max(0.1, n.get('slide', 0) * 1.1), min(n['to'] - 0.05, n['at'] + 3)
        if n['to'] - n['at'] < 0.35 or b - a < 0.15:
            continue
        w = x[int(a * RATE):int(b * RATE)]
        p = np.abs(np.fft.rfft(w * np.hanning(len(w)), 1 << 19)) ** 2
        f0, found, weight = 440 * 2 ** ((n['midi'] - 69) / 12), 0, 0
        # other notes of the same stem sound too, so look close by, and in the overtones they do not share
        for h in (1, 2, 3, 4):
            lo, hi = (int(f0 * h * 2 ** (c / 1200) * (1 << 19) / RATE) for c in (-60, 60))
            k = lo + int(np.argmax(p[lo:hi]))
            if lo + 1 < k < hi - 2:
                g = p[k] ** 0.5
                found += g * 1200 * np.log2(k * RATE / (1 << 19) / (f0 * h)); weight += g
        off.append((found / weight if weight else float('nan'), n['midi'], round(a, 1)))
    c = np.array([o[0] for o in off])
    if len(c):
        print(f'{name:16} {len(c):3} notes, middle {np.nanmedian(c):+5.1f} cents, spread {np.nanstd(c):4.1f}; over 15 off:', ' '.join(f'{m}@{t}s:{o:+.0f}' for o, m, t in off if not abs(o) < 15) or 'none')
