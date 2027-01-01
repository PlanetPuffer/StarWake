"""What can be measured of a mix in place of hearing it: check.py <out.png> <name=a.wav> [name=b.wav ...]. Needs numpy, scipy, matplotlib and ffmpeg."""
import re, subprocess, sys
import numpy as np
from scipy import signal
import matplotlib
matplotlib.use('Agg')
import matplotlib.pyplot as plt

RATE, PARTS = 48000, [0, 14.75, 29.71, 47.64, 48.95, 62.13, 74]
BANDS = [(20, 60), (60, 120), (120, 250), (250, 500), (500, 1000), (1000, 2000), (2000, 4000), (4000, 8000), (8000, 16000)]


def load(path):
    raw = subprocess.run(['ffmpeg', '-nostdin', '-v', 'error', '-i', path, '-f', 'f32le', '-ac', '2', '-ar', str(RATE), '-'], capture_output=True, check=True).stdout
    return np.frombuffer(raw, np.float32).reshape(-1, 2).astype(float)


def loud(path):
    said = subprocess.run(['ffmpeg', '-nostdin', '-nostats', '-i', path, '-af', 'ebur128=peak=true', '-f', 'null', '-'], capture_output=True, text=True).stderr
    last = said[said.rindex('Summary'):]
    return [float(re.search(p, last).group(1)) for p in (r'I:\s+(\S+) LUFS', r'LRA:\s+(\S+) LU', r'Peak:\s+(\S+) dBFS')], np.array([float(x) for x in re.findall(r' S:\s*(-?\d+\.\d+|-120\.7)', said)])


files = [a.split('=', 1) for a in sys.argv[2:]]
fig, ax = plt.subplots(3, len(files), figsize=(7.5 * len(files), 9), squeeze=False, height_ratios=[2, 1, 1])
for n, (name, path) in enumerate(files):
    x = load(path)
    (i, lra, peak), short = loud(path)
    mid, side = x.mean(1), (x[:, 0] - x[:, 1]) / 2
    power = (x ** 2).mean()
    print(f'{name}: {len(x) / RATE:.1f} s, {i} LUFS, range {lra} LU, true peak {peak} dBTP, crest {20 * np.log10(np.abs(x).max() / np.sqrt(power)):.1f} dB, '
          f'mono {10 * np.log10((mid ** 2).mean() / power):.1f} dB, at the samples\' top {(np.abs(x) > 0.985).sum()}')
    f, t, s = signal.stft(mid, RATE, nperseg=4096, noverlap=3072)
    p = np.abs(s) ** 2
    each = [10 * np.log10(p[(f >= a) & (f < b)].sum(0) + 1e-14) for a, b in BANDS]
    print('  band Hz      ' + ' '.join(f'{a:>6}' for a, _ in BANDS) + '   loudness (3 s), width (side under mid)')
    for a, b in zip(PARTS, PARTS[1:]):
        if b > len(x) / RATE + 1:
            break
        w = (t >= a) & (t < b)
        q = slice(int(a * RATE), int(b * RATE))
        print(f'  {a:5.1f}-{b:4.1f} s ' + ' '.join(f'{10 * np.log10((10 ** (e[w] / 10)).mean()):6.1f}' for e in each)
              + f'   {short[int(a * 10) + 20:int(b * 10)].max() if int(b * 10) > int(a * 10) + 20 else float("nan"):.1f}, {10 * np.log10((side[q] ** 2).mean() / (mid[q] ** 2).mean()):.1f}')
    # clicks: a jump far over what its neighbours do, in the top of the sound
    top = signal.sosfiltfilt(signal.butter(4, 12000, 'high', fs=RATE, output='sos'), mid)
    e = np.abs(top)
    near = signal.fftconvolve(e, np.ones(2400) / 2400, 'same') + 1e-5
    print('  clicks:', [round(k / RATE, 2) for k in signal.find_peaks(e / near, height=22, distance=2400)[0]])
    lowest = signal.sosfiltfilt(signal.butter(4, [30, 60], 'band', fs=RATE, output='sos'), mid)
    env = 20 * np.log10(np.sqrt(signal.fftconvolve(lowest ** 2, np.ones(3600) / 3600, 'same').clip(0)) + 1e-6)
    for a, b in ((30, 47), (49.2, 61.5)):
        if b < len(x) / RATE:
            w = env[int(a * RATE):int(b * RATE)]
            print(f'  30-60 Hz, {a} to {b} s: between the blows {np.percentile(w, 90) - np.percentile(w, 10):.1f} dB under them')
    ax[0, n].pcolormesh(t[::4], f[2:700], 10 * np.log10(p[2:700, ::4] + 1e-12), vmin=-95, vmax=-25, cmap='magma', shading='auto')
    ax[0, n].set_yscale('log'); ax[0, n].set_ylim(25, 8000); ax[0, n].set_title(f'{name}: {i} LUFS')
    ax[1, n].plot(np.arange(len(short)) / 10, short); ax[1, n].set_ylim(-45, -8); ax[1, n].grid(); ax[1, n].set_ylabel('LUFS, 3 s')
    for k in (0, 2, 4, 6, 8):
        ax[2, n].plot(t, signal.fftconvolve(each[k], np.ones(24) / 24, 'same'), label=f'{BANDS[k][0]}', lw=0.8)
    ax[2, n].set_ylim(-95, -15); ax[2, n].legend(fontsize=7, ncol=5); ax[2, n].grid()
fig.tight_layout(); fig.savefig(sys.argv[1], dpi=60)
