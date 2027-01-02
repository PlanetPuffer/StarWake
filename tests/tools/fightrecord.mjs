// A calm piece into a recorded fight and out again, as the game's own players lay it (src/audio/calm.js, fightmusic.js), off line from the real packs, to listen to: 90 s in which the fight
// climbs 0 to 4, four bars or more on each from 1, you are hurt and healed, and it ends. One gain for all of it, its true peak at -2 dB, 4 s of fading at the end. Says the largest fall in half a second and, from a second
// playing that stays on each level, how loud that is.
//   node tests/tools/fightrecord.mjs <out.m4a> [orchestra-fight] [piano-calm]      the packs by name, else the game's first; needs ffmpeg
import { mkdtempSync, rmSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { calmPack, fightPack, halves, largestFall, playScene } from '../fightscene.js';
import { RATE, lufs, unpacked, written } from './hear.mjs';

const SECONDS = 90, FADE = 4, PEAK = -2;
const [out, loud, quiet] = process.argv.slice(2);
if (!out) throw new Error('node tests/tools/fightrecord.mjs <out.m4a> [fight] [calm]');
const fight = fightPack(loud), calm = calmPack(quiet), work = mkdtempSync(join(tmpdir(), 'fightrecord-'));

try {
  const all = unpacked({ fight, calm }, work), sounds = (bytes) => all.get(bytes), scene = { calm, fight, sounds, rate: RATE, wait: 0.05 };
  // the bars at which the game says what, a little before or after a bar as it comes
  const asked = [[2.5, { pack: true }], [5.6, { level: 1 }], [9.6, { level: 2 }], [13.4, { level: 3 }], [17.4, { level: 4 }], [23.4, { hurt: true }], [27.7, { hurt: false }], [31.3, { over: true }]];
  let most = 0;
  const weigh = (b) => (b ? b.channels.length : 0) * 4 * 9.43 * 24000, inBar = (b) => 0.13 + b * fight.bar;
  const heard = await playScene({ ...scene, seconds: SECONDS, script: (t, game) => { for (const [b, what] of asked) if (t >= inBar(b)) Object.assign(game, what); }, each: (_, x) => { most = Math.max(most, x.fight.count(fight, weigh)); } });
  const gain = written(out, heard, work, { peak: PEAK, fade: FADE });
  const { bars } = heard, fall = largestFall(halves(heard, SECONDS - FADE));
  console.log(`${out}: ${SECONDS} s, true peak ${PEAK} dB by one gain of ${gain.toFixed(1)} dB`);
  console.log(`levels from bar: ${heard.levels.filter((x) => x.level !== null).map(({ t, level }) => `${level} at ${Math.ceil(bars.at(t))} (${bars.timeOf(Math.ceil(bars.at(t))).toFixed(1)} s)`).join(', ')}`);
  console.log(`largest fall in half a second: ${fall.dB.toFixed(1)} dB at ${fall.at} s; stopped while heard: ${heard.ctx.cuts.filter((c) => c.loud > 0.00316).length}; started late: ${heard.ctx.starts.filter((s) => s.late).length}`);
  console.log(`at most ${heard.most.layers} layers heard at once, ${heard.most.sounds} sounds of the fight kept, ${(most / 1e6).toFixed(1)} MB were all at 24 kHz`);
  const steady = await playScene({ ...scene, seconds: inBar(100), script: (t, game) => { game.pack = true; game.level = Math.max(0, Math.min(4, Math.floor((t - inBar(2)) / fight.bar / 18))); } });
  const at = (level) => steady.bars.at(steady.levels.find((x) => x.level === level).t);
  const loudness = [0, 1, 2, 3, 4].map((level) => { const b = Math.ceil(at(level)) + 1; return lufs(steady, steady.bars.timeOf(b), steady.bars.timeOf(b + 16)); });
  console.log(`LUFS by level, as the pack is: ${loudness.map((x) => x.toFixed(1)).join(', ')}; at that gain: ${loudness.map((x) => (x + gain).toFixed(1)).join(', ')}`);
} finally {
  rmSync(work, { recursive: true });
}
