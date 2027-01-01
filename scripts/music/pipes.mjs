// Two players of calm space that the battle does not have: a soft organ that swells from nothing, and the ship itself.
import { RATE, biquad, chance, clamp, hz, through } from './dsp.mjs';

// The organ's ranks: how many times the note's pitch, how loud, how many overtones, and how far the swell is open before it speaks.
const RANKS = [[1, 1, 7, 0], [1, 0.55, 12, 0.12], [2, 0.42, 6, 0.3], [0.5, 0.35, 5, 0.45], [3, 0.1, 3, 0.6], [4, 0.14, 3, 0.68]];
// Where a mouth singing `ah` is open: the overtones there are a little louder, which is all that is human in it.
const MOUTH = [[640, 0.9], [1080, 0.6], [2650, 0.5]];
const vowel = (f) => 1 + MOUTH.reduce((s, [at, much]) => s + much * Math.exp(-0.5 * (Math.log2(f / at) / 0.16) ** 2), 0);
/**
 * Lines of joined notes `{ at, to, midi, v, w }`: each slides into the next over `slide` seconds, comes out of nothing over the
 * first note's `rise` and goes back over the last one's `fall`. The louder, the more ranks. `sung`: how much of the mouth it has.
 */
export const pipes = (lines, length) => {
  const seats = [-7, -4.2, -1.4, 1.4, 4.2, 7].map((x, n) => ({ x, z: 19 + (n % 2), buf: new Float32Array(length) }));
  lines.forEach((line, n) => RANKS.forEach(([times, loud, overtones, opens], r) => {
    const k = line[0].as ?? n, own = chance(700 + k * 31 + r), start = Math.max(0, Math.floor(line[0].at * RATE)), { rise = 1.6, sung = 0.4 } = line[0], { to, fall = 1.1 } = line.at(-1);
    const top = Math.max(...line.map(({ midi }) => hz(midi))) * times, many = Math.min(overtones, Math.floor(5200 / top)), off = own.normal() * 1.8, { buf } = seats[(k * 2 + r) % 6];
    if (many < 1 || Math.min(...line.map(({ midi }) => hz(midi))) * times < 27) return;
    const falls = Array.from({ length: many }, (_, h) => (0.8 + 0.4 * own()) * (h % 2 ? 0.7 : 1)), breath = biquad('band', Math.min(top * 2, 3000), 1.2), sway = 0.11 + 0.08 * own(), tremble = own() * 6;
    let on = 0, p = own() * 6, e = 0, amps = [], stop = Math.floor((to + fall * 6) * RATE);
    for (let i = start; i < stop && i < length; i++) {
      const t = i / RATE;
      while (on + 1 < line.length && t >= line[on + 1].at) on++;
      const x = line[on], before = line[on - 1]?.midi ?? x.midi, s = clamp((t - x.at) / (x.slide ?? 0.3), 0, 1), midi = x.midi + (before - x.midi) * (0.5 + 0.5 * Math.cos(Math.PI * s));
      const want = t < to ? x.v + ((x.w ?? x.v) - x.v) * clamp((t - x.at) / (x.to - x.at), 0, 1) : 0, came = Math.min(1, (t - line[0].at) / rise);
      e += (want - e) / ((t < to ? 0.22 : fall) * RATE);
      const f = hz(midi) * times * 2 ** ((off + 1.5 * Math.sin(2 * Math.PI * sway * t + r) + 2.5 * sung * Math.sin(2 * Math.PI * 4.3 * t + tremble)) / 1200);
      if (i % 64 === 0 || !amps.length) amps = falls.map((a, h) => a / (h + 1) ** (1.9 - 0.75 * e) * (1 + sung * (vowel(f * (h + 1)) - 1)));
      p += 2 * Math.PI * f / RATE;
      let y = 0;
      for (let h = 0; h < many; h++) y += amps[h] * Math.sin(p * (h + 1));
      buf[i] += (y + breath(own.noise()) * 0.02) * loud * e * Math.sin(Math.PI / 2 * came) ** 2 * clamp((e - opens) / 0.25 + (opens ? 0 : 1), 0, 1) * 0.3;
    }
  }));
  return seats;
};

/** What is left when nobody plays: the ship's air and a hum on F and C, `v` loud from `at` to `to`, `soft` seconds in and out. `round`: the seconds
 * after which it must meet itself: its hum then makes whole turns, and its air crosses without a dip. */
export const ship = (notes, length) => {
  const seats = [[-3, 4], [0, 4], [3, 4]].map(([x, z]) => ({ x, z, buf: new Float32Array(length) })), rnd = chance(31);
  for (const { at, to, v, soft, round } of notes) seats.forEach(({ buf }, s) => {
    const air = new Float32Array(length), whole = (f) => (round ? Math.round(f * round) / round : f);
    for (let i = Math.floor(at * RATE); i < to * RATE && i < length; i++) {
      const t = i / RATE, on = Math.sin(Math.PI / 2 * clamp(Math.min(t - at, to - t) / soft, 0, 1)) ** 2;
      air[i] = rnd.noise() * (1 + 0.25 * Math.sin(2 * Math.PI * whole(0.07) * t + s * 2)) * (round ? Math.sqrt(on) : on);
      buf[i] = (0.05 * Math.sin(2 * Math.PI * whole(hz(41)) * t) + 0.02 * Math.sin(2 * Math.PI * whole(hz(48) * 1.0006) * t + s)) * on * v;
    }
    through(air, biquad('low', 210, 0.6), biquad('low', 420, 0.6), biquad('high', 55, 0.6));
    for (let i = 0; i < length; i++) buf[i] += air[i] * v;
  });
  return seats;
};
