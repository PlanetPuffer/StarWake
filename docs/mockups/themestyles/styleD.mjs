// STYLE D, "THE CHASE": seven quick beats a bar (two, two, three). Short hard bows, big drums, a driven low string and a growling bass, the tune shouted by trombones and horns. 38 bars.
import { growl, riff, shaker } from './plucked.mjs';
import { CHASE, CHASE_HOME } from './tunes.mjs';

const BEAT = 0.169, BAR = 7, time = (b) => 0.05 + b * BEAT;
export const LENGTH = 47.2, TARGET = -16, TILT = 1;

// a bar each: the low note and the chord; N is the riff's own ground
const N = [28, [4, 7, 11]], A = [33, [9, 0, 4]], D = [26, [2, 6, 9]], G = [31, [7, 11, 2]], C = [24, [0, 4, 7]], F = [30, [6, 9, 2]];
const TUNE = [N, A, D, G, N, C, F, N], HOME = [N, A, D, G, C, D, G, N], BARS = [N, N, N, N, ...TUNE, N, N, C, D, ...TUNE, N, N, C, N, ...HOME, N, N];
const SUNG = [[4, CHASE], [16, CHASE], [28, CHASE_HOME]], STOP = 27, TAG = 36;
const singing = (bar) => SUNG.some(([a]) => bar >= a && bar < a + 8);
// each statement is bigger than the last; before the third it all drops away but the pulse, and the horns call softly
const big = (bar) => (bar < 2 ? 0.5 : bar < 4 ? 0.64 : bar < 12 ? 0.62 : bar < 16 ? 0.74 : bar < 24 ? 0.78 : bar < 26 ? 0.34 : bar < 27 ? 0.5 : 1), CALM = [24, 26];
const up = (root, low) => { let m = root; while (m < low) m += 12; return m; };
const bars = (from, to, write) => BARS.flatMap(([root, tones], bar) => (bar < from || bar >= to || bar === STOP || bar >= TAG ? [] : write(bar, root, tones)));
const end = (write) => [[STOP, 0], [STOP, 2], [STOP, 4], [TAG, 0], [TAG, 2], [TAG, 4], [TAG + 1, 0]].map(([bar, b]) => write(time(bar * BAR + b), bar > TAG ? 1.3 : 0.16, bar === STOP && b === 4 ? 3 : 0, bar));
const near = (tones, midi) => { for (let d = 0; d < 7; d++) for (const m of [midi - d, midi + d]) if (tones.includes(((m % 12) + 12) % 12)) return m; return midi; };

// the riff, in half beats: the hand comes off on two, two and three, and runs up into the next bar
const RIFF = [[0, 0, 1], [2, 0], [3, 0], [4, 3, 1], [6, 0], [7, 0], [8, 5, 1], [10, 0], [11, 0], [12, 2]], UNDER = [[0, 0, 1], [2, 0], [3, 0], [4, 0, 1], [6, 0], [7, 0], [8, 0, 1], [10, 0], [11, 0], [12, 0], [13, 0]];
const strings = [...bars(0, 36, (bar, root) => (singing(bar) ? UNDER : RIFF).map(([s, rise, power], k, all) => ({ at: time(bar * BAR + s / 2), to: time(bar * BAR + ((all[k + 1]?.[0] ?? 14) - (power ? 0.25 : 0.1)) / 2), midi: up(root, 28) + (bar % 4 === 3 && s === 12 && !singing(bar) ? 1 : rise), v: (power ? 1 : 0.72) * big(bar) * (singing(bar) ? 0.9 : 1), short: power ? 0.25 : 0.85, power }))).filter(({ at }) => at < time(CALM[0] * BAR) - 0.02 || at > time(CALM[1] * BAR) - 0.02),
  ...end((at, long, rise) => ({ at, to: at + (long > 1 ? 1.5 : 0.2), midi: 28 + rise, v: 1, short: long > 1 ? 0 : 0.3, power: 1 }))];
const gut = [...bars(2, 36, (bar, root) => [[0, 1.4], [2, 0.8], [3.5, 0.45], [4, 1.3], [5.5, 0.4], [6, 0.8]].map(([b, long], k) => ({ at: time(bar * BAR + b), to: time(bar * BAR + b + long), midi: up(root, 26) + (k === 5 && up(root, 26) < 33 ? 12 : 0), v: big(bar) * [1, 0.85, 0.6, 1, 0.6, 0.8][k] }))),
  ...end((at, long, rise) => ({ at, to: at + (long > 1 ? 1.5 : 0.25), midi: 28 + rise, v: 1 }))];

// short bows: one a beat below, pairs and runs above
const bowed = (from, to, home, pattern, v) => bars(from, to, (bar, root, tones) => pattern(bar).map(([b, step, hard]) => ({ at: time(bar * BAR + b), to: time(bar * BAR + b + 0.55), midi: near(tones, home + step), v: v * big(bar) * hard, w: 0.5 })));
const LOW = [[0, 0, 1], [1, 0, 0.6], [2, 7, 0.95], [3, 0, 0.6], [4, 10, 1], [5, 5, 0.65], [6, 2, 0.7]], HIGH = [[0, 0, 1], [0.5, 0, 0.5], [1, 0, 0.6], [2, 4, 0.95], [2.5, 4, 0.5], [3, 0, 0.6], [4, 8, 1], [5, 4, 0.7], [5.5, 4, 0.5], [6, 0, 0.75]];
const hitShort = (midi) => end((at, long, rise) => ({ at, to: at + 0.3, midi: midi + rise, v: 1, w: 0.5 }));
// the tune and the brass behind it
const shout = (down, v, harmony) => SUNG.flatMap(([bar, tune], n) => (v[n] ? [tune.map(([b, midi, long], k) => ({ at: time(bar * BAR + b), to: time(bar * BAR + b + long) - (long >= 7 ? 0.14 : long > 3 ? 0.03 : 0.055), midi: harmony ? near(BARS[bar + Math.floor(b / 7)][1], midi - down - 3) : midi - down, v: v[n] * (k % 3 === 0 ? 1 : 0.94), w: v[n] * (long >= 7 ? 1.12 : 0.95) }))] : []));
const call = [CHASE.slice(0, 4).map(([b, midi, long]) => ({ at: time(CALM[0] * BAR + b), to: time(CALM[0] * BAR + b + long) - 0.03, midi, v: 0.39, w: long >= 7 ? 0.3 : 0.39 }))];
const blow = (from, to, low, v) => bars(from, to, (bar, root) => [{ at: time(bar * BAR), to: time(bar * BAR + 3.6), midi: up(root, low), v, w: v * 0.85 }, { at: time(bar * BAR + 4), to: time(bar * BAR + 6.6), midi: up(root, low), v: v * 0.95, w: v * 0.9 }]);
const stabs = (low) => [...bars(12, 16, (bar, root, tones) => [0, 5.5].map((b) => ({ at: time(bar * BAR + b), to: time(bar * BAR + b + (b ? 1.2 : 0.6)), midi: near(tones, low), v: 0.85, w: 0.8 }))), ...end((at, long, rise) => ({ at, to: at + (long > 1 ? 1.5 : 0.2), midi: near(N[1], low) + rise, v: 1, w: 1 }))];

const hits = [];
const beat = (bar, kind, text, v = 1) => [...text.replace(/ /g, '')].forEach((c, n) => { if (c !== '.') hits.push({ at: time(bar * BAR + n / 2), kind, v: v * { X: 1, x: 0.72, o: 0.42 }[c] }); });
for (let bar = 0; bar < TAG; bar++) {
  const v = big(bar), fill = bar % 4 === 3;
  if (bar === STOP) continue;
  if (bar >= 24 && bar < 26) { beat(bar, 'great', 'x... .... .... ..', 0.55); beat(bar, 'rim', 'x... x... x... ..', 0.35); continue; }
  if (bar === 26) { beat(bar, 'great', 'X... X... X.X. X.', 0.7); beat(bar, 'war', 'o.oo o.ox x.xx XX', 0.9); continue; }
  beat(bar, 'rim', bar < 2 ? 'x.o. x.o. x.oo x.' : 'x.oo x.oo x.oo xo', 0.75 * v);
  if (bar < 1) continue;
  beat(bar, 'great', bar < 2 ? 'X... .... .... ..' : bar % 2 ? 'X... X... X..X ..' : 'X... X... X... ..', v);
  if (bar >= 2) beat(bar, 'war', fill ? '..x. ..x. ..xx XX' : '..x. ..xo ..x. x.', v);
}
for (const e of end((at, long) => ({ at, long }))) for (const kind of ['great', 'war']) hits.push({ at: e.at, kind, v: 1 });
hits.sort((a, b) => a.at - b.at);
const metal = [[2, 0.6], [4, 0.75], [12, 1], [16, 1], [28, 1.3], [32, 1.1], [34, 1], [37, 1.3]].map(([bar, v]) => ({ at: time(bar * BAR), kind: 'gong', v })).concat([[4, 1.1, 0.5], [16, 1.4, 0.7], [28, 2.3, 1.2]].map(([bar, long, v]) => ({ at: time(bar * BAR) - long, kind: 'swell', long, v }))).sort((a, b) => a.at - b.at);

const shakes = bars(4, 36, (bar) => [...'X.o.X.o.X.ooX.'].flatMap((c, n) => (c === '.' || (bar >= CALM[0] && bar < 28) ? [] : [{ at: time(bar * BAR + n / 2), v: big(bar) * (c === 'X' ? 1 : 0.5) }])));
const code = (fn) => ({ code: fn });
export const PARTS = {
  trombones: { player: 'trombones', tune: true, dry: 0.95, loud: -2, far: -11, low: 90, play: shout(12, [0.68, 0.82, 1]) },
  horns: { player: 'horns', tune: true, dry: 0.9, loud: -2, far: -9, low: 130, play: [...shout(0, [0.67, 0.81, 1]), ...call] },
  highTune: { player: 'violins', tune: true, dry: 0.95, loud: -8, far: -9, low: 300, play: { held: shout(-12, [0, 0, 0.95]) } },
  tubas: { player: 'tubas', dry: 0.9, loud: -11, far: -13, low: 45, play: [blow(4, 12, 33, 0.6), blow(16, 24, 33, 0.78), blow(28, 36, 33, 0.95)] },
  chords: { player: 'trombones', dry: 0.9, loud: -10, far: -11, low: 90, play: [stabs(52), stabs(47), stabs(59), ...shout(12, [0, 0.7, 0.8], true)] },
  riff: { player: code(riff), loud: -7, far: -22, low: 75, play: strings },
  gut: { player: code(growl), loud: -9, far: -30, low: 34, play: gut },
  cellos: { player: 'cellos', dry: 1, loud: -8, far: -14, low: 90, play: { short: [bowed(2, 36, 43, () => LOW, 1), hitShort(40)] } },
  violins: { player: 'violins', dry: 1, loud: -9, far: -12, low: 220, play: { short: [bowed(0, 36, 67, (bar) => (bar < 8 || (bar >= 24 && bar < 26) ? LOW : HIGH), 1), bowed(12, 16, 79, () => LOW, 1), bowed(26, 36, 79, () => HIGH, 0.9), hitShort(64), hitShort(76)] } },
  shaker: { player: code(shaker), loud: -17, far: -22, low: 2500, play: shakes },
  drums: { player: 'drums', dry: 1, loud: -5, far: -13, low: 32, play: hits },
  metal: { player: 'metal', dry: 0.6, loud: -14, far: -9, low: 200, play: metal },
};
