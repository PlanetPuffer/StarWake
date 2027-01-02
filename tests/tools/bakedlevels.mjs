// `node tests/tools/bakedlevels.mjs [--write] [--only scatter,rail]`: how loud each baked sound (src/audio/baked/users.js) is beside the game's plain one in its
// place, both through the game's mix in headless Chrome, LUFS of their loudest 0.4 s, a few takes of each averaged, at a weapon's level 1 and 5
// (or light and heavy; a sound of several kinds by `ASKED`, where one number stands for all its sizes, as near to every one as it can be). `--write` puts the levels that make them equal into `BAKED_SHEET` (src/audio/sheet.js). Without it: fails if one is over 0.1 LU off (1 over several sizes).
import { readFileSync, writeFileSync } from 'node:fs';
import { fileURLToPath } from 'node:url';
import { build } from 'esbuild';
import { chromium } from 'playwright-core';
import { findChrome } from '../../scripts/shot-lib.mjs';
import { USERS, soundOf } from '../../src/audio/baked/users.js';

/** The arguments an entry is measured at, where they are not a weapon's level: one level for them all. */
const ASKED = {
  'lockWarn.0': [[0]], 'lockWarn.1': [[1 / 3]], 'lockWarn.2': [[2 / 3]], 'lockWarn.3': [[1]], 'hail.compact': [['compact']], 'hail.hegemony': [['hegemony']],
  'horn.ours': [[true]], 'horn.theirs': [[false]], 'walkerFinds.keep': [[1.3]], 'walkerFinds.fort': [[1]], wardenLamps: [[0.5]],
  'foe.energy': [['energy']], 'foe.kinetic': [['kinetic']], rogueRocketsAway: [[2], [3]], 'boltStrikes.small': [[true]], 'boltStrikes.great': [[false]],
  'hit.shield': [['shield', null], ['shield', 'strong']], 'hit.light': [['light', null]], 'hit.heavy': [['light', 'strong']],
  'hitYou.shield': [[true]], 'hitYou.hull': [[false]], 'dropOnYou.shield': [[true]], 'dropOnYou.hull': [[false]], breach: [[0]], frameBlows: [[true]],
  rogueGreat: [[2.8]], 'broadside.navy': [['compact']], 'broadside.bloom': [['bloom']], 'gateFire.deep': [[1.2, 0]], 'gateFire.thin': [[1, 1]], gateClaps: [[1]], gateRush: [[1, 0.7]],
  'soundLeaves.great': [[true]],   'glassShot.thick': [[true]], 'glassShot.thin': [[false]],
  'explosion.missile': [[0.3], [0.8], [2]], 'explosion.small': [[0.2], [0.6], [1.5], [4], [8], [14], [20]], 'explosion.large': [[21], [30], [40], [66]], 'explosion.great': [[1], [1.5], [4]],
};
const NEAR = 0.1, NEAR_ALL = 1, root = fileURLToPath(new URL('../../', import.meta.url)), sheet = `${root}src/audio/sheet.js`, args = process.argv.slice(2);
const only = args.includes('--only') ? args[args.indexOf('--only') + 1].split(',') : null;
const page = `
import { bake } from './src/audio/baked/bake.js';
import { dice, loudest, RATE } from './src/audio/baked/dsp.js';
import { RATE as FULL, TAIL_RATE } from './src/audio/baked/rates.js';
import { RECIPES } from './src/audio/baked/recipes.js';
import { USERS, soundOf } from './src/audio/baked/users.js';
import { createVoices } from './src/audio/baked/voice.js';
import { createKit } from './src/audio/kit.js';
import { createMix } from './src/audio/mix.js';
import { bakedLevel, levelOf } from './src/audio/sheet.js';
import { SOUNDS } from './src/audio/sounds.js';
const TAKES = 6, START = 0.3, LONG = 3.2, kept = {};
async function play(user, args, baked, level, seed) {
  const ctx = new OfflineAudioContext(2, LONG * RATE, RATE), mix = createMix(ctx, ctx.destination), rnd = dice(seed), { recipe } = USERS[user], own = SOUNDS[soundOf(user)], [x] = args;
  const buffer = (ears, rate) => { const b = ctx.createBuffer(ears.length, ears[0].length, rate); ears.forEach((v, i) => b.copyToChannel(v, i)); return b; };
  const long = typeof own.dur === 'function' ? own.dur(...args) : own.dur;
  if (baked) {
    const { takes, tail } = (kept[recipe] ??= bake(recipe)), voices = createVoices(ctx, mix, { want() {}, ready: () => ({ takes: takes.map((t) => buffer([t], FULL)), tail: buffer(tail, TAIL_RATE), rapid: RECIPES[recipe].rapid }) }, rnd);
    const voice = voices.of(user, Infinity), rate = voices.rate(voice, x);
    voices.play(voice, START, rate, x, mix.open(own.bus, START, voices.long(voice, rate, x), { level }), own.bus, level);
  } else own.play(createKit(ctx, rnd), START, mix.open(own.bus, START, long, { level }), ...args);
  const b = await ctx.startRendering();
  return loudest([0, 1].map((e) => b.getChannelData(e).slice((START - 0.05) * RATE)));
}
async function loud(...what) {
  let sum = 0;
  for (let i = 0; i < TAKES; i++) sum += 10 ** (await play(...what, 1 + i * 101) / 10);
  return 10 * Math.log10(sum / TAKES);
}
const mid = (offs) => (Math.max(...offs) + Math.min(...offs)) / 2;
/** What the entry is to be times for it to be as loud as the plain sound at each of \`asked\`, or as near to all of them as can be. */
async function fit(user, asked) {
  const aims = [], offs = async (by) => { const all = []; for (const [i, a] of asked.entries()) all.push((await loud(user, a, true, bakedLevel(user, ...a) * by)) - aims[i]); return all; };
  for (const a of asked) aims.push(await loud(user, a, false, levelOf(soundOf(user), ...a)));
  const off = await offs(1);
  let by = 1, left = off;
  for (let i = 0; i < 8 && Math.abs(mid(left)) > 0.02; i++) { by *= 10 ** (-mid(left) / 20); left = await offs(by); }
  return { aims, off, by, left };
}
globalThis.levels = async (user, asked) => {
  const out = [];
  for (const some of asked ? [asked] : SOUNDS[user].takes === 0 ? [[[]]] : [[[0]], [[1]]]) out.push({ ...(await fit(user, some)), was: bakedLevel(user, ...some[0]) });
  return out;
};`;
const { outputFiles: [{ text }] } = await build({ stdin: { contents: page, resolveDir: root }, bundle: true, format: 'iife', write: false, target: 'es2022', logLevel: 'error' });
const list = (all, places = 2) => all.map((v) => v.toFixed(places)).join(' ');
let source = readFileSync(sheet, 'utf8'), far = 0;
const browser = await chromium.launch({ executablePath: findChrome(), headless: true, args: ['--disable-audio-output'] });
try {
  const tab = await browser.newPage();
  await tab.addScriptTag({ content: text });
  const lines = [];
  for (const name of Object.keys(USERS)) {
    const key = name.includes('.') ? `'${name}'` : name, old = new RegExp(`\\n  ${key}: ([^\\n]*),`).exec(source.slice(source.indexOf('BAKED_SHEET')))?.[1];
    if (only && !only.includes(name)) { lines.push(`  ${key}: ${old ?? 0.2},`); continue; }
    const asked = ASKED[name], got = await tab.evaluate(([n, a]) => globalThis.levels(n, a), [name, asked]);
    const [one, two] = asked ? [Number(((old ?? 1) * got[0].by).toPrecision(3))] : got.map((g) => Number((g.was * g.by).toPrecision(3)));
    if (got.some((g) => (args.includes('--write') ? g.left : g.off).some((v) => Math.abs(v) > (asked?.length > 1 ? NEAR_ALL : NEAR)))) far++;
    console.log(name.padEnd(14), got.map((g) => `plain ${list(g.aims, 1)} LUFS, baked ${list(g.off)} LU; level times ${g.by.toPrecision(3)} leaves ${list(g.left)}`).join('   |   '));
    lines.push(`  ${key}: ${two === undefined ? one : `[${one}, ${two}]`},`);
  }
  if (args.includes('--write')) writeFileSync(sheet, source.replace(/(BAKED_SHEET = Object\.freeze\(\{\n)[\s\S]*?(\n\}\);)/, (_, a, b) => a + lines.join('\n') + b));
} finally {
  await browser.close();
}
console.log(far ? `${far} too far off` : 'all as loud as the plain ones');
process.exitCode = far ? 1 : 0;
