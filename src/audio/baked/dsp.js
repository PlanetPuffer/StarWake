// What the heavy sounds are worked with (recipes.js): plain arrays of samples at RATE, no audio API, so the same
// code bakes in Node, in a page or in a worker. Every function returns a new array unless it says otherwise.
import { RATE } from './rates.js';

export { RATE };
const { PI, abs, exp, log, max, min, sin, cos, sqrt, tanh } = Math;
export const count = (seconds) => Math.ceil(seconds * RATE);
export const blank = (seconds) => new Float32Array(count(seconds));

/** Random numbers from a seed, 0 to 1 (mulberry32). */
export function dice(seed) {
  let a = seed >>> 0;
  const r = () => {
    a = (a + 0x6d2b79f5) | 0;
    let t = Math.imul(a ^ (a >>> 15), 1 | a);
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
  r.in = (lo, hi) => lo + (hi - lo) * r();
  r.about = (share) => 1 + (r() * 2 - 1) * share;
  return r;
}

/** `src` at `gain` mixed into `to` from `at` seconds on (in place); what runs past the end is left out. */
export function put(to, src, gain = 1, at = 0) {
  const from = Math.round(at * RATE), n = min(src.length, to.length - from);
  for (let i = max(0, -from); i < n; i++) to[from + i] += src[i] * gain;
  return to;
}
export const mix = (seconds, ...layers) => layers.reduce((to, [src, gain, at]) => put(to, src, gain, at), blank(seconds));
export const peakOf = (x) => x.reduce((m, v) => max(m, abs(v)), 0);
/** `x` brought to a peak of 1 (in place). */
export function even(x) {
  const p = peakOf(x) || 1;
  for (let i = 0; i < x.length; i++) x[i] /= p;
  return x;
}
/** `x` times `fn(seconds)`, in place. */
export function shape(x, fn) {
  for (let i = 0; i < x.length; i++) x[i] *= fn(i / RATE);
  return x;
}
/** 1 falling by 60 dB in `t60` seconds, after a rise of `a`. */
export const dies = (t60, a = 0) => (t) => (t < a ? t / a : exp((-6.908 * (t - a)) / t60));

export function noise(seconds, r) {
  const x = blank(seconds);
  for (let i = 0; i < x.length; i++) x[i] = r() * 2 - 1;
  return x;
}

/** `x` through a filter (`low`, `band`, `high`) whose corner is `f`, a number or a function of seconds; `q` its sharpness. */
export function filter(x, kind, f, q = 0.707) {
  const y = new Float32Array(x.length), k = 1 / q, moving = typeof f === 'function';
  let g = 0, a = 0, one = 0, two = 0;
  for (let i = 0; i < x.length; i++) {
    if (i === 0 || (moving && i % 16 === 0)) {
      g = Math.tan((PI * min(RATE * 0.45, max(8, moving ? f(i / RATE) : f))) / RATE);
      a = 1 / (1 + g * (g + k));
    }
    const v3 = x[i] - two, v1 = a * (one + g * v3), v2 = two + g * v1;
    one = 2 * v1 - one;
    two = 2 * v2 - two;
    y[i] = kind === 'low' ? v2 : kind === 'band' ? k * v1 : x[i] - k * v1 - v2;
  }
  return y;
}
/** A corner falling from `f0` to `f1`, most of the way within `over` seconds. */
export const falls = (f0, f1, over) => (t) => f1 + (f0 - f1) * exp((-3 * t) / over);

/** A slow unsteadiness about 1, `deep` at the most, changing `hz` times a second: the boil in a fire or a rumble. */
export function boil(seconds, r, hz, deep) {
  const x = blank(seconds), step = RATE / hz;
  let a = r(), b = r();
  for (let i = 0, p = 0; i < x.length; i++, p += 1 / step) {
    if (p >= 1) { p -= 1; a = b; b = r(); }
    x[i] = 1 + deep * (2 * (a + (b - a) * (0.5 - 0.5 * cos(PI * p))) - 1);
  }
  return x;
}
export function times(x, y) {
  for (let i = 0; i < x.length; i++) x[i] *= y[i];
  return x;
}

/** `x` driven hard into a soft ceiling, `lean` off centre for the even overtones too; at two times the rate, so that the top does not fold back. */
export function drive(x, hard, lean = 0) {
  const y = new Float32Array(x.length), rest = tanh(lean);
  let last = 0, dc = 0, before = 0;
  for (let i = 0; i < x.length; i++) {
    const halfway = tanh(hard * 0.5 * (last + x[i]) + lean), here = tanh(hard * x[i] + lean), v = (0.25 * before + 0.5 * halfway + 0.25 * here) - rest;
    before = here;
    last = x[i];
    dc += (v - dc) * 0.0013;
    y[i] = v - dc;
  }
  return y;
}

/** The blast of a shock: a wall of pressure falling through nothing into a shallow suck, `t` seconds to its crossing. */
export function shock(t) {
  const x = blank(t * 6), rise = 0.00006;
  for (let i = 0; i < x.length; i++) { const s = i / RATE; x[i] = min(1, s / rise) * (1 - s / t) * exp((-1.1 * s) / t); }
  return shape(x, (s) => min(1, (t * 6 - s) / t));
}

/** A low blow from `f0` to `f1` hertz with its overtones, which a small speaker needs: pushed hard at first, cleaner as it dies. */
export function sub(seconds, f0, f1, over, t60, hard = 2.2) {
  const x = blank(seconds), f = falls(f0, f1, over), env = dies(t60, 0.002);
  for (let i = 0, p = 0; i < x.length; i++) {
    const t = i / RATE, e = env(t);
    p += (2 * PI * f(t)) / RATE;
    x[i] = tanh(hard * (0.25 + 0.75 * e) * (sin(p) + 0.18 * sin(2 * p))) * e;
  }
  return x;
}

/** Struck things: `modes`, each [hertz, loudness, seconds to die by 60 dB], rung by `hit`, into `seconds`. */
export function ring(seconds, hit, modes) {
  const y = blank(seconds);
  for (const [f, a, t60] of modes) {
    if (f > RATE * 0.42 || abs(a) < 1e-4) continue;
    const w = (2 * PI * f) / RATE, keep = exp(-6.908 / (t60 * RATE)), b1 = 2 * keep * cos(w), b2 = -keep * keep, gain = a * sin(w);
    const until = min(y.length, hit.length + count(t60 * 1.3));
    for (let i = 0, y1 = 0, y2 = 0; i < until; i++) {
      const v = (i < hit.length ? hit[i] * gain : 0) + b1 * y1 + b2 * y2;
      y2 = y1;
      y1 = v;
      y[i] += v;
    }
  }
  return y;
}
/** The touch that rings it: `seconds` long (the shorter, the brighter), rough with `grit`. */
export function strike(seconds, r, grit = 0.4) {
  const x = blank(seconds);
  for (let i = 0; i < x.length; i++) x[i] = sin((PI * i) / x.length) ** 2 * (1 - grit + grit * (r() * 2 - 1) * 2);
  let sum = 0;
  for (const v of x) sum += abs(v);
  for (let i = 0; i < x.length; i++) x[i] *= 12 / sum;
  return x;
}
/** The modes of a flat plate whose lowest is `f1`, `long` times as long as wide, struck somewhere else each time; `t60` at 200 Hz, the high ones `damp` times sooner gone with each doubling. */
export function plate(r, f1, { long = 1.6, top = 9000, t60 = 0.5, damp = 0.62, most = 70, tilt = 0.5 } = {}) {
  const at = r.in(0.13, 0.42), up = r.in(0.13, 0.42), one = 1 + 1 / long ** 2, modes = [];
  for (let m = 1; m < 24; m++) for (let n = 1; n < 24; n++) {
    const f = (f1 * (n * n + (m / long) ** 2)) / one * r.about(0.012);
    if (f < top) modes.push([f, sin(PI * m * at) * sin(PI * n * up) * (f / f1) ** -tilt, t60 * damp ** (log(f / 200) / log(2)) * r.about(0.15)]);
  }
  return modes.sort((a, b) => abs(b[1]) - abs(a[1])).slice(0, most);
}
/** The modes of a tube with one end open (a barrel), its lowest `f1`: the odd ones, soon gone. */
export const tube = (f1, t60, n = 9) => Array.from({ length: n }, (_, i) => [f1 * (2 * i + 1) * (1 + 0.004 * i * i), 1 / (1 + i * 0.7), t60 / (1 + i * 0.45)]);

/** In place, both ways: `back` undoes it. `re`, `im` a power of two long. */
export function fft(re, im, back = false) {
  const n = re.length;
  for (let i = 1, j = 0; i < n; i++) {
    let bit = n >> 1;
    for (; j & bit; bit >>= 1) j ^= bit;
    j ^= bit;
    if (i < j) { let v = re[i]; re[i] = re[j]; re[j] = v; v = im[i]; im[i] = im[j]; im[j] = v; }
  }
  for (let size = 2; size <= n; size *= 2) {
    const half = size / 2, step = ((back ? 2 : -2) * PI) / size, cs = new Float64Array(half), sn = new Float64Array(half);
    for (let k = 0; k < half; k++) { cs[k] = cos(step * k); sn[k] = sin(step * k); }
    for (let i = 0; i < n; i += size) for (let k = 0; k < half; k++) {
      const a = i + k, b = a + half, x = re[b] * cs[k] - im[b] * sn[k], y = re[b] * sn[k] + im[b] * cs[k];
      re[b] = re[a] - x; im[b] = im[a] - y; re[a] += x; im[a] += y;
    }
  }
  if (back) for (let i = 0; i < n; i++) { re[i] /= n; im[i] /= n; }
}
const powerOver = (n) => 2 ** Math.ceil(Math.log2(n));
/** One sound through two impulses at once (`ears`): `n` samples of what each ear hears. */
export function through(x, ears, n) {
  const size = powerOver(x.length + max(ears[0].length, ears[1].length)), ar = new Float64Array(size), ai = new Float64Array(size), br = new Float64Array(size), bi = new Float64Array(size);
  ar.set(x);
  br.set(ears[0]);
  bi.set(ears[1]); // the left ear in the real part, the right in the imaginary: a real sound keeps them apart
  fft(ar, ai);
  fft(br, bi);
  for (let i = 0; i < size; i++) { const v = ar[i] * br[i] - ai[i] * bi[i]; bi[i] = ar[i] * bi[i] + ai[i] * br[i]; br[i] = v; }
  fft(br, bi, true);
  return [Float32Array.from(br.subarray(0, min(n, size))), Float32Array.from(bi.subarray(0, min(n, size)))];
}

/**
 * A long steel cable struck at one end and heard at it: in a stiff cable the high notes run faster than the low ones, so one blow
 * arrives as a fast fall through the whole spectrum, and again, longer and lower, from each trip to the far end and back.
 * `trip` seconds for the lowest notes, `stiff` hertz where stiffness takes over, `back` what an end gives back, `air` hertz at which a trip loses most.
 */
export function cable(seconds, hit, { trip, stiff, back = 0.5, trips = 4, air = 7000, low = 90 }) {
  const n = count(seconds), size = powerOver(n + count(trip * (2 * trips + 1)) + hit.length), re = new Float64Array(size), im = new Float64Array(size);
  re.set(hit);
  fft(re, im);
  for (let i = 0; i <= size / 2; i++) {
    const f = (i * RATE) / size, turn = 2 * PI * 2 * trip * stiff * (sqrt(1 + f / stiff) - 1);
    let gr = 0, gi = 0;
    for (let k = 0; k < trips; k++) { const g = back ** k * exp((-(f / air) * (2 * k + 1)) / 2), p = -turn * (2 * k + 1); gr += g * cos(p); gi += g * sin(p); }
    const cut = f / sqrt(f * f + low * low), a = (re[i] * gr - im[i] * gi) * cut, b = (re[i] * gi + im[i] * gr) * cut;
    re[i] = a; im[i] = b;
    if (i > 0 && i < size / 2) { re[size - i] = a; im[size - i] = -b; }
  }
  im[0] = im[size / 2] = 0;
  fft(re, im, true);
  return Float32Array.from(re.subarray(0, n));
}

/** What goes by: `x` heard from a thing at `away(t)` units off at a speed of sound of `c` units a second: its pitch, its loudness and its dullness all follow. */
export function flyby(x, away, c = 340, near = 20) {
  const y = new Float32Array(x.length);
  let held = 0, soft = 0;
  const first = away(0) / c;
  for (let i = 0; i < y.length; i++) {
    const t = i / RATE, d = away(t), from = (t - d / c + first) * RATE, k = Math.floor(from), part = from - k;
    const v = k >= 0 && k + 1 < x.length ? x[k] * (1 - part) + x[k + 1] * part : 0;
    soft += (v - soft) * min(1, 3 * near / d);
    held = soft;
    y[i] = (held * near) / max(near * 0.6, d);
  }
  return y;
}

/** The bus compressor: over `above` (of 1) only 1/`ratio` of the rest is let by, back within `release` seconds. Dense, and its own hit left through for `attack`. */
export function press(x, above, ratio, attack = 0.002, release = 0.09) {
  const y = new Float32Array(x.length), up = 1 - exp(-1 / (attack * RATE)), down = 1 - exp(-1 / (release * RATE));
  let level = 0;
  for (let i = 0; i < x.length; i++) {
    const a = abs(x[i]);
    level += (a - level) * (a > level ? up : down);
    y[i] = x[i] * (level > above ? (level / above) ** (1 / ratio - 1) : 1);
  }
  return y;
}
/** Nothing of `x` over `top`, bent rather than cut (in place). */
export function ceiling(x, top = 0.95) {
  const knee = top * 0.6, span = top - knee;
  for (let i = 0; i < x.length; i++) { const a = abs(x[i]); if (a > knee) x[i] = Math.sign(x[i]) * (knee + span * tanh((a - knee) / span)); }
  return x;
}
/** No click at either end, and nothing below what any speaker plays. */
export function finish(x, out = 0.03) {
  const y = filter(x, 'high', 24), n = y.length, head = 12, foot = min(n >> 1, count(out));
  for (let i = 0; i < head; i++) y[i] *= i / head;
  for (let i = 0; i < foot; i++) y[n - 1 - i] *= i / foot;
  return y;
}

/** Two halves of the K-weighting of BS.1770 at 48 kHz. */
function weighted(x) {
  const run = (v, b0, b1, b2, a1, a2) => { const y = new Float32Array(v.length); let x1 = 0, x2 = 0, y1 = 0, y2 = 0; for (let i = 0; i < v.length; i++) { const o = b0 * v[i] + b1 * x1 + b2 * x2 - a1 * y1 - a2 * y2; x2 = x1; x1 = v[i]; y2 = y1; y1 = o; y[i] = o; } return y; };
  return run(run(x, 1.53512485958697, -2.69169618940638, 1.19839281085285, -1.69065929318241, 0.73248077421585), 1, -2, 1, -1.99004745483398, 0.99007225036621);
}
/** The loudest `window` seconds of `ears` (one array an ear), LUFS. */
export function loudest(ears, window = 0.4) {
  const w = ears.map(weighted), n = count(window), hop = n >> 2, len = w[0].length;
  let best = 0;
  for (let from = 0; from === 0 || from + n <= len; from += hop) {
    let sum = 0;
    for (const y of w) for (let i = from; i < min(len, from + n); i++) sum += y[i] * y[i];
    best = max(best, sum / n);
  }
  return -0.691 + 10 * Math.log10(best + 1e-12);
}
