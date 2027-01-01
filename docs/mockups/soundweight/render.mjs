// `node docs/mockups/soundweight/render.mjs <out dir> [measure] [fight] [film] [--only pulse,rail] [--set soundrest]`: the heavy sounds beside the
// game's own, each through the game's mix in headless Chrome and as loud as the other: their figures (measure.js) and a sheet of
// spectrograms (old left, new right), how clear the warnings stand in the same fight, and the film for the owner's ears. Needs ffmpeg.
import { spawnSync } from 'node:child_process';
import { mkdirSync, writeFileSync } from 'node:fs';
import { dirname, join, resolve } from 'node:path';
import { fileURLToPath } from 'node:url';
import { build } from 'esbuild';
import { chromium } from 'playwright-core';
import { findChrome } from '../../../scripts/shot-lib.mjs';
import { ceiling, loudest, RATE } from './dsp.js';
import { differ, frames, measure, over, thirds } from './measure.js';

const here = dirname(fileURLToPath(import.meta.url)), [dir, ...asked] = process.argv.slice(2), out = resolve(dir);
const only = asked.includes('--only') ? asked[asked.indexOf('--only') + 1].split(',') : null, want = (what) => asked.includes(what);
const set = join(here, '..', asked.includes('--set') ? asked[asked.indexOf('--set') + 1] : 'soundweight'); // another folder's sounds.js and items.js in place of these
const { FIGHT_TITLE = 'THE SAME FIGHT', LONG, NONE = {}, PAIRS, SAMPLES, MINE = PAIRS, WARNED = [['missileWarn', 7.95, 9.3], ['missileWarn urgent', 9.3, 10.1], ['tell', 11.4, 12.8], ['great gun charging', 13.4, 15.4]] } = await import(join(set, 'items.js'));
const chosen = { name: 'set', setup: (b) => { b.onResolve({ filter: /^\.\/(items|sounds)\.js$/ }, ({ path }) => ({ path: join(set, path) })); } };
mkdirSync(out, { recursive: true });
function ffmpeg(args, input) {
  let done;
  for (let go = 0; go < 3; go++) { // it has hung for ever while being fed (twice in some 300)
    done = spawnSync('ffmpeg', ['-nostdin', '-loglevel', 'error', '-y', ...args], { input, maxBuffer: 1e8, timeout: 90000, killSignal: 'SIGKILL' });
    if (!done.error) break;
  }
  if (done.status !== 0) throw new Error(`ffmpeg: ${done.stderr}`);
}
const woven = (ears) => { const x = new Float32Array(ears[0].length * 2); for (let i = 0; i < ears[0].length; i++) { x[2 * i] = ears[0][i]; x[2 * i + 1] = ears[1][i]; } return Buffer.from(x.buffer); };
const wav = (file, ears) => ffmpeg(['-f', 'f32le', '-ar', String(RATE), '-ac', '2', '-i', '-', '-c:a', 'pcm_s16le', file], woven(ears));
const ears = ({ pcm }) => { const b = Buffer.from(pcm, 'base64'), x = new Float32Array(b.buffer.slice(b.byteOffset, b.byteOffset + b.length)), n = x.length / 2; return [0, 1].map((e) => Float32Array.from({ length: n }, (_, i) => x[2 * i + e])); };
const louder = (two, db) => two.map((x) => x.map((v) => v * 10 ** (db / 20)));

/** A spectrogram, 30 Hz to 16 kHz from the foot up, a line every octave from 62 Hz, 70 dB of it; the first `s` seconds. */
function draw(file, two, s, words) {
  const w = 420, h = 190, size = 2048, hop = (s * RATE) / w;
  const all = frames(two.map((x) => x.slice(0, Math.round(s * RATE))), size, hop).slice(0, w).map((p) => Array.from({ length: h }, (_, y) => { const k = (30 * (16000 / 30) ** (1 - y / h)) / (RATE / size), a = Math.max(1, Math.floor(k)); return 10 * Math.log10((p[a] + (p[a + 1] - p[a]) * (k % 1)) * Math.max(1, k / 9) + 1e-20); })), top = Math.max(...all.flat());
  const rgb = Buffer.alloc(w * h * 3), lines = [62.5, 125, 250, 500, 1000, 2000, 4000, 8000].map((f) => Math.round(h * (1 - Math.log(f / 30) / Math.log(16000 / 30))));
  for (let y = 0; y < h; y++) for (let x = 0; x < w; x++) { const v = Math.max(0, 1 + ((all[x]?.[y] ?? -999) - top) / 70), g = lines.includes(y) ? 34 : 0; [3 * v, 3 * v - 1, 3 * v - 2].forEach((c, i) => { rgb[3 * (y * w + x) + i] = Math.max(g, 255 * Math.min(1, Math.max(0, c))); }); }
  ffmpeg(['-f', 'rawvideo', '-pix_fmt', 'rgb24', '-s', `${w}x${h}`, '-i', '-', '-vf', `drawtext=text='${words}':x=w-tw-6:y=6:fontsize=18:fontcolor=white:box=1:boxcolor=black`, file], rgb);
}

const script = (await build({ entryPoints: [join(here, 'page.js')], bundle: true, plugins: [chosen], format: 'iife', write: false, target: 'es2022', logLevel: 'error' })).outputFiles[0].text;
const small = (await build({ entryPoints: ['bake.js'].map((f) => join(here, f)), bundle: true, plugins: [chosen], format: 'esm', minify: true, write: false, target: 'es2022' })).outputFiles[0].text.length;
const browser = await chromium.launch({ executablePath: findChrome(), headless: true, args: ['--disable-audio-output'] });
try {
  let page = null;
  async function fresh() {
    page = await browser.newPage();
    page.on('pageerror', (e) => { console.error(e.message); process.exitCode = 1; });
    await page.addScriptTag({ content: script });
  }
  /** Now and then Chrome never wakes an OfflineAudioContext it was told to stop at an event (seen twice in some 200 renders, on a busy machine): a fresh page does it again. */
  async function ask(what, ...args) {
    for (let go = 1; ; go++) {
      const done = await Promise.race([page.evaluate(([w, a]) => globalThis.soundweight[w](...a), [what, args]), new Promise((ok) => { setTimeout(ok, 20000, null).unref(); })]);
      if (done) return done;
      console.log(`(stuck: ${what} ${String(args[0])}, once more)`);
      if (go === 4) throw new Error('Chrome does not finish it');
      await page.close();
      await fresh();
    }
  }
  await fresh();
  const cost = (await ask('bakeAll')).filter(({ name }) => LONG === undefined || MINE[name]), ms = cost.reduce((n, c) => n + c.ms, 0), bytes = cost.reduce((n, c) => n + c.bytes, 0);
  console.log(`baked ${cost.length} sounds in ${ms.toFixed(0)} ms (the longest ${cost.reduce((a, b) => (a.ms > b.ms ? a : b)).name} ${Math.max(...cost.map((c) => c.ms)).toFixed(0)} ms), ${(bytes / 1e6).toFixed(1)} MB; code ${(small / 1024).toFixed(1)} KB`);
  const gains = Object.fromEntries(Object.keys(PAIRS).map((n) => [n, 1])), long = (name) => LONG?.[name] ?? (/Blast|boom|great/.test(name) ? 4.5 : 2.6), ones = {};
  for (const name of Object.keys(PAIRS)) { // as loud as what it stands for, through the same mix
    const old = ears(await ask('one', name, 'old', long(name), { aim: true })), aim = loudest(old) + (NONE[name] ?? 0);
    let now = null;
    for (let i = 0; i < 4; i++) { now = ears(await ask('one', name, 'new', long(name), { gains })); const off = aim - loudest(now); if (Math.abs(off) < 0.1) break; gains[name] *= 10 ** (off / 20); }
    ones[name] = { old, new: now };
  }
  writeFileSync(join(out, 'gains.json'), JSON.stringify(gains, null, 1));
  if (want('measure')) {
    console.log(`${'sound'.padEnd(12)}     loud  >200  peak crest  <100Hz middle  long  one notes  wide takes start  end  clip`);
    const pics = [];
    for (const name of Object.keys(MINE).filter((n) => !only || only.includes(n))) for (const which of name in NONE ? ['new'] : ['old', 'new']) {
      const x = ones[name][which], m = measure(x), other = ears(await ask('one', name, which, long(name), { gains }, 77)), f = (v, d = 1, w = 5) => v.toFixed(d).padStart(w);
      console.log(name.padEnd(12), which, f(m.loud), f(m.laptop), f(m.peak), f(m.crest), `${f(m.low, 0)}%`, f(m.middle, 0), f(m.long, 2), `${f(m.one, 0, 4)}%`, f(m.notes, 0), f(m.wide, 0), f(differ(thirds(x), thirds(other))), f(m.start, 3), f(m.end, 3), f(m.clipped, 0, 4));
      const file = join(out, `${name}-${which}.png`), s = Math.min(long(name), /Blast|boom|great|missileHit|rail|launch|passing/.test(name) ? 2.4 : 0.8);
      wav(join(out, `${name}-${which}.wav`), x);
      draw(file, x, s, `${name} ${which} ${m.long} s`);
      pics.push(file);
    }
    ffmpeg([...pics.flatMap((p) => ['-i', p]), '-filter_complex', `${pics.map((_, i) => `[${i}]`).join('')}xstack=inputs=${pics.length}:layout=${pics.map((_, i) => `${(i % 4) * 426}_${Math.floor(i / 4) * 196}`).join('|')}[o]`, '-map', '[o]', '-q:v', '3', join(out, 'sheet.jpg')]);
  }
  if (want('measure')) for (const which of ['old', 'new']) { // which is the nearest to which, at one loudness: nobody should have to guess
    const names = Object.keys(MINE).filter((n) => n !== 'youShield' && !(which === 'old' && n in NONE)), even = Object.fromEntries(names.map((n) => [n, thirds(louder(ones[n][which], -20 - loudest(ones[n][which])))]));
    console.log(`nearest, ${which}:`, names.map((a) => { const [d, b] = names.filter((b) => b !== a).map((b) => [differ(even[a], even[b]), b]).sort((x, y) => x[0] - y[0])[0]; return `${a}-${b} ${d.toFixed(1)}`; }).join(', '));
  }
  const fights = {}, apart = {};
  if (want('fight') || want('film')) for (const which of ['old', 'new']) fights[which] = ears(await ask('fight', which, { gains }));
  if (want('fight')) {
    const rest = ['music', 'yours', 'guns', 'hits', 'blasts', 'ships', 'dock'], warned = {};
    for (const which of ['old', 'new']) {
      const warns = ears(await ask('fight', which, { gains, mute: rest })), others = apart[which] = ears(await ask('fight', which, { gains, mute: ['warn'] })), m = measure(fights[which]);
      console.log(`fight ${which}: loudest ${m.loud.toFixed(1)} LUFS, peak ${m.peak.toFixed(1)}, crest ${m.crest.toFixed(1)}, under 100 Hz ${m.low.toFixed(0)}%, clipped ${m.clipped}, render ${(await ask('fight', which, { gains })).cost.toFixed(0)} ms`);
      for (const [name, from, until] of WARNED) { const o = over(warns, others, from, until); (warned[name] ??= []).push(`${which} ${(100 * o.share).toFixed(0)}% by ${o.by.toFixed(1)} dB`); if (which === 'new') warned[name].push(`new over today's rest by ${over(warns, apart.old, from, until).by.toFixed(1)} dB`); }
    }
    for (const [name, both] of Object.entries(warned)) console.log(`  heard over the rest: ${name.padEnd(20)} ${both.join('   ')}`);
  }
  if (want('film')) await film(ask, gains, fights);
} finally {
  await browser.close();
}

/** LUFS of the whole of it, as a broadcaster counts it. */
function whole(two) {
  const done = spawnSync('ffmpeg', ['-hide_banner', '-f', 'f32le', '-ar', String(RATE), '-ac', '2', '-i', '-', '-af', 'ebur128', '-f', 'null', '-'], { input: woven(two), maxBuffer: 1e8 });
  return Number(/I:\s+(-[\d.]+) LUFS(?![\s\S]*I:\s)/.exec(String(done.stderr))[1]);
}
/** Brought to `aim` LUFS by `meter`, its peaks bent under 0.78 (AAC adds some back): the same for old and new, so that neither wins by being louder. */
function levelled(two, aim, meter) {
  if (two[0].every((v) => v === 0)) return two;
  let db = aim - meter(two), x = two;
  for (let i = 0; i < 4; i++) { x = louder(two, db).map((y) => ceiling(y, 0.78)); const off = aim - meter(x); if (Math.abs(off) < 0.1) break; db += off; }
  return x;
}
/** Without what nobody hears at its end: 28 dB under the loudest 20 ms and lower, drawn out over the last 0.12 s. */
function heard(two) {
  if (two[0].every((v) => v === 0)) return two;
  const n = RATE / 50, level = Array.from({ length: Math.floor(two[0].length / n) }, (_, i) => two.reduce((s, x) => s + x.subarray(i * n, i * n + n).reduce((p, v) => p + v * v, 0), 0)), top = Math.max(...level);
  const end = Math.min(two[0].length, (level.findLastIndex((v) => v > top * 10 ** -2.8) + 1) * n + RATE * 0.12);
  return two.map((x) => x.slice(0, end).map((v, i) => v * Math.min(1, (end - i) / (RATE * 0.12))));
}
/** The film: a name with OLD, then with NEW, and the fight both ways; 1280x720 for a phone, and its sound by itself. */
async function film(ask, gains, fights) {
  const parts = [], HEAD = 0.3, GAP = 0.06; // s of silence before the first of a pair, and after each
  for (const [id, title, , , events, loud = -17] of SAMPLES) for (const which of ['old', 'new']) parts.push({ title, which, none: which === 'old' && events.every(([, n]) => n in NONE), head: which === 'old' ? HEAD : 0.12, two: levelled(heard(ears(await ask('sample', id, which, { gains }))), loud, loudest) });
  for (const which of ['old', 'new']) parts.push({ title: FIGHT_TITLE, which, head: 0.4, two: levelled(fights[which], -17, whole) });
  let long = 0.2;
  for (const p of parts) { p.at = long; p.sound = long + p.head; long = p.sound + p.two[0].length / RATE + GAP; }
  const all = [0, 1].map((e) => { const x = new Float32Array(Math.ceil(long * RATE)); for (const p of parts) x.set(p.two[e], Math.round(p.sound * RATE)); return x; });
  wav(join(out, 'samples.wav'), all);
  const words = parts.flatMap((p, i) => {
    const text = (n, v) => { const f = join(out, `words-${n}.txt`); writeFileSync(f, v); return f; }, on = `enable='between(t,${p.at.toFixed(3)},${(p.at + p.head + p.two[0].length / RATE + GAP - 0.001).toFixed(3)})'`;
    return [`drawtext=textfile=${text(`${i}a`, p.title)}:x=(w-tw)/2:y=190:fontsize=72:fontcolor=white:${on}`, `drawtext=textfile=${text(`${i}b`, p.none ? 'NONE TODAY' : p.which.toUpperCase())}:x=(w-tw)/2:y=350:fontsize=170:fontcolor=${p.which === 'old' ? '0x8a93a0' : '0xffb347'}:${on}`];
  });
  ffmpeg(['-f', 'lavfi', '-i', `color=black:s=1280x720:r=30:d=${long.toFixed(3)}`, '-i', join(out, 'samples.wav'), '-vf', words.join(','), '-c:v', 'libx264', '-profile:v', 'main', '-level', '4.0', '-pix_fmt', 'yuv420p', '-crf', '20', '-c:a', 'aac', '-b:a', '160k', '-movflags', '+faststart', '-shortest', join(out, 'samples.mp4')]);
  ffmpeg(['-i', join(out, 'samples.wav'), '-c:a', 'aac', '-b:a', '160k', '-movflags', '+faststart', join(out, 'samples.m4a')]);
  console.log(`film ${long.toFixed(1)} s`);
  for (let i = 0; i < parts.length; i += 2) { const m = i === parts.length - 2 ? whole : loudest; console.log(`  ${parts[i].title.padEnd(28)} at ${parts[i].at.toFixed(1)} s: old ${m(parts[i].two).toFixed(1)}, new ${m(parts[i + 1].two).toFixed(1)} LUFS`); }
}
