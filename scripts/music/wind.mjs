// The organ and the electric floor under everything: driven low synths, the pulse, the slow drone, subs and risers.
import { RATE, biquad, chance, clamp, hz, through } from './dsp.mjs';

// The organ's ranks: how many times the note's pitch, how loud, how many overtones its pipes have, how fast those fall off.
const RANKS = [[0.5, 0.8, 8, 1.1], [1, 1, 12, 1], [1, 0.5, 20, 0.7], [2, 0.6, 10, 0.95], [3, 0.2, 5, 1.3], [4, 0.35, 8, 1], [6, 0.12, 4, 1.2], [8, 0.14, 4, 1.1]];
/** A pipe organ: notes `{ at, to, midi, v }`. Every pipe has its own tuning, its chiff as it speaks, its breath, and the swell box `v` to `w`. */
export const organ = (notes, length) => {
  const seats = [[-6, 19], [-2, 19.5], [2, 19.5], [6, 19]].map(([x, z]) => ({ x, z, buf: new Float32Array(length) })), rnd = chance(801);
  for (const { at, to, midi, v, w = v } of notes) RANKS.forEach(([times, loud, overtones, falls], r) => {
    const own = chance(midi * 16 + r), f = hz(midi) * times * 2 ** (own.normal() * 3.5 / 1200), { buf } = seats[(midi + r) % 4], start = Math.max(0, Math.floor((at + 0.012 * own()) * RATE)), stop = Math.floor(to * RATE), ends = stop + 0.18 * RATE;
    if (f > 6000 || f < 24) return;
    const many = Math.min(overtones, Math.floor(15000 / f)), amps = Array.from({ length: many }, (_, h) => (0.7 + 0.5 * own()) * (h % 2 ? 0.75 : 1) / (h + 1) ** (falls + 0.3)), speak = 0.02 + 0.9 / f ** 0.65, breath = biquad('band', Math.min(f * 2.5, 9000), 1.6);
    let p = own() * 6, e = 0;
    for (let i = start; i < ends && i < length; i++) {
      const t = (i - start) / RATE, chiff = Math.exp(-t / (speak * 1.4)), wind = 1 + 0.0006 * Math.sin(2 * Math.PI * 0.7 * i / RATE + r) + 0.00025 * Math.sin(19 * i / RATE);
      e += ((i < stop ? 1 : 0) - e) / ((i < stop ? speak : 0.045) * RATE);
      p += 2 * Math.PI * f * wind / RATE;
      let y = 0;
      for (let h = 0; h < many; h++) y += amps[h] * Math.sin(p * (h + 1)) * (h === 1 || h === 2 ? 1 + 1.6 * chiff : 1 - 0.5 * chiff * (h > 2 ? 1 : 0));
      const swell = v + (w - v) * clamp((i - start) / (stop - start), 0, 1);
      buf[i] += (y * e + breath(rnd.noise()) * e * (0.025 + 0.25 * chiff)) * loud * swell * 0.25;
    }
  });
  return seats;
};

/** Two ears, both of it in the middle as far down as the lows go: notes `{ at, to, midi, v, w, open }`, seven saws to each, driven; `open` the filter's height in hertz. */
function saws({ spread, drive, rise, fall }, seed) {
  return (notes, length) => {
    const seats = [[-4.5, 8], [0, 8], [4.5, 8]].map(([x, z]) => ({ x, z, buf: new Float32Array(length) }));
    notes.forEach(({ at, to, midi, v, w = v, open = 400 }, n) => seats.forEach(({ buf }, s) => {
      const rnd = chance(seed + n * 3 + s), many = 5, p = Array.from({ length: many }, () => rnd()), f = p.map((_, k) => hz(midi) * 2 ** ((s === 1 ? 0.35 : 1) * spread * (k - 2 + 0.3 * rnd.noise()) / 1200)), start = Math.max(0, Math.floor(at * RATE)), stop = Math.floor(to * RATE), sway = 0.08 + 0.1 * rnd();
      let a = 0, b = 0, c = 0, e = 0, r = 0;
      for (let i = start; i < stop + fall * 5 * RATE && i < length; i++) {
        let y = 0;
        for (let k = 0; k < many; k++) { const d = f[k] / RATE; p[k] += d; if (p[k] >= 1) p[k] -= 1; let u = 2 * p[k] - 1; if (p[k] < d) { const q = p[k] / d; u -= q + q - q * q - 1; } else if (p[k] > 1 - d) { const q = (p[k] - 1) / d; u -= q * q + q + q + 1; } y += u; }
        const on = clamp((i - start) / (stop - start), 0, 1), want = i < stop ? v + (w - v) * on : 0;
        e += (want - e) / ((want > e ? rise : fall) * RATE);
        const g = 1 - Math.exp(-2 * Math.PI * open * (0.35 + 0.9 * e) * (1 + 0.35 * Math.sin(2 * Math.PI * sway * i / RATE + s * 2)) / RATE);
        a += (y * 0.3 - r * 0.5 - a) * g; b += (a - b) * g; c += (b - c) * g; r = c;
        buf[i] += Math.tanh(c * drive * (0.4 + e)) * e * (s === 1 ? 1 : 0.6);
      }
    }));
    for (const [s, { buf }] of seats.entries()) through(buf, biquad('high', s === 1 ? 30 : 120, 0.7));
    return seats;
  };
}
export const floor = saws({ spread: 9, drive: 2.4, rise: 0.05, fall: 0.12 }, 1001);
export const drone = saws({ spread: 5, drive: 1.1, rise: 1.2, fall: 0.5 }, 1101);
export const pulse = saws({ spread: 6, drive: 1.6, rise: 0.006, fall: 0.05 }, 1201);

/** Notes `{ at, v, kind }`: `drop`, a sub that falls away under a blow; `riser`, `long` seconds of air drawn up to a moment; `breath`, players taking one. */
export const air = (notes, length) => {
  const seats = [[-5, 9], [0, 8], [5, 9]].map(([x, z]) => ({ x, z, buf: new Float32Array(length) })), rnd = chance(1301);
  for (const { at, v, kind, long = 1 } of notes) {
    const start = Math.floor(at * RATE);
    if (kind === 'drop') {
      let p = 0;
      for (let i = 0; i < long * RATE && start + i < length; i++) {
        const t = i / RATE;
        p += 2 * Math.PI * (29 + 42 * Math.exp(-t / (long * 0.16))) / RATE;
        seats[1].buf[start + i] += Math.tanh(1.5 * Math.sin(p)) * v * Math.min(1, t / 0.006) * Math.exp(-3.2 * t / long) * Math.min(1, (long - t) / 0.1);
      }
    } else for (const s of [0, 2]) {
      const { buf } = seats[s];
      let a = 0, b = 0;
      for (let i = 0; i < long * RATE && start + i < length; i++) {
        const u = i / (long * RATE), f = kind === 'riser' ? 300 * 20 ** u : 1500 + 900 * u, g = 2 * Math.sin(Math.PI * Math.min(f, 7500) / RATE), q = kind === 'riser' ? 0.5 : 0.9;
        const hi = rnd.noise() - a - q * b;
        b += g * hi; a += g * b;
        buf[start + i] += b * v * (kind === 'riser' ? u ** 2.2 * Math.min(1, (1 - u) * long / 0.03) : Math.sin(Math.PI * u) ** 2 * 0.6);
      }
    }
  }
  return seats;
};
