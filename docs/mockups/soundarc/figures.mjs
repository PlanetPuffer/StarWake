// `node docs/mockups/soundarc/figures.mjs [--wav <dir>]`: how scratchy each electric sound is (measure.js), as the game has it and in each way, beside
// the guns the owner likes; and how far each is from every other gun (the gate: 10 dB). No browser.
import { spawnSync } from 'node:child_process';
import { join } from 'node:path';
import { bake, bytesOf } from '../../../src/audio/baked/bake.js';
import { loudest, RATE } from '../../../src/audio/baked/dsp.js';
import { RECIPES } from '../../../src/audio/baked/recipes.js';
import { USERS } from '../../../src/audio/baked/users.js';
import { differ, frames, measure, thirds } from '../soundweight/measure.js';
import { scratch } from './measure.js';
import { WAYS } from './ways.js';

const IDS = ['arc', 'arcburst', 'emp'], LIKED = ['blaster', 'massdriver', 'rail'], f = (v, d = 1, w = 7) => v.toFixed(d).padStart(w);
/** What `user` plays at level 1, dry: its takes, one after another, at its rate. */
export function dry({ recipe, rate, run }, { takes }, first = 0) {
  const gap = run?.gap ?? 0, n = run?.n[0] ?? 1, hold = run?.hold, out = new Float32Array(Math.ceil(((n - 1) * gap + takes[0].length / RATE / rate) * RATE));
  for (let k = 0; k < n; k++) { const x = takes[(first + k) % takes.length], from = Math.round(k * gap * RATE), g = (run?.fall ?? 1) ** k; for (let i = 0; i * rate < x.length - 1 && from + i < out.length; i++) { const p = i * rate, j = p | 0; out[from + i] += g * (x[j] + (x[j + 1] - x[j]) * (p - j)) * (hold ? Math.min(1, Math.max(0, 1 - (i / RATE - hold) / 0.09)) : 1); } }
  return out;
}
/** Shares of its power under 100 Hz and over 1 kHz, and what a laptop's speaker leaves of it, dB: the gates of tests/bakedmix.test.js. */
export const shares = (x) => { const y = new Float32Array(x.length + RATE / 10), all = (y.set(x), frames([y, y], 2048, 512)), sum = (a, b) => all.reduce((n, p) => { for (let k = Math.max(1, Math.round((a * 2048) / RATE)); k < (b * 2048) / RATE && k < 1024; k++) n += p[k]; return n; }, 0); return [sum(20, 100) / sum(20, 20000), sum(1000, 20000) / sum(20, 20000), measure([y, y]).laptop]; };
const made = new Map(), get = (recipe, book) => { const k = `${recipe} ${Object.keys(WAYS).find((w) => WAYS[w].recipes === book)}`; if (!made.has(k)) made.set(k, bake(recipe, 1, book)); return made.get(k); };
const at20 = (x) => { const by = 10 ** ((-20 - loudest([x], 0.1)) / 20); return thirds([x.map((v) => v * by), new Float32Array(x.length)]); };
const show = (label, take, start, strikes) => { const all = take.map((x) => scratch(x, start, strikes)), m = Object.fromEntries(Object.keys(all[0]).map((k) => [k, all.reduce((n, v) => n + v[k], 0) / all.length])); console.log(label.padEnd(18), f(m.over3), f(m.over6), f(m.late3), f(m.late6), f(m.hiss, 3), f(m.flat, 3), f(m.rough, 2), f(m.jumps, 1), f(m.hard, 1), f(m.crest), f(take[0].length / RATE, 2)); };
if (process.argv[1].endsWith('figures.mjs')) {
  console.log('                     >3kHz   >6kHz  after 30 ms:3,6   hiss s   flat   rough  jumps  crests   crest  long');
  const sounds = (users, book, ids) => Object.fromEntries(ids.map((id) => { const b = get(users[id].recipe, book), n = Math.min(3, b.takes.length); return [id, Array.from({ length: n }, (_, k) => dry(users[id], b, k))]; }));
  const now = sounds(USERS, RECIPES, Object.keys(USERS)), others = Object.keys(USERS).filter((id) => !IDS.includes(id)), pictures = Object.fromEntries(Object.entries(now).map(([id, t]) => [id, at20(t[0])]));
  for (const id of [...LIKED, ...IDS]) show(id, now[id], 0, Array.from({ length: (USERS[id].run?.n[0] ?? 1) - 1 }, (_, k) => (k + 1) * USERS[id].run.gap));
  const game = { users: USERS, recipes: RECIPES };
  for (const [name, way] of Object.entries({ game, ...WAYS })) {
    const mine = sounds(way.users, way.recipes, IDS), seen = Object.fromEntries(IDS.map((id) => [id, at20(mine[id][0])]));
    if (way !== game) for (const id of IDS) show(`${name} ${id}`, mine[id], way.blow[id] ?? 0, way.strikes[id]);
    console.log(`  apart: ${IDS.map((id) => { const far = [...others.map((o) => [differ(seen[id], pictures[o]), o]), ...IDS.filter((o) => o !== id).map((o) => [differ(seen[id], seen[o]), `its own ${o}`])].sort((a, b) => a[0] - b[0]); return `${id} ${far.slice(0, 2).map(([d, o]) => `${d.toFixed(1)} ${o}`).join(', ')}`; }).join(' | ')}; ${(IDS.reduce((n, id) => n + bytesOf(get(way.users[id].recipe, way.recipes)), 0) / 1e6).toFixed(1)} MB`);
    if (way !== game) for (const id of IDS) { const { low, air } = way.recipes[id], t = get(id, way.recipes).takes.map(shares), far = (i, v) => t.map((s) => s[i]).sort((a, b) => Math.abs(b - v) - Math.abs(a - v))[0]; console.log(`  ${id}: under 100 Hz ${far(0, low).toFixed(2)} (asked ${low}), over 1 kHz ${far(1, air).toFixed(2)} (asked ${air}), on a laptop ${Math.min(...t.map((s) => s[2])).toFixed(1)} dB (gate -6)`); }
    const to = process.argv.indexOf('--wav');
    if (to > 0) for (const id of IDS) spawnSync('ffmpeg', ['-loglevel', 'error', '-y', '-f', 'f32le', '-ar', String(RATE), '-ac', '1', '-i', '-', join(process.argv[to + 1], `${name}-${id}.wav`)], { input: Buffer.from(mine[id][0].buffer) });
  }
}
