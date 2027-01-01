"""The run measured: check.py <folder>. Each place's loudness, each join beat by beat (beats jumping over 3 dB, holes, clicks), and the tune over the rest."""
import json, subprocess, sys
import numpy as np
T = sys.argv[1]; R = 48000
says = "const s=await import('./run.mjs');console.log(JSON.stringify({at:s.AT,t:Array.from({length:300},(_,b)=>s.time(b))}))"
run = json.loads(subprocess.run(['node', '--input-type=module', '-e', says], capture_output=True, text=True, check=True).stdout)
t, AT = run['t'], run['at']
wav = lambda n: np.fromfile(f'{T}/{n}.wav', np.float32, offset=44).reshape(-1, 2)
x, tune, rest = wav('run'), wav('tune'), wav('rest')
def weigh(y):  # near enough to how loudness is weighed: lows under 60 Hz and highs, by a plain filter in the spectrum
    f = np.fft.rfftfreq(len(y), 1 / R); g = (f / 60) ** 2 / (1 + (f / 60) ** 2) * (1 + 0.585 * (f / 1680) ** 2 / (1 + (f / 1680) ** 2))
    return np.stack([np.fft.irfft(np.fft.rfft(y[:, e]) * g, len(y)) for e in (0, 1)], 1)
k = weigh(x); kt, kr = weigh(tune), weigh(rest)
lu = lambda y, a, b: -0.691 + 10 * np.log10((y[int(a * R):int(b * R)] ** 2).sum(1).mean() + 1e-12)
names = list(AT)
for i, n in enumerate(names[:-1]):
    a, b = t[AT[n]], t[AT[names[i + 1]]]; y = x[int(a * R):int(b * R)].mean(1); p = np.abs(np.fft.rfft(y)) ** 2; f = np.fft.rfftfreq(len(y), 1 / R)
    each = [lu(kt, c, c + 1) - lu(kr, c, c + 1) for c in np.arange(a, b - 1, 1) if lu(kt, c, c + 1) > lu(kt, a, b) - 8]
    print(f'{n:7} {a:6.1f} s  {lu(k, a, b):6.1f} LUFS  tune over rest {np.median(each):5.1f} (least {min(each):.1f})  under 150 Hz {100 * p[f < 150].sum() / p.sum():3.0f} %, 150-400 {100 * p[(f >= 150) & (f < 400)].sum() / p.sum():3.0f} %')
step = [lu(k, t[b], t[b + 1]) for b in range(AT['end'])]
for n in names[1:-1]:
    c = AT[n]; r = range(c - 9, min(c + 10, len(step)))
    print(f'{n:7}', ' '.join(('|' if b == c else '') + f'{step[b]:.0f}' for b in r), '  jumps:', ' '.join(f'{b - c:+d}:{step[b] - step[b - 1]:+.1f}' for b in r if abs(step[b] - step[b - 1]) > 3) or 'none')
d = np.abs(np.diff(x[:, 0], 2)); w = 480; m = d[:len(d) // w * w].reshape(-1, w).max(1)
quiet = np.array([np.median(m[max(0, i - 20):i + 20]) for i in range(len(m))])
print('sharpest corners (s, size, times what is near):', ' '.join(f'{i / 100:.2f}:{m[i]:.2f}x{m[i] / (quiet[i] + 1e-6):.0f}' for i in sorted(np.argsort(m / (quiet + 2e-3))[-10:])))
e = (x[:len(x) // 2400 * 2400] ** 2).sum(1).reshape(-1, 2400).mean(1); low = 10 * np.log10(e + 1e-12)
print('holes under -50 dB:', ' '.join(f'{i / 20:.2f}' for i in np.where(low[10:-40] < -50)[0] + 10) or 'none')
