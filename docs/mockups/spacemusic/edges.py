"""Does anything come or go at a stroke: edges.py <wav> [picture.png]. An upright edge in the spectrum is many octaves that rise, or fall, together within 60 ms."""
import subprocess, sys
import numpy as np
R, HOP, N = 48000, 480, 2048
x = np.frombuffer(subprocess.run(['ffmpeg', '-nostdin', '-v', 'error', '-i', sys.argv[1], '-ac', '1', '-ar', str(R), '-f', 'f32le', '-'], capture_output=True, check=True).stdout, np.float32)
power = np.stack([np.abs(np.fft.rfft(x[i:i + N] * np.hanning(N))) ** 2 for i in range(0, len(x) - N, HOP)])
edges = [176 * 2 ** (k / 2) for k in range(13)]  # half octaves, 176 Hz to 11 kHz
bands = np.stack([power[:, int(a * N / R) + 1:int(b * N / R) + 2].mean(1) for a, b in zip(edges, edges[1:])], 1)
db = 10 * np.log10(np.maximum(bands, np.percentile(bands, 99, axis=0) * 10 ** -4.5))  # what lies 45 dB under a band's loudest is not heard
move = db[6:] - db[:-6]
for name, m in (('comes', move), ('goes', -move)):
    many, much, found = (m > 8).sum(1), np.clip(m, 0, None).mean(1), []
    when = lambda i: (i + 3) * HOP / R + N / 2 / R
    for i in np.argsort(-much):
        if len(found) == 12 or much[i] < 5: break
        if many[i] >= 6 and all(abs(i - j) > 30 for j in found): found.append(i)
    print(f'{name:5} at a stroke:', ', '.join(f'{when(i):.2f} s ({many[i]} of 12, {much[i]:.0f} dB)' for i in sorted(found)) or 'nothing', f'| most: {much.max():.1f} dB at {when(much.argmax()):.2f} s')
if len(sys.argv) > 2:
    subprocess.run(['ffmpeg', '-nostdin', '-y', '-v', 'error', '-i', sys.argv[1], '-lavfi', 'aformat=channel_layouts=mono,showspectrumpic=s=1500x420:legend=0:scale=log:fscale=log:start=60:stop=12000:drange=80', sys.argv[2]], check=True)
