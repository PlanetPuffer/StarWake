// STYLE C, "ALONE": a felt piano close by, the cellos a long way behind it, one high violin note later. No drums. 20 slow bars of three.
import { felt } from './plucked.mjs';
import { ALONE, ALONE_HOME } from './tunes.mjs';

const BEAT = 60 / 77, PACE = [[0, 1.04], [6, 1], [26, 1], [29, 1.1], [31, 1], [42, 0.97], [45, 1.0], [48, 1.06], [53, 1.16], [56, 1.1], [60, 1.25]]; // how slow each beat is: it breathes at the ends of phrases
const slow = (b) => { const i = Math.max(0, PACE.findLastIndex(([at]) => at <= b)), [a, x] = PACE[i], [c, y] = PACE[i + 1] ?? [a + 1, x]; return x + (y - x) * Math.min(1, (b - a) / (c - a)); };
const CLOCK = [0];
for (let n = 1; n <= 70 * 16; n++) CLOCK.push(CLOCK[n - 1] + slow((n - 0.5) / 16) * BEAT / 16);
const time = (b) => CLOCK[Math.round(b * 16)];
export const LENGTH = Math.ceil((time(60) + 2.2) * 10) / 10, TARGET = -18, TILT = -3;

const BARS = [ // the left hand, `[beat, midi]`: low, then the middle, and room
  [[0, 39], [1, 46], [2, 55]], [[0, 39], [1, 46]],
  [[0, 39], [1, 46], [2, 55]], [[0, 38], [1, 46], [2, 55]], [[0, 36], [1, 43], [2, 51]], [[0, 32], [1, 48], [2, 51]], [[0, 43], [1, 51]], [[0, 44], [1, 51]], [[0, 34], [1, 46], [2, 53]], [[0, 36], [1, 43], [2, 51]],
  [[0, 32], [1, 44], [2, 51]], [[0, 38], [1, 46], [2, 55]], [[0, 36], [1, 43], [1.5, 48], [2, 51]], [[0, 32], [1, 44], [1.5, 48], [2, 51]],
  [[0, 32], [0.5, 44], [1, 51], [1.5, 56], [2, 60]], [[0, 34], [0.5, 46], [1, 53], [2, 51], [2.5, 48]], [[0, 34], [1, 46], [2, 53]], [[0, 39], [1, 46], [2, 55]],
  [[0, 39], [1, 46], [2, 55]], [[0, 38]],
];
const grows = (b) => (b < 30 ? 0.3 : b < 42 ? 0.3 + 0.25 * (b - 30) / 12 : b < 48 ? 0.62 : b < 52 ? 0.5 : 0.28);
const left = BARS.flatMap((bar, n) => bar.map(([b, midi], k) => ({ at: time(n * 3 + b) + 0.006 * k, to: time(n * 3 + 3) - 0.02, midi, v: grows(n * 3) * (k ? 0.72 : 1) })));
const right = (tune, from, v, up = 0) => tune.map(([b, midi, long]) => ({ at: time(from + b) + 0.012, to: Math.max(time(from + b + long) + 0.1, time(Math.ceil((from + b + 0.5) / 3) * 3) - 0.02), midi: midi + up, v: v(from + b) * (b % 3 === 0 ? 1 : 0.88) }));
const sung = (b) => (b < 30 ? 0.52 : b < 42 ? 0.55 + 0.2 * (b - 30) / 12 : b < 48 ? 0.95 : b < 51 ? 0.74 : 0.56);
const last = [[0, 84, 2], [2, 75, 1], [3, 79, 3]]; // the call once more, far up, not answered: the start answers it
const held = (notes, v) => [notes.map(([b, midi, long]) => ({ at: time(b), to: time(b + long), midi, v: v(b), w: v(b + long) }))];
const swell = (b) => (b < 30 ? 0.3 + 0.1 * (b - 18) / 12 : b < 42 ? 0.4 + 0.35 * (b - 30) / 12 : b < 47 ? 0.85 : Math.max(0.2, 0.85 - 0.6 * (b - 47) / 9));

export const PARTS = {
  tune: { player: { code: felt }, tune: true, loud: -2, far: -17, play: [...right(ALONE, 6, sung), ...right(ALONE_HOME, 30, sung), ...right(ALONE_HOME.filter(([b]) => b >= 12 && b < 18), 30, () => 0.5, 12), ...right(ALONE_HOME.filter(([b]) => b >= 12 && b < 18), 30, () => 0.55, -12), ...right(last, 54, () => 0.36)] },
  left: { player: { code: felt }, loud: -9, far: -19, low: 45, play: left },
  cellos: { player: 'cellos', dry: 0.35, loud: -17, far: -3, low: 62, high: 2600, play: { held: [
    ...held([[18, 48, 3], [21, 51, 3], [24, 50, 3], [27, 48, 3]], swell),
    ...held([[30, 51, 3], [33, 50, 3], [36, 51, 2], [38, 55, 1], [39, 56, 2], [41, 58, 1], [42, 60, 3], [45, 62, 1], [46, 63, 2], [48, 58, 3], [51, 55, 5]], swell),
    ...held([[30, 44, 3], [33, 38, 3], [36, 36, 3], [39, 44, 3], [42, 44, 3], [45, 46, 1], [46, 48, 2], [48, 46, 3], [51, 39, 6]], swell)] } },
  high: { player: 'violins', dry: 0.35, loud: -23, far: -3, low: 300, high: 7000, play: { held: held([[36, 82, 6], [42, 82, 6], [48, 82, 9]], (b) => (b < 42 ? 0.25 + 0.35 * (b - 36) / 6 : b < 48 ? 0.6 : Math.max(0.15, 0.6 - 0.45 * (b - 48) / 8))) } },
};
