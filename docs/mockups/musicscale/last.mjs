// Loudness, the last stage (glue, tape, limiter) and the WAV: what comes after the groups are summed.
import { writeFileSync } from 'node:fs';
import { RATE, biquad, db } from './dsp.mjs';

const CEILING = db(-1.3);
/** Mean square as loudness is measured, every 0.1 s over 0.4 s. */
export function loudness(...ears) {
  const length = ears[0].length;
  const sums = new Float64Array(Math.floor(length / 4800));
  for (const ear of ears) { const a = biquad('shelfHigh', 1680, 0.71, 4), b = biquad('high', 38, 0.5); for (let i = 0; i < length; i++) { const y = b(a(ear[i])); sums[Math.floor(i / 4800)] += y * y / 4800; } }
  return Array.from(sums, (_, i) => (sums[i] + (sums[i + 1] ?? 0) + (sums[i + 2] ?? 0) + (sums[i + 3] ?? 0)) / 4);
}
/** Two ears as a WAV of floats. */
export function write(to, ears) {
  const length = ears[0].length;
  const pcm = new Float32Array(length * 2);
  for (let i = 0; i < length; i++) { pcm[2 * i] = ears[0][i]; pcm[2 * i + 1] = ears[1][i]; }
  const head = Buffer.alloc(44);
  head.write('RIFF', 0); head.writeUInt32LE(36 + pcm.byteLength, 4); head.write('WAVEfmt ', 8); head.writeUInt32LE(16, 16); head.writeUInt16LE(3, 20); head.writeUInt16LE(2, 22);
  head.writeUInt32LE(RATE, 24); head.writeUInt32LE(RATE * 8, 28); head.writeUInt16LE(8, 32); head.writeUInt16LE(32, 34); head.write('data', 36); head.writeUInt32LE(pcm.byteLength, 40);
  writeFileSync(to, Buffer.concat([head, Buffer.from(pcm.buffer)]));
}
export const LU = (p) => -0.691 + 10 * Math.log10(p + 1e-12);
export function integrated(ears) {
  const all = loudness(...ears).filter((p) => LU(p) > -70), mean = (a) => a.reduce((s, p) => s + p, 0) / a.length, gate = LU(mean(all)) - 10;
  return LU(mean(all.filter((p) => LU(p) > gate)));
}


/** Glue: two to one over the loudest, slow to let go. Tape: what is loud is rounded, its top a little softened. `target`: LUFS over the whole. */
export function finish(bus, target) {
  const length = bus[0].length, clean = bus.map((b) => b.slice());
  let start = db(target - integrated(bus)) * 1.1;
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
    if (pass === 2) return ears;
    start *= db(target - now);
  }
}
