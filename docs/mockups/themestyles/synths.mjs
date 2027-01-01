// Old analogue synthesisers and soft drums by code, for style B. Each is `(notes, length) => { near: [left, right], far }`:
// what the two ears get, and what goes to the tail. A note: `{ at, to, midi, v }` in seconds.
import { RATE, biquad, chance, clamp, hz } from '../musicscale/dsp.mjs';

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
/** Echoes that cross from ear to ear, each darker than the last. `time` s. */
export function echoes([l, r], time, again, loud) {
  const n = Math.round(time * RATE), a = new Float32Array(n), b = new Float32Array(n), dark = [biquad('low', 2600, 0.6), biquad('low', 2600, 0.6)], thin = [biquad('high', 260, 0.6), biquad('high', 260, 0.6)];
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
export function arp(notes, length, { echo }) {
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
  echoes(out, echo, 0.42, 0.34);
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
export function lead(notes, length, { echo, slide = 0.045 }) {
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
      pitch += (n.midi - pitch) * step / slide * 2;
      loud += ((on ? n.v : 0) - loud) * step / (on ? 0.02 : 0.16);
      open += ((on ? 1 : 0.2) * (0.55 + 0.45 * Math.exp(-since / 0.5)) - open) * step / 0.05;
      const shake = clamp((since - 0.35) / 0.5, 0, 1) * 0.16 * Math.sin(2 * Math.PI * 5.1 * t);
      const y = lp(osc(hz(pitch + shake + (cents + c) / 100) / RATE) * 0.6, 500 + 3600 * open * (0.5 + 0.6 * n.v), 0.22) * loud * loudness, e = v2 === 2 ? 0 : v2 ? 0.12 : -0.12;
      out[0][i] += y * (1 - e); out[1][i] += y * (1 + e);
    }
  }
  echoes(out, echo, 0.38, 0.3);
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
