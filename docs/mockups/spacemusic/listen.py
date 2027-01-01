"""What stands in for hearing the flight: listen.py <whole.wav> <folder of stems> <picture.png>, beside calm-lead.wav and
calm-rest.wav (mix.mjs --only lead, rest) in the whole's folder. Needs numpy, scipy, matplotlib, ffmpeg."""
import os, sys
sys.path.insert(0, os.path.join(os.path.dirname(os.path.abspath(__file__)), '..', 'musicscale'))
import numpy as np
from scipy import signal
import matplotlib
matplotlib.use('Agg')
import matplotlib.pyplot as plt
from check_io import load, loud, RATE

path, stems, picture = sys.argv[1:4]
here = os.path.dirname(path)
whole, lead, rest = (load(p) for p in (path, f'{here}/calm-lead.wav', f'{here}/calm-rest.wav'))
mid, beat = whole.mean(1), 60 / 104
NAMES = 'C C# D Eb E F F# G Ab A Bb B'.split()
(i, lra, peak), short = loud(path)
print(f'{len(whole) / RATE:.1f} s, {i} LUFS, range {lra} LU, true peak {peak} dBTP')
mean = lambda x, a, b: 10 * np.log10((x[int(a * beat * RATE):int(b * beat * RATE)] ** 2).mean() + 1e-12)
band = lambda x, a, b: signal.sosfiltfilt(signal.butter(4, [a, b], 'band', fs=RATE, output='sos'), x, axis=0)
ours, theirs, low, top = band(lead, 250, 4000), band(rest, 250, 4000), band(mid, 25, 120), band(mid, 4000, 16000)
for a, b in ((9, 17), (17, 23), (27, 35), (35, 43), (64, 74), (74, 84), (84, 94), (94, 100), (100, 108), (110, 121)):
    print(f'beats {a}-{b}: tune over the rest {mean(ours, a, b) - mean(theirs, a, b):5.1f} dB, under 120 Hz {mean(low, a, b) - mean(mid, a, b):6.1f}, over 4 kHz {mean(top, a, b) - mean(mid, a, b):6.1f} dB of it')


def chroma(x, a, b, lo=60, hi=1600):
    """Share of each of the twelve notes, strongest first, dB under the strongest; only what stands at a note, not overtones' exact places."""
    y = x[int(a * beat * RATE):int(b * beat * RATE)]
    s = np.abs(np.fft.rfft(y * np.hanning(len(y)))) ** 2
    f = np.fft.rfftfreq(len(y), 1 / RATE)
    w = (f > lo) & (f < hi)
    m = 69 + 12 * np.log2(f[w] / 440)
    c = np.bincount(np.round(m).astype(int) % 12, s[w], 12)
    return ' '.join(f'{NAMES[k]}{10 * np.log10(c[k] / c.max()):.0f}' for k in np.argsort(-c)[:6])


print('notes by strength:')
for a, b in ((10, 20), (29, 42), (66, 73), (76, 83), (86, 93), (95, 99), (101, 108), (122, 128), (128, 132), (132, 134), (134, 136), (136, 138), (138, 140), (140, 144), (144, 146)):
    print(f'  {a}-{b}: {chroma(mid, a, b)}')
print('how far each held note of the tune is off, cents (the strongest line near it, the organ alone, then the tune with its voices and strings):')
raw = np.fromfile(f'{stems}/tune.pipes.f32', np.float32)
pipe = raw[: len(raw) // 3]
for at, long, midi in ((9, 8, 67), (27, 8, 69), (64, 8, 67), (74, 8, 69), (84, 8, 72), (94, 4, 74), (100, 6, 65), (110, 3, 62), (115, 5, 53)):
    out = []
    for x in (pipe, lead.mean(1)):
        y = x[int((at + 1) * beat * RATE):int((at + long - 0.3) * beat * RATE)]
        s = np.abs(np.fft.rfft(y * np.hanning(len(y)), 1 << 20))
        f = np.fft.rfftfreq(1 << 20, 1 / RATE)
        w = np.abs(1200 * np.log2(np.maximum(f, 1) / (440 * 2 ** ((midi - 69) / 12)))) < 80
        out.append(1200 * np.log2(f[w][s[w].argmax()] / (440 * 2 ** ((midi - 69) / 12))) if s[w].max() > 0.3 else float('nan'))
    print(f'  beat {at} {NAMES[midi % 12]}: {out[0]:+.0f} {out[1]:+.0f}', end='')
bend = np.abs(np.diff(mid, 3))
near = signal.fftconvolve(bend, np.ones(97) / 97, 'same') + 2e-6
print('\nclicks:', [(round(k / RATE, 2), round(float(bend[k] / near[k]))) for k in signal.find_peaks(bend / near, height=16, distance=2400)[0]][:20])
f, t, s = signal.stft(mid, RATE, nperseg=8192, noverlap=6144)
fig, ax = plt.subplots(2, 1, figsize=(14, 8), height_ratios=[3, 1])
ax[0].pcolormesh(t[::3], f[3:1000], 10 * np.log10(np.abs(s[3:1000, ::3]) ** 2 + 1e-12), vmin=-110, vmax=-30, cmap='magma', shading='auto')
ax[0].set_yscale('log'); ax[0].set_ylim(25, 5000)
ax[1].plot(np.arange(len(short)) / 10, short); ax[1].set_ylim(-50, -8); ax[1].grid()
for a in ax:
    a.set_xlim(0, len(mid) / RATE)
    for b in (60, 104, 128, 140):
        a.axvline(b * beat, color='c', lw=0.7)
fig.tight_layout(); fig.savefig(picture, dpi=60)
