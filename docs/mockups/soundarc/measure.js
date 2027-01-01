// What makes a sound scratchy, in figures: taken on one dry baked take, all brought to the same loudness. See figures.mjs.
import { blank, fft, filter, loudest, peakOf, RATE } from '../../../src/audio/baked/dsp.js';
import { frames } from '../soundweight/measure.js';

const dB = (v) => 10 * Math.log10(v + 1e-20), sum = (x) => x.reduce((n, v) => n + v * v, 0);
const steep = (x, kind, f) => filter(filter(x, kind, f, 0.54), kind, f, 1.3);
/** The level of `x` every ms, dB, each over `w` s round it. */
const levels = (x, w) => { const n = Math.round(w * RATE), step = RATE / 1000; return Array.from({ length: Math.floor(x.length / step) }, (_, i) => { let s = 0, c = 0; for (let j = Math.max(0, i * step - n / 2 | 0); j < Math.min(x.length, i * step + n / 2); j++) { s += x[j] * x[j]; c++; } return dB(s / c); }); };
/** What of `v` (one value a ms) wavers 30 to 150 times a second. */
function wavers(v) {
  const size = 2 ** Math.ceil(Math.log2(v.length * 2)), re = new Float64Array(size), im = new Float64Array(size), mean = v.reduce((a, b) => a + b, 0) / v.length;
  for (let i = 0; i < size; i++) { const j = i % (2 * v.length); re[i] = (v[j < v.length ? j : 2 * v.length - 1 - j] ?? mean) - mean; } // turned back at its end, so that it has no edge
  fft(re, im);
  for (let k = 0; k < size; k++) { const f = Math.min(k, size - k) * 1000 / size; if (f < 30 || f > 150) re[k] = im[k] = 0; }
  fft(re, im, true);
  return Array.from(re.subarray(0, v.length));
}
/** How many of the waves of `x`, each from one crossing of nothing to the next, reach `top`: cut or hard pressed sounds have many within 1 dB of the loudest. */
const crests = (x, top) => { let n = 0, high = false; for (let i = 1; i < x.length; i++) { if (x[i] * x[i - 1] <= 0) { n += high; high = false; } high ||= Math.abs(x[i]) > top; } return n + high; };
/** `x`: one take; `start`: where its blow is, s (a swell before it is not the blow); `strikes`: where it is meant to strike again. */
export function scratch(take, start = 0, strikes = []) {
  const by = 10 ** ((-16 - loudest([take], 0.1)) / 20), x = take.map((v) => v * by), all = sum(x), after = Math.round((start + 0.03) * RATE);
  const over3 = steep(x, 'high', 3000), over6 = steep(x, 'high', 6000), top = Math.max(...levels(x, 0.01)), l3 = levels(over3, 0.01);
  // how like noise it is, 500 Hz to 8 kHz: 1 is hiss, 0 a pure note; each moment counts by its own power there
  let flat = 0, weight = 0;
  for (const p of frames([x, blank(x.length / RATE)], 2048, 256)) { let l = 0, a = 0, n = 0; for (let k = 21; k < 341; k++) { l += Math.log(p[k] + 1e-20); a += p[k]; n++; } flat += a * (Math.exp(l / n) / (a / n + 1e-20)); weight += a; }
  // how it jumps: the level of what is over 400 Hz, after the first 20 ms of the blow, while within 30 dB of the loudest of it all (a jump counts within 15 dB of it: a fainter one is covered)
  const body = levels(steep(x, 'high', 400), 0.004), loud = Math.max(...levels(steep(x, 'high', 100), 0.004)), from = Math.round(start * 1000) + 20, end = body.findLastIndex((v) => v > loud - 30) + 1;
  const part = body.slice(from, Math.max(from + 20, end)).map((v) => Math.max(v, loud - 40)), w = wavers(part), jumps = part.reduce((n, v, i) => n + (i > 2 && v - part[i - 3] > 5 && v > loud - 15 && !(part[i - 1] - part[i - 4] > 5) && !strikes.some((s) => Math.abs(from + i - 10 - s * 1000) <= 15) ? 1 : 0), 0);
  const peak = peakOf(x);
  return { over3: dB(sum(over3)) - dB(all), over6: dB(sum(over6)) - dB(all), late3: dB(sum(over3.subarray(after))) - dB(all), late6: dB(sum(over6.subarray(after))) - dB(all), hiss: l3.filter((v) => v > top - 30).length / 1000,
    flat: flat / weight, rough: Math.sqrt(w.reduce((n, v) => n + v * v, 0) / w.length), jumps, hard: crests(x, 0.89 * peak), crest: 20 * Math.log10(peak) - dB(all / x.length) };
}
