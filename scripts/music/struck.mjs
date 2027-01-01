// The great drums, metal struck and bowed, and the tick. Each is `(notes, length) => seats`; a note: `{ at, v, kind }`.
import { RATE, biquad, chance, through } from './dsp.mjs';

const SKIN = [[1, 1, 1], [1.59, 0.62, 0.62], [2.14, 0.45, 0.5], [2.3, 0.3, 0.42], [2.65, 0.3, 0.36], [2.92, 0.22, 0.32], [3.5, 0.17, 0.25], [4.06, 0.12, 0.2], [4.9, 0.08, 0.16]]; // a round skin's: pitch, loudness, ringing
// The kinds of drum: pitch, seconds to fall 60 dB, players, how far apart they strike (s), the stick's weight and brightness, how the skin's pitch falls.
const DRUMS = {
  great: { f: 52, rings: 0.95, players: 7, apart: 0.009, stick: 0.55, bright: 2400, falls: 0.5 },
  war: { f: 82, rings: 0.62, players: 9, apart: 0.011, stick: 0.7, bright: 3600, falls: 0.35 },
  rim: { f: 210, rings: 0.16, players: 6, apart: 0.009, stick: 1.6, bright: 6500, falls: 0.1 },
};
export const drums = (notes, length) => {
  const seats = Array.from({ length: 5 }, (_, n) => ({ x: -6 + n * 3, z: 10.5 + Math.abs(n - 2) * 0.8, buf: new Float32Array(length) })), rnd = chance(501);
  for (const { at, v, kind } of notes) {
    const drum = DRUMS[kind];
    for (let n = 0; n < drum.players; n++) {
      const to = seats[n % 5].buf, own = chance(n * 7 + 3), f = drum.f * (1 + 0.05 * own.noise()), hard = v * (0.85 + 0.25 * rnd()), start = Math.max(0, Math.floor((at + drum.apart * rnd.normal()) * RATE));
      const long = Math.floor(RATE * drum.rings * 1.1), spot = 0.5 + rnd(), phase = SKIN.map(() => 0), lp = biquad('low', drum.bright * (0.35 + 0.8 * hard), 0.6), hp = biquad('high', 160, 0.6);
      const loud = SKIN.map(([ratio, a]) => a * (ratio === 1 ? 1 : spot * hard ** (0.25 * ratio)));
      for (let i = 0; i < long && start + i < length; i++) {
        const t = i / RATE, bend = 1 + drum.falls * hard * Math.exp(-t / 0.035);
        let y = 0;
        for (let m = 0; m < SKIN.length; m++) {
          phase[m] += 2 * Math.PI * f * SKIN[m][0] * (m ? 1 + (bend - 1) * 0.4 : bend) / RATE;
          y += loud[m] * Math.exp(-6.9 * t / (drum.rings * SKIN[m][2])) * Math.sin(phase[m]);
        }
        y += hp(lp(rnd.noise())) * drum.stick * 2.2 * (Math.exp(-t / 0.006) + 0.22 * Math.exp(-t / 0.05)) * hard;
        to[start + i] += Math.tanh(y * 0.7 * (0.6 + 0.6 * hard)) * hard ** 1.2 * Math.min(1, i / 30) * Math.min(1, (long - i) / 900);
      }
    }
  }
  return seats;
};

/** Metal as its modes: `many` of them from `low` to `high` hertz, no two in tune. */
function plate(low, high, many, rnd) {
  return Array.from({ length: many }, (_, m) => ({ f: low * (high / low) ** (((m + rnd()) / many) ** 0.8), p: rnd() * 6, a: 0.4 + rnd(), beat: 0.2 + 2 * rnd() }));
}
/** A great gong struck (`gong`), a cymbal rolled up to a moment (`swell`, lasting `long` s), a plate of iron hit (`iron`), bowed metal far off (`bow`). */
export const metal = (notes, length) => {
  const seats = [[-8, 14], [0.5, 15], [8, 14]].map(([x, z]) => ({ x, z, buf: new Float32Array(length) })), rnd = chance(611);
  for (const { at, v, kind, long = 1 } of notes) for (const [s, seat] of seats.entries()) {
    const [low, high, many] = { gong: [68, 5200, 90], swell: [420, 14000, 150], iron: [190, 9000, 46], bow: [330, 3900, 14] }[kind], modes = plate(low, high, many, chance(s * 5 + kind.length * 100)), start = Math.floor(at * RATE);
    for (const { f, p, a, beat } of modes) {
      const w = 2 * Math.PI * f / RATE, c = 2 * Math.cos(w), r = f / low, span = { gong: 7 / r ** 0.45, swell: long + 2.4 / r ** 0.3, iron: 1.5 / r ** 0.4, bow: long }[kind], n = Math.floor(span * RATE);
      let y1 = Math.sin(p - w), y2 = Math.sin(p - 2 * w);
      for (let i = 0; i < n && start + i < length; i++) {
        const y = c * y1 - y2, t = i / RATE;
        y2 = y1; y1 = y;
        let e;
        if (kind === 'gong') e = (1 - Math.exp(-t / (0.004 + 0.09 * Math.min(1, r / 20)))) * Math.exp(-6.9 * t / span) * (r > 12 ? 0.5 : 1) / r ** 0.35;
        else if (kind === 'iron') e = Math.exp(-6.9 * t / span) / r ** 0.2;
        else if (kind === 'bow') e = Math.sin(Math.PI * t / span) ** 1.5 * (0.6 + 0.4 * Math.sin(beat * t * 2 + p)) / r ** 0.6;
        else e = t < long ? (t / long) ** (1.5 + r ** 0.35) * (0.7 + 0.3 * Math.sin(beat * 9 * t + p)) : Math.exp(-6.9 * (t - long) / (span - long));
        seat.buf[start + i] += y * a * v * e * 0.06;
      }
    }
  }
  return seats;
};

/** The tick: a small dry wheel, its two sides taking turns. */
export const tick = (notes, length) => {
  const seats = [[-3, 5], [3.4, 5.4]].map(([x, z]) => ({ x, z, buf: new Float32Array(length) })), rnd = chance(707);
  notes.forEach(({ at, v }, n) => {
    const { buf } = seats[n % 2], start = Math.floor((at + 0.002 * rnd.normal()) * RATE), modes = (n % 2 ? [1850, 3120, 5230, 7400] : [1620, 2810, 4680, 6900]).map((f) => f * (1 + 0.004 * rnd.noise()));
    for (let i = 0; i < 0.09 * RATE && start + i < length; i++) {
      const t = i / RATE;
      let y = rnd.noise() * 0.5 * Math.exp(-t / 0.0015);
      modes.forEach((f, m) => { y += Math.sin(2 * Math.PI * f * t) * Math.exp(-t * (90 + 60 * m)) * 0.4; });
      buf[start + i] += y * v * Math.min(1, i / 12) * (0.85 + 0.3 * rnd());
    }
  });
  return seats.map((s) => ({ ...s, buf: through(s.buf, biquad('high', 900, 0.7)) }));
};
