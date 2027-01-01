// What the heavy sounds are built of: cracks, fire, scraps, groaning metal, a bolt's wire (see recipes.js). `r`: seeded dice (dsp.js).
import { blank, boil, cable, dies, drive, even, falls, filter, mix, noise, plate, press, put, RATE, ring, shape, shock, strike, sub, times } from './dsp.js';

const { max, min, PI, sin } = Math;
/** Noise through a filter, dying: the plainest body there is. */
export const puff = (r, seconds, kind, f, q, t60, a = 0.0005) => even(shape(filter(noise(seconds, r), kind, f, q), dies(t60, a)));
/** A crack: a shock in the low, then splinters of it higher up, some thousandths apart. */
export function crack(r, { t = 0.0022, bright = 5200, n = 4, spread = 0.006 } = {}) {
  const x = put(blank(0.03 + spread), shock(t), 1);
  for (let i = 0; i < n; i++) put(x, puff(r, 0.012, 'band', bright * r.in(0.45, 1.5), 1.1, r.in(0.004, 0.012), 0), r.in(0.35, 0.8), i === 0 ? 0 : r.in(0.0006, spread));
  return even(x);
}
/** Fire: a wide noise whose top closes as it cools, boiling, pushed hard, with the low of it longer than the high. */
export function fire(r, seconds, { from = 7000, to = 220, close = 0.25, t60 = 0.9, hard = 3, boils = 22, deep = 0.45 } = {}) {
  const high = times(shape(filter(noise(seconds, r), 'low', falls(from, to, close), 0.6), dies(t60 * 0.55, 0.0015)), boil(seconds, r, boils * 2, deep));
  const low = times(shape(filter(filter(noise(seconds, r), 'low', falls(900, 90, close * 2), 0.8), 'high', 38), dies(t60, 0.004)), boil(seconds, r, boils * 0.6, deep * 1.2));
  return even(drive(mix(seconds, [even(high), 0.8], [even(low), 1]), hard, 0.15));
}
/** What is thrown off: struck scraps, many at first and then few. */
export function debris(r, seconds, n, { f = [350, 2600], from = 0.05, t60 = 0.16 } = {}) {
  const x = blank(seconds);
  for (let i = 0; i < n; i++) {
    const at = from + (seconds - from - 0.1) * r() ** 2.1, size = r.in(...f);
    put(x, even(ring(0.2, strike(r.in(0.0004, 0.002), r, 0.8), plate(r, size, { top: 9000, t60: t60 * r.in(0.5, 1.3), most: 14 }))), r.in(0.25, 1) * (1 - 0.6 * at / seconds), at);
  }
  return even(x);
}
/** Metal under too much load: it sticks and slips, `rate(t)` times a second, and the hull (its `modes`) cries out at each. */
export function groan(r, seconds, rate, modes, loud = () => 1) {
  const slips = blank(seconds);
  for (let p = 0, i = 0; i < slips.length; i++) { p += (rate(i / RATE) * r.about(0.35)) / RATE; if (p >= 1) { p -= 1; slips[i] = r.in(0.5, 1) * loud(i / RATE); } }
  return even(drive(even(ring(seconds, filter(slips, 'low', 2400), modes)), 2.4));
}
/** A bolt let go: two cables struck as one, pushed till they growl, over a short blow. */
export function bolt(r, seconds, { trip, stiff, blow, sub: [f0, f1], air = 8000, back = 0.45, t60 = 0.2 }) {
  const hit = mix(0.006, [strike(0.0006, r, 0.2), 1], [puff(r, 0.006, 'high', 900, 0.7, 0.006, 0), 0.9]);
  const one = even(cable(seconds, hit, { trip, stiff, air, back })), two = even(cable(seconds, hit, { trip: trip * 1.09, stiff: stiff * 0.93, air: air * 0.8, back: back * 1.1 }));
  const wire = shape(even(drive(mix(seconds, [one, 1], [two, 0.75]), 5, 0.25)), dies(t60 * 1.6, 0));
  return mix(seconds, [wire, 0.75], [crack(r, { t: 0.0016, bright: 4200, n: 3, spread: 0.004 }), 0.6], [puff(r, seconds, 'band', falls(1700, 260, 0.06), 0.6, t60 * 0.7), 0.5], [sub(seconds, f0, f1, 0.05, t60), blow]);
}
/** The whole pressed together and its peaks bent: what makes it dense. */
export const dense = (x, above = 0.3, ratio = 3, hard = 1.3, release = 0.09) => even(drive(even(press(even(x), above, ratio, 0.003, release)), hard));
/** A rocket's motor: a roar with a hard core of low thrust, and the crackle of its flame tearing. `up` seconds to catch. */
export function motor(r, s, up) {
  const torn = blank(s);
  for (let i = 0; i < torn.length; i++) if (r() < 260 / RATE) put(torn, shock(r.in(0.0006, 0.002)), r.in(0.3, 1), i / RATE);
  const roar = times(filter(noise(s, r), 'low', 1700, 0.6), boil(s, r, 70, 0.4)), low = times(filter(filter(noise(s, r), 'low', 190, 1.4), 'high', 45), boil(s, r, 24, 0.4));
  return shape(even(drive(mix(s, [even(roar), 0.75], [even(low), 1], [even(torn), 0.7]), 3.2, 0.25)), (t) => min(1, 0.15 + t / up));
}
