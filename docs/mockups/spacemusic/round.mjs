// A calm piece whole: what rings past the round's end is laid over its start, so that it meets itself; then a round and a third.
//   node round.mjs <space2 or space3> <folder with bed, tick, tune and swell.wav>   writes <folder>/<piece>.wav, and says how loud and how even it is
import { readFileSync } from 'node:fs';
import { RATE } from '../musicscale/dsp.mjs';
import { LU, finish, loudness, write } from '../musicscale/last.mjs';

const [piece, folder] = process.argv.slice(2), { BARS, GROUPS, time } = await import(`./${piece}.mjs`), round = Math.round(time(BARS) * RATE), film = Math.round(time(34) * RATE), fades = [time(31), time(33.8)];
const layers = Object.keys(GROUPS).map((name) => {
  const raw = readFileSync(`${folder}/${name}.wav`), all = new Float32Array(raw.buffer.slice(raw.byteOffset + 44, raw.byteOffset + raw.length)), ears = [new Float32Array(round), new Float32Array(round)];
  for (let i = 0; i < all.length; i++) ears[i % 2][Math.floor(i / 2) % round] += all[i];
  const near = (from, to) => { let most = 0; for (const x of ears) for (let i = from; i < to; i++) { const at = (k) => x[(k + round) % round]; most = Math.max(most, Math.abs(at(i) - 2 * at(i - 1) + at(i - 2))); } return most; };
  console.log(name.padEnd(6), 'every 5 s, LU:', loudness(...ears).filter((_, i) => i % 50 === 20).map((p) => LU(p).toFixed(0)).join(' '), ' sharpest corner at the seam over its half second', (near(-4, 6) / near(-12000, 12000)).toFixed(2));
  return ears;
});
const laid = [0, 1].map((e) => new Float32Array(film).map((_, i) => {
  const t = i / RATE, out = Math.min(1, Math.max(0, (t - fades[0]) / (fades[1] - fades[0])));
  return layers.reduce((s, l) => s + l[e][i % round], 0) * Math.sin(Math.PI / 2 * Math.min(1, t / 2.5)) * Math.cos(Math.PI / 2 * out) ** 2;
}));
const whole = finish(laid, -18.5), steps = loudness(...whole).map(LU);
write(`${folder}/${piece}.wav`, whole);
console.log('whole, every 3 s:', steps.filter((_, i) => i % 30 === 15).map((x) => x.toFixed(0)).join(' '));
console.log('across the seam, each half second:', steps.slice(570, 631).filter((_, i) => i % 5 === 0).map((x) => x.toFixed(1)).join(' '));
