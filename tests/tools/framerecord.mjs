// The places round the fights as they join, off line from the real packs, to listen to: title, hangar, launch, calm, map, hyperspace, calm, a few bars of a fight, the blow, run over, hangar; or the
// end of a won run and the title it sinks into. The plan below is the joins as they were set by ear: which layer, from which bar, until which, and over how many bars it goes. One gain for all of it, its
// true peak at -2 dB. Says how loud each place is, and the largest fall in half a second across each join.
//   node tests/tools/framerecord.mjs <out.m4a> [won]      needs ffmpeg
import { mkdtempSync, rmSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { SEAM } from '../../src/audio/recorded.js';
import { calmPack, halves, largestFall } from '../fightscene.js';
import { RATE, lufs, unpacked, written } from './hear.mjs';

const [out, won] = process.argv.slice(2), FADE = 4, PEAK = -2, FIRST = 0.13;
if (!out) throw new Error('node tests/tools/framerecord.mjs <out.m4a> [won]');
// [pack, layer, its first bar, { to: the bar it begins to go at, over: bars it takes, rise: bars it comes in over, loud }]; a loop goes on until `to`
const RUN = [
  ['title', 'intro', 0], ['title', 'loop', 4, { to: 12, over: 1 }], ['title', 'out', 12],
  ['hangar', 'music', 14, { to: 20, over: 2 }], ['hangar', 'machine', 14, { rise: 2, to: 20, over: 2 }], ['hangar', 'lead', 20],
  ['launch', 'start', 22], ['launch', 'go', 26, { to: 30, over: 0.5 }], ['launch', 'out', 30],
  ['piano-calm', 'air', 32, { rise: 2, to: 42, over: 2 }], ['piano-calm', 'bed', 34, { to: 42, over: 1 }], ['piano-calm', 'first', 35, { to: 42, over: 1 }],
  ['jump', 'map', 38, { rise: 1, to: 42, over: 1 }], ['jump', 'gather', 42], ['jump', 'run', 44, { to: 48, over: 0.25 }], ['jump', 'up', 48], ['jump', 'go', 49],
  ['synth-calm', 'air', 49, { rise: 2, to: 56, over: 1 }], ['synth-calm', 'bed', 51, { to: 56, over: 1 }],
  ['chase-fight', 'lead', 55], ...['run', 'strings', 'drums', 'brass', 'tune'].map((x) => ['chase-fight', x, 56, { to: 62, over: 0.8 }]),
  ['over', 'note', 61, { rise: 1, to: 65, over: 2.5 }], ['over', 'alone', 64, { to: 72, over: 1 }], ['over', 'out', 72],
  ['hangar', 'music', 74, {}], ['hangar', 'machine', 74, { rise: 2 }],
];
const RUN_PLACES = { title: [4, 12], hangar: [14, 20], launch: [22, 30], calm: [35, 38], map: [38, 42], hyperspace: [44, 48], 'calm again': [51, 54], fight: [56, 62], 'the blow': [62, 64], 'run over': [64, 72], 'hangar again': [74, 78] };
const WON = [['won', 'whole', 0], ['title', 'intro', 12], ['title', 'loop', 16]], WON_PLACES = { won: [0, 12], title: [16, 24] };
const [PLAN, PLACES, BARS] = won ? [WON, WON_PLACES, 24] : [RUN, RUN_PLACES, 78];

const work = mkdtempSync(join(tmpdir(), 'framerecord-'));
try {
  const packs = Object.fromEntries([...new Set(PLAN.map(([name]) => name))].map((name) => [name, calmPack(name)])), { bar, spare, piece } = Object.values(packs)[0];
  const sounds = unpacked(packs, work), ears = [0, 1].map(() => new Float32Array(Math.round((FIRST + BARS * bar) * RATE)));
  for (const [name, layer, from, { to = BARS, over = 1, rise = 0, loud = 1 } = {}] of PLAN) {
    const { bars, every, pieces } = packs[name].layers[layer], once = !every, end = once ? from + bars : to + over;
    const level = (b) => loud * (rise ? Math.min(1, Math.max(0, (b - from) / rise)) : 1) * (b > to ? Math.max(0, 1 - (b - to) / over) : 1);
    for (let round = from; round < end; round += every || Infinity) pieces.forEach((bytes, n) => {
      const { channels } = sounds.get(bytes), at = Math.round((FIRST + (round + n * piece) * bar - spare) * RATE), last = (round + Math.min(bars, (n + 1) * piece)) * bar + FIRST;
      for (let i = 0; i < channels[0].length; i++) {
        const t = (at + i) / RATE, b = (t - FIRST) / bar;
        if (at + i < 0 || at + i >= ears[0].length || b >= end) continue;
        // one piece goes as the next comes, as src/audio/recorded.js crosses them; what is played once has its breath before its beat
        const comes = once && !n ? 1 : Math.min(1, Math.max(0, (i / RATE - spare) / SEAM + 0.5)), goes = once && n === pieces.length - 1 ? 1 : Math.min(1, Math.max(0, (last - t) / SEAM + 0.5));
        const g = comes * goes * level(b);
        ears.forEach((ear, e) => { ear[at + i] += g * channels[e % channels.length][i]; });
      }
    });
  }
  const [left, right] = ears, heard = { left, right, rate: RATE }, gain = written(out, heard, work, { peak: PEAK, fade: FADE }), time = (b) => FIRST + b * bar, all = halves(heard, time(BARS) - FADE);
  console.log(`${out}: ${time(BARS).toFixed(1)} s, true peak ${PEAK} dB by one gain of ${gain.toFixed(1)} dB`);
  for (const [place, [a, z]] of Object.entries(PLACES)) console.log(`${place.padEnd(13)} ${time(a).toFixed(1).padStart(6)} s  ${lufs(heard, time(a), time(z)).toFixed(1)} LUFS as the packs are`);
  for (const at of [...new Set(PLAN.map(([, , from]) => from))].sort((a, b) => a - b).slice(1)) {
    const a = Math.max(0, Math.round((time(at) - 1.5) * 10)), fall = largestFall(all.slice(a, a + 45));
    console.log(`join at bar ${String(at).padStart(2)}, ${time(at).toFixed(1).padStart(5)} s: falls ${fall.dB.toFixed(1)} dB at ${(a / 10 + fall.at).toFixed(1)} s, quietest half second ${Math.min(...all.slice(a, a + 45)).toFixed(0)} dB`);
  }
} finally {
  rmSync(work, { recursive: true });
}
