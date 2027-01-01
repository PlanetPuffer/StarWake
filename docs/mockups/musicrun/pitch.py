"""Are the held notes in tune: pitch.py <folder>. Each written note of 0.5 s or more in its own stem, in cents from where it is written; only what is over 12 off."""
import json, subprocess, sys
import numpy as np
T = sys.argv[1]; R = 48000; N = 1 << 19
says = "const s=await import('./run.mjs');const e=x=>Array.isArray(x)?x.flatMap(e):'at' in x?[x]:Object.values(x).flatMap(e);console.log(JSON.stringify(Object.fromEntries(Object.entries(s.PARTS).map(([k,p])=>[k,e(p.play)]))))"
parts = json.loads(subprocess.run(['node', '--input-type=module', '-e', says], capture_output=True, text=True, check=True).stdout); kept = json.load(open(f'{T}/stems/kept.json'))
for name, notes in parts.items():
    if name not in kept or 'midi' not in notes[0] or 'to' not in notes[0]: continue
    a0 = max(0, int((min(n['at'] for n in notes) - 0.3) * R)); raw = np.fromfile(f'{T}/stems/{kept[name]}', np.float32); x = raw[:len(raw) // 3].astype(float); off = []
    for n in notes:
        a, b = n['at'] + max(0.12, n.get('slide', 0) * 1.1), min(n['to'] - 0.05, n['at'] + 3)
        if n['to'] - n['at'] < 0.5 or max(n['v'], n.get('w', 0)) < 0.15: continue
        w = x[int(a * R) - a0:int(b * R) - a0]
        if len(w) < 9000: continue
        p = np.abs(np.fft.rfft(w * np.hanning(len(w)), N)) ** 2; f0 = 440 * 2 ** ((n['midi'] - 69) / 12); found = weight = 0
        for h in (1, 2, 3, 4):
            lo, hi = (int(f0 * h * 2 ** (c / 1200) * N / R) for c in (-60, 60)); k = lo + int(np.argmax(p[lo:hi]))
            if lo + 1 < k < hi - 2: g = p[k] ** 0.5; found += g * 1200 * np.log2(k * R / N / (f0 * h)); weight += g
        if weight: off.append((found / weight, n['midi'], a))
    bad = [o for o in off if abs(o[0]) > 12]
    if off and (bad or abs(np.median([o[0] for o in off])) > 6): print(f'{name:20} {len(off):3} notes, middle {np.median([o[0] for o in off]):+.0f};', ' '.join(f'{m:g}@{a:.1f}:{c:+.0f}' for c, m, a in bad[:9]))
