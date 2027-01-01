// What is struck on a string by code: a felt piano, its lid off, some way down the hall.
import { RATE, biquad, chance, clamp, hz, through } from './dsp.mjs';

const pair = (length) => [new Float32Array(length), new Float32Array(length)];

/** Notes `{ at, to, midi, v }`, `to` when the damper falls; the hammers' brush is left behind on the way. `as`: the note's number, if not its
 * place in the row, for its strings and its hammer go by it. */
export function felt(notes, length) {
  const out = pair(length);
  for (const [n, { at, to, midi, v, as: k = n }] of notes.entries()) {
    const rnd = chance(k * 13 + midi), key = chance(midi * 5 + 1), f0 = hz(midi), stiff = 0.00022 * 2 ** ((midi - 60) / 9) + 0.00012 * 2 ** ((48 - midi) / 12), from = Math.floor(at * RATE), held = Math.floor((to - at) * RATE), total = Math.min(length - from, held + Math.floor(0.5 * RATE));
    const soft = 1500 + 2100 * v, side = clamp((midi - 62) / 60, -0.4, 0.4), strings = midi < 42 ? 2 : 3, buf = pair(total);
    for (let m = 1; m <= 26; m++) {
      const f = f0 * m * Math.sqrt(1 + stiff * m * m);
      if (f > 9000) break;
      const spot = Math.abs(Math.sin(Math.PI * m * 0.118)) + 0.06, loud = spot / m ** 0.55 * Math.exp(-((f / soft) ** 1.1)) * (1 + 0.3 * key.noise()) * (f < 110 ? (f / 110) ** 0.7 : 1);
      if (loud < 2e-5) break;
      const fast = (1.15 * 2 ** ((60 - midi) / 20)) / (1 + 0.28 * (m - 1)), slow = fast * 3.6, body = [key() * 0.5, key() * 0.5];
      for (let s = 0; s < strings; s++) {
        const w = 2 * Math.PI * f * 2 ** ((s - (strings - 1) / 2) * (0.5 + 0.25 * key.noise()) / 1200) / RATE, c = 2 * Math.cos(w), a = loud / strings, phase = key() * 0.9 + (m % 2 ? 0 : Math.PI);
        let y1 = Math.sin(phase - w), y2 = Math.sin(phase - 2 * w);
        const q1 = Math.exp(-1 / (fast * RATE)), q2 = Math.exp(-1 / (slow * RATE)), rise = 1 - Math.exp(-1 / (0.0035 * RATE * (1.5 - v * 0.6)));
        let e1 = 0.72, e2 = 0.28, on = 0;
        for (let i = 0; i < total; i++) {
          const y = c * y1 - y2; y2 = y1; y1 = y;
          e1 *= q1; e2 *= q2; on += (1 - on) * rise;
          const z = y * a * (e1 + e2) * on * on;
          buf[0][i] += z * (1 - side * 0.6 + (body[0] - 0.25) * 0.5); buf[1][i] += z * (1 + side * 0.6 + (body[1] - 0.25) * 0.5);
        }
      }
    }
    // the hammer's felt, the key's wood, and the damper coming down
    const thump = biquad('band', 165 + midi, 1.1), cloth = biquad('band', 950, 0.6), lift = biquad('band', 420, 0.8);
    for (let i = 0; i < total; i++) {
      const t = i / RATE, n = rnd.noise(), noise = thump(n) * 0.75 * Math.exp(-t / 0.032) * Math.min(1, i / 90) + cloth(n) * 0.1 * Math.exp(-t / 0.012) * Math.min(1, i / 60) + (i > held ? lift(n) * 0.012 * Math.exp(-(i - held) / RATE / 0.05) * Math.min(1, (i - held) / 300) : 0);
      const down = i > held ? Math.exp(-(i - held) / RATE / 0.09) : 1, g = v ** 1.25, ends = Math.min(1, (total - i) / 2400);
      for (const e of [0, 1]) { const y = (buf[e][i] * down + noise) * g * ends; out[e][from + i] += y; }
    }
  }
  return out.map((buf, e) => ({ x: e ? 1.6 : -1.6, z: 7, buf: through(buf, biquad('peak', 240, 0.8, 1.5), biquad('high', 42, 0.7), biquad('low', 1700, 0.6), biquad('high', 55, 0.7)) }));
}
