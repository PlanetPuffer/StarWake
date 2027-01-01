"""Reading a sound and its loudness through ffmpeg, for check.py and measure.py."""
import re, subprocess
import numpy as np

RATE = 48000


def load(path):
    raw = subprocess.run(['ffmpeg', '-nostdin', '-v', 'error', '-i', path, '-f', 'f32le', '-ac', '2', '-ar', str(RATE), '-'], capture_output=True, check=True).stdout
    return np.frombuffer(raw, np.float32).reshape(-1, 2).astype(float)


def loud(path):
    said = subprocess.run(['ffmpeg', '-nostdin', '-nostats', '-i', path, '-af', 'ebur128=peak=true', '-f', 'null', '-'], capture_output=True, text=True).stderr
    last = said[said.rindex('Summary'):]
    return [float(re.search(p, last).group(1)) for p in (r'I:\s+(\S+) LUFS', r'LRA:\s+(\S+) LU', r'Peak:\s+(\S+) dBFS')], np.array([float(x) for x in re.findall(r' S:\s*(-?\d+\.\d+|-120\.7)', said)])
