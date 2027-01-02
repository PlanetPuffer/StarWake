// What is struck or plucked on a string by code: a harp, a felt piano, its lid off, some way down the hall, soft basses, a driven low string, a growling bass and a shaker.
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

/** A harp, notes `{ at, midi, v }`: two strings a hair apart, plucked a third of the way along, whose overtones die away one by one, the high ones first; and the
 * finger leaving them. `as`: the note's number, if not its place in the row, for its moment and its finger go by it. */
export const harp = (notes, length) => [[-3.4, 7.5], [-2.2, 7.9]].map(([x, z], s) => {
  const buf = new Float32Array(length);
  for (const [n, { at, midi, v, as: k = n }] of notes.entries()) {
    const rnd = chance(1400 + k * 2 + s), f = hz(midi) * 2 ** ((s ? 0.7 : -0.7) / 1200), start = Math.floor((at + 0.006 * rnd()) * RATE), long = 5.5 * (262 / f) ** 0.45;
    for (let h = 1; h <= Math.min(26, Math.floor(11000 / f)); h++) {
      const w = 2 * Math.PI * f * h * Math.sqrt(1 + 0.00006 * h * h) / RATE, dies = long / (1 + 0.32 * (h - 1)), fall = Math.exp(-6.9 / (dies * RATE)), c = 2 * Math.cos(w) * fall, d = fall * fall;
      const loud = v * Math.sin(Math.PI * h * 0.34) / h ** (2.3 - 0.9 * v), stop = Math.min(length, start + Math.floor(dies * 1.2 * RATE));
      let a = 0, b = -Math.sin(w) * loud / fall; // a sine from nought
      for (let i = start; i < stop; i++) { const y = c * a - d * b; b = a; a = y; buf[i] += y * Math.min(1, (i - start) / 60); }
    }
    let soft = 0;
    for (let i = 0; i < 0.03 * RATE && start + i < length; i++) { soft += (rnd.noise() - soft) * 0.2; buf[start + i] += soft * v * 0.12 * Math.exp(-i / 300) * Math.min(1, i / 40); }
  }
  return { x, z, buf };
});

/** Notes `{ at, midi, v }` from four basses plucked softly, each a hair off the others: a thumb's round start, and high overtones that are gone
 * at once. `as`: the note's number, if not its place in the row, for its moment, its place on the string and its thumb go by it. */
export const pluck = (notes, length) => [[3.2, 8.6], [4.4, 9], [3.8, 10], [5.2, 10.2]].map(([x, z], s) => {
  const buf = new Float32Array(length), off = [-2, 1.5, -0.8, 2.2][s], thumb = 0.05 * RATE, rnd = chance(1900 + s * 37);
  const draws = Array.from({ length: 1 + Math.max(...notes.map(({ as }, n) => as ?? n)) }, () => ({ late: rnd(), place: 0.24 + 0.06 * rnd(), skin: Float32Array.from({ length: thumb }, rnd.noise) }));
  for (const [n, { at, midi, v, as = n }] of notes.entries()) {
    const { late, place, skin } = draws[as], f = hz(midi + off / 100), start = Math.floor((at + 0.012 * late) * RATE), long = 2.3 * (73 / f) ** 0.4;
    for (let h = 1; h <= 14; h++) {
      const w = 2 * Math.PI * f * h * Math.sqrt(1 + 0.00005 * h * h) / RATE, dies = long / (1 + 0.55 * (h - 1)), loud = v * Math.sin(Math.PI * h * place) / h ** (2.1 - 0.5 * v) * (h === 1 ? 0.8 : 1);
      for (let i = 0, stop = Math.floor(Math.min(4 * dies, 5) * RATE / 2); i < stop && start + i < length; i++) buf[start + i] += Math.sin(w * i) * loud * Math.exp(-3.4 * i / (dies * RATE)) * (0.5 - 0.5 * Math.cos(Math.PI * Math.min(1, i / 430))) * Math.min(1, (stop - i) / 2400);
    }
    let soft = 0;
    for (let i = 0; i < thumb && start + i < length; i++) { soft += (skin[i] - soft) * 0.08; buf[start + i] += soft * v * 0.2 * Math.sin(Math.PI * i / thumb); }
  }
  return { x, z, buf: through(buf, biquad('peak', 110, 0.9, 3), biquad('peak', 420, 1, 2), biquad('low', 1900, 0.6)) };
});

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
// The three below are heard close by, not from a seat: they give `near`, a sound for each ear, and `far`, what is sent to the hall's tail.
/** The riff, notes `{ at, to, midi, v, short, power }`: the same hands twice, one in each ear, each through its own driven amplifier and box. */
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
