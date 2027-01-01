// The flight whole: calm space, and the battle's loops (../musicscale/loops.mjs) coming in under it on the same clock.
// Says how loud each part is and which beats jump.
//   node flight.mjs <calm.wav> <folder of the loops' <group>.wav> <out.wav>
import { readFileSync } from 'node:fs';
import { RATE, clamp, db } from '../musicscale/dsp.mjs';
import { LU, finish, loudness, write } from '../musicscale/last.mjs';
import { BEATS, FILLS, parts, time as inLoop } from '../musicscale/loops.mjs';
import { AT, BPM, LENGTH } from './space.mjs';

const [calm, loops, to] = process.argv.slice(2), BEAT = 60 / BPM * RATE, ROUND = Math.round(BEATS * BEAT), SEAM = Math.round(0.06 * RATE), length = LENGTH * RATE, { enemies: E, battle: B, blow: X } = AT;
const wav = (file) => { const raw = readFileSync(file), all = new Float32Array(raw.buffer.slice(raw.byteOffset + 44, raw.byteOffset + raw.length)); return [0, 1].map((e) => all.filter((_, i) => i % 2 === e)); };
/** The second time round, its end crossed into what came before its start, so that it runs on without a seam. */
const loop = (ears) => { const a = Math.round(inLoop(BEATS) * RATE); return ears.map((x) => { const y = x.slice(a, a + ROUND); for (let i = 0; i < SEAM; i++) { const u = Math.PI / 2 * (i + 1) / SEAM; y[ROUND - SEAM + i] = y[ROUND - SEAM + i] * Math.cos(u) + x[a - SEAM + i] * Math.sin(u); } return y; }); };

// Each loop's loudness, dB at a beat. The bed and the slow beat creep in under the tick; the rest arrives on the bar.
const OFF = -60, LINES = {
  bed: [[E - 2, OFF], [E + 1, -12], [B - 4, 2], [B, 5], [B + 8, 5], [B + 9, 0]], slow: [[E, OFF], [E + 2, -14], [B, 3], [B + 1, OFF]],
  run: [[B - 4, OFF], [B - 3.5, -24], [B - 0.1, -9], [B, 0]], strings: [[B - 4, OFF], [B - 3.5, -24], [B - 0.1, -9], [B, 0]],
  low: [[B + 7.9, OFF], [B + 8, 0]], brass: [[B + 7.9, OFF], [B + 8, 0]], drums: [[B + 7.9, OFF], [B + 8, -1]],
};
const level = (line, b) => { const i = line.findIndex(([x]) => x > b); if (!i) return 0; const [x1, y1] = line[i < 0 ? line.length - 1 : i], [x0, y0] = i < 0 ? [b - 1, y1] : line[i - 1], d = y0 + (y1 - y0) * clamp((b - x0) / (x1 - x0), 0, 1); return d <= OFF ? 0 : db(d); };
const bus = wav(calm), duck = new Float32Array(ROUND).fill(1); // the low parts make way for each great blow
for (const { at, v, kind } of parts()['drums.drums']) if (kind === 'great' && v > 0.6) for (let i = 0; i < 0.5 * RATE; i++) { const n = (Math.round((at - inLoop(0)) * RATE) + i - 240 + ROUND) % ROUND; duck[n] = Math.min(duck[n], 1 - 0.6 * Math.exp(-i / (0.11 * RATE)) * Math.min(1, i / 240)); }
for (const [group, line] of Object.entries(LINES)) {
  const ears = loop(wav(`${loops}/${group}.wav`)), gives = { low: 1, run: 1, bed: 0.5 }[group] ?? 0;
  for (let i = Math.round(line[0][0] * BEAT); i < length; i++) {
    const b = i / BEAT, n = ((i - Math.round(B * BEAT)) % ROUND + ROUND) % ROUND, g = level(line, b) * Math.exp(-Math.max(0, b - X) / 0.35) * (1 - gives * (b >= B + 8 ? 1 - duck[n] : 0));
    bus[0][i] += ears[0][n] * g; bus[1][i] += ears[1][n] * g;
  }
}
const fills = wav(`${loops}/fill.wav`);
for (const [name, lands] of [['soft', B], ['hard', B + 8], ['big', X], ['blow', X]]) {
  const [a, b] = FILLS[name], start = Math.round(inLoop(a) * RATE - 0.05 * RATE), total = Math.round((b - a + 9) * BEAT), put = Math.round((lands - b + a) * BEAT - 0.05 * RATE), g = name === 'soft' ? 0.5 : 1;
  for (const e of [0, 1]) for (let i = 0; i < total && put + i < length; i++) bus[e][put + i] += (fills[e][start + i] ?? 0) * g * Math.min(1, i / 480, (total - i) / RATE);
}
const ears = finish(bus, -17);
write(to, ears);

const steps = loudness(...ears), names = ['quiet', 'planet', 'past', 'enemies', 'battle', 'blow'], at = (b) => Math.round(b * BEAT / 4800);
const gated = (a, b) => { const p = steps.slice(at(a), at(b) - 3), mean = (q) => LU(q.reduce((s, x) => s + x, 0) / q.length), floor = mean(p) - 10; return [mean(p.filter((x) => LU(x) > floor)), LU(Math.min(...p)), LU(Math.max(...p))]; };
names.forEach((n, i) => console.log(n.padEnd(8), `${(AT[n] * BEAT / RATE).toFixed(1)} s`, ...gated(AT[n] + (i ? 0 : 3), AT[names[i + 1]] ?? 174).map((x, k) => `${['LUFS', 'least', 'most'][k]} ${x.toFixed(1)}`)));
const beat = Array.from({ length: 174 }, (_, b) => LU(steps.slice(at(b), at(b) + 6).reduce((s, x) => s + x, 0) / 6));
console.log('each beat', beat.map((x) => x.toFixed(0)).join(' '));
console.log('beats more than 3 dB from the one before:', beat.flatMap((x, b) => (b && Math.abs(x - beat[b - 1]) > 3 ? [`${b}: ${(x - beat[b - 1]).toFixed(1)}`] : [])).join(', ') || 'none');
