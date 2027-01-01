// A harp by code: each string as its own overtones, which die away one by one, the high ones first.
import { RATE, chance, hz } from './dsp.mjs';

/** Notes `{ at, midi, v }`: two strings a hair apart, plucked a third of the way along, and the finger leaving them. */
export const harp = (notes, length) => {
  const seats = [[-3.4, 7.5], [-2.2, 7.9]].map(([x, z]) => ({ x, z, buf: new Float32Array(length) }));
  notes.forEach(({ at, midi, v }, n) => seats.forEach(({ buf }, s) => {
    const rnd = chance(1400 + n * 2 + s), f = hz(midi) * 2 ** ((s ? 0.7 : -0.7) / 1200), start = Math.floor((at + 0.006 * rnd()) * RATE), long = 5.5 * (262 / f) ** 0.45, many = Math.min(26, Math.floor(11000 / f));
    for (let h = 1; h <= many; h++) {
      const w = 2 * Math.PI * f * h * Math.sqrt(1 + 0.00006 * h * h) / RATE, dies = long / (1 + 0.32 * (h - 1)), fall = Math.exp(-6.9 / (dies * RATE)), c = 2 * Math.cos(w) * fall, d = fall * fall;
      const loud = v * Math.sin(Math.PI * h * 0.34) / h ** (2.3 - 0.9 * v), stop = Math.min(length, start + Math.floor(dies * 1.2 * RATE));
      let a = 0, b = -Math.sin(w) * loud / fall; // a sine from nought
      for (let i = start; i < stop; i++) { const y = c * a - d * b; b = a; a = y; buf[i] += y * Math.min(1, (i - start) / 60); }
    }
    let soft = 0;
    for (let i = 0; i < 0.03 * RATE && start + i < length; i++) { soft += (rnd.noise() - soft) * 0.2; buf[start + i] += soft * v * 0.12 * Math.exp(-i / 300) * Math.min(1, i / 40); }
  }));
  return seats;
};
