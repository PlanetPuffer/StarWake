// The stems set against each other, the hall's tail, and the last stage: glue, tape, loudness.
//   node docs/mockups/musicscale/mix.mjs <folder of stems> <out.wav> [folder whose stems go before the first's] [--only <group,group of layers.mjs>]
import { existsSync, readFileSync, writeFileSync } from 'node:fs';
import { RATE, biquad, convolve, db } from './dsp.mjs';
import { tail } from './hall.mjs';
import { GROUPS } from './layers.mjs';
import { AT, LENGTH, parts, time } from './score.mjs';

// Each instrument: how loud its loudest stretch is against the drums' (LU), how much goes to the tail (dB), and its lows cut (Hz).
const DESK = {
  drums: [0, -11, 0], trombones: [-3, -7, 70], horns: [-5, -5, 90], tubas: [-9, -9, 40], organ: [-8, -8, 30], floor: [-7, -18, 0], basses: [-9, -10, 45], cellos: [-6, -8, 80], violas: [-9, -8, 150],
  violins: [-6, -6, 200], choir: [-7, -3, 140], pulse: [-11, -14, 55], metal: [-6, -8, 90], air: [-9, -12, 0], tick: [-31, -10, 800], drone: [-23, -12, 0], farHorn: [-25, -2, 120],
};
const TARGET = -16, CEILING = db(-1.3);
const args = process.argv.slice(2), only = args.includes('--only') ? args.splice(args.indexOf('--only'), 2)[1].split(',').flatMap((g) => GROUPS[g]) : null;
const [from, to, before] = args, length = LENGTH * RATE;

/** Mean square as loudness is measured, every 0.1 s over 0.4 s. */
function loudness(...ears) {
  const sums = new Float64Array(Math.floor(length / 4800));
  for (const ear of ears) { const a = biquad('shelfHigh', 1680, 0.71, 4), b = biquad('high', 38, 0.5); for (let i = 0; i < length; i++) { const y = b(a(ear[i])); sums[Math.floor(i / 4800)] += y * y / 4800; } }
  return Array.from(sums, (_, i) => (sums[i] + (sums[i + 1] ?? 0) + (sums[i + 2] ?? 0) + (sums[i + 3] ?? 0)) / 4);
}
/** Two ears as a WAV of floats. */
function write(ears) {
  const pcm = new Float32Array(length * 2);
  for (let i = 0; i < length; i++) { pcm[2 * i] = ears[0][i]; pcm[2 * i + 1] = ears[1][i]; }
  const head = Buffer.alloc(44);
  head.write('RIFF', 0); head.writeUInt32LE(36 + pcm.byteLength, 4); head.write('WAVEfmt ', 8); head.writeUInt32LE(16, 16); head.writeUInt16LE(3, 20); head.writeUInt16LE(2, 22);
  head.writeUInt32LE(RATE, 24); head.writeUInt32LE(RATE * 8, 28); head.writeUInt16LE(8, 32); head.writeUInt16LE(32, 34); head.write('data', 36); head.writeUInt32LE(pcm.byteLength, 40);
  writeFileSync(to, Buffer.concat([head, Buffer.from(pcm.buffer)]));
}
const LU = (p) => -0.691 + 10 * Math.log10(p + 1e-12);
function integrated(ears) {
  const all = loudness(...ears).filter((p) => LU(p) > -70), mean = (a) => a.reduce((s, p) => s + p, 0) / a.length, gate = LU(mean(all)) - 10;
  return LU(mean(all.filter((p) => LU(p) > gate)));
}

const bus = [new Float32Array(length), new Float32Array(length)], send = new Float32Array(length);
const blows = parts().drums.filter(({ kind, v }) => kind === 'great' && v > 0.6).map(({ at }) => at);
const duck = new Float32Array(length).fill(1); // the floor makes way for each great blow
for (const at of blows) for (let i = 0; i < 0.5 * RATE; i++) { const n = Math.floor(at * RATE) + i - 240; if (n >= 0 && n < length) duck[n] = Math.min(duck[n], 1 - 0.6 * Math.exp(-i / (0.11 * RATE)) * Math.min(1, i / 240)); }
for (const [name, [loud, far, cut]] of Object.entries(DESK)) {
  if (only && !only.includes(name)) continue;
  const file = before && existsSync(`${before}/${name}.f32`) ? `${before}/${name}.f32` : `${from}/${name}.f32`, raw = readFileSync(file), all = new Float32Array(raw.buffer, raw.byteOffset, raw.length / 4);
  const [l, r, f] = [0, 1, 2].map((n) => all.slice(n * length, (n + 1) * length));
  const steps = loudness(l, r).sort((a, b) => b - a), g = db(loud - 14 - LU(steps[Math.floor(steps.length * 0.04)]));
  const ducked = ['floor', 'pulse', 'organ', 'drone', 'air'].includes(name) && name !== 'air';
  for (const [buf, out, gain] of [[l, bus[0], g], [r, bus[1], g], [f, send, g * db(far)]]) {
    const hp = cut ? biquad('high', cut, 0.6) : (x) => x;
    for (let i = 0; i < length; i++) out[i] += hp(buf[i]) * gain * (ducked ? duck[i] : 1);
  }
}
// The tail: its lows held back, and pulled away in the silence.
const wet = [new Float32Array(length), new Float32Array(length)], hp = biquad('high', 95, 0.6), hush = time(AT.silence), again = time(AT.last);
for (let i = 0; i < length; i++) send[i] = hp(send[i]);
convolve(send, tail(), wet);
for (let i = 0; i < length; i++) {
  const t = i / RATE, still = t < hush || t >= again ? 1 : Math.exp(-(t - hush) / 0.2);
  for (const e of [0, 1]) bus[e][i] = (bus[e][i] + wet[e][i]) * (t >= hush && t < again ? 0.02 + 0.98 * Math.min(1, still * 1.2) : 1);
}

if (only) { write(bus); process.exit(); }

// Glue: two to one over the loudest, slow to let go. Tape: what is loud is rounded, its top a little softened.
let start = db(TARGET - integrated(bus)) * 1.1;
const clean = bus.map((b) => b.slice());
for (let pass = 0; pass < 3; pass++) {
  const ears = clean.map(() => null), low = clean.map((b) => { const a = biquad('high', 27, 0.7), c = biquad('shelfHigh', 3200, 0.5, 4), m = biquad('peak', 290, 0.7, -2); return b.map((x) => m(c(a(x))) * start); });
  let env = 0;
  const key = low.map(() => biquad('high', 110, 0.6));
  for (let i = 0; i < length; i++) {
    const p = Math.max(Math.abs(key[0](low[0][i])), Math.abs(key[1](low[1][i])));
    env += (p - env) * (p > env ? 1 / (0.02 * RATE) : 1 / (0.28 * RATE));
    const g = env > 0.16 ? (env / 0.16) ** -0.42 : 1;
    for (const e of [0, 1]) { const x = low[e][i] * g; low[e][i] = (Math.tanh(0.75 * x + 0.03) - 0.03) / 0.75; }
  }
  // the limiter: looks 3 ms ahead, at four times the rate for what is between the samples
  const need = new Float32Array(length).fill(1), ahead = Math.floor(0.003 * RATE);
  for (const x of low) for (let i = 2; i < length - 2; i++) {
    let p = Math.abs(x[i]);
    for (const u of [0.25, 0.5, 0.75]) { const a = x[i - 1], b = x[i], c = x[i + 1], d = x[i + 2]; p = Math.max(p, Math.abs(b + 0.5 * u * (c - a + u * (2 * a - 5 * b + 4 * c - d + u * (3 * (b - c) + d - a))))); }
    if (p > CEILING) { const g = CEILING / p; for (let k = Math.max(0, i - ahead); k <= i; k++) if (need[k] > g) need[k] = g; }
  }
  let g = 1, squeezed = 0;
  for (let i = 0; i < length; i++) { g = need[i] < g ? g + (need[i] - g) * 0.045 : g + (need[i] - g) / (0.09 * RATE); g = Math.min(g, need[i] * 1.03); squeezed = Math.min(squeezed, 20 * Math.log10(g)); for (const x of low) x[i] = Math.max(-CEILING, Math.min(CEILING, x[i] * g)); }
  low.forEach((x, e) => { ears[e] = x; const s = biquad('high', 12, 0.7); for (let i = 0; i < length; i++) x[i] = s(x[i]) * Math.min(1, i / 2400, (length - i) / (1.5 * RATE)); });
  const now = integrated(ears);
  console.log(`pass ${pass}: ${now.toFixed(2)} LUFS, the limiter at most ${squeezed.toFixed(1)} dB`);
  if (pass < 2) start *= db(TARGET - now);
  else {
    write(ears);
  }
}
