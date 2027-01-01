"""The tune against the rest, beat by beat, with what cannot be heard here: measure.py <whole.wav> <lead.wav> <rest.wav> <score.mjs>. Needs numpy, scipy, node, ffmpeg."""
import json, subprocess, sys
import numpy as np
from scipy import signal
from check_io import load, loud, RATE

whole, lead, rest = (load(p) for p in sys.argv[1:4])
says = f'const s=await import("./{sys.argv[4]}");const b=[];for(let i=0;s.time(i)<s.LENGTH-0.3;i++)b.push(s.time(i));console.log(JSON.stringify({{at:s.AT,b}}))'
score = json.loads(subprocess.run(['node', '--input-type=module', '-e', says], capture_output=True, text=True, check=True).stdout)
beats, at = score['b'], score['at']
(i, lra, peak), _ = loud(sys.argv[1])
print(f'{len(whole) / RATE:.1f} s, {i} LUFS, range {lra} LU, true peak {peak} dBTP')
band = lambda x, a, b: signal.sosfiltfilt(signal.butter(4, [a, b], 'band', fs=RATE, output='sos'), x, axis=0)
level = lambda x: 10 * np.log10((x ** 2).mean(1) + 1e-12) if x.ndim == 2 else 10 * np.log10(x ** 2 + 1e-12)
mean = lambda x, a, b: 10 * np.log10((x[int(a * RATE):int(b * RATE)] ** 2).mean() + 1e-12)
mid = [band(x, 200, 5000) for x in (lead, rest)]
each = np.array([[mean(x, a, b) for a, b in zip(beats, beats[1:])] for x in (whole, *mid)])
names = sorted(at, key=at.get)
for n, name in enumerate(names):
    a, b = int(at[name]), int(min(at[names[n + 1]] if n + 1 < len(names) else len(beats) - 1, len(beats) - 1))
    if b <= a:
        continue
    d = each[1, a:b] - each[2, a:b]
    low, all_ = mean(band(whole, 25, 150), beats[a], beats[b]), mean(whole, beats[a], beats[b])
    print(f'{name:8} beats {a}-{b}: whole {each[0, a:b].mean():6.1f} dB, tune over the rest (200-5000 Hz) mean {d.mean():5.1f}, least {d.min():5.1f}; under 150 Hz {low - all_:5.1f} dB of it')
print('beat levels', ' '.join(f'{v:.0f}' for v in each[0]))
print('jumps over 3 dB:', ', '.join(f'{k + 1}:{v:+.1f}' for k, v in enumerate(np.diff(each[0])) if abs(v) > 3) or 'none')
# a click: one sample's bend far over those of the 2 ms around it
m = whole.mean(1); bend = np.abs(np.diff(m, 3)); near = signal.fftconvolve(bend, np.ones(97) / 97, 'same') + 2e-6
print('clicks:', [(round(k / RATE, 2), round(float(bend[k] / near[k]), 0)) for k in signal.find_peaks(bend / near, height=16, distance=2400)[0]][:20])
