"""Measures a folder of recorded notes and makes them ready: catalogue.py <folder of WAVs> <out>. Each note's real pitch
(autocorrelation over its held part, then its overtones), where its sound starts, its loudness and its noise floor; then
one 48 kHz mono-sum and stereo .f32 a note with its silence cut, and notes.json. Needs numpy, scipy."""
import json, os, sys
import numpy as np
from scipy import signal
from scipy.io import wavfile

src, out = sys.argv[1:3]
os.makedirs(out, exist_ok=True)
RATE, listed = 48000, []


def pitch(x):
    """Hertz of the held note in `x`: the strongest repeat, then sharpened on its harmonics' places."""
    n = len(x)
    s = np.fft.rfft(x * np.hanning(n), 4 * n)
    p = np.abs(s) ** 2
    f = np.fft.rfftfreq(4 * n, 1 / RATE)
    grid = 26 * 2 ** (np.arange(0, 12 * 5.7, 0.1) / 12)
    lg = np.log10(np.maximum(p, p.max() * 1e-7)) + 7
    def height(g):
        k = np.arange(1, 13)[:, None] * g
        on = np.interp(k, f, lg) * (0.86 ** np.arange(12))[:, None]
        off = np.interp(k - g / 2, f, lg) * (0.86 ** np.arange(12))[:, None]
        return (on - off).sum(0)
    g = grid[np.argmax(height(grid))]
    fine = g * 2 ** (np.arange(-60, 61) / 1200)
    return fine[np.argmax(height(fine))]


for folder, _, files in sorted(os.walk(src)):
    for name in sorted(f for f in files if f.lower().endswith('.wav')):
        rate, x = wavfile.read(os.path.join(folder, name))
        x = x.astype(float) / (np.iinfo(x.dtype).max if x.dtype.kind == 'i' else 1)
        x = x if x.ndim == 2 else np.stack([x, x], 1)
        if rate != RATE:
            x = signal.resample_poly(x, RATE // np.gcd(RATE, rate), rate // np.gcd(RATE, rate), axis=0)
        m = x.mean(1)
        env = np.sqrt(signal.fftconvolve(m ** 2, np.ones(480) / 480, 'same').clip(0)) + 1e-9
        top = np.percentile(env, 99.5)
        floor = np.percentile(env[len(env) // 50:], 1)
        start = max(0, int(np.argmax(env > max(top * 0.02, 3 * env[:240].mean() if env[:240].mean() < top * 0.05 else 0))) - 720)
        over = np.nonzero(env > max(top * 0.02, floor * 1.5))[0]
        end = min(len(m), over[-1] + 4800)
        drum = 'Percussion' in folder
        peak = start + int(np.argmax(env[start:] > top * 0.5))
        held = m[peak + 4800:min(peak + 4800 + 2 * RATE, end - 2400)] if 'pic' not in folder.split('/')[-1].lower() else m[peak:peak + 12000]
        f = None if drum else pitch(held)
        midi = None if drum else 69 + 12 * np.log2(f / 440)
        key = os.path.relpath(folder, src).replace('/', '_').replace(' ', '') + '_' + name[:-4].replace('#', 's')
        x[start:end].astype(np.float32).tofile(f'{out}/{key}.f32')
        rms = 20 * np.log10(np.sqrt((held ** 2).mean()) if not drum else top)
        s = np.abs(np.fft.rfft(held * np.hanning(len(held)))) ** 2
        fr = np.fft.rfftfreq(len(held), 1 / RATE)
        bands = [float(10 * np.log10(s[(fr >= a) & (fr < 2 * a)].sum() / s.sum() + 1e-9)) for a in (62, 125, 250, 500, 1000, 2000, 4000, 8000)]
        listed.append(dict(key=key, folder=os.path.relpath(folder, src), name=name, midi=midi, rms=rms, attack=(peak - start) / RATE, seconds=(end - start) / RATE, floor=20 * np.log10(floor / top), bands=bands))
        print(f"{key[:52]:52} {'' if drum else f'{midi:6.2f}'} {rms:6.1f} dB, attack {(peak - start) / RATE:.2f}, {(end - start) / RATE:5.1f} s, floor {20 * np.log10(floor / top):.0f} | " + ' '.join(f'{b:4.0f}' for b in bands))
json.dump(listed, open(f'{out}/notes.json', 'w'))
