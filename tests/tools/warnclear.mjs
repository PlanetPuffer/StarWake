// How clear each warning stands of the thickest hits and blasts of a dogfight and of a fleet battle, dB, in plain maths (tests/warnfight.js):
// node tests/tools/warnclear.mjs [--music a.m4a:36-52,b.m4a:5-50]. 20 is the rule. After a change to a warning, to what gives way to it (`DUCKS`, mix.js) or to a heavy sound.
// --music: of recorded music too, alone and under each fight: for each file (music alone with no warning over it, by soundrecord.mjs --only music) the least and the middle of eight
// fixed places in those seconds of it. Needs ffmpeg.
import { spawnSync } from 'node:child_process';
import { RATE } from '../../src/audio/baked/dsp.js';
import { BUSES } from '../../src/audio/mix.js';
import { clearOf, THICK, WARNINGS } from '../warnfight.js';

const wheres = Object.keys(THICK), LONG = 9, music = process.argv[2] === '--music' ? process.argv[3].split(',') : [];
const row = (cells) => console.log(`| ${cells.join(' | ')} |`), head = (cells) => { row(cells); console.log(`|${cells.map(() => '---|').join('')}`); };
head(['Warning', ...wheres]);
for (const [name, warning] of Object.entries(WARNINGS)) row([name, ...wheres.map((where) => clearOf(warning, where).toFixed(1))]);
for (const what of music) {
  const [, file, from, until] = what.match(/(.*):([\d.]+)-([\d.]+)$/), raw = spawnSync('ffmpeg', ['-v', 'error', '-ss', from, '-to', until, '-i', file, '-ac', '1', '-ar', `${RATE}`, '-f', 'f32le', '-'], { maxBuffer: 1e9 }).stdout;
  const all = new Float32Array(raw.buffer.slice(raw.byteOffset, raw.byteOffset + raw.length)).map((v) => v / BUSES.recorded.level);
  const draws = Array.from({ length: 8 }, (_, i) => all.subarray(Math.round(i * (all.length - LONG * RATE) / 7)));
  console.log(`\n${file}, ${from} to ${until} s: least / middle of eight places`);
  head(['Warning', 'the music alone', ...wheres]);
  for (const [name, warning] of Object.entries(WARNINGS)) row([name, ...[null, ...wheres].map((where) => { const by = draws.map((d) => clearOf(warning, where, d)).sort((a, b) => a - b); return `${by[0].toFixed(1)} / ${((by[3] + by[4]) / 2).toFixed(1)}`; })]);
}
