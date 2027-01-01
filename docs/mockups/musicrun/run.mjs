// The music of one whole run, title to hangar again, as one score on one clock. One bar lasts 2.31 s everywhere between the title and the
// blow: four beats at 104 (battle, calm space, synths), three at 78 (hangar) or two bars of seven (the chase). All in D minor and F major.
//   node docs/mockups/musicrun/make.mjs <folder> --notes <notes>
import { clock } from '../musicscale/hand.mjs';
import { CANDIDATES, semis } from '../musicscale/candidates.mjs';
import * as battle from '../musicscale/loops.mjs';
import * as calm from '../spacemusic/space.mjs';
import { arp, bass, lead, pad, softDrums } from '../themestyles/synths.mjs';
import { felt, growl, riff, shaker } from '../themestyles/plucked.mjs';
import { ALONE, CHASE, CHASE_HOME, SYNTHS } from '../themestyles/tunes.mjs';

/** Where each place begins, in beats. */
export const AT = { title: 0, hangar: 20, launch: 47, space: 73, fight: 125, hurt: 161, hyper: 177, boss: 205, over: 257, again: 279, end: 294 };
const { hangar: H, launch: L, space: S, fight: F, hurt: U, hyper: Y, boss: B, over: X, again: G, end: Z } = AT, O = X + 4, SAME = 1 / 48;
export const time = clock([[0, 84], [14, 84], [20, 78], [L, 78], [L + SAME, 104], [X, 104], [X + SAME, 66], [G, 66], [G + 6, 78], [Z - 4, 76], [Z, 62], [Z + 20, 62]], 0.4);
export const LENGTH = time(Z) + 4.5;
/** How loud each place is, LUFS, before the last stage and without the hall, which adds 1 to 7. `hurt` goes with the fight. */
export const LOUD = { title: -29, hangar: -25, launch: -17.5, space: -27, fight: -16.5, hurt: -29, hyper: -18, boss: -15.5, blow: -16, over: -26.5, again: -25 };

const along = (line) => (b) => { const i = line.findIndex(([x]) => x > b); if (!i) return line[0][1]; if (i < 0) return line.at(-1)[1]; const [x0, y0] = line[i - 1], [x1, y1] = line[i]; return y0 + (y1 - y0) * (b - x0) / (x1 - x0); };
const note = (b, midi, long, v, w = v, more) => ({ at: time(b), to: time(b + long), midi, v, w, ...more });
const sung = (notes, from, up, line) => notes.map(([b, midi, long]) => note(from + b, midi + up, long, along(line)(from + b), along(line)(from + b + long)));
/** The events of another score between `a` and `b` seconds of its own, its `a` laid at `to` seconds; what is cut is cut in its course. */
function lift(x, a, b, to) {
  if (Array.isArray(x)) return x.map((y) => lift(y, a, b, to)).filter((y) => y && (!Array.isArray(y) || y.length));
  if (!('at' in x)) return Object.fromEntries(Object.entries(x).map(([k, y]) => [k, lift(y, a, b, to)]));
  if (x.at >= b - 0.02 || (x.to ? x.to < a + 0.05 : x.at < a - 0.02)) return null;
  if (!x.to) return { ...x, at: x.at - a + to };
  const at = Math.max(a, x.at), ends = Math.min(b, x.to), w = x.w ?? x.v, v = (t) => x.v + (w - x.v) * (t - x.at) / (x.to - x.at);
  return { ...x, at: at - a + to, to: ends - a + to, v: v(at), w: v(ends) };
}
export const PARTS = {}, code = (fn, more) => ({ code: fn, ...more });
const add = (name, player, play, loud, far, low = 0, more = {}) => { PARTS[name] = { player, play, loud, far, low, ...more }; };

// 1 TITLE: the theme's first lines on harp and far violins; a far horn leaves a C standing, which is the hangar's own fifth.
const theme = (at, root) => CANDIDATES[2].map(([s, d, long]) => [at + s / 2, root + semis(d), long / 2]);
const pluck = (b, midi, v) => ({ at: time(b), midi, v });
add('title.harp', 'harp', theme(0, 74).flatMap(([b, m]) => [pluck(b, m, 0.75), pluck(b, m - 12, 0.4)]), 0, -9, 150, { tune: true });
add('title.violins', 'violins', { held: [sung(theme(0, 74), 0, 0, [[0, 0.3], [9, 0.42], [16, 0.25]])] }, -8, -3, 200, { tune: true });
add('title.horn', 'farHorn', [sung([[16, 69, 1.5], [17.5, 67, 0.5], [18, 72, 5]], 0, 0, [[16, 0.5], [19, 0.6], [23, 0.15]])], -3, -4, 120, { tune: true, dry: 0.55 });
add('title.low', 'harp', [[0, 50, 57], [4, 46, 53], [6, 48, 55], [8, 53, 57], [12, 48, 55]].flatMap(([b, x, y]) => [pluck(b, x, 0.4), pluck(b + 1, y, 0.28)]).concat([55, 58, 62, 58, 55, 60, 64, 60].map((m, n) => pluck(16 + n / 2, m, 0.3))), -8, -6, 60);
add('title.cellos', 'cellos', { held: [[note(0, 50, 4, 0.1, 0.2), note(4, 46, 2, 0.2), note(6, 48, 2, 0.2), note(8, 53, 4, 0.22), note(12, 48, 4, 0.22), note(16, 55, 2, 0.24), note(18, 48, 3, 0.25, 0.2)]] }, -13, -5, 70);

// 2 HANGAR: the piano's tune, cellos near it, and a machine's slow pulse that runs up into the launch.
const LEFT = [[39, 46, 55], [38, 46, 55], [36, 43, 51], [32, 48, 51], [43, 51], [44, 51], [34, 46, 53], [36, 43, 51]];
const piano = (from, bars, v, thin) => bars.flatMap((bar, n) => LEFT[bar].slice(0, thin ? 2 : 3).map((m, k) => note(from + n * 3 + (thin && k ? 1.5 : k), m + 2, 3 - (thin && k ? 1.5 : k) - 0.03, v * (k ? 0.95 : 1))));
const right = (from, a, b, v, w = v) => ALONE.filter(([x]) => x >= a && x < b).map(([x, m, long]) => ({ ...note(from + x, m + 2, Math.max(long + 0.1, Math.ceil((x + 0.5) / 3) * 3 - x), (v + (w - v) * (x - a) / (b - a)) * (x % 3 ? 0.88 : 1)), at: time(from + x) + 0.012 }));
const WARM = [[57, 48, 53], [55, 48, 52], [53, 50, 57], [53, 46, 58], [53, 45, 60], [53, 46, 62], [52, 48, 60], [50, 45, 57]];
const warm = (from, bars, line) => [0, 1].map((k) => bars.map((bar, n) => { const b = from + n * 3; return note(b, WARM[bar][k], 3, along(line)(b), along(line)(b + 3)); }));
/** The machine: `each` beats apart along a line, its filter opening. */
const machine = (from, to, apart, v, open, low) => { const all = []; for (let b = from; b < to - 1e-4; b += along(apart)(b)) all.push({ ...note(b, low, along(apart)(b) * 0.6, along(v)(b)), open: along(open)(b) }); return all; };
add('hangar.tune', code(felt), right(H, 0, 24, 0.55, 0.62), 0, -17, 0, { tune: true });
add('hangar.left', code(felt), [...piano(H, [0, 1, 2, 3, 4, 5, 6, 7], 0.4), note(H + 24, 38, 3, 0.4), note(H + 25, 45, 2, 0.3)], -10, -19, 45);
add('hangar.cellos', 'cellos', { held: [...warm(H, [0, 1, 2, 3, 4, 5, 6, 7], [[H, 0.34], [H + 15, 0.46], [H + 24, 0.5]]), [note(H + 24, 50, 3, 0.5, 0.8)]] }, -12, -6, 62, { high: 3200 });
add('hangar.violas', 'violas', { held: [[2, 3, 4, 5, 6, 7].map((n) => note(H + n * 3, WARM[n][2], 3, 0.25 + 0.04 * n, 0.29 + 0.04 * n)).concat([note(H + 24, 57, 3, 0.5, 0.85)])] }, -15, -5, 150);
add('hangar.machine', 'pulse', [...machine(H + 3, L - 6, [[0, 1]], [[H + 3, 0.15], [H + 9, 0.6], [L, 0.6]], [[H, 220], [L - 6, 330]], 29), ...machine(L - 6, L - 3, [[0, 0.5]], [[L - 6, 0.6], [L, 0.7]], [[L - 6, 330], [L - 3, 450]], 29), ...machine(L - 3, L, [[0, 0.25]], [[L - 3, 0.5], [L, 0.95]], [[L - 3, 420], [L, 1300]], 26)], -11, -14, 30, { level: [[L - 5, 0], [L - 2, 5], [L, 9]] });
add('hangar.swell', 'metal', [{ at: time(L) - 2.2, v: 0.6, kind: 'swell', long: 2.2 }], -5, -8, 200);

// 3, 5 and 6 THE CHASE, in sevens: `s` its place, from beat `from`, a tune from each bar of `tunes`, `big` how hard by the bar.
const Q = 2 / 7, N = [26, [2, 5, 9]], GG = [31, [7, 11, 2]], CC = [24, [0, 4, 7]], FF = [29, [5, 9, 0]], BB = [34, [10, 2, 5]], CE = [28, [4, 7, 0]], ROUND = [N, GG, CC, FF, N, BB, CE, N];
const near = (tones, midi) => { for (let d = 0; d < 7; d++) for (const m of [midi - d, midi + d]) if (tones.includes(m % 12)) return m; return midi; }, up = (root, low) => { while (root < low) root += 12; return root; };
function chase(s, from, bars, tunes, drumsTo, line, more = {}) {
  const t = (bar, q) => from + bar * 2 + q * Q, each = (to, write) => bars.slice(0, to).flatMap(([root, tones], bar) => write(bar, root, tones, along(line)(bar))), singing = (bar) => tunes.some(([a]) => bar >= a && bar < a + 8);
  const RUN = [[0, 0, 1], [2, 0], [3, 0], [4, 3, 1], [6, 0], [7, 0], [8, 5, 1], [10, 0], [11, 0], [12, 2]], UNDER = [[0, 0, 1], [2, 0], [3, 0], [4, 0, 1], [6, 0], [7, 0], [8, 0, 1], [10, 0], [11, 0], [12, 0], [13, 0]];
  add(`${s}.riff`, code(riff), each(99, (bar, root, tones, v) => (singing(bar) || root !== 26 ? UNDER : RUN).map(([h, rise, power], k, all) => note(t(bar, h / 2), up(root, 26) + rise, ((all[k + 1]?.[0] ?? 14) - h - (power ? 0.25 : 0.1)) / 2 * Q, v * (power ? 1 : 0.72), 0, { short: power ? 0.25 : 0.85, power }))), -7, -22, 75, more.riff);
  add(`${s}.gut`, code(growl), each(99, (bar, root, tones, v) => [[0, 1.4, 1], [2, 0.8, 0.85], [3.5, 0.45, 0.6], [4, 1.3, 1], [5.5, 0.4, 0.6], [6, 0.8, 0.8]].map(([q, long, hard]) => note(t(bar, q), up(root, 26), long * Q, v * hard))), -9, -30, 34, more.riff);
  const LOW = [[0, 0, 1], [1, 0, 0.6], [2, 7, 0.95], [3, 0, 0.6], [4, 10, 1], [5, 5, 0.65], [6, 2, 0.7]], HIGH = [[0, 0, 1], [0.5, 0, 0.5], [1, 0, 0.6], [2, 4, 0.95], [2.5, 4, 0.5], [3, 0, 0.6], [4, 8, 1], [5, 4, 0.7], [5.5, 4, 0.5], [6, 0, 0.75]];
  const bowed = (home, pattern) => [each(99, (bar, root, tones, v) => pattern.map(([q, step, hard]) => note(t(bar, q), near(tones, home + step), 0.55 * Q, v * hard, 0.5 * v)))];
  add(`${s}.cellos`, 'cellos', { short: bowed(41, LOW) }, -8, -14, 90, { dry: 1, ...more.bows });
  add(`${s}.violins`, 'violins', { short: bowed(65, HIGH) }, -9, -12, 220, { dry: 1, ...more.bows });
  const shout = (down) => tunes.map(([bar, notes, v]) => notes.map(([q, midi, long], k) => note(t(bar, q), midi - 2 - down, (long - (long >= 7 ? 0.8 : 0.3)) * Q, v * (k % 3 ? 0.94 : 1), v * (long >= 7 ? 1.1 : 0.95))));
  add(`${s}.trombones`, 'trombones', shout(12), -2, -11, 90, { tune: true, dry: 0.95 });
  add(`${s}.horns`, 'horns', shout(0), -2, -9, 130, { tune: true, dry: 0.9 });
  add(`${s}.tubas`, 'tubas', [bars.slice(0, drumsTo).flatMap(([root], bar) => (singing(bar) ? [note(t(bar, 0), up(root, 31), 3.6 * Q, 0.75, 0.65), note(t(bar, 4), up(root, 31), 2.6 * Q, 0.72)] : []))], -11, -13, 45);
  const hits = [], beat = (bar, kind, text, v) => [...text.replace(/ /g, '')].forEach((c, n) => { if (c !== '.') hits.push({ at: time(t(bar, n / 2)), kind, v: v * { X: 1, x: 0.72, o: 0.42 }[c] }); });
  for (let bar = more.first ?? 0; bar < drumsTo; bar++) { const v = along(line)(bar); beat(bar, 'rim', 'x.oo x.oo x.oo xo', 0.75 * v); beat(bar, 'great', bar % 2 ? 'X... X... X..X ..' : 'X... X... X... ..', v); beat(bar, 'war', bar % 4 === 1 ? '..x. ..x. ..xx XX' : '..x. ..xo ..x. x.', v); }
  add(`${s}.drums`, 'drums', hits.sort((a, b) => a.at - b.at), -5, -13, 32, { dry: 1 });
  add(`${s}.shaker`, code(shaker), bars.slice(0, drumsTo).flatMap((_, bar) => (singing(bar) ? [...'X.o.X.o.X.ooX.'].flatMap((c, n) => (c === '.' ? [] : [{ at: time(t(bar, n / 2)), v: along(line)(bar) * (c === 'X' ? 1 : 0.5) }])) : [])), -17, -22, 2500);
}
// The launch: the machine's pulse is now the riff; its last three bars climb D E F, and the F stays for space.
chase('launch', L, [N, N, ...ROUND, BB, CC, FF], [[2, CHASE_HOME.slice(0, 6).concat(CHASE.slice(6)), 0.85]], 11, [[0, 1], [1, 1], [2, 0.8], [9, 0.95], [10, 0.7], [12, 0.25]], { riff: { level: [[L, 2.5], [L + 3, 3], [L + 5, 0], [L + 20, 0], [L + 26, -22]] }, bows: { level: [[L + 20, 0], [L + 26, -10]] } });
PARTS['launch.horns'].play.push([note(L + 20, 62, 2, 0.8, 0.75), note(L + 22, 64, 2, 0.75, 0.7), note(L + 24, 65, 10, 0.7, 0.2)]);
add('launch.metal', 'metal', [{ at: time(L), v: 0.9, kind: 'gong' }, { at: time(L + 4), v: 0.8, kind: 'gong' }, { at: time(L + 20), v: 0.9, kind: 'gong' }], -13, -9, 200, { dry: 0.6 });
add('launch.air', 'air', [{ at: time(L), v: 1, kind: 'drop', long: 1.9 }], -12, -12);

// 4 SPACE: the calm piece from where its planet comes, its tune entire. The chase's first beat of seven goes on as the tick.
const lifted = calm.parts(), from = calm.AT.tune - 6;
for (const [name, [loud, far, low]] of Object.entries(calm.DESK)) if (!/tick|ship|horn/.test(name)) add(`space.${name.replace('.', '-')}`, name.split('.')[1], lift(lifted[name], calm.time(from), calm.time(from + 54), time(S)), loud, far, low, { tune: /^tune/.test(name), level: [[S, 6], [S + 12, 4.5], [S + 26, 0]] });
add('space.ship', 'ship', [{ at: time(S - 2), to: time(F + 2), v: 1, soft: 2.5 }], -26, -20);
add('space.tick', 'tick', Array.from({ length: 29 }, (_, n) => S - 6 + n * 2).map((b) => ({ at: time(b), v: along([[S - 6, 0.9], [S + 6, 0.7], [S + 20, 0.3], [S + 36, 0.3], [F - 10, 0.5], [F, 1]])(b) })), -29, -4, 500);

// 5 A FIGHT: under the last of space its riff runs already, shut; on the bar it opens. 6 HURT: the same riff shut again, a heart, a sinking voice.
const FIGHT = [N, N, N, N, ...ROUND, ...ROUND, N, N, BB, BB, N, N, N, N];
chase('fight', F - 4, FIGHT, [[4, CHASE, 0.8], [12, CHASE_HOME.slice(0, 16).concat([[49, 64, 7]]), 1]], 20, [[0, 0.6], [2, 1], [3, 1], [4, 0.78], [12, 0.9], [20, 1], [22, 0.8], [28, 0.7]], { first: 2, riff: { shut: [[F - 4, 300], [F - 0.3, 3000], [F, 9000], [U - 0.5, 9000], [U + 1, 420], [Y, 260]], level: [[F - 4, -12], [F - 0.3, -2], [F, 0], [U, 0], [U + 3, -12], [Y - 4, -13], [Y, -24]] }, bows: { level: [[F - 4, -10], [F - 0.3, -1], [F, 0], [U, 0], [U + 3, -17], [Y, -30]], shut: [[F - 4, 1200], [F, 15000], [U, 15000], [U + 1, 1400]], stretch: true } });
add('fight.metal', 'metal', [{ at: time(F) - 2.1, v: 0.5, kind: 'swell', long: 2.1 }, { at: time(F), v: 0.9, kind: 'gong' }, { at: time(F + 4), v: 0.8, kind: 'gong' }, { at: time(F + 20), v: 1, kind: 'gong' }, { at: time(U), v: 0.9, kind: 'gong' }], -14, -9, 200, { dry: 0.6 });
add('fight.blow', 'drums', [{ at: time(U), v: 1.1, kind: 'great' }], -8, -10);
add('hurt.heart', 'drums', Array.from({ length: 9 }, (_, n) => U + n * 2).flatMap((b, n) => [{ at: time(b), v: 0.7 - 0.25 * (n > 7), kind: 'great' }, { at: time(b) + 0.3, v: n > 7 ? 0.25 : 0.5, kind: 'great' }]), 0, -14);
add('hurt.choir', 'choir', [[note(U, 57, 4, 0.55, 0.65), note(U + 4, 58, 4, 0.65), note(U + 8, 57, 4, 0.65), note(U + 12, 53, 5, 0.65, 0.5)], [note(U, 50, 17, 0.5, 0.55)]], -4, -3, 100, { stretch: true });
add('hurt.violins', 'violins', { trem: [[note(U, 74, 16, 0.5, 0.4)], [note(U, 69, 16, 0.4)]] }, -10, -6, 200, { stretch: true });

// 7 HYPERSPACE: make.mjs draws out the last of the fight; the arpeggio's drops gather out of no beat into sixteenths; the tune; a run up to E.
const LAD = [[34, [46, 53, 57, 62], [58, 62, 65, 69, 74]], [36, [48, 55, 60, 64], [60, 64, 67, 72, 76]], [38, [50, 53, 57, 60], [57, 62, 65, 69, 72]], [33, [48, 52, 55, 60], [57, 60, 64, 67, 72]], [33, [49, 52, 57, 64], [57, 61, 64, 69, 73]]], ORDER = [0, 0, 0, 1, 2, 3, 4], WALK = [0, 2, 4, 1, 3, 2, 0, 3, 4, 2, 1, 3, 2, 4, 1, 3];
/** Nothing stops dead before the boss: each player lets go from `a` to `z` beats before it, the top first; the pad's thread and the hall stay. */
const gone = (a, z, down = -28) => [[B - a, 0], [B - z, down]];
const drops = []; for (let b = 0, n = 0; b < 24 - 1e-4; n++) { const step = b < 7.9 ? Math.min(8 - b, 0.9 - 0.65 * b / 8) : 0.25; drops.push({ ...note(Y + b, LAD[ORDER[Math.floor(b / 4)]][2][WALK[n % 16]], 0.2, along([[0, 0.5], [6, 0.95], [24, 1]])(b) * (b < 8 || n % 3 ? 0.8 : 1)), open: along([[0, 0.05], [8, 0.35], [24, 0.8]])(b) }); if (step < 0.05) break; b += step; }
const climb = [57, 61, 64, 67, 69, 73, 76, 79, 81, 85, 88, 88].map((m, n) => ({ ...note(Y + 24 + n / 6, m, 0.16, 0.85 + n * 0.02), open: 0.8 + n * 0.02 })), echo = 0.75 * 60 / 104, chords = ORDER.map((k, n) => [Y + n * 4, LAD[k], 4]);
add('hyper.lead', code(lead, { echo }), sung(SYNTHS.filter(([b]) => b < 16), Y + 8, -4, [[Y + 8, 0.5], [Y + 12, 0.75], [Y + 24, 1]]).concat([note(Y + 24, 73, 1, 1), { ...note(Y + 25, 76, 2.7, 1), w: 0.3 }]), -1, -10, 180, { tune: true, level: gone(1.9, 0.6) });
add('hyper.arp', code(arp, { echo }), [...drops, ...climb], -8, -12, 170, { level: gone(2.2, 0.9) });
add('hyper.pad', code(pad), chords.flatMap(([b, [, notes], long], n) => notes.map((m) => note(b, m, long, 0.62 + 0.03 * n))), -8, -7, 130, { level: gone(1.2, 0, -13) });
add('hyper.bass', code(bass), chords.slice(1).flatMap(([b, [root], long], n) => (n ? Array.from({ length: Math.round(long * 2) }, (_, k) => note(b + k / 2, root, 0.42, k % 2 ? 0.66 : 0.85)) : [note(b, root, 3.9, 0.75)])), -9, -60, 30, { level: gone(1.6, 0.3, -22) });
add('hyper.drums', code(softDrums), chords.slice(2).flatMap(([b], n) => [[0, 'kick', 1], [1.5, 'kick', 0.7], [2, 'snare', 0.9], [2.5, 'kick', 0.9]].map(([x, kind, v]) => ({ at: time(b + x), kind, v: n ? v : v * 0.6 })).concat(Array.from({ length: n === 4 ? 6 : 8 }, (_, k) => ({ at: time(b + k / 2), kind: 'hat', v: k % 2 ? 0.8 : 1.3, side: 0.4 })))).sort((a, b) => a.at - b.at), -4, -9, 0, { level: gone(3, 1.8) });
add('hyper.air', 'air', [{ at: time(B - 2) - 4.2, v: 0.6, kind: 'riser', long: 4.2 }], -12, -12, 0, { level: gone(2.6, 1.6) });

// 8 THE BOSS: the battle's loops with everything, a round and a half. Its blow is the tear: all stops, one D stays.
/** The recorded choir sings its low C and D 17 cents high and the notes round middle C 13 low: written so much the other way. */
const tuned = (x) => (Array.isArray(x) ? x.map(tuned) : 'midi' in x ? { ...x, midi: x.midi + (x.midi < 51 ? -0.17 : x.midi > 52 && x.midi < 59 ? 0.13 : 0) } : 'at' in x ? x : Object.fromEntries(Object.entries(x).map(([k, v]) => [k, tuned(v)])));
const full = battle.parts(), a0 = battle.time(0);
/** Nor at the blow: who holds a note there holds on and sinks for `long` beats, the high ones shortest. */
const lingers = (x, long) => (Array.isArray(x) ? x.map((y) => lingers(y, long)) : !('at' in x) ? Object.fromEntries(Object.entries(x).map(([k, y]) => [k, lingers(y, long)])) : x.to > time(X) - 0.3 ? { ...x, to: time(X + long), w: (x.w ?? x.v) * 0.5 } : x);
const STAYS = [[/violins|pipes|piccolo|run/, 0.9], [/violas|trumpets|horns|choir/, 1.3], [/./, 1.7]], stays = (name) => STAYS.find(([who]) => who.test(name))[1];
for (const [name, [loud, far, low]] of Object.entries(battle.DESK)) if (/^(run|strings|low|brass|drums|full|tune)\./.test(name)) add(`boss.${name.replace('.', '-')}`, name.split('.')[1], lingers(lift(full[name], a0, battle.time(52), time(B)), stays(name)), loud, far, low, { level: [[X, 0], [X + stays(name), -22]], tune: /^tune/.test(name), loud: loud + (/^tune/.test(name) ? 4.5 : 0), ducked: /^(run|low)|organ/.test(name) });
for (const [name, loud] of [['drums', 0], ['metal', -6], ['air', -9]]) add(`boss.fill-${name}`, name, [...lift(full[`fill.${name}`], battle.time(30), battle.time(40), time(X - 10)), ...(name === 'metal' ? [{ at: time(B), v: 1, kind: 'gong' }] : [])], loud, -10, name === 'metal' ? 90 : 0);
for (const [name, loud] of [['drums', 0], ['metal', -6], ['air', -8]]) add(`blow.${name}`, name, lift(full[`fill.${name}`], battle.time(56), 99, time(X)), loud, -8, name === 'metal' ? 90 : 0);

// 9 RUN OVER: that D, and out of it the tune's first note, which is the same. 10 HANGAR: the tune goes on, and its machine with it.
add('over.note', 'violins', { held: [[note(X - 2, 86, 2, 0.4, 0.6), note(X, 86, 4, 0.6, 0.45), note(O, 86, 14, 0.45, 0.35), note(O + 14, 86, 8, 0.35, 0.02)], [note(X - 2, 74, 2, 0.4, 0.6), note(X, 74, 4, 0.6, 0.4), note(O, 74, 2, 0.4, 0.02)]] }, -9, -3, 300, { dry: 0.4 });
add('over.tune', code(felt), right(O, 0, 18, 0.46, 0.5), 0, -12, 0, { tune: true });
add('over.left', code(felt), [...piano(O + 6, [2, 3, 4], 0.3, true), ...piano(O + 15, [5], 0.34)], -8, -13, 45);
add('over.cellos', 'cellos', { held: warm(O + 9, [3, 4, 5], [[O + 9, 0.06], [O + 18, 0.32]]) }, -10, -5, 62, { high: 3000 });
add('again.tune', code(felt), [...right(O, 18, 24, 0.52, 0.56), ...right(Z - 9, 0, 6, 0.5, 0.42), note(Z - 3, 77, 6, 0.42), note(Z - 3, 65, 6, 0.36)], 0, -15, 0, { tune: true });
add('again.left', code(felt), [...piano(G, [6, 7, 0, 1], 0.38), note(Z - 3, 29, 6, 0.38), note(Z - 2, 41, 5, 0.3), note(Z - 1, 48, 4, 0.28)], -11, -17, 45);
add('again.cellos', 'cellos', { held: [...warm(G, [6, 7, 0, 1], [[G, 0.32], [G + 6, 0.45], [Z - 3, 0.42]]), [note(Z - 3, 53, 5, 0.42, 0.02)], [note(Z - 3, 48, 5, 0.42, 0.02)]] }, -12, -6, 62, { high: 3200 });
add('again.machine', 'pulse', machine(G, Z - 1, [[0, 1]], [[G, 0.1], [G + 5, 0.6], [Z - 3, 0.55], [Z, 0.2]], [[G, 200], [Z, 320]], 29), -11, -14, 30);
for (const [name, part] of Object.entries(PARTS)) if (part.player === 'choir') part.play = tuned(part.play);
