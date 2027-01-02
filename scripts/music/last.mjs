// Loudness as it is measured, and the WAV.
import { writeFileSync } from 'node:fs';
import { RATE, biquad } from './dsp.mjs';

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


/** The last stage's first half, at `start` times the loudness: lows and highs trimmed. Layers that went through it still add up to their sum. */
export const trimmed = (ears, start) => ears.map((b) => { const a = biquad('high', 27, 0.7), c = biquad('shelfHigh', 3200, 0.5, 4), m = biquad('peak', 290, 0.7, -2); return b.map((x) => m(c(a(x))) * start); });
/** The last stage as the samples had it: trimmed, glue, a little tape. */
export function glued(ears, start) {
  const low = trimmed(ears, start), key = low.map(() => biquad('high', 110, 0.6));
  let env = 0;
  for (let i = 0; i < low[0].length; i++) {
    const p = Math.max(Math.abs(key[0](low[0][i])), Math.abs(key[1](low[1][i])));
    env += (p - env) * (p > env ? 1 / (0.02 * RATE) : 1 / (0.28 * RATE));
    const g = env > 0.16 ? (env / 0.16) ** -0.42 : 1;
    for (const e of low) e[i] = (Math.tanh(0.75 * e[i] * g + 0.03) - Math.tanh(0.03)) / 0.75;
  }
  return low;
}
