// Star map and hyperspace: the run film's synths.
//   map, a round of eight over whatever calm piece plays on: D and A held, and single drops of the chords' common notes, so it clashes with none of them;
//   gather, two bars: the drops come closer and closer, out of no beat into sixteenths;
//   run, a round of eight with the synths' tune, for as long as the jump lasts;
//   up, one bar before what waits for you: the run climbs to E, and the players let go one by one;
//   go, two bars into calm flight: the sixteenths slow to the calm's tick, and the pad sinks into its bed.
import { along } from './calm.mjs';
import { lay, round, row } from './frame.mjs';

export const LENGTH = 94; // s
const AT = { map: 5, run: 19, gather: 29, up: 33, go: 36 };
// A bar each, four beats: the bass, the pad's four, the arpeggio's five; the last is the climb's A major.
const LADDER = [[34, [46, 53, 57, 62], [58, 62, 65, 69, 74]], [36, [48, 55, 60, 64], [60, 64, 67, 72, 76]], [38, [50, 53, 57, 60], [57, 62, 65, 69, 72]], [33, [48, 52, 55, 60], [57, 60, 64, 67, 72]], [33, [49, 52, 57, 64], [57, 61, 64, 69, 73]]];
const WALK = [0, 2, 4, 1, 3, 2, 0, 3, 4, 2, 1, 3, 2, 4, 1, 3], ROUND = [0, 1, 2, 3, 0, 1, 2, 3];
const FIRST = [[0, 69, 2], [2, 74, 1], [3, 72, 1], [4, 67, 3], [7, 65, 0.5], [7.5, 67, 0.5], [8, 69, 2], [10, 77, 1], [11, 76, 1], [12, 72, 3.8]];
const SECOND = [[16, 69, 2], [18, 74, 1], [19, 72, 1], [20, 67, 2], [22, 72, 1], [23, 70, 1], [24, 69, 1.5], [25.5, 70, 0.5], [26, 72, 1], [27, 79, 1], [28, 76, 3.8]];
const padded = (chord, b, long, v) => LADDER[chord][1].map((midi) => ({ b, long, midi, v }));
const runs = (chord, b, v, open) => WALK.map((w, n) => ({ b: b + n / 16, long: 0.05, midi: LADDER[chord][2][w], v: v(b + n / 16) * (n % 3 ? 0.8 : 1), open: open(b + n / 16) }));
const four = { each: 4 };

export function parts() {
  const gathered = [], open = along([[0, 0.05], [2, 0.35]]), nearer = along([[0, 0.5], [1.5, 0.95], [2, 1]]);
  for (let beat = 0, n = 0; beat < 7.95; n++) { gathered.push({ b: beat / 4, long: 0.05, midi: LADDER[0][2][WALK[n % 16]], v: 0.8 * nearer(beat / 4), open: open(beat / 4) }); beat += Math.max(0.25, Math.min(8 - beat, 0.9 - 0.65 * beat / 8)); }
  const slows = []; // sixteenths, eighths, then one on each of the calm's two ticks a bar
  for (const [b, w] of [...Array.from({ length: 8 }, (_, n) => [n / 16, n]), ...Array.from({ length: 4 }, (_, n) => [0.5 + n / 8, n * 2]), [1, 4], [1.25, 1], [1.5, 2], [2, 0], [2.5, 3]]) slows.push({ b, long: 0.05, midi: LADDER[2][2][WALK[w]], v: along([[0, 0.85], [1, 0.6], [2.6, 0.2]])(b), open: along([[0, 0.6], [1, 0.3], [2.6, 0.05]])(b) });
  const climb = [57, 61, 64, 67, 69, 73, 76, 79, 81, 85, 88, 88].map((midi, n) => ({ b: n / 24, long: 0.04, midi, v: 0.85 + n * 0.02, open: 0.8 + n * 0.02 }));
  const lively = along([[0, 0.9], [4, 1], [8, 0.9]]), lit = along([[0, 0.4], [4, 0.75], [8, 0.4]]);
  const thump = ROUND.flatMap((_, bar) => [[0, 'kick', 1], [1.5, 'kick', 0.7], [2, 'snare', 0.9], [2.5, 'kick', 0.9]].map(([x, kind, v]) => ({ b: bar + x / 4, kind, v })).concat(Array.from({ length: 8 }, (_, k) => ({ b: bar + k / 8, kind: 'hat', v: k % 2 ? 0.8 : 1.3, side: 0.4 })))).sort((a, b) => a.b - b.b);
  return {
    'map.pad': round([50, 57, 62].flatMap((midi, k) => [0, 4].map((b) => ({ b, long: 4, midi, v: 0.36 - 0.03 * k, dark: 0.8 }))), AT.map, 8),
    'map.arp': round([[0.5, 74], [1.25, 69], [2.75, 81], [3.25, 74], [4.5, 69], [5, 62], [5.75, 74], [7, 81], [7.25, 69]].map(([b, midi], n) => ({ b, long: 0.05, midi, v: 0.5 + 0.1 * (n % 3), open: 0.12 })), AT.map, 8),
    'gather.arp': lay(gathered, AT.gather), 'gather.pad': lay(padded(0, 0, 2.05, 0.6), AT.gather), 'gather.bass': lay([{ b: 1, long: 1, midi: 34, v: 0.6 }], AT.gather),
    'gather.air': lay([{ b: 2 - 4.2 * 13 / 30, v: 0.5, kind: 'riser' }], AT.gather).map((n) => ({ ...n, long: 4.2 })),
    'run.lead': round(row([...FIRST, ...SECOND], 0, along([[0, 0.6], [4, 0.8], [7, 1], [8, 0.6]]), four), AT.run, 8), 'run.arp': round(ROUND.flatMap((c, bar) => runs(c, bar, lively, lit)), AT.run, 8),
    'run.pad': round(ROUND.flatMap((c, bar) => padded(c, bar, 1, 0.68)), AT.run, 8), 'run.softDrums': round(thump, AT.run, 8),
    'run.bass': round(ROUND.flatMap((c, bar) => Array.from({ length: 8 }, (_, k) => ({ b: bar + k / 8, long: 0.105, midi: LADDER[c][0], v: k % 2 ? 0.66 : 0.85 }))), AT.run, 8),
    'up.lead': lay([{ b: 0, long: 0.25, midi: 73, v: 1, w: 1 }, { b: 0.25, long: 0.6, midi: 76, v: 1, w: 0.25 }], AT.up), 'up.arp': lay(climb, AT.up), 'up.pad': lay(padded(4, 0, 1, 0.74), AT.up),
    'up.bass': lay(Array.from({ length: 6 }, (_, k) => ({ b: k / 8, long: 0.105, midi: 33, v: 0.85 - k * 0.09 })), AT.up),
    'up.softDrums': lay(Array.from({ length: 6 }, (_, k) => [{ b: k / 8, kind: 'hat', v: 1.1 - 0.12 * k, side: 0.4 }]).flat().concat([{ b: 0, kind: 'kick', v: 1 }, { b: 0.375, kind: 'kick', v: 0.6 }]).sort((a, b) => a.b - b.b), AT.up),
    'up.air': lay([{ b: 0.95 - 2 * 13 / 30, v: 0.6, kind: 'riser' }], AT.up).map((n) => ({ ...n, long: 2 })),
    'go.arp': lay(slows, AT.go), 'go.pad': lay([{ dark: 1, v: 0.66 }, { dark: 0.8, v: 0.4, b: 1 }].flatMap(({ b = 0, ...how }) => LADDER[2][1].map((midi) => ({ b, long: b ? 1.6 : 1, midi, ...how }))), AT.go),
    'go.lead': lay([{ b: 0, long: 1.5, midi: 69, v: 0.7, w: 0.1 }], AT.go), 'go.bass': lay([{ b: 0, long: 1.4, midi: 38, v: 0.6 }], AT.go),
  };
}
/** The run film's own; what is played once as in the round. */
export const DESK = {
  'map.pad': [-20, -5, 130, 32], 'map.arp': [-23, -4, 170, 32], 'run.lead': [-1, -10, 180, 32], 'run.arp': [-8, -12, 170, 32], 'run.pad': [-8, -7, 130, 32], 'run.softDrums': [-4, -9, 0, 32], 'run.bass': [-9, -60, 30, 32],
  'gather.arp': [-9, -12, 170, 10], 'gather.pad': [-10, -7, 130, 20], 'gather.bass': [-13, -60, 30, 10], 'gather.air': [-13, -12, 0, 10],
  'up.lead': [-3, -10, 180, 10], 'up.arp': [-8, -12, 170, 5], 'up.pad': [-9, -7, 130, 15], 'up.softDrums': [-7, -9, 0, 10], 'up.bass': [-10, -60, 30, 10], 'up.air': [-13, -12, 0, 10],
  'go.arp': [-10, -10, 170, 10], 'go.pad': [-10, -6, 130, 15], 'go.lead': [-7, -9, 180, 10], 'go.bass': [-13, -60, 30, 15],
};
export const LAYERS = {
  map: { from: AT.map, bars: 8, every: 8, loop: true, kbit: 32 }, gather: { from: AT.gather, bars: 3, kbit: 56 }, run: { from: AT.run, bars: 8, every: 8, loop: true, rate: 48000, kbit: 56 },
  up: { from: AT.up, bars: 2, rate: 48000, kbit: 56 }, go: { from: AT.go, bars: 4, kbit: 48 },
};
export const LEVELS = [{ run: 0 }];
export const TOLD = { before: { gather: 2, up: 1, go: 2 } };
export const LOUD = -20;
