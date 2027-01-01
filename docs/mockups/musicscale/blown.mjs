// Horns, trombones, tuba and choir by code. Each is `(phrases, length) => seats`: what the score gives it, and its
// players' own sounds where they sit. Recorded notes can take the place of any of them.
import { RATE, biquad, chance, clamp, hz, through } from './dsp.mjs';

/**
 * One player's pitch and loudness through a `phrase` of notes `{ at, to, midi, v, w }`: slides where two notes touch
 * (`slide`, in seconds, may be a note's own), a breath where they do not. Calls `each(i, hz, loud, since)`, since: seconds from the last tongued start.
 */
export function play(phrase, length, rnd, { cents, late, rise, fall, vibrato, rate, slide = 0.05, scoop = 0 }, each) {
  const first = phrase[0], last = phrase.at(-1), tune = rnd.normal() * cents, start = Math.max(0, first.at + Math.abs(rnd.normal()) * late);
  const own = phrase.map(() => rnd.normal() * late * 0.6), speed = rate * (1 + 0.07 * rnd.normal()), deep = vibrato * (0.75 + 0.5 * rnd());
  const end = last.to + rnd.normal() * late + fall * 4, ease = phrase.map((x) => 1 - Math.exp(-1 / ((x.slide ?? slide) * 0.4 * RATE))), up = 1 - Math.exp(-1 / (rise * RATE)), down = 1 - Math.exp(-1 / (fall * RATE));
  let k = 0, pitch = first.midi, loud = 0, tongued = start, turn = rnd() * 6, drift = 0, wander = 0, shake = 0;
  for (let i = Math.floor(start * RATE), stop = Math.min(length, Math.floor(end * RATE)); i < stop; i++) {
    const t = i / RATE;
    while (k + 1 < phrase.length && t >= phrase[k + 1].at + own[k + 1]) {
      if (phrase[k + 1].at - phrase[k].to > 0.03) { tongued = t; pitch = phrase[k + 1].midi; }
      k++;
    }
    const note = phrase[k], since = t - tongued, inNote = clamp((t - note.at) / (note.to - note.at), 0, 1);
    const want = t < note.to ? note.v + (note.w - note.v) * inNote : 0;
    loud += (want - loud) * (want > loud ? up : down);
    pitch += (note.midi - pitch) * ease[k];
    if (i % 32 === 0) { wander += (rnd.noise() - wander) * 0.012; drift += (rnd.noise() - drift) * 0.1; }
    shake = clamp((t - note.at - 0.35) / 0.7, 0, 1);
    turn += 2 * Math.PI * speed * (1 + wander) / RATE;
    const off = tune + wander * 45 + drift * 2.5 + deep * shake * Math.sin(turn) - scoop * Math.exp(-since / 0.028);
    each(i, hz(pitch + off / 100), loud * (1 + wander * 0.5 + 0.02 * shake * Math.sin(turn + 1)), since);
  }
}

/**
 * Brass. What makes it ring is that a loud wave steepens as it runs down the bore: y = sin(phase + s·y), s growing with
 * the breath, which is a round tone when soft and close to a shock when hard. Then the bell, which keeps its lows in.
 */
function brass({ seats, soft, hard, bell, top, tones, late, rise = 0.05, edge = 1, vibrato = 4, air = 0.02 }, seed) {
  return (phrases, length) => seats.map(([x, z], n) => {
    const buf = new Float32Array(length), rnd = chance(seed + n * 31), dark = [0, 0];
    for (const phrase of phrases) {
      let p = rnd() * 6, a = 0, b = 0, hiss = 0;
      play(phrase, length, rnd, { cents: 4.5, late, rise: rise * (0.8 + 0.4 * rnd()), fall: 0.09, vibrato, rate: 5, scoop: 35 }, (i, f, loud, since) => {
        const blat = Math.exp(-since / 0.045) * edge, s = Math.min(hard, soft + (hard - soft) * loud ** 0.8 * (1 + 0.25 * blat));
        p += 2 * Math.PI * f * (1 + 0.004 * blat * rnd.noise()) / RATE;
        if (p > 6.2831853) p -= 6.2831853;
        const y = Math.sin(p + s * (a + b) * 0.5);
        b = a; a = y;
        hiss += (rnd.noise() - hiss) * 0.25;
        // the softer the darker: two gentle slopes that open with the breath
        const g = 1 - Math.exp(-2 * Math.PI * (top[0] + (top[1] - top[0]) * loud ** 1.4) / RATE), out = y * loud ** 1.35 + hiss * air * loud ** 0.5 * (1 + 3 * blat);
        dark[0] += (out - dark[0]) * g; dark[1] += (dark[0] - dark[1]) * g;
        buf[i] += dark[1];
      });
    }
    through(buf, biquad('shelfLow', bell, 0.7, -9), ...tones.map(([f, q, g]) => biquad('peak', f * (1 + 0.04 * rnd.noise()), q, g)), biquad('high', 45, 0.7));
    return { x, z, buf };
  });
}
/** One horn a long way off. */
export const farHorn = brass({ seats: [[-4.5, 18]], soft: 0.3, hard: 0.85, bell: 260, top: [700, 2600], tones: [[430, 1.6, 4], [1100, 2, -3]], late: 0.02, rise: 0.09, edge: 0.4, vibrato: 7, air: 0.03 }, 11);
export const horns = brass({ seats: [[-7, 12], [-5.8, 12.4], [-4.6, 12], [-3.4, 12.6], [-6.4, 13.6], [-5, 13.8]], soft: 0.3, hard: 0.96, bell: 300, top: [800, 5200], tones: [[450, 1.5, 4], [1200, 2, -2]], late: 0.022, rise: 0.06 }, 21);
export const trombones = brass({ seats: [[2.6, 13], [3.9, 13], [5.2, 13.3], [6.4, 13.6], [3.3, 14.4]], soft: 0.35, hard: 1.06, bell: 520, top: [1000, 13000], tones: [[620, 1.4, 4], [1500, 1.2, 4]], late: 0.018, rise: 0.035, vibrato: 2.5 }, 41);
export const tubas = brass({ seats: [[4.4, 15], [5.8, 15.2]], soft: 0.25, hard: 0.96, bell: 190, top: [500, 6000], tones: [[240, 1.2, 3], [520, 1.6, 2]], late: 0.02, rise: 0.05, vibrato: 2 }, 61);

const VOWELS = { ah: [[640, 7, 1], [1080, 9, 0.5], [2650, 12, 0.2], [3300, 12, 0.11]], oh: [[430, 7, 1], [800, 9, 0.35], [2500, 12, 0.05], [3200, 12, 0.02]] };
/** A choir far back: six groups, each a few throats sharing a mouth, opening from `oh` to `ah` as they swell. */
const singers = (how) => (phrases, length) => Array.from({ length: 6 }, (_, n) => {
  const rnd = chance(900 + n * 17), raw = new Float32Array(length), open = new Float32Array(length), groups = 4;
  for (const phrase of phrases) for (let voice = 0; voice < groups; voice++) {
    let p = rnd(), low = 0, low2 = 0;
    play(phrase, length, rnd, how, (i, f, loud) => {
      p += f / RATE * (1 + 0.006 * rnd.noise());
      if (p >= 1) p -= 1;
      const pulse = p < 0.62 ? Math.sin(Math.PI * p / 0.62) ** 2 * (1 - 0.5 * p) * 2.2 - 0.75 : -0.75, k = 0.12 + 0.3 * loud;
      low += (pulse + rnd.noise() * 0.1 * (p < 0.62 ? 1 : 0.3) - low) * k; low2 += (pulse - low2) * 0.02;
      raw[i] += (low - low2) * loud; open[i] = Math.max(open[i], loud);
    });
  }
  // the glottis' slope is made good a little, then each mouth's own formants
  through(raw, biquad('shelfHigh', 900, 0.6, 9));
  const buf = new Float32Array(length);
  for (const [vowel, share] of [['ah', (o) => o], ['oh', (o) => 1 - 0.7 * o]]) {
    for (const [f, q, g] of VOWELS[vowel]) {
      const mouth = biquad('band', f * (1 + 0.05 * rnd.normal()), q * 0.7);
      for (let i = 0; i < length; i++) buf[i] += mouth(raw[i]) * g * share(open[i]);
    }
  }
  return { x: -7.5 + n * 3, z: 17.5 + (n % 2), buf };
});
export const choir = singers({ cents: 11, late: 0.05, rise: 0.16, fall: 0.16, vibrato: 32, rate: 5.4, slide: 0.11, scoop: 60 });
/** The Bloom's: nobody is late, nobody breathes, and all slide from note to note as one; hardly a tremble. */
export const voices = singers({ cents: 7, late: 0.004, rise: 0.3, fall: 0.45, vibrato: 9, rate: 3.6, slide: 0.3 });
