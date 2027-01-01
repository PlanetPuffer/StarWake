// A calm piece into a recorded fight and out again, as the game's own players lay it (src/audio/calm.js, fightmusic.js), off line from the real packs, to listen to: 90 s in which the fight
// climbs 0 to 4, four bars or more on each from 1, you are hurt and healed, and it ends. One gain for all of it, its true peak at -2 dB, 4 s of fading at the end. Says the largest fall in half a second and, from a second
// playing that stays on each level, how loud that is.
//   node tests/tools/fightrecord.mjs <out.m4a> [orchestra-fight] [piano-calm]      the packs by name, else the game's first; needs ffmpeg
import { spawnSync } from 'node:child_process';
import { mkdtempSync, readFileSync, rmSync, writeFileSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { parseArgs } from 'node:util';
import { calmPack, fightPack, halves, largestFall, playScene } from '../fightscene.js';

const RATE = 48000, SECONDS = 90, FADE = 4, PEAK = -2;
const [out, loud, quiet] = process.argv.slice(2);
if (!out) throw new Error('node tests/tools/fightrecord.mjs <out.m4a> [fight] [calm]');
const fight = fightPack(loud), calm = calmPack(quiet), work = mkdtempSync(join(tmpdir(), 'fightrecord-'));
const ffmpeg = (...args) => {
  const { status, stderr } = spawnSync('ffmpeg', ['-hide_banner', '-nostats', '-y', ...args], { encoding: 'utf8', maxBuffer: 1 << 28 });
  if (status) throw new Error(stderr.slice(-2000));
  return stderr;
};

/** Every piece of both packs, unpacked in one go: by its bytes. */
function unpacked() {
  const pieces = [fight, calm].flatMap((pack) => Object.entries(pack.layers).flatMap(([name, { pieces: all, mono }]) => all.map((bytes, n) => ({ name: `${pack === fight ? 'fight' : 'calm'}:${name}:${n}`, bytes, ears: mono ? 1 : 2 }))));
  pieces.forEach(({ bytes }, i) => writeFileSync(join(work, `${i}.in`), new Uint8Array(bytes)));
  ffmpeg(...pieces.flatMap((_, i) => ['-i', join(work, `${i}.in`)]), ...pieces.flatMap(({ ears }, i) => ['-map', `${i}:a`, '-ar', String(RATE), '-ac', String(ears), '-f', 'f32le', join(work, `${i}.raw`)]));
  return new Map(pieces.map(({ name, bytes, ears }, i) => {
    const raw = readFileSync(join(work, `${i}.raw`)), all = new Float32Array(raw.buffer, raw.byteOffset, raw.length / 4);
    return [bytes, { name, sampleRate: RATE, channels: ears === 1 ? [all] : [0, 1].map((ear) => all.filter((_, k) => k % 2 === ear)) }];
  }));
}
/** Loudness by ITU-R BS.1770, without its gate, of both ears between two times. */
function lufs({ left, right }, from, to) {
  const shelf = [1.53512485958697, -2.69169618940638, 1.19839281085285, -1.69065929318241, 0.73248077421585], high = [1, -2, 1, -1.99004745483398, 0.99007225036621];
  const run = (x, [b0, b1, b2, a1, a2]) => { let [x1, x2, y1, y2] = [0, 0, 0, 0]; return x.map((v) => { const y = b0 * v + b1 * x1 + b2 * x2 - a1 * y1 - a2 * y2; [x2, x1, y2, y1] = [x1, v, y1, y]; return y; }); };
  const power = [left, right].map((ear) => { const y = run(run(Float64Array.from(ear.subarray(from * RATE, to * RATE)), shelf), high); return y.reduce((sum, v) => sum + v * v, 0) / y.length; });
  return -0.691 + 10 * Math.log10(power[0] + power[1]);
}
function wav(path, { left, right }, gain) {
  const both = new Float32Array(2 * left.length), end = left.length;
  for (let i = 0; i < end; i++) { const g = gain * Math.min(1, (end - i) / (FADE * RATE)) ** 2; both[2 * i] = g * left[i]; both[2 * i + 1] = g * right[i]; }
  writeFileSync(path, new Uint8Array(both.buffer));
}
const sound = ['-f', 'f32le', '-ar', String(RATE), '-ac', '2', '-i'];

try {
  const all = unpacked(), sounds = (bytes) => all.get(bytes), scene = { calm, fight, sounds, rate: RATE, wait: 0.05 };
  // the bars at which the game says what, a little before or after a bar as it comes
  const asked = [[2.5, { pack: true }], [5.6, { level: 1 }], [9.6, { level: 2 }], [13.4, { level: 3 }], [17.4, { level: 4 }], [23.4, { hurt: true }], [27.7, { hurt: false }], [31.3, { over: true }]];
  let most = 0;
  const weigh = (b) => (b ? b.channels.length : 0) * 4 * 9.43 * 24000, inBar = (b) => 0.13 + b * fight.bar;
  const heard = await playScene({ ...scene, seconds: SECONDS, script: (t, game) => { for (const [b, what] of asked) if (t >= inBar(b)) Object.assign(game, what); }, each: (_, x) => { most = Math.max(most, x.fight.count(fight, weigh)); } });
  const raw = join(work, 'scene.raw');
  wav(raw, heard, 1);
  const peak = Number(/Peak:\s+(-?[\d.]+) dBFS/.exec(ffmpeg(...sound, raw, '-af', 'ebur128=peak=true:framelog=quiet', '-f', 'null', '-').split('True peak:')[1])[1]), gain = PEAK - peak;
  wav(raw, heard, 10 ** (gain / 20));
  ffmpeg(...sound, raw, '-c:a', 'aac', '-b:a', '256k', '-movflags', '+faststart', out);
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
