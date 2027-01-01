// What Communion has that no other piece does: two hearts, and a low sound that climbs for ever.
import { RATE, biquad, chance, clamp, through } from '../musicscale/dsp.mjs';
export { pipes } from '../spacemusic/players.mjs';

/** Beats `{ at, v, kind }`: `yours` is near and in the middle, `theirs` deeper, wider and softer at its front; `last` both as one, slow. */
const BEATS = { yours: [58, 0.006, 0.07, 0.24, 0.8], theirs: [41, 0.03, 0.16, 0.36, 0.8], last: [39, 0.025, 0.14, 0.44, 0.55] };
export const heart = (beats, length) => {
  const seats = [[-4, 9], [0, 3], [4, 9]].map(([x, z]) => ({ x, z, buf: new Float32Array(length) })), rnd = chance(91);
  const knock = (buf, at, v, f, soft, long) => { let p = 0; for (let i = 0, a = Math.floor(at * RATE); i < 5 * long * RATE && a + i < length; i++) { const t = i / RATE; p += 2 * Math.PI * f * (1 + 0.7 * Math.exp(-t / 0.035)) / RATE; buf[a + i] += v * Math.sin(p) * Math.sin(Math.PI / 2 * Math.min(1, t / soft)) ** 2 * Math.exp(-t / long); } };
  for (const { at, v, kind } of beats) for (const [s, seat] of seats.entries()) {
    if (kind !== 'last' && (kind === 'yours') !== (s === 1)) continue;
    const [f, soft, long, second, short] = BEATS[kind], late = s * 0.004 + rnd() * 0.003;
    knock(seat.buf, at + late, v, f, soft, long); knock(seat.buf, at + late + second, v * 0.6, f * 1.12, soft, long * short);
  }
  return seats;
};

const OCTAVE = 15, LOW = 27.5, MANY = 5; // s for an octave; Hz; so many octaves, of which only the middle is heard
/** Notes `{ at, to, v, w, soft }` of it: every tone climbs without end, and as one fades out above another has come in below. */
export const climb = (notes, length) => {
  const seats = [[-5, 11, 0.9965], [0, 12, 1], [5, 11, 1.0035]].map(([x, z, off]) => ({ x, z, off, buf: new Float32Array(length) }));
  for (const { at, to, v, w, soft } of notes) for (const { buf, off } of seats) for (let n = 0; n < MANY; n++) {
    let p = n * 2;
    for (let i = Math.floor(at * RATE); i < to * RATE && i < length; i++) {
      const t = i / RATE, place = (n + t / OCTAVE) % MANY, f = LOW * off * 2 ** place, loud = Math.exp(-0.5 * ((place - 2.1) / 0.75) ** 2) * Math.sin(Math.PI * place / MANY);
      p += 2 * Math.PI * f / RATE;
      buf[i] += (Math.sin(p) + 0.3 * Math.sin(2 * p) + 0.12 * Math.sin(3 * p)) * loud * (v + (w - v) * (t - at) / (to - at)) * Math.sin(Math.PI / 2 * clamp((t - at) / soft, 0, 1)) ** 2 * 0.2;
    }
  }
  for (const { buf } of seats) through(buf, biquad('low', 420, 0.7));
  return seats;
};
