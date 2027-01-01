// `node tests/tools/bakedlevels.mjs [--write] [--only scatter,rail]`: how loud each baked sound (src/audio/baked/users.js) is beside the game's plain one in its
// place, both through the game's mix in headless Chrome, LUFS of their loudest 0.4 s, a few takes of each averaged, at a weapon's level 1 and 5
// (or light and heavy). `--write` puts the levels that make them equal into `BAKED_SHEET` (src/audio/sheet.js). Without it: fails if one is over 0.1 LU off.
import { readFileSync, writeFileSync } from 'node:fs';
import { fileURLToPath } from 'node:url';
import { build } from 'esbuild';
import { chromium } from 'playwright-core';
import { findChrome } from '../../scripts/shot-lib.mjs';
import { USERS } from '../../src/audio/baked/users.js';

const NEAR = 0.1, root = fileURLToPath(new URL('../../', import.meta.url)), sheet = `${root}src/audio/sheet.js`, args = process.argv.slice(2);
const only = args.includes('--only') ? args[args.indexOf('--only') + 1].split(',') : null;
const page = `
import { bake } from './src/audio/baked/bake.js';
import { dice, loudest, RATE } from './src/audio/baked/dsp.js';
import { RATE as FULL, TAIL_RATE } from './src/audio/baked/rates.js';
import { RECIPES } from './src/audio/baked/recipes.js';
import { USERS } from './src/audio/baked/users.js';
import { createVoices } from './src/audio/baked/voice.js';
import { createKit } from './src/audio/kit.js';
import { createMix } from './src/audio/mix.js';
import { at, BAKED_SHEET, levelOf } from './src/audio/sheet.js';
import { SOUNDS } from './src/audio/sounds.js';
const TAKES = 6, START = 0.3, LONG = 3.2, kept = {};
async function play(name, x, baked, level, seed) {
  const ctx = new OfflineAudioContext(2, LONG * RATE, RATE), mix = createMix(ctx, ctx.destination), rnd = dice(seed), { recipe } = USERS[name], own = SOUNDS[name];
  const buffer = (ears, rate) => { const b = ctx.createBuffer(ears.length, ears[0].length, rate); ears.forEach((v, i) => b.copyToChannel(v, i)); return b; };
  const long = typeof own.dur === 'function' ? own.dur(x) : own.dur;
  if (baked) {
    const { takes, tail } = (kept[recipe] ??= bake(recipe)), voices = createVoices(ctx, mix, { want() {}, ready: () => ({ takes: takes.map((t) => buffer([t], FULL)), tail: buffer(tail, TAIL_RATE), rapid: RECIPES[recipe].rapid }) }, rnd);
    const voice = voices.of(name, Infinity), rate = voices.rate(voice, x);
    voices.play(voice, START, rate, x, mix.open(own.bus, START, voices.long(voice, rate, x), { level }), own.bus, level);
  } else own.play(createKit(ctx, rnd), START, mix.open(own.bus, START, long, { level }), x);
  const b = await ctx.startRendering();
  return loudest([0, 1].map((e) => b.getChannelData(e).slice((START - 0.05) * RATE)));
}
async function loud(...what) {
  let sum = 0;
  for (let i = 0; i < TAKES; i++) sum += 10 ** (await play(...what, 1 + i * 101) / 10);
  return 10 * Math.log10(sum / TAKES);
}
globalThis.levels = async (name) => {
  const own = SOUNDS[name], out = [];
  for (const x of own.takes === 0 ? [undefined] : [0, 1]) {
    const aim = await loud(name, x, false, levelOf(name, x)), was = at(BAKED_SHEET[name], x);
    const off = (await loud(name, x, true, was)) - aim;
    let level = was, left = off;
    for (let i = 0; i < 8 && Math.abs(left) > 0.02; i++) { level *= 10 ** (-left / 20); left = (await loud(name, x, true, level)) - aim; }
    out.push({ aim, off, level, left });
  }
  return out;
};`;
const { outputFiles: [{ text }] } = await build({ stdin: { contents: page, resolveDir: root }, bundle: true, format: 'iife', write: false, target: 'es2022', logLevel: 'error' });
let source = readFileSync(sheet, 'utf8'), far = 0;
const browser = await chromium.launch({ executablePath: findChrome(), headless: true, args: ['--disable-audio-output'] });
try {
  const tab = await browser.newPage();
  await tab.addScriptTag({ content: text });
  const lines = [];
  for (const name of Object.keys(USERS)) {
    const old = new RegExp(`\\n  ${name}: ([^\\n]*),`).exec(source.slice(source.indexOf('BAKED_SHEET')))?.[1];
    if (only && !only.includes(name)) { lines.push(`  ${name}: ${old ?? 0.2},`); continue; }
    const got = await tab.evaluate((n) => globalThis.levels(n), name), [one, two] = got.map((g) => Number(g.level.toPrecision(3)));
    if (got.some((g) => Math.abs(args.includes('--write') ? g.left : g.off) > NEAR)) far++;
    console.log(name.padEnd(14), got.map((g) => `plain ${g.aim.toFixed(1)} LUFS, baked ${g.off.toFixed(2).padStart(6)} LU; level ${g.level.toPrecision(3)} leaves ${g.left.toFixed(2)}`).join('   |   '));
    lines.push(`  ${name}: ${two === undefined ? one : `[${one}, ${two}]`},`);
  }
  if (args.includes('--write')) writeFileSync(sheet, source.replace(/(BAKED_SHEET = Object\.freeze\(\{\n)[\s\S]*?(\n\}\);)/, (_, a, b) => a + lines.join('\n') + b));
} finally {
  await browser.close();
}
console.log(far ? `${far} over ${NEAR} LU off` : 'all as loud as the plain ones');
process.exitCode = far ? 1 : 0;
