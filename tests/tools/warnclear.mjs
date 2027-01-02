// How clear each warning stands of the thickest hits and blasts of a dogfight and of a fleet battle, and of a great ship's death in it, dB, in plain maths (tests/warnfight.js),
// as the mean and the worst of eight draws of the sounds' takes: node tests/tools/warnclear.mjs [--music a.m4a:36-52,b.m4a:5-50]. 20 is the rule.
// After a change to a warning, to what gives way to it (`DUCKS`, mix.js) or to a heavy sound.
// --music: of recorded music too, alone and under each fight: for each file (music alone with no warning over it, by soundrecord.mjs --only music) the mean and the worst of eight
// fixed places in those seconds of it, one to each draw. Needs ffmpeg.
import { spawnSync } from 'node:child_process';
import { RATE } from '../../src/audio/baked/dsp.js';
import { BUSES } from '../../src/audio/mix.js';
import { clearOf, DEATHS, DRAWS, THICK, WARNINGS } from '../warnfight.js';

const wheres = Object.keys(THICK), LONG = 9, music = process.argv[2] === '--music' ? process.argv[3].split(',') : [];
const row = (cells) => console.log(`| ${cells.join(' | ')} |`);
function table(heads, places, under) {
  row(['Warning', ...heads]);
  console.log(`|${'---|'.repeat(heads.length + 1)}`);
  for (const [name, warning] of Object.entries(WARNINGS)) row([name, ...places.map((where) => clearOf(warning, where, under)).map(({ mean, worst }) => `${mean.toFixed(1)}, ${worst.toFixed(1)}`)]);
}
table(wheres, wheres);
console.log('\nIn the fleet battle, as a great ship dies');
table(Object.keys(DEATHS), Object.keys(DEATHS));
for (const what of music) {
  const [, file, from, until] = what.match(/(.*):([\d.]+)-([\d.]+)$/), raw = spawnSync('ffmpeg', ['-v', 'error', '-ss', from, '-to', until, '-i', file, '-ac', '1', '-ar', `${RATE}`, '-f', 'f32le', '-'], { maxBuffer: 1e9 }).stdout;
  const all = new Float32Array(raw.buffer.slice(raw.byteOffset, raw.byteOffset + raw.length)).map((v) => v / BUSES.recorded.level);
  console.log(`\n${file}, ${from} to ${until} s: mean, worst of eight places`);
  table(['the music alone', ...wheres], [null, ...wheres], DRAWS.map((_, i) => all.subarray(Math.round(i * (all.length - LONG * RATE) / (DRAWS.length - 1)))));
}
