// What makes a sound scratchy, in four figures (docs/superpowers/specs/2026-12-31-sound-weight-design.md, section 10), of one dry sound
// brought to one loudness. Used by tests/electric.test.js, whose `PRINT=1` prints them for every electric sound, plain and baked.
import { blank, fft, filter, loudest, RATE } from '../../src/audio/baked/dsp.js';
import { frames } from '../../docs/mockups/soundweight/measure.js';

const dB = (v) => 10 * Math.log10(v + 1e-20), sum = (x) => x.reduce((n, v) => n + v * v, 0);
const steep = (x, kind, f) => filter(filter(x, kind, f, 0.54), kind, f, 1.3);
/** The level of `x` every ms, dB, each over 4 ms round it. */
const levels = (x) => {
  const half = 0.002 * RATE, step = RATE / 1000;
  return Array.from({ length: Math.floor(x.length / step) }, (_, i) => {
    let s = 0, n = 0;
    for (let j = Math.max(0, Math.round(i * step - half)); j < Math.min(x.length, i * step + half); j++, n++) s += x[j] ** 2;
    return dB(s / n);
  });
};
/** What of `v` (one value a ms) wavers 30 to 150 times a second. */
function wavers(v) {
  const size = 2 ** Math.ceil(Math.log2(v.length * 2)), re = new Float64Array(size), im = new Float64Array(size), mean = v.reduce((a, b) => a + b, 0) / v.length;
  for (let i = 0; i < size; i++) { const j = i % (2 * v.length); re[i] = (v[j < v.length ? j : 2 * v.length - 1 - j] ?? mean) - mean; } // turned back at its end, so that it has no edge
  fft(re, im);
  for (let k = 0; k < size; k++) { const f = (Math.min(k, size - k) * 1000) / size; if (f < 30 || f > 150) re[k] = im[k] = 0; }
  fft(re, im, true);
  return Array.from(re.subarray(0, v.length));
}
/** `late3`: dB of it over 3 kHz once 30 ms of its blow have gone; `flat`: how like noise it is, 500 Hz to 8 kHz (1 is hiss, 0 a pure note); `rough`: dB it wavers 30 to 150 times a second; `jumps`. `start`: where its blow is, s. */
export function scratch(take, start = 0) {
  const by = 10 ** ((-16 - loudest([take], 0.1)) / 20), x = take.map((v) => v * by), over3 = steep(x, 'high', 3000);
  let flat = 0, weight = 0;
  for (const p of frames([x, blank(x.length / RATE)], 2048, 256)) {
    let l = 0, a = 0, n = 0;
    for (let k = 21; k < 341; k++, n++) { l += Math.log(p[k] + 1e-20); a += p[k]; }
    flat += a * (Math.exp(l / n) / (a / n + 1e-20)); // each moment counts by its own power there
    weight += a;
  }
  // its level over 400 Hz, after the first 20 ms of the blow, while within 30 dB of the loudest of it all: what is fainter nobody hears jump
  const body = levels(steep(x, 'high', 400)), loud = Math.max(...levels(steep(x, 'high', 100))), from = Math.round(start * 1000) + 20, end = body.findLastIndex((v) => v > loud - 30) + 1;
  const part = body.slice(from, Math.max(from + 20, end)).map((v) => Math.max(v, loud - 40)), w = wavers(part);
  const jumps = part.reduce((n, v, i) => n + (i > 2 && v - part[i - 3] > 5 && v > loud - 25 && !(part[i - 1] - part[i - 4] > 5) ? 1 : 0), 0);
  return { late3: dB(sum(over3.subarray(Math.round((start + 0.03) * RATE)))) - dB(sum(x)), flat: flat / weight, rough: Math.sqrt(sum(w) / w.length), jumps };
}
