// `node docs/mockups/soundarc/film.mjs <out dir> [--levels]`: the electric sounds for the owner's ears: each as the game has it, then in each way,
// through the game's own mix in headless Chrome and as loud as each other, and one fight in each way (electric.mp4, 1280x720). `--levels` first
// measures how loud each must play to be as loud as today (levels.js, for sheet.js once a way is picked). Needs ffmpeg.
import { spawnSync } from 'node:child_process';
import { mkdirSync, writeFileSync } from 'node:fs';
import { dirname, join, resolve } from 'node:path';
import { fileURLToPath } from 'node:url';
import { build } from 'esbuild';
import { chromium } from 'playwright-core';
import { findChrome } from '../../../scripts/shot-lib.mjs';
import { ceiling, loudest, RATE } from '../../../src/audio/baked/dsp.js';
import { SHOWN } from './items.js';
import { WAYS } from './ways.js';

const here = dirname(fileURLToPath(import.meta.url)), out = resolve(process.argv[2]), AIM = -17; // LUFS
mkdirSync(out, { recursive: true });
function ffmpeg(args, input) {
  const done = spawnSync('ffmpeg', ['-hide_banner', '-y', ...args], { input, maxBuffer: 1e9 });
  if (done.status !== 0) throw new Error(`ffmpeg: ${String(done.stderr).slice(-2000)}`);
  return String(done.stderr);
}
const woven = (two) => { const x = new Float32Array(two[0].length * 2); two.forEach((ear, e) => ear.forEach((v, i) => { x[2 * i + e] = v; })); return Buffer.from(x.buffer); };
const PCM = ['-f', 'f32le', '-ar', String(RATE), '-ac', '2', '-i', '-'];
/** LUFS of the whole of it, as a broadcaster counts it. */
const whole = (two) => Number(/I:\s+(-[\d.]+) LUFS(?![\s\S]*I:\s)/.exec(ffmpeg([...PCM, '-af', 'ebur128', '-f', 'null', '-'], woven(two)))[1]);
const louder = (two, db) => two.map((x) => x.map((v) => v * 10 ** (db / 20)));
const peak = (two) => 20 * Math.log10(Math.max(...two.map((x) => x.reduce((m, v) => Math.max(m, Math.abs(v)), 0))));
/** Brought to `AIM` by `meter`, its peaks bent under 0.78 (AAC adds some back), so that none wins by being louder. */
function levelled(two, meter) {
  let db = AIM - meter(two), x = two;
  for (let i = 0; i < 6; i++) { x = louder(two, db).map((y) => ceiling(y, 0.78)); const off = AIM - meter(x); if (Math.abs(off) < 0.03) break; db += off; }
  return x;
}
/** Its first `s` seconds, drawn out over the last 0.15. */
const upTo = (two, s) => two.map((x) => x.slice(0, Math.round(s * RATE)).map((v, i, a) => v * Math.min(1, (a.length - i) / (RATE * 0.15))));

const page = async () => (await build({ entryPoints: [join(here, 'page.js')], bundle: true, format: 'iife', write: false, target: 'es2022', logLevel: 'error' })).outputFiles[0].text;
const browser = await chromium.launch({ executablePath: findChrome(), headless: true, args: ['--disable-audio-output'] });
try {
  let tab = null, script = await page();
  const fresh = async () => { await tab?.close(); tab = await browser.newPage(); tab.on('pageerror', (e) => { console.error(e.message); process.exitCode = 1; }); await tab.addScriptTag({ content: script }); };
  /** Now and then Chrome never wakes an OfflineAudioContext (see soundweight/render.mjs): a fresh page does it again. */
  async function ask(what, ...args) {
    for (let go = 0; go < 4; go++) {
      const done = await Promise.race([tab.evaluate(([w, a]) => globalThis.soundarc[w](...a), [what, args]), new Promise((ok) => { setTimeout(ok, 60000, null).unref(); })]);
      if (done) { const b = Buffer.from(done.pcm, 'base64'), x = new Float32Array(b.buffer.slice(b.byteOffset, b.byteOffset + b.length)); return [0, 1].map((e) => Float32Array.from({ length: x.length / 2 }, (_, i) => x[2 * i + e])); }
      console.log(`(stuck: ${what} ${args[0]}, once more)`);
      await fresh();
    }
    throw new Error('Chrome does not finish it');
  }
  await fresh();
  if (process.argv.includes('--levels')) {
    const levels = {};
    for (const [id] of SHOWN) for (const x of id === 'arcburst' ? [0] : [0, 1]) {
      const aim = loudest(await ask('sample', id, [[0, x]], null));
      for (const way of Object.keys(WAYS)) {
        let g = 0.3, off = 0;
        for (let i = 0; i < 5; i++) { off = aim - loudest(await ask('sample', id, [[0, x]], way, { [id]: g })); if (Math.abs(off) < 0.05) break; g *= 10 ** (off / 20); }
        const at = (levels[way] ??= {});
        at[id] = id === 'arcburst' ? +g.toPrecision(3) : [...(at[id] ?? []), +g.toPrecision(3)];
        console.log(`${way} ${id} ${x}: ${g.toPrecision(3)}, off ${off.toFixed(2)} dB`);
      }
    }
    writeFileSync(join(here, 'levels.js'), `// How loud each plays to be as loud as today (sheet.js BAKED_SHEET), by \`film.mjs --levels\`, never by hand.\nexport const LEVELS = ${JSON.stringify(levels).replace(/"(\w+)":/g, ' $1: ').replace(/,/g, ', ').replace(/,\s+/g, ', ').replace(/:\s+/g, ': ')};\n`);
    script = await page();
    await fresh();
  }
  const parts = [], all = [[null, 'OLD'], ...Object.entries(WAYS).map(([way, { title }], i) => [way, `WAY ${i + 1}: ${title}`])];
  for (const [id, title, times] of SHOWN) for (const [way, label] of all) parts.push({ title, label, head: way ? 0.2 : 0.4, meter: loudest, two: levelled(upTo(await ask('sample', id, times, way), { arc: 3, arcburst: 3.2, emp: 5 }[id]), loudest) });
  for (const [way, label] of all.slice(1)) parts.push({ title: 'THE SAME FIGHT', note: 'only the electric guns are new', label, head: 0.4, meter: whole, two: levelled(upTo(await ask('fight', way), 10.4), whole) });
  let long = 0.2;
  for (const p of parts) { p.at = long; p.sound = long + p.head; long = p.sound + p.two[0].length / RATE + 0.06; p.until = long; }
  const sound = [0, 1].map((e) => { const x = new Float32Array(Math.ceil(long * RATE)); for (const p of parts) x.set(p.two[e], Math.round(p.sound * RATE)); return x; });
  ffmpeg([...PCM, '-c:a', 'pcm_s16le', join(out, 'electric.wav')], woven(sound));
  const words = parts.flatMap((p, i) => {
    const line = (n, v, y, size, color) => { const f = join(out, `words-${i}${n}.txt`); writeFileSync(f, v); return `drawtext=textfile=${f}:x=(w-tw)/2:y=${y}:fontsize=${size}:fontcolor=${color}:enable='between(t,${p.at.toFixed(3)},${(p.until - 0.001).toFixed(3)})'`; };
    return [line('a', p.title, 190, 72, 'white'), line('b', p.label, 350, p.label.length > 3 ? 96 : 170, p.label === 'OLD' ? '0x8a93a0' : '0xffb347'), ...(p.note ? [line('c', p.note, 560, 36, '0x8a93a0')] : [])];
  });
  ffmpeg(['-f', 'lavfi', '-i', `color=black:s=1280x720:r=30:d=${long.toFixed(3)}`, '-i', join(out, 'electric.wav'), '-vf', words.join(','), '-c:v', 'libx264', '-profile:v', 'main', '-level', '4.0', '-pix_fmt', 'yuv420p', '-crf', '20', '-c:a', 'aac', '-b:a', '192k', '-movflags', '+faststart', '-shortest', join(out, 'electric.mp4')]);
  console.log(`film ${long.toFixed(1)} s`);
  for (const p of parts) console.log(`  ${p.title.padEnd(15)} ${p.label.padEnd(18)} at ${p.at.toFixed(1)} s: ${p.meter(p.two).toFixed(2)} LUFS, peak ${peak(p.two).toFixed(1)} dB`);
} finally {
  await browser.close();
}
