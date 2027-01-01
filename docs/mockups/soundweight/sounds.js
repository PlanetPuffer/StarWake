// The approved samples' recipes: those the game has (src/audio/baked/recipes.js), and those still to go there.
import { blank, boil, cable, dies, drive, even, falls, filter, mix, noise, plate, RATE, ring, shape, strike, sub, times, tube } from '../../../src/audio/baked/dsp.js';
import { bolt, crack, dense, fire, groan, puff } from '../../../src/audio/baked/layers.js';
import { RECIPES } from '../../../src/audio/baked/recipes.js';

const { min } = Math;

export const HEAVY = {
  ...RECIPES,
  greatCharge: { takes: 1, room: 'hall', wet: -11, low: 0.35, air: 0.08, tail: 0.9, make(r) {
    const s = 2, to = s - 0.1, up = (t) => min(1, t / to), hull = plate(r, 58, { top: 2200, t60: 0.5, most: 50 }), x = blank(s);
    for (let i = 0, a = 0, b = 0, c = 0; i < x.length; i++) { const u = up(i / RATE), f = 41 * 2 ** (1.25 * u ** 1.6); a += f / RATE; b += (f * 1.506) / RATE; c += (f * 2.013) / RATE; x[i] = (a % 1) + 0.7 * (b % 1) + 0.6 * (c % 1) - 1.15; } // three great coils, beating
    const coils = even(drive(shape(filter(x, 'low', (t) => 130 + 2600 * up(t) ** 2.6, 1.6), (t) => 0.12 + 0.88 * up(t) ** 1.7), 3, 0.2));
    const air = shape(filter(noise(s, r), 'band', (t) => 260 + 3000 * up(t) ** 2.4, 1.3), (t) => up(t) ** 2.6);
    const body = mix(s, [coils, 0.75], [times(even(air), boil(s, r, 45, 0.6)), 0.5], [groan(r, s, (t) => 7 + 46 * up(t) ** 2, hull, (t) => 0.35 + 0.65 * up(t)), 0.55], [even(ring(s, strike(0.004, r), hull)), 0.5]);
    return dense(shape(body, (t) => min(1, t / 0.05) * (t < to ? 1 : dies(0.06)(t - to))), 0.3, 3, 1.4, 0.15); // and holds its breath
  } },
  greatShot: { takes: 2, room: 'open', wet: -7, low: 0.45, air: 0.14, tail: 2.6, make(r) {
    const s = 2.2, barrel = even(drive(even(ring(s, strike(0.006, r, 0.8), [...tube(47, 0.9), ...plate(r, 88, { top: 2400, t60: 0.7, most: 50 })])), 4));
    const wire = even(drive(even(cable(s, strike(0.002, r, 0.9), { trip: 0.16, stiff: 130, back: 0.55, trips: 4, air: 4200, low: 50 })), 5, 0.2));
    return dense(mix(s, [crack(r, { t: 0.013, bright: 3200, n: 10, spread: 0.02 }), 1.1], [wire, 0.6], [barrel, 0.6], [fire(r, s, { from: 7500, to: 140, close: 0.28, t60: 1.5, hard: 5, boils: 17 }), 1], [sub(s, 82, 29, 0.25, 1.6), 1.2]), 0.17, 4.5, 2, 0.2);
  } },
  /** Everyone else's guns, for the fight: a bolt lower and rougher than yours, and a dull autocannon. */
  foeBolt: { takes: 4, room: 'hall', wet: -10, low: 0.2, air: 0.3, tail: 0.6, rapid: true, make: (r) => dense(filter(bolt(r, 0.24, { trip: 0.085 * r.about(0.06), stiff: 170, air: 2600, back: 0.55, sub: [120, 55], blow: 0.5, t60: 0.2 }), 'low', 2300), 0.3, 3, 1.8) },
  foeSlug: { takes: 4, room: 'hall', wet: -10, low: 0.3, air: 0.14, tail: 0.6, rapid: true, make: (r) => dense(filter(mix(0.18, [crack(r, { t: 0.0035, bright: 1500, n: 3, spread: 0.005 }), 1], [even(ring(0.18, strike(0.002, r, 0.7), tube(165 * r.about(0.05), 0.1))), 0.6], [puff(r, 0.18, 'low', falls(1800, 260, 0.05), 0.7, 0.12), 0.7], [sub(0.18, 120, 58, 0.05, 0.14), 0.6]), 'low', 1900), 0.3, 3, 1.6) },
};
