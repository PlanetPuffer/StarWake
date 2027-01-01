// The string sections by code: many bows, each its own saw with an uneven grip, through the bodies of their instruments.
import { RATE, biquad, bodied, chance, clamp, hz, through } from './dsp.mjs';
import { play } from './blown.mjs';

/** The answer of a wooden body: `many` modes from `low` hertz up, as no two instruments have them. */
function body(low, many, rnd) {
  const h = new Float64Array(4096);
  h[0] = 0.35;
  for (let m = 0; m < many; m++) {
    const f = low * (1 + 0.1 * rnd.noise()) * (9000 / low) ** ((m / many) ** 0.9), loud = (f < 2200 ? 1 : (2200 / f) ** 0.8) * (0.5 + rnd()) * (rnd() < 0.5 ? -1 : 1), q = 9 + 14 * rnd(), p = rnd() * 6, w = 2 * Math.PI * f / RATE;
    for (let i = 0; i < 4096; i++) h[i] += 1.1 * loud * w / (2 * q) * Math.exp(-w * i / (2 * q)) * Math.sin(w * i + p);
  }
  return h.map((v, i) => v * (1 - i / 4096));
}

/** `desks` of `[x, z]`, `bows` at each; `low` the lowest note of its body, in hertz; `top` how far its tone opens.
 * A held phrase whose first note has a `rise` (s) begins under a slow bow: the note first, its overtones over that time. */
export function section({ desks, bows, low, top, late = 0.02, noise = 0.035, vibrato = 13 }, seed) {
  return ({ held = [], short = [], trem = [] }, length) => desks.map(([x, z], d) => {
    const rnd = chance(seed + d * 53), buf = new Float32Array(length);
    const bow = (phrase, kind) => {
      let p = rnd(), a = 0, b = 0, slip = 1, hair = 0;
      const shiver = 11 + 4 * rnd(), start = rnd(), slow = phrase[0].rise;
      play(phrase, length, rnd, kind === 'short' ? { cents: 7, late: 0.011, rise: 0.007, fall: 0.055, vibrato: 0, rate: 5 } : { cents: 7, late, rise: slow ? slow * 0.25 : 0.11, fall: 0.13, vibrato, rate: 5.6, slide: 0.06 }, (i, f, loud, since) => {
        const d = f * slip / RATE;
        p += d;
        if (p >= 1) { p -= 1; slip = 1 + 0.006 * rnd.noise(); }
        let saw = 2 * p - 1;
        if (p < d) { const u = p / d; saw -= u + u - u * u - 1; } else if (p > 1 - d) { const u = (p - 1) / d; saw -= u * u + u + u + 1; }
        hair += (rnd.noise() - hair) * 0.5;
        const grip = kind === 'short' ? 1 + 5 * Math.exp(-since / 0.014) : 1, press = clamp(loud, 0, 1.2), opened = slow ? Math.sin(Math.PI / 2 * clamp(since / slow, 0, 1)) ** 2 : 1;
        const g = 1 - Math.exp(-2 * Math.PI * (top[0] * (0.3 + 0.7 * opened) + (top[1] - top[0]) * press * opened) / RATE);
        a += (saw + hair * noise * grip * (p < 0.25 ? 3 : 0.8) / Math.sqrt(0.3 + press) - a) * g; b += (a - b) * Math.min(1, g * 1.8);
        const t = i / RATE, shake = kind === 'trem' ? 0.35 + 0.65 * Math.abs(Math.sin(Math.PI * (shiver * t + start + 0.15 * Math.sin(7 * t + start * 9)))) : 1;
        buf[i] += b * loud * shake;
      });
    };
    for (let n = 0; n < bows; n++) for (const [kind, phrases] of Object.entries({ held, short, trem })) for (const phrase of phrases) bow(phrase, kind);
    return { x, z, buf: through(bodied(buf, body(low, 42, rnd)), biquad('high', low * 0.6, 0.7), biquad('peak', 2600, 0.8, -2), biquad('low', 6200, 0.6)) };
  });
}
export const violins = section({ desks: [[-7, 5.5], [-5.4, 6.4], [-6.4, 8], [-3.8, 7.6], [-2.4, 6.2]], bows: 3, low: 270, top: [4200, 15000] }, 101);
export const violas = section({ desks: [[1.4, 6.6], [3, 7.2], [2.2, 8.8]], bows: 3, low: 200, top: [3200, 12500] }, 211);
export const cellos = section({ desks: [[4.6, 5.8], [6, 6.8], [5.2, 8.4]], bows: 3, low: 98, top: [2400, 12000] }, 307);
export const basses = section({ desks: [[3.4, 9.6], [5, 10.2]], bows: 2, low: 60, top: [1300, 7000], late: 0.025, noise: 0.07, vibrato: 7 }, 401);
