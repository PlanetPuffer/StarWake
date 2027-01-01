"""What can be measured of a theme in place of hearing it: check.py <B|C|D> <folder> <picture.png>. Reads make.mjs's three WAVs; needs numpy, scipy, matplotlib, ffmpeg and node."""
import json, os, re, subprocess, sys
import numpy as np
from scipy import signal
import matplotlib
matplotlib.use('Agg')
import matplotlib.pyplot as plt
R, (style, folder, picture) = 48000, sys.argv[1:]
here = os.path.dirname(os.path.abspath(__file__))


def load(path):
    raw = subprocess.run(['ffmpeg', '-nostdin', '-v', 'error', '-i', path, '-f', 'f32le', '-ac', '2', '-ar', str(R), '-'], capture_output=True, check=True).stdout
    return np.frombuffer(raw, np.float32).reshape(-1, 2).astype(float)


def band(x, a, b):
    return signal.sosfiltfilt(signal.butter(3, [a, b], 'band', fs=R, output='sos'), x)


def level(x):
    return 10 * np.log10((x ** 2).mean() + 1e-12)


said = subprocess.run(['ffmpeg', '-nostdin', '-nostats', '-i', f'{folder}/{style}.wav', '-af', 'ebur128=peak=true', '-f', 'null', '-'], capture_output=True, text=True).stderr
last, short = said[said.rindex('Summary'):], np.array([float(v) for v in re.findall(r' S:\s*(-?\d+\.\d+)', said)])
print(style, *(f'{k} {re.search(p, last).group(1)}' for k, p in (('LUFS', r'I:\s+(\S+)'), ('range', r'LRA:\s+(\S+)'), ('peak', r'Peak:\s+(\S+)'))))
mix, tune, rest = (load(f'{folder}/{style}{n}.wav') for n in ('', '-tune', '-rest'))
mid, side = mix.mean(1), (mix[:, 0] - mix[:, 1]) / 2
total = level(mid)
print('  bands dB:', ' '.join(f'{a}:{level(band(mid, a, b)) - total:.0f}' for a, b in ((25, 60), (60, 150), (150, 300), (300, 600), (600, 1200), (1200, 2400), (2400, 4800), (4800, 9600), (9600, 18000))), f'| side {level(side) - total:.0f}')
for name, x in (('mix', mid), ('left', mix[:, 0]), ('right', mix[:, 1])):
    e = np.abs(signal.sosfiltfilt(signal.butter(4, 12000, 'high', fs=R, output='sos'), x))
    near = signal.fftconvolve(e, np.ones(2400) / 2400, 'same') + 1e-5
    print('  clicks', name, [round(float(k) / R, 2) for k in signal.find_peaks(e / near, height=22, distance=2400)[0]][:12])
# the loudness a tenth of a second at a time: a jump that no note explains
step = np.array([level(mid[i:i + 4800]) for i in range(0, len(mid) - 4800, 4800)])
jump = np.diff(step)
print('  biggest falls in 0.1 s:', ', '.join(f'{i / 10 + .1:.1f} s {jump[i]:.0f}' for i in np.argsort(jump)[:5]), '| rises:', ', '.join(f'{i / 10 + .1:.1f} s {jump[i]:.0f}' for i in np.argsort(-jump)[:5]))
code = f"import('{here}/style{style}.mjs').then(({{PARTS}})=>console.log(JSON.stringify(Object.entries(PARTS).filter(([,p])=>p.tune).map(([n,p])=>[n,(p.play.held??p.play).flat(Infinity)]))))"
parts = json.loads(subprocess.run(['node', '-e', code], capture_output=True, text=True, check=True).stdout)
name, notes = parts[0]
t, r, off, lead = tune.mean(1), rest.mean(1), [], []
for n in notes:
    a, b = int((n['at'] + .06) * R), int(min(n['to'], n['at'] + 1.6) * R)
    want = 440 * 2 ** ((n['midi'] - 69) / 12)
    seg = t[a:b] * np.hanning(b - a)
    spec = np.abs(np.fft.rfft(seg, 1 << 19))
    # by eight overtones together: a short low note's ground tone alone reads up to 40 cents wrong
    cents = np.arange(-80, 81)
    fits = [sum(spec[round(h * want * 2 ** (c / 1200) * (1 << 19) / R)] ** .5 for h in range(1, 9)) for c in cents]
    off.append((cents[np.argmax(fits)], n['midi'], round(n['at'], 1)))
    lead.append(max(level(band(t[a - 1000:b + 1000], lo, lo * 2)) - level(band(r[a - 1000:b + 1000], lo, lo * 2)) for lo in (250, 500, 1000, 2000)))
c = np.array([o[0] for o in off])
print(f'  tune ({name}): {len(c)} notes, middle {np.median(c):.0f} cents, worst', [(round(float(o[0])), *o[1:]) for o in sorted(off, key=lambda o: -abs(o[0] - np.median(c)))[:4]])
print(f'  tune over the rest in its best octave: middle {np.median(lead):.1f} dB, tenth lowest {np.percentile(lead, 10):.1f}, lowest', sorted((round(float(x), 1), round(n["at"], 1)) for x, n in zip(lead, notes))[:4])
fig, ax = plt.subplots(2, 1, figsize=(15, 9))
f, s, p = signal.spectrogram(mid, R, nperseg=8192, noverlap=6144)
ax[0].pcolormesh(s[::2], f[3:1400], 10 * np.log10(p[3:1400, ::2] + 1e-12), vmin=-100, vmax=-30, cmap='magma', shading='auto'); ax[0].set_yscale('log'); ax[0].set_ylim(28, 8000)
ax[1].plot(np.arange(len(short)) / 10, short, label='loudness, 3 s'); ax[1].set_ylim(-45, -8); ax[1].grid()
for x, l in ((t, 'tune'), (r, 'rest')):
    ax[1].plot(np.arange(len(x) // 9600) / 5, [level(x[i:i + 9600]) for i in range(0, len(x) // 9600 * 9600, 9600)], label=l, lw=.8)
ax[1].legend(); fig.tight_layout(); fig.savefig(picture, dpi=55)
