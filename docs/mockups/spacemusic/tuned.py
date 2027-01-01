"""Is a calm piece in tune: tuned.py <space2 or space3> <folder of stems>. Every held note in its own stem, cents from where it should be by its first four overtones."""
import json, subprocess, sys
import numpy as np
R, N = 48000, 1 << 20
says = "const s=await import('./PIECE.mjs');const e=x=>Array.isArray(x)?x.flatMap(e):'at' in x?[x]:Object.values(x).flatMap(e);console.log(JSON.stringify(Object.fromEntries(Object.entries(s.parts()).map(([k,p])=>[k,e(p)]))))"
for name, notes in json.loads(subprocess.run(['node', '--input-type=module', '-e', says.replace('PIECE', sys.argv[1])], capture_output=True, text=True, check=True).stdout).items():
    if 'midi' not in notes[0] or 'to' not in notes[0]: continue
    x = np.fromfile(f'{sys.argv[2]}/{name}.f32', np.float32); x = (x[:len(x) // 3] + x[len(x) // 3:2 * (len(x) // 3)]).astype(float); found = {}
    for n in notes:
        a, b = n['at'] + 0.3, n['to'] - 0.05
        if b - a < 0.4 or max(n['v'], n['w']) < 0.15: continue
        w = x[int(a * R):int(b * R)]; p = np.abs(np.fft.rfft(w * np.hanning(len(w)), N)) ** 2; m = round(n['midi']); f0 = 440 * 2 ** ((m - 69) / 12); s = t = 0
        for h in (1, 2, 3, 4):
            lo, hi = (int(f0 * h * 2 ** (c / 1200) * N / R) for c in (-45, 45)); q = p[lo:hi]; q = np.where(q > q.max() / 4, q, 0); g = q.sum() ** 0.5
            s += g * 1200 * np.log2((q * np.arange(lo, hi)).sum() / q.sum() * R / N / (f0 * h)); t += g
        found.setdefault(m, []).append((s / t, b - a))
    each = {m: sum(c * l for c, l in v) / sum(l for _, l in v) for m, v in found.items()}
    print(f'{name:17} worst {max(each.values(), key=abs):+.1f} |', ' '.join(f'{m}:{c:+.0f}' for m, c in sorted(each.items())))
