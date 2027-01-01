// What is struck or plucked by code: a felt piano close by (style C), a distorted low string, a growling bass and a shaker of steel shot (style D).
import { RATE, biquad, chance, clamp, hz, through } from '../musicscale/dsp.mjs';
const pair = (length) => [new Float32Array(length), new Float32Array(length)];

/** One felt piano, its lid off and the ears near. A note: `{ at, to, midi, v }`, `to` when the damper falls. */
export function felt(notes, length) {
  const out = pair(length), far = new Float32Array(length);
  for (const [k, { at, to, midi, v }] of notes.entries()) {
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
      for (const e of [0, 1]) { const y = (buf[e][i] * down + noise) * g * ends; out[e][from + i] += y; far[from + i] += y * 0.5; }
    }
  }
  for (const b of [...out, far]) through(b, biquad('peak', 240, 0.8, 1.5), biquad('high', 42, 0.7));
  return { near: out, far };
}

/** A low plucked string, hit hard with the hand half on it: `short` from 0 (ringing) to 1 (stopped). */
function string(buf, { at, to, midi, v, short = 0.6 }, rnd, cents) {
  const f = hz(midi + cents / 100), bright = 0.5 + 0.18 * (1 - short), T = RATE / f - (1 - bright) / bright * 0.9, N = Math.floor(T - 0.2), rest = T - N, all = (1 - rest) / (1 + rest), line = new Float32Array(N), pick = biquad('low', 2600 + 3600 * v, 0.6), from = Math.floor(at * RATE);
  let mean = 0;
  for (let i = 0; i < N; i++) { line[i] = pick(rnd.noise()); mean += line[i] / N; }
  const spot = Math.floor(N * 0.13), first = line.map((x, i) => x - mean - 0.8 * (line[(i - spot + N) % N] - mean)), keeps = Math.exp(-1 / (f * (0.9 - 0.72 * short)));
  line.set(first);
  let a = 0, x1 = 0, y1 = 0;
  const held = (to - at) * RATE, total = held + 0.06 * RATE;
  for (let i = 0, k = 0; i < total && from + i < buf.length; i++, k = (k + 1) % N) {
    const x = line[k];
    a += (x - a) * bright;
    const y = all * a + x1 - all * y1; x1 = a; y1 = y;
    line[k] = y * keeps * (i > held ? 0.9 : 1);
    buf[from + i] += x * v * Math.min(1, (total - i) / 400);
  }
}
/** The riff: the same hands twice, one in each ear, each through its own driven amplifier and box. */
export function riff(notes, length) {
  const near = [0, 1].map((e) => {
    const rnd = chance(61 + e * 17), buf = new Float32Array(length);
    for (const n of notes) { const at = n.at + rnd.normal() * 0.0035; for (const up of n.power ? [0, 7, 12] : [0]) string(buf, { ...n, at, midi: n.midi + up, v: n.v * (up ? 0.8 : 1) * (0.94 + 0.12 * rnd()) }, rnd, rnd.noise() * 2.5 + (e ? 2 : -2)); }
    through(buf, biquad('high', 95, 0.7), biquad('peak', 750, 0.7, 5));
    // driven at four times the rate, so that it does not fold back
    const ups = [biquad('low', RATE / 9.5, 0.54), biquad('low', RATE / 9.5, 1.3)], downs = [biquad('low', RATE / 9.5, 0.54), biquad('low', RATE / 9.5, 1.3)];
    let old = 0;
    const box = buf.map((x) => { let y = 0; for (let u = 1; u <= 4; u++) { const s = ups[1](ups[0](old + (x - old) * u / 4)) * 14; y = downs[1](downs[0](Math.tanh(s + 0.25) - 0.245 + 0.25 * Math.tanh(s * 0.3))); } old = x; return y; });
    return through(box, biquad('high', 90, 0.7), biquad('peak', 130, 0.9, 2.5), biquad('peak', 480, 0.8, -3.5), biquad('peak', 2300 + e * 250, 0.9, 4), biquad('low', 4600, 0.75), biquad('low', 5600, 0.6)).map((x) => x * 0.35);
  });
  return { near, far: near[0].map((x, i) => (x + near[1][i]) * 0.5) };
}
/** The low bass that growls: two saws and a sine, bitten, a mouth opening on every push. */
export function growl(notes, length) {
  const buf = new Float32Array(length), rnd = chance(71);
  for (const { at, to, midi, v } of notes) {
    const f = hz(midi) / RATE, from = Math.floor(at * RATE), held = Math.floor((to - at) * RATE), total = held + Math.floor(0.05 * RATE);
    let p = 0, q = rnd(), low = 0, band = 0, l2 = 0, b2 = 0;
    for (let i = 0; i < total && from + i < length; i++) {
      const t = i / RATE;
      p += f; q += f * 1.006;
      const raw = (2 * (p % 1) - 1) + (2 * (q % 1) - 1) * 0.8, mouth = 2 * Math.sin(Math.PI * Math.min(0.2, (210 + 900 * v * Math.exp(-t / 0.13) * (1 - Math.exp(-t / 0.015))) / RATE)), two = 2 * Math.sin(Math.PI * (700 + 1300 * v * Math.exp(-t / 0.09)) / RATE);
      low += mouth * band; band += mouth * (raw - low - band * 0.45);
      l2 += two * b2; b2 += two * (raw - l2 - b2 * 0.3);
      const y = Math.tanh(1.5 * low + 0.25 * b2) * 0.75 + Math.sin(2 * Math.PI * p) * 0.6;
      buf[from + i] += y * v * Math.min(1, i / 120) * (i > held ? Math.exp(-(i - held) / RATE / 0.012) : 1) * Math.min(1, (total - i) / 300);
    }
  }
  through(buf, biquad('low', 3200, 0.6), biquad('high', 32, 0.7));
  return { near: [buf, buf.slice()], far: buf.map((x) => x * 0.3) };
}
/** Steel shot in a can, shaken hard: every shake is two hundred small knocks, thrown forward and caught. */
export function shaker(notes, length) {
  const near = [new Float32Array(length), new Float32Array(length)], rnd = chance(83);
  for (const { at, v } of notes) for (let k = 0; k < 220; k++) {
    const t = at - 0.012 + 0.016 * Math.abs(rnd.normal()) + (k % 4 ? 0 : 0.045 * rnd()), from = Math.floor(t * RATE), f = (4800 + 5200 * rnd()) / RATE, loud = v * (0.55 + 0.45 * rnd()) * 0.07, side = 0.35 + 0.3 * rnd(), p = rnd();
    for (let i = 0; i < 260 && from + i < length; i++) if (from + i >= 0) { const y = loud * Math.sin(2 * Math.PI * (f * i + p)) * Math.min(1, i / 24) * Math.exp(-i / 48); near[0][from + i] += y * (1 - side); near[1][from + i] += y * side; }
  }
  return { near, far: near[0].map((x, i) => (x + near[1][i]) * 0.5) };
}
