// Communion whole: the battle's loops coming apart, score.mjs's groups opened and shut by the picture, the theme, and the
// game's own sounds on top, the music making way for them where they are.
//   node whole.mjs <groups' folder> <loops' folder> <theme.wav> <the game's sounds.wav> <out.wav> [<music alone.wav>]
import { readFileSync } from 'node:fs';
import { RATE, biquad, clamp, db, fft } from '../musicscale/dsp.mjs';
import { LU, finish, loudness, write } from '../musicscale/last.mjs';
import { BPM, time as inLoop } from '../musicscale/loops.mjs';
import { time as inTheme } from '../musicscale/theme.mjs';
import { AT, LENGTH, OPEN, swell } from './score.mjs';

const [groups, loops, theme, game, to, alone] = process.argv.slice(2), length = LENGTH * RATE, { opens: O, hits: [ONE, TWO, THREE], beams } = AT;
const wav = (file) => { const raw = readFileSync(file), all = new Float32Array(raw.buffer.slice(raw.byteOffset + 44, raw.byteOffset + raw.length)); return [0, 1].map((e) => all.filter((_, i) => i % 2 === e)); };
// How loud each is laid in, dB.
const LEVEL = { battle: -3, sour: -4, again: -3, more: -2.5, horn: -5, hornLight: -3, light: -2, theme: 4, game: 6 };
/** The Bloom's until the first hit, by the clock: what it plays grows by itself, this keeps the growth steady. */
const CALM = [[0, 0.7], [14, 0.3], [16, -1.5], [18, -2], [19.3, -4.5], [20.3, 1], [21.2, -0.5], [22, -0.5], [23, -3.5], [99, -3.8]];
/** The game's own sounds stand higher while the Bloom sings, for the names in them. */
const NAMES = swell([[0, 0], [12, 0], [14, 3], [THREE, 3], [THREE + 1, 0], [99, 0]]);
const bus = [new Float32Array(length), new Float32Array(length)];
/** `ears` read from `from` s at `start` s of the film, its loudness by the clock and its speed too (1 as it was played). */
const lay = (ears, start, from, loud, speed = () => 1) => { let p = from * RATE; for (let i = Math.round(start * RATE); i < length; i++) { const t = i / RATE, n = Math.floor(p), f = p - n, g = loud(t); if (g && n >= 0) for (const e of [0, 1]) bus[e][i] += ((ears[e][n] ?? 0) * (1 - f) + (ears[e][n + 1] ?? 0) * f) * g; p += speed(t); } };
const fade = (t, a, b) => Math.cos(Math.PI / 2 * clamp((t - a) / (b - a), 0, 1)) ** 2, comes = (t, a, b) => 1 - fade(t, a, b);

// The battle: a bar of it begins as the sky opens; there its drums stop, and the others go one by one, each slower and lower.
const BAR = 32, FALL = { drums: [0, 0.35, 0, 1], brass: [0.1, 0.9, 0.5, 0.97], low: [0.4, 1.8, 1.5, 0.94], strings: [1.2, 3.2, 2.6, 0.89], run: [1.9, 4.4, 3.4, 0.8], bed: [3, 6.2, 5, 0.85] };
for (const [group, [from, gone, over, speed]] of Object.entries(FALL)) lay(wav(`${loops}/${group}.wav`), 0, inLoop(BAR) - O, (t) => db(LEVEL.battle) * fade(t, O + from, O + gone), (t) => (over ? 1 + (speed - 1) * clamp((t - O) / over, 0, 1) ** 2 : 1));
lay(wav(`${loops}/fill.wav`), O - 0.05, inLoop(56) - 0.05, (t) => db(LEVEL.battle) * comes(t, O - 0.05, O - 0.04));

const open = (spans, soft = 0.3) => (t) => { const s = spans.find(([a, b]) => t >= a - 0.1 && t < b + 0.05); return s ? comes(t, s[0], s[0] + soft) * fade(t, s[1] - 0.005, s[1] + 0.035) : 0; };
const own = (name, loud) => lay(wav(`${groups}/${name}.wav`), 0, 0, loud);
own('sour', (t) => db(LEVEL.sour) * fade(t, 15, 17));
own('bloom', (t) => db(t < ONE + 1 ? swell(CALM)(t) : t < TWO + 1 ? LEVEL.again : LEVEL.more) * open(OPEN)(t));
own('horn', (t) => db(t < THREE ? LEVEL.horn : LEVEL.hornLight) * open([[ONE, TWO], [TWO + 0.1, THREE], [beams, 99]], 0.05)(t) * (t < THREE ? 1 : fade(t, 46, 47.5)));
own('light', (t) => db(LEVEL.light) * comes(t, beams - 0.12, beams - 0.02) * fade(t, 45, 47.5));
lay(wav(theme), AT.theme - 0.7, inTheme(40) - 0.7, (t) => db(LEVEL.theme) * comes(t, AT.theme - 0.7, AT.theme - 0.6));

// The game's sounds: while one rises out of its floor, the music gives way in each third of an octave that it sounds in, up to MOST.
const fx = wav(game).map((x) => Float32Array.from({ length }, (_, i) => (x[i] ?? 0) * db(LEVEL.game + NAMES(i / RATE)))), N = 4096, HOP = 1024, MOST = 26, OVER = 17;
const bands = Array.from({ length: 13 }, (_, k) => [200 * 2 ** (k / 3 - 1 / 6), 200 * 2 ** (k / 3 + 1 / 6)].map((f) => Math.round(f * N / RATE))), win = Float64Array.from({ length: N }, (_, i) => Math.sin(Math.PI * (i + 0.5) / N));
const frames = Math.floor(length / HOP) - 3, spectrum = (x, k) => { const re = new Float64Array(N), im = new Float64Array(N); for (let i = 0; i < N; i++) re[i] = (x[k * HOP + i] ?? 0) * win[i]; fft(re, im); return [re, im]; };
const power = ([re, im], [a, b]) => { let s = 0; for (let i = a; i < b; i++) s += re[i] ** 2 + im[i] ** 2; return s + 1e-9; };
const gains = bands.map(() => new Float64Array(frames)), middle = (x) => Float32Array.from(x[0], (v, i) => (v + x[1][i]) / 2), [m, g] = [middle(bus), middle(fx)];
const heard = bands.map(() => new Float64Array(frames)), under = bands.map(() => new Float64Array(frames));
for (let k = 0; k < frames; k++) { const a = spectrum(m, k), b = spectrum(g, k); bands.forEach((band, n) => { under[n][k] = power(a, band); heard[n][k] = power(b, band); }); }
const most = Array.from({ length: frames }, (_, k) => Math.max(...heard.map((h) => h[k]))), rises = most.map((loudest, k) => heard.some((h) => { // (its floor is the quietest fifth of the two seconds round it)
  const near = h.slice(Math.max(0, k - 50), k + 50).sort(); return h[k] > loudest / 12 && h[k] > near[Math.floor(near.length / 5)] * 2.5;
}));
bands.forEach((_, n) => { let now = 0; const want = Array.from({ length: frames }, (_, k) => {
  const t = (k * HOP + N / 2) / RATE; if (t < O || t > THREE) return 0;
  return rises[k] && heard[n][k] > most[k] / 12 ? -clamp(OVER - 10 * Math.log10(heard[n][k] / under[n][k]), 0, MOST) : 0;
}); for (let k = 0; k < frames; k++) { const w = Math.min(...want.slice(k, k + 6)); now += (w - now) * (w < now ? 0.45 : 0.06); gains[n][k] = db(now); } });
const made = bus.map((x) => { const out = new Float32Array(length); for (let k = 0; k < frames; k++) {
  const [re, im] = spectrum(x, k), g = (i) => { const p = clamp(3 * Math.log2(Math.max(1, i) * RATE / N / 200), -1, 13), a = Math.floor(p), at = (n) => (n < 0 || n > 12 ? 1 : gains[n][k]); return at(a) + (at(a + 1) - at(a)) * (p - a); };
  for (let i = 0; i <= N / 2; i++) { const y = g(i); re[i] *= y; im[i] *= y; if (i && i < N / 2) { re[N - i] *= y; im[N - i] *= y; } }
  fft(re, im, true); for (let i = 0; i < N; i++) if (k * HOP + i < length) out[k * HOP + i] += re[i] * win[i] / 2;
} for (let i = 0; i < length; i++) if (i < N || i > (frames - 1) * HOP) out[i] = x[i]; for (const at of [ONE, TWO, THREE, beams]) for (let i = Math.round((at - 0.09) * RATE); i < (at + 0.12) * RATE; i++) { const u = Math.min(1, (i / RATE - at + 0.09) / 0.03, (at + 0.12 - i / RATE) / 0.03); out[i] = out[i] * (1 - u) + x[i] * u; } return out; });
if (alone) write(alone, made);
const ears = finish(made.map((x, e) => x.map((v, i) => v + fx[e][i])), -17);
write(to, ears);
const steps = loudness(...ears), mean = (a, b) => { const p = steps.slice(Math.round(a * 10), Math.round(b * 10)); return LU(p.reduce((s, x) => s + x, 0) / p.length).toFixed(1); };
console.log('LUFS: battle', mean(0, 8), 'apart', mean(8, 13), 'calm', mean(13, 20), 'throats', mean(20, 27), 'hole', mean(27.2, 29.3), 'closed', mean(29.8, 32), 'hole', mean(32.2, 34), 'closed', mean(34.5, 37), 'silence', mean(37.3, 38.4), 'chord', mean(39, 43), 'after it', mean(43, 45.6), 'theme', mean(45.7, 56), 'most of 3 s', Math.max(...steps.map((_, i) => (i > 29 ? +mean(i / 10 - 3, i / 10) : -99))));
console.log('each half second', Array.from({ length: LENGTH * 2 }, (_, i) => Math.round(mean(i / 2, i / 2 + 0.5))).join(' '));
