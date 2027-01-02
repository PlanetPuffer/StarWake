// The synth theme's players by code. Of its calm piece: a warm low synthesiser that sings, one cello alone, and small lights that answer themselves, each
// in seats that the hall is heard from. Of its fight, further down: old analogue synthesisers and soft drums, which stand in no hall.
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

// The fight's. Each is `(notes, length) => { near: [left, right], far }`: what the two ears get, and what goes to the tail. A note: `{ at, to, midi, v }` in seconds.
/** A saw with its corner rounded off, so that it does not ring: call with the step a sample (pitch / RATE). */
function saw(p) {
  return (d) => {
    p += d; if (p >= 1) p -= 1;
    let y = 2 * p - 1;
    if (p < d) { const u = p / d; y -= u + u - u * u - 1; } else if (p > 1 - d) { const u = (p - 1) / d; y -= u * u + u + u + 1; }
    return y;
  };
}
/** The four-stage low pass of the old machines: it thins the lows as it sings, and bends what is loud. */
function ladder() {
  let a = 0, b = 0, c = 0, d = 0;
  return (x, f, sing = 0) => {
    const g = 1 - Math.exp(-2 * Math.PI * Math.min(f, 18000) / RATE), u = Math.tanh(x - sing * 3.6 * d);
    a += (u - a) * g; b += (a - b) * g; c += (b - c) * g; d += (c - d) * g;
    return d;
  };
}
/** An oscillator's slow wandering, in cents. */
function wander(rnd, cents, often = 0.6) {
  let to = 0, now = 0, n = 0;
  return () => { if (n-- <= 0) { to = rnd.noise() * cents; n = RATE * (0.4 + rnd()) / often; } now += (to - now) * 2.2 * often / RATE; return now; };
}
const pair = (length) => [new Float32Array(length), new Float32Array(length)];
/** Echoes that cross from ear to ear, three sixteenths of the fight's beat apart, each darker than the last. */
function echoes([l, r], again, loud) {
  const n = Math.round(0.75 * 60 / 104 * RATE), a = new Float32Array(n), b = new Float32Array(n), dark = [biquad('low', 2600, 0.6), biquad('low', 2600, 0.6)], thin = [biquad('high', 260, 0.6), biquad('high', 260, 0.6)];
  for (let i = 0, k = 0; i < l.length; i++, k = (k + 1) % n) {
    const x = a[k], y = b[k];
    a[k] = thin[0](dark[0]((l[i] + r[i]) * 0.5 + y * again)); b[k] = thin[1](dark[1](x * again));
    l[i] += x * loud; r[i] += y * loud / Math.max(0.3, again) * 0.8;
  }
}
const sum = ([l, r]) => l.map((x, i) => (x + r[i]) * 0.5);

/** The wide slow pad: six saws a note, three an ear, opening and closing like breath. */
export function pad(notes, length) {
  const out = pair(length);
  for (const [k, { at, to, midi, v, dark = 1 }] of notes.entries()) for (const e of [0, 1]) for (let s = 0; s < 3; s++) {
    const rnd = chance(k * 31 + e * 7 + s), osc = saw(rnd()), lp = ladder(), drift = wander(rnd, 4, 0.5), off = [-7, 1, 8][s] * (e ? 1 : -1) + rnd.noise() * 2, from = Math.floor(at * RATE), held = (to - at) * RATE, total = held + 1.8 * RATE;
    let step = 0;
    for (let i = 0; i < total && from + i < length; i++) {
      const c = drift();
      if (i % 32 === 0) step = hz(midi + (off + c) / 100) / RATE;
      const t = i / RATE, up = 1 - Math.exp(-t / 0.45), down = i > held ? Math.exp(-(i - held) / RATE / 0.5) * Math.min(1, (total - i) / 4800) : 1;
      out[e][from + i] += lp(osc(step) * 0.5, (300 + 2100 * v ** 1.4 * up * (0.8 + 0.2 * Math.sin(0.9 * t + s + e))) * dark, 0.08) * v * up * down * 0.2;
    }
  }
  return { near: out, far: sum(out) };
}
/** The running arpeggio: one saw and one square a note, plucked by the filter, its notes walking from side to side. */
export function arp(notes, length) {
  const out = pair(length), rnd = chance(91), drift = wander(rnd, 3);
  for (const [k, { at, to, midi, v, open = 0.5 }] of notes.entries()) {
    const a = saw(rnd()), b = saw(rnd()), c = saw(rnd()), lp = ladder(), from = Math.floor(at * RATE), total = Math.floor((to - at + 0.25) * RATE), held = (to - at) * RATE, side = 0.5 + 0.34 * Math.sin(k * 0.785), step = hz(midi + (drift() + rnd.noise() * 2) / 100) / RATE;
    for (let i = 0; i < total && from + i < length; i++) {
      const t = i / RATE, e = Math.exp(-t / 0.11), x = a(step * 1.0015) * 0.5 + (b(step * 0.9985) - c(step * 0.5)) * 0.32;
      const y = lp(x * 0.7, 260 + (600 + 4200 * open) * e * (0.6 + 0.5 * v), 0.34) * v * Math.min(1, i / 60) * (0.35 + 0.65 * Math.exp(-t / 0.2)) * (i > held ? Math.exp(-(i - held) / RATE / 0.05) : 1) * Math.min(1, (total - i) / 480);
      out[0][from + i] += y * Math.cos(side * Math.PI / 2); out[1][from + i] += y * Math.sin(side * Math.PI / 2);
    }
    for (let j = 0; j < 4800; j++) drift();
  }
  echoes(out, 0.42, 0.34);
  return { near: out, far: sum(out) };
}
/** The deep bass: a saw over a sine an octave below its edge, in the middle. */
export function bass(notes, length) {
  const buf = new Float32Array(length), rnd = chance(17), drift = wander(rnd, 2);
  for (const { at, to, midi, v } of notes) {
    const a = saw(rnd()), b = saw(rnd()), lp = ladder(), from = Math.floor(at * RATE), held = Math.floor((to - at) * RATE), total = held + Math.floor(0.12 * RATE), f = hz(midi + drift() / 100) / RATE;
    let p = 0;
    for (let i = 0; i < total && from + i < length; i++) {
      const t = i / RATE; p += f;
      const x = lp((a(f * 1.001) + b(f * 0.999)) * 0.5, 150 + 900 * v * Math.exp(-t / 0.18) + 260 * v, 0.2) * 1.1 + Math.sin(2 * Math.PI * p) * 0.55;
      buf[from + i] += Math.tanh(x) * v * Math.min(1, i / 200) * (0.7 + 0.3 * Math.exp(-t / 0.3)) * (i > held ? Math.exp(-(i - held) / RATE / 0.03) : 1) * Math.min(1, (total - i) / 480);
    }
  }
  return { near: [buf, buf.slice()], far: new Float32Array(length) };
}
/** The singing lead: one voice whose pitch slides, wanders a few cents, and shakes only once a note has settled. */
export function lead(notes, length) {
  const out = pair(length);
  for (const [v2, off] of [[1, -4], [0.9, 5], [0.45, -1200]].entries()) {
    const [loudness, cents] = off, rnd = chance(40 + v2), osc = saw(rnd()), lp = ladder(), drift = wander(rnd, 6, 0.9);
    if (!notes.length) continue;
    let pitch = notes[0].midi, k = -1, loud = 0, open = 0, since = 0;
    const from = Math.ceil(notes[0].at * RATE) + 1;
    for (let i = from; i < length; i++) {
      const t = i / RATE;
      while (k + 1 < notes.length && notes[k + 1].at <= t) { k++; if (k && notes[k].at - notes[k - 1].to > 0.03) pitch = notes[k].midi; since = 0; }
      const n = notes[k], on = t < n.to, step = 1 / RATE, c = drift();
      since += step;
      pitch += (n.midi - pitch) * step / 0.045 * 2;
      loud += ((on ? n.v : 0) - loud) * step / (on ? 0.02 : 0.16);
      open += ((on ? 1 : 0.2) * (0.55 + 0.45 * Math.exp(-since / 0.5)) - open) * step / 0.05;
      const shake = clamp((since - 0.35) / 0.5, 0, 1) * 0.16 * Math.sin(2 * Math.PI * 5.1 * t);
      const y = lp(osc(hz(pitch + shake + (cents + c) / 100) / RATE) * 0.6, 500 + 3600 * open * (0.5 + 0.6 * n.v), 0.22) * loud * loudness, e = v2 === 2 ? 0 : v2 ? 0.12 : -0.12;
      out[0][i] += y * (1 - e); out[1][i] += y * (1 + e);
    }
  }
  echoes(out, 0.38, 0.3);
  return { near: out, far: sum(out) };
}
/** Big soft drums: `kick`, `snare` (half of it a wash of air that is shut off), `tom`, `hat`. A note: `{ at, v, kind, midi }`. */
export function softDrums(notes, length) {
  const out = pair(length), far = new Float32Array(length), rnd = chance(23);
  for (const { at, v, kind, midi = 45, side = 0 } of notes) {
    const from = Math.floor(at * RATE), long = Math.floor(RATE * { kick: 0.55, snare: 0.62, tom: 0.8, hat: 0.09 }[kind]), lps = [0, 1].map(() => [biquad('low', kind === 'hat' ? 11000 : 2600 + 2600 * v, 0.6), biquad('high', kind === 'hat' ? 6500 : 320, 0.7)]);
    let p = 0;
    for (let i = 0; i < long && from + i < length; i++) {
      const t = i / RATE, ends = Math.min(1, i / 72) * Math.min(1, (long - i) / 700);
      let y = 0, air = 0, send = 0;
      if (kind === 'kick') { p += (46 + 95 * Math.exp(-t / 0.028)) / RATE; y = Math.tanh(1.5 * Math.sin(2 * Math.PI * p) * Math.exp(-t / 0.17)) * 0.95; send = 0.12; }
      if (kind === 'tom') { p += hz(midi) * (1 + 0.5 * Math.exp(-t / 0.05)) / RATE; y = Math.sin(2 * Math.PI * p) * Math.exp(-t / 0.2) * 0.9; air = 0.1 * Math.exp(-t / 0.03); send = 0.8; }
      if (kind === 'snare') { p += (178 + 60 * Math.exp(-t / 0.02)) / RATE; y = Math.sin(2 * Math.PI * p) * Math.exp(-t / 0.07) * 0.5; air = 0.5 * Math.exp(-t / 0.05) + 0.24 * (t < 0.34 ? Math.exp(-t / 0.5) : Math.exp(-0.68) * Math.exp(-(t - 0.34) / 0.035)); send = 0.9; }
      if (kind === 'hat') { air = 0.3 * Math.exp(-t / 0.022); send = 0.1; }
      for (const e of [0, 1]) {
        const s = (y + lps[e][0](lps[e][1](rnd.noise())) * air * 2) * v * ends * (1 + (e ? side : -side));
        out[e][from + i] += s; far[from + i] += s * send * 0.5;
      }
    }
  }
  return { near: out, far };
}
