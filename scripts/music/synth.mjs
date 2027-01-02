// Three players by code, of the synth theme's calm piece: a warm low synthesiser that sings, one cello alone, and small lights that answer themselves.
import { RATE, biquad, bodied, chance, clamp, hz, through } from './dsp.mjs';
import { play } from './blown.mjs';

/** One line of joined notes `{ at, to, midi, v, w, slide }` on two soft saws and a sine an octave down; it opens as it gets louder. */
export const warm = (line, length) => {
  const seats = [-2.6, 2.6].map((x) => ({ x, z: 6, buf: new Float32Array(length) })), start = Math.floor(line[0].at * RATE), end = line.at(-1).to, stop = Math.min(length, Math.floor((end + 7) * RATE));
  seats.forEach(({ buf }, s) => {
    const rnd = chance(61 + s), off = s ? 3.5 : -3.5, drift = rnd() * 6;
    let n = 0, p = rnd() * 6, low = 0, loud = 0, amps = [];
    for (let i = start; i < stop; i++) {
      const t = i / RATE;
      while (n + 1 < line.length && t >= line[n + 1].at) n++;
      const x = line[n], before = line[n - 1]?.midi ?? x.midi, glide = clamp((t - x.at) / (x.slide ?? 0.2), 0, 1), midi = x.midi + (before - x.midi) * (0.5 + 0.5 * Math.cos(Math.PI * glide));
      const want = t < end ? x.v + (x.w - x.v) * clamp((t - x.at) / (x.to - x.at), 0, 1) : 0, settled = clamp((t - x.at - 0.9) / 1.2, 0, 1);
      loud += (want - loud) / ((t < end ? 0.3 : 1.3) * RATE);
      const f = hz(midi + (off + 1.5 * Math.sin(0.7 * t + drift) + 5 * settled * Math.sin(2 * Math.PI * 4.4 * t)) / 100);
      if (i % 64 === 0 || !amps.length) { const open = 260 + 1500 * loud; amps = Array.from({ length: 12 }, (_, h) => 1 / (h + 1) / (1 + (f * (h + 1) / open) ** 2)); }
      p += 2 * Math.PI * f / RATE; low += Math.PI * f / RATE;
      let y = Math.sin(low + s * 0.4) * 0.16;
      for (let h = 0; h < 12; h++) y += amps[h] * Math.sin(p * (h + 1));
      buf[i] = y * loud * 0.4;
    }
  });
  return seats;
};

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
function section({ desks, bows, low, top, late = 0.02, noise = 0.035, vibrato = 13 }, seed) {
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

/** One cello, near, by code: the recorded ones are a section. */
export const solo = section({ desks: [[1.6, 4.6]], bows: 1, low: 98, top: [1300, 7000], late: 0.01, noise: 0.03, vibrato: 15 }, 1300);

/** Small round lights, `{ at, midi, v }`, each answered from the other side a beat and a half later, and again, ever softer. */
export const glow = (notes, length) => {
  const seats = [[-5, 9], [5, 9.6]].map(([x, z]) => ({ x, z, buf: new Float32Array(length) })), later = 1.5 * 60 / 78;
  notes.forEach(({ at, midi, v }, n) => [1, 0.5, 0.26, 0.13].forEach((much, k) => {
    const { buf } = seats[(n + k) % 2], start = Math.floor((at + k * later) * RATE), f = hz(midi) / RATE;
    for (let i = 0; i < 2.4 * RATE && start + i < length; i++) {
      const t = i / RATE, up = 0.5 - 0.5 * Math.cos(Math.PI * Math.min(1, t / 0.03)), a = 2 * Math.PI * f * i;
      buf[start + i] += (Math.sin(a) + 0.22 * Math.exp(-t / 0.2) * Math.sin(2 * a) + 0.08 * Math.exp(-t / 0.08) * Math.sin(3 * a)) * up * Math.exp(-t / 0.5) * Math.min(1, (2.4 - t) / 0.4) * v * much * 0.3;
    }
  }));
  return seats.map((s) => ({ ...s, buf: through(s.buf, biquad('low', 1900, 0.6)) }));
};
