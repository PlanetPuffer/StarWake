// The room: a hall 30 m wide, 46 deep and 16 high, made by sums alone. What comes straight and off the walls is worked
// out for each seat from where it stands; the long dark tail is one for all.
import { RATE, biquad, chance, convolve, db, fft, through } from './dsp.mjs';

const WIDE = 15, FRONT = 21, BACK = 25, UP = 12, DOWN = 4, SOUND = 343; // m from the ears
const EARLY = 0.14; // s

/** A seat's answer, `{ x, z }` metres to the right and ahead: the straight sound `dry` loud, and some 60 echoes. */
function seatAnswer({ x, z }, dry, seed) {
  const rnd = chance(seed), n = Math.ceil(EARLY * RATE) + 64, ears = [new Float64Array(n), new Float64Array(n)], first = Math.hypot(x, z);
  const soft = [new Float64Array(n), new Float64Array(n)], angle = Math.max(-1, Math.min(1, Math.atan2(x, z) / 1.45));
  for (let i = -2; i <= 2; i++) for (let j = -1; j <= 1; j++) for (let k = -1; k <= 1; k++) {
    const walls = Math.abs(i) + Math.abs(j) + Math.abs(k);
    const px = i === 0 ? x : i * 2 * WIDE + (i % 2 ? -x : x), pz = j === 0 ? z : j > 0 ? 2 * FRONT - z : -2 * BACK - z, py = k === 0 ? 0 : k > 0 ? 2 * UP : -2 * DOWN;
    const rough = walls ? rnd.normal() * 0.35 : 0;
    for (const e of [0, 1]) {
      const ear = walls ? (e ? 1.1 : -1.1) : (e ? 0.1 : -0.1), d = Math.hypot(px - ear, pz, py) + rough;
      const at = (d - first) / SOUND * RATE + 8, side = (e ? 1 : -1) * (walls ? 0.5 * Math.sin(Math.atan2(px, Math.abs(pz))) : angle);
      const loud = (first / d) * 0.74 ** walls * Math.cos((1 - side) * Math.PI / 4) * Math.SQRT2 * (walls ? 0.42 : dry), i0 = Math.floor(at);
      if (i0 < 0 || i0 + 1 >= n) continue;
      const to = walls ? soft : ears;
      to[e][i0] += loud * (1 - at + i0); to[e][i0 + 1] += loud * (at - i0);
    }
  }
  for (const e of [0, 1]) {
    through(soft[e], biquad('low', 4200, 0.6));
    through(ears[e], biquad('low', 15000 - 420 * first, 0.6));
    for (let i = 0; i < n; i++) ears[e][i] += soft[e][i];
  }
  return ears;
}

// How long each octave rings, and how loud it starts: long in the middle, short at the bottom (no mud) and the top (dark).
const BANDS = [[63, 1.7, -7], [125, 2.7, -2], [250, 3.3, 0], [500, 3.3, 0], [1000, 3, -1.5], [2000, 2.4, -4.5], [4000, 1.6, -9], [8000, 0.95, -15], [16000, 0.6, -24]];
/** The tail, 4 s of it, one for each ear. */
export function tail(seed = 77) {
  const n = 1 << 18, len = 4 * RATE, out = [];
  for (const ear of [0, 1]) {
    const sum = new Float64Array(len), rnd = chance(seed + ear * 1009);
    for (const [f, rings, loud] of BANDS) {
      const re = new Float64Array(n), im = new Float64Array(n);
      for (let i = 0; i < len; i++) re[i] = rnd.normal();
      fft(re, im);
      for (let i = 0; i < n; i++) {
        const g = Math.exp(-0.5 * (Math.log2(Math.max(1, Math.min(i, n - i) * RATE / n) / f) / 0.42) ** 2);
        re[i] *= g; im[i] *= g;
      }
      fft(re, im, true);
      for (let i = 0; i < len; i++) {
        const t = i / RATE, grows = 1 - Math.exp(-t / 0.028), ends = Math.min(1, (4 - t) / 0.4);
        sum[i] += re[i] * db(loud) * grows * ends * 10 ** (-3 * t / rings);
      }
    }
    let power = 0;
    for (const v of sum) power += v * v;
    out.push(sum.map((v) => v / Math.sqrt(power)));
  }
  return [0, 1].map((e) => out[e].map((v, i) => 0.9 * v + 0.44 * out[1 - e][i])); // the two ears hear some of the same
}

/** Seats `{ x, z, buf }` heard from the ears: `near` the straight sound and the walls, `far` what is sent to the tail. */
export function seated(seats, length, { dry = 1, seed = 1 } = {}) {
  const near = [new Float32Array(length), new Float32Array(length)], far = new Float32Array(length);
  seats.forEach((seat, n) => {
    convolve(seat.buf, seatAnswer(seat, dry, seed * 100 + n), near);
    for (let i = 0; i < length; i++) far[i] += seat.buf[i];
  });
  return { near, far };
}
