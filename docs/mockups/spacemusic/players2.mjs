// The second calm piece's own players: a warm low synthesiser that sings, one cello alone, and small lights that answer themselves.
import { RATE, biquad, chance, clamp, hz, through } from '../musicscale/dsp.mjs';
import { section } from '../musicscale/bowed.mjs';

export { pipes, ship } from './players.mjs';

/** One line of joined notes `{ at, to, midi, v, w, slide }` on two soft saws and a sine an octave down; it opens as it gets louder. */
export const warm = (line, length) => {
  const seats = [-2.6, 2.6].map((x) => ({ x, z: 6, buf: new Float32Array(length) })), start = Math.floor(line[0].at * RATE), end = line.at(-1).to, stop = Math.min(length, Math.floor((end + 7) * RATE));
  seats.forEach(({ buf }, s) => {
    const rnd = chance(61 + s), off = s ? 3.5 : -3.5, drift = rnd() * 6;
    let n = 0, p = rnd() * 6, low = 0, loud = 0, amps = [];
    for (let i = start; i < stop; i++) {
      const t = i / RATE;
      while (n + 1 < line.length && t >= line[n + 1].at) n++;
      const x = line[n], before = line[n - 1]?.midi ?? x.midi, glide = clamp((t - x.at) / (x.slide ?? 0.2), 0, 1), midi = x.midi + (before - x.midi) * (0.5 + 0.5 * Math.cos(Math.PI * glide));
      const want = t < end ? x.v + (x.w - x.v) * clamp((t - x.at) / (x.to - x.at), 0, 1) : 0, settled = clamp((t - x.at - 0.9) / 1.2, 0, 1);
      loud += (want - loud) / ((t < end ? 0.3 : 1.3) * RATE);
      const f = hz(midi + (off + 1.5 * Math.sin(0.7 * t + drift) + 5 * settled * Math.sin(2 * Math.PI * 4.4 * t)) / 100);
      if (i % 64 === 0 || !amps.length) { const open = 260 + 1500 * loud; amps = Array.from({ length: 12 }, (_, h) => 1 / (h + 1) / (1 + (f * (h + 1) / open) ** 2)); }
      p += 2 * Math.PI * f / RATE; low += Math.PI * f / RATE;
      let y = Math.sin(low + s * 0.4) * 0.16;
      for (let h = 0; h < 12; h++) y += amps[h] * Math.sin(p * (h + 1));
      buf[i] = y * loud * 0.4;
    }
  });
  return seats;
};

/** One cello, near, by code: the recorded ones are a section. */
export const solo = section({ desks: [[1.6, 4.6]], bows: 1, low: 98, top: [1300, 7000], late: 0.01, noise: 0.03, vibrato: 15 }, 1300);

/** Small round lights, `{ at, midi, v }`, each answered from the other side a beat and a half later, and again, ever softer. */
export const glow = (notes, length) => {
  const seats = [[-5, 9], [5, 9.6]].map(([x, z]) => ({ x, z, buf: new Float32Array(length) })), later = 1.5 * 60 / 78;
  notes.forEach(({ at, midi, v }, n) => [1, 0.5, 0.26, 0.13].forEach((much, k) => {
    const { buf } = seats[(n + k) % 2], start = Math.floor((at + k * later) * RATE), f = hz(midi) / RATE;
    for (let i = 0; i < 2.4 * RATE && start + i < length; i++) {
      const t = i / RATE, up = 0.5 - 0.5 * Math.cos(Math.PI * Math.min(1, t / 0.03)), a = 2 * Math.PI * f * i;
      buf[start + i] += (Math.sin(a) + 0.22 * Math.exp(-t / 0.2) * Math.sin(2 * a) + 0.08 * Math.exp(-t / 0.08) * Math.sin(3 * a)) * up * Math.exp(-t / 0.5) * Math.min(1, (2.4 - t) / 0.4) * v * much * 0.3;
    }
  }));
  return seats.map((s) => ({ ...s, buf: through(s.buf, biquad('low', 1900, 0.6)) }));
};
