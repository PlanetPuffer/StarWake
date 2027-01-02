// A rendered sound described in figures, as nobody here can hear it (render.mjs). `ears`: [left, right] at RATE.
import { fft, loudest, RATE } from '../../../src/audio/baked/dsp.js';

const dB = (v) => 10 * Math.log10(v + 1e-20);
/** Power by frame and bin, of both ears together: `size` samples a frame, `hop` apart, each round its own moment (a crack at the very start counts in full). */
export function frames(ears, size, hop) {
  const win = Float64Array.from({ length: size }, (_, i) => 0.5 - 0.5 * Math.cos((2 * Math.PI * i) / size)), out = [], n = ears[0].length;
  for (let at = 0; at < n; at += hop) {
    const from = Math.round(at) - size / 2, re = new Float64Array(size), im = new Float64Array(size), p = new Float64Array(size / 2);
    for (let i = Math.max(0, -from); i < size && from + i < n; i++) { re[i] = ears[0][from + i] * win[i]; im[i] = ears[1][from + i] * win[i]; }
    fft(re, im);
    for (let k = 1; k < size / 2; k++) p[k] = (re[k] ** 2 + im[k] ** 2 + re[size - k] ** 2 + im[size - k] ** 2) / 2;
    out.push(p);
  }
  return out;
}
/** Third octaves from 50 Hz up, by frame. */
export const thirds = (ears, hop = 480) => frames(ears, 2048, hop).map((p) => Array.from({ length: 24 }, (_, b) => {
  const lo = 45 * 2 ** (b / 3), hi = lo * 2 ** (1 / 3), step = RATE / 2048;
  let sum = 0;
  for (let k = Math.ceil(lo / step); k < Math.max(Math.ceil(lo / step) + 1, hi / step); k++) sum += p[k];
  return dB(sum);
}));
/** How many notes hold: peaks 14 dB over what is round them that stay within half a semitone for `held` s, within 30 dB of the loudest. */
function steady(ears, held = 0.06) {
  const all = frames(ears, 4096, 480), top = Math.max(...all.map((p) => Math.max(...p))), need = Math.round(held * 100), tracks = [];
  for (const [n, p] of all.entries()) for (let k = 4; k < 1000; k++) {
    if (p[k] < top * 1e-3 || p[k] < p[k - 1] || p[k] < p[k + 1]) continue;
    const round = [...p.slice(Math.max(1, k - 14), k - 3), ...p.slice(k + 4, k + 15)].sort((a, b) => a - b);
    if (p[k] < round[round.length >> 1] * 25) continue;
    const a = dB(p[k - 1]), b = dB(p[k]), c = dB(p[k + 1]), f = k + (a - c) / (2 * (a - 2 * b + c)), old = tracks.find((t) => t.last === n - 1 && Math.abs(Math.log2(f / t.f)) < 1 / 24);
    if (old) { old.last = n; old.f = f; old.n++; } else tracks.push({ f, last: n, n: 1 });
  }
  return tracks.filter((t) => t.n >= need).length;
}
export function measure(ears) {
  const n = ears[0].length, block = 480, level = [];
  let peak = 0, power = 0;
  for (let i = 0; i < n; i += block) { let s = 0; for (let j = i; j < Math.min(n, i + block); j++) for (const x of ears) { const v = x[j]; s += v * v; peak = Math.max(peak, Math.abs(v)); } level.push(s / block / 2); power += s; }
  const loud = Math.max(...level), last = level.findLastIndex((v) => v > loud * 1e-4), heard = level.slice(0, last + 1).reduce((a, b) => a + b, 0) / (last + 1);
  const p = frames(ears, 2048, 512), by = (lo, hi) => p.reduce((s, f) => { for (let k = Math.max(1, Math.round(lo / 23.4)); k < Math.min(1024, hi / 23.4); k++) s += f[k]; return s; }, 0), all = by(20, 24000);
  const one = p.reduce((s, f) => { const at = f.indexOf(Math.max(...f)); for (let k = Math.max(1, at - 2); k <= Math.min(1023, at + 2); k++) s += f[k]; return s; }, 0); // in each moment's one strongest line
  let middle = 0, run = 0;
  while (run < all / 2 && middle < 1023) { middle++; for (const f of p) run += f[middle]; }
  const jump = (i) => Math.max(Math.abs(ears[0][i]), Math.abs(ears[1][i])) / peak;
  let side = 0, mid = 0;
  for (let i = 0; i < n; i++) { side += (ears[0][i] - ears[1][i]) ** 2; mid += (ears[0][i] + ears[1][i]) ** 2; }
  return { loud: loudest(ears, 0.4), laptop: dB(by(200, 24000) / all), peak: 20 * Math.log10(peak), crest: 20 * Math.log10(peak) - dB(heard), low: (100 * by(20, 100)) / all, middle: middle * 23.4, long: (last + 1) / 100,
    one: (100 * one) / all, notes: steady(ears), wide: dB(side / (mid + 1e-20)), start: jump(0), end: jump(n - 1), clipped: ears.reduce((c, x) => c + x.reduce((m, v) => m + (Math.abs(v) >= 0.99), 0), 0) };
}
/** How far two sounds (their `thirds`) are apart, dB a cell of 10 ms by a third octave, where either is within 35 dB of the loudest. */
export function differ(x, y) {
  const top = Math.max(...x.flat(), ...y.flat());
  let sum = 0, n = 0;
  for (let i = 0; i < Math.min(x.length, y.length); i++) for (let k = 0; k < 24; k++) if (Math.max(x[i][k], y[i][k]) > top - 35) { sum += Math.min(30, Math.abs(x[i][k] - y[i][k])); n++; }
  return sum / n;
}
/** How much of `what` stands over `rest` while it sounds: the share of its 10 ms in which its clearest third octave is over `rest` there, and how far over, dB, on the middle one. */
export function over(what, rest, from, until) {
  const lead = Math.max(0, Math.round(from * 100) - 3), cut = (ears) => ears.map((x) => x.subarray(lead * 480, Math.ceil(until * 100 + 3) * 480)); // no more than these moments reach
  const a = thirds(cut(what)), b = thirds(cut(rest)), top = Math.max(...a.slice(from * 100 - lead, until * 100 - lead).flat()), best = [];
  for (let i = Math.round(from * 100) - lead; i < Math.min(a.length, until * 100 - lead); i++) if (Math.max(...a[i]) > top - 20) best.push(Math.max(...a[i].map((v, k) => (v > top - 30 ? v - b[i][k] : -99))));
  best.sort((x, y) => x - y);
  return { share: best.filter((v) => v > 0).length / best.length, by: best[best.length >> 1] };
}
