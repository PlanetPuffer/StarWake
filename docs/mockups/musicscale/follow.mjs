// The music following a fight, as the game would do it: the groups of loops.mjs go round on one clock and only their loudness
// changes, with a fill played once on the way up. Says how loud each level is and whether a seam or a beat jumps.
//   node docs/mockups/musicscale/follow.mjs <folder of <group>.wav from mix.mjs --only> <out.wav>
import { readFileSync } from 'node:fs';
import { RATE, biquad, clamp, db } from './dsp.mjs';
import { LU, finish, loudness, write } from './last.mjs';
import { BEATS, BPM, FILLS, GROUPS, parts, time } from './loops.mjs';

const [from, to] = process.argv.slice(2), BEAT = 60 / BPM * RATE, ROUND = Math.round(BEATS * BEAT), SEAM = Math.round(0.06 * RATE);
/** Each level: the beat it is whole at, and who plays, in dB. */
export const LEVELS = [
  ['quiet', 0, { bed: 7, slow: 6 }],
  ['tension', 16, { bed: 5, run: 0, strings: 0 }],
  ['fight', 32, { bed: 0, run: 0, strings: 0, low: 0, brass: 0, drums: -1 }],
  ['all out', 48, { bed: 0, run: 0, strings: -1, low: 0, brass: -2, drums: 0, full: 0, tune: 0 }],
  ['fight again', 80, { bed: 0, run: 0, strings: 0, low: 0, brass: 0, drums: -1 }],
  ['hull nearly gone', 96, { bed: 10, slow: 8, hull: 5 }],
  ['end', 112, {}],
];
const OPENS = 16, DOWN = 8, length = Math.ceil(116.5 * BEAT); // the loop's beat the film opens on; beats a fade down takes
const PLAYED = [['soft', 16], ['hard', 32], ['big', 48], ['blow', 48]]; // a fill, and the beat it leads to

const wav = (name) => { const raw = readFileSync(`${from}/${name}.wav`), all = new Float32Array(raw.buffer.slice(raw.byteOffset + 44, raw.byteOffset + raw.length)); return [0, 1].map((e) => all.filter((_, i) => i % 2 === e)); };
/** The second time round, its last moment crossed into what came before its first: the end runs on into the start. */
function loop(ears) {
  const a = Math.round(time(BEATS) * RATE);
  return ears.map((x) => { const y = x.slice(a, a + ROUND); for (let i = 0; i < SEAM; i++) { const u = (i + 1) / SEAM; y[ROUND - SEAM + i] = y[ROUND - SEAM + i] * Math.cos(Math.PI / 2 * u) + x[a - SEAM + i] * Math.sin(Math.PI / 2 * u); } return y; });
}
/** A group's loudness over the film, 0 to 1: in on the bar with a murmur the bar before, out slowly; a tune at its phrase's end. */
function gains(group) {
  const g = new Float32Array(length), at = LEVELS.map(([, , who]) => (group in who ? db(who[group]) : 0));
  for (let i = 0; i < length; i++) {
    const b = i / BEAT, n = LEVELS.findLastIndex(([, start]) => b >= start), now = at[n], was = n ? at[n - 1] : now, next = at[n + 1] ?? now, start = LEVELS[n][1], left = (LEVELS[n + 1]?.[1] ?? 999) - b;
    const long = group === 'tune' ? 2 : n === LEVELS.length - 1 ? 4.2 : DOWN, u = clamp((b - start) / (now < was ? long : 0.01), 0, 1);
    g[i] = now < was ? now + (was - now) * Math.cos(Math.PI / 2 * u) ** 1.5 : now;
    if (next > now && left < 4) { const murmur = ['run', 'strings', 'hull', 'slow'].includes(group) ? 0.35 * (1 - left / 4) : 0; g[i] = now + (next - now) * Math.max(murmur, clamp(1 - left / 0.14, 0, 1)); }
    else if (now > was && ['hull', 'slow'].includes(group)) g[i] = was + (now - was) * (0.35 + 0.65 * clamp((b - start) / 4, 0, 1));
  }
  return g;
}
const bus = [new Float32Array(length), new Float32Array(length)], curves = {}, seams = {};
for (const group of Object.keys(GROUPS).filter((g) => g !== 'fill')) curves[group] = gains(group);
const duck = new Float32Array(ROUND).fill(1); // the low parts make way for each great blow
for (const { at, v, kind } of parts()['drums.drums']) if (kind === 'great' && v > 0.6) for (let i = 0; i < 0.5 * RATE; i++) { const n = (Math.round((at - time(0)) * RATE) + i - 240 + ROUND) % ROUND; duck[n] = Math.min(duck[n], 1 - 0.6 * Math.exp(-i / (0.11 * RATE)) * Math.min(1, i / 240)); }
for (const [group, g] of Object.entries(curves)) {
  const ears = loop(wav(group)), gives = { low: 1, run: 1, full: 0.3, bed: 0.5 }[group] ?? 0;
  seams[group] = Math.max(...ears.map((x) => { const bend = (i) => Math.abs(x[(i + 1) % ROUND] - 2 * x[i % ROUND] + x[(i - 1 + ROUND) % ROUND]); let near = 0, far = 0; for (let i = -48; i < 48; i++) near = Math.max(near, bend(i + ROUND)); for (let i = 1; i < ROUND; i += 1) far = Math.max(far, bend(i)); return near / far; }));
  ears.forEach((x, e) => {
    const dark = biquad('low', 420, 0.6);
    for (let i = 0; i < length; i++) {
      const n = (i + Math.round(OPENS * BEAT)) % ROUND, shut = ['bed', 'slow'].includes(group) ? clamp((i / BEAT - 96) / DOWN, 0, 1) : 0, y = x[n], low = dark(y);
      bus[e][i] += (y + (low - y) * shut * 0.8) * g[i] * (1 - gives * curves.drums[i] * (1 - duck[n]));
    }
  });
}
const fills = wav('fill');
for (const [name, lands] of PLAYED) {
  const [a, b] = FILLS[name], start = Math.round(time(a) * RATE - 0.05 * RATE), total = Math.round((b - a + 9) * BEAT), put = Math.round((lands - b + a) * BEAT - 0.05 * RATE);
  for (const e of [0, 1]) for (let i = 0; i < total; i++) bus[e][put + i] += (fills[e][start + i] ?? 0) * Math.min(1, i / 480, (total - i) / RATE);
}
const ears = finish(bus, -16);
write(to, ears);

const steps = loudness(...ears), mean = (a, b) => { const p = steps.slice(Math.round(a * BEAT / 4800), Math.round(b * BEAT / 4800) - 3); return LU(p.reduce((s, x) => s + x, 0) / p.length); };
LEVELS.slice(0, -1).forEach(([name, b], n) => console.log(name.padEnd(17), `${(b * BEAT / RATE).toFixed(1)} s`, mean(b + (n > 3 ? DOWN : 0), LEVELS[n + 1][1]).toFixed(1), 'LUFS'));
const beat = Array.from({ length: 112 }, (_, b) => { let s = 0; for (const x of ears) for (let i = Math.round(b * BEAT); i < (b + 1) * BEAT; i++) s += x[i] ** 2; return 10 * Math.log10(s / BEAT + 1e-9); });
console.log('beats more than 3 dB from the one before:', beat.flatMap((x, b) => (b && Math.abs(x - beat[b - 1]) > 3 ? [`${b}: ${(x - beat[b - 1]).toFixed(1)}`] : [])).join(', ') || 'none');
console.log('sharpest bend at a seam against the sharpest inside:', Object.entries(seams).map(([g, x]) => `${g} ${x.toFixed(2)}`).join(', '));
