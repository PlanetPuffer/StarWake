// The third calm piece's own player: basses plucked softly, by code (the library has no plucked strings).
import { RATE, biquad, chance, hz, through } from '../musicscale/dsp.mjs';

export { pipes, ship } from './players.mjs';

/** Notes `{ at, midi, v }` from four basses, each a hair off the others: a thumb's round start, and high overtones that are gone at once. */
export const pluck = (notes, length) => [[3.2, 8.6], [4.4, 9], [3.8, 10], [5.2, 10.2]].map(([x, z], s) => {
  const buf = new Float32Array(length), rnd = chance(1900 + s * 37), off = [-2, 1.5, -0.8, 2.2][s];
  for (const { at, midi, v } of notes) {
    const f = hz(midi + off / 100), start = Math.floor((at + 0.012 * rnd()) * RATE), long = 2.3 * (73 / f) ** 0.4, place = 0.24 + 0.06 * rnd();
    for (let h = 1; h <= 14; h++) {
      const w = 2 * Math.PI * f * h * Math.sqrt(1 + 0.00005 * h * h) / RATE, dies = long / (1 + 0.55 * (h - 1)), loud = v * Math.sin(Math.PI * h * place) / h ** (2.1 - 0.5 * v) * (h === 1 ? 0.8 : 1);
      for (let i = 0, stop = Math.floor(Math.min(4 * dies, 5) * RATE / 2); i < stop && start + i < length; i++) buf[start + i] += Math.sin(w * i) * loud * Math.exp(-3.4 * i / (dies * RATE)) * (0.5 - 0.5 * Math.cos(Math.PI * Math.min(1, i / 430))) * Math.min(1, (stop - i) / 2400);
    }
    let soft = 0;
    for (let i = 0; i < 0.05 * RATE && start + i < length; i++) { soft += (rnd.noise() - soft) * 0.08; buf[start + i] += soft * v * 0.2 * Math.sin(Math.PI * i / (0.05 * RATE)); }
  }
  return { x, z, buf: through(buf, biquad('peak', 110, 0.9, 3), biquad('peak', 420, 1, 2), biquad('low', 1900, 0.6)) };
});
