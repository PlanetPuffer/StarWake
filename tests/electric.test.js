// No electric sound scratches, baked or as the plain sound that stands in for it, by the four figures of tests/tools/scratch.js: each
// stays under the worst of the liked guns (pulse, mass driver, rail), but for its jumps, where the approved electric ones set the
// limit: the arc burst for a small one, the EMP for a great one, and one more for each blow of a run after its first. `PRINT=1` prints them, and how loud each plain one is.
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { USERS } from '../src/audio/baked/users.js';
import { loudest, RATE } from '../src/audio/baked/dsp.js';
import { baked, plain } from './warnfight.js';
import { scratch } from './tools/scratch.js';

/** What `user` plays, dry: its takes, one after another, at its rate. */
function dry({ recipe, rate, run }, first) {
  const { takes } = baked(recipe), n = [run?.n ?? 1].flat()[0], gap = run?.gap ?? 0, x = new Float32Array(Math.ceil(((n - 1) * gap + takes[0].length / RATE / rate) * RATE));
  for (let k = 0; k < n; k++) {
    const take = takes[(first + k) % takes.length], from = Math.round(k * gap * RATE), loud = (run?.fall ?? 1) ** k;
    for (let i = 0; i * rate < take.length - 1 && from + i < x.length; i++) { const at = Math.floor(i * rate), part = i * rate - at; x[from + i] += loud * (take[at] * (1 - part) + take[at + 1] * part); }
  }
  return x;
}
const KEYS = ['late3', 'flat', 'rough', 'jumps'];
const mean = (all) => Object.fromEntries(KEYS.map((k) => [k, all.reduce((n, v) => n + v[k], 0) / all.length]));
const ofBaked = (user) => mean([0, 1, 2].map((k) => scratch(dry(USERS[user], k))));
const say = (name, f, more = '') => process.env.PRINT && console.log(`${name.padEnd(26)}${f.late3.toFixed(1).padStart(7)} dB ${f.flat.toFixed(2)} ${f.rough.toFixed(1).padStart(5)} ${f.jumps.toFixed(1).padStart(5)} ${more}`);

const liked = ['blaster', 'massdriver', 'rail'].map(ofBaked), WORST = Object.fromEntries(KEYS.map((k) => [k, Math.max(...liked.map((v) => v[k]))]));
const jumps = (name, blow) => Math.max(...[0, 1, 2].map((k) => scratch(dry(USERS[name], k), blow).jumps)), JUMPS = { small: jumps('arcburst', 0), great: jumps('emp', 0.26) }; // the EMP's blow comes after its pull
say('the liked, at worst', WORST);
test('a small one may jump twice, a great one three times', () => assert.deepEqual(JUMPS, { small: 2, great: 3 }));
/** Every electric sound: its name, what it is asked with, its size, and its entry in `USERS`, or null for one that is held for as long as it is asked and so made as it plays. */
const ELECTRIC = [
  ['chainRuns', [], 'small', 'chainRuns'], ['boltStrikes', [true], 'small', 'boltStrikes.small'], ['zapped', [], 'small', 'zapped'], ['ballCrackle', [], 'small', 'ballCrackle'], ['rogueShock', [], 'small', 'rogueShock'],
  ['boltStrikes', [false], 'great', 'boltStrikes.great'], ['surgeGoes', [], 'great', 'surgeGoes'], ['thunderClaps', [], 'great', 'thunderClaps'], ['greatStrike', [], 'great', 'greatStrike'],
  ['bubbleBursts', [], 'great', 'bubbleBursts'], ['rogueBoltStrikes', [], 'great', 'rogueBoltStrikes'], ['arcStrikes', [], 'great', 'arcStrikes'], ['boltStrike', [], 'great', 'boltStrike'],
  ['stormGathers', [3], 'great', null], ['coilFalls', [], 'great', null], ['rogueBeamBurns', [2, 0], 'small', null], ['rogueBeamBurns', [2, 1], 'small', null], ['rogueLampsBurn', [1.5], 'small', null],
  ['arcFills', [2], 'small', null], ['arcDies', [], 'small', null], ['boltTell', [2], 'small', null],
];
for (const [name, args, size, user] of ELECTRIC) test(`${name}(${args}) does not scratch`, () => {
  const x = plain(name, args), all = [[`${name}(${args}) plain`, scratch(x)], ...(user && USERS[user] ? [[`${user} baked`, ofBaked(user)]] : [])];
  for (const [what, f] of all) say(what, f, what.endsWith('plain') ? `${loudest([x]).toFixed(1)} LUFS` : '');
  if (user) assert.ok(USERS[user], `${user} has a recipe`);
  for (const [what, f] of all) for (const k of KEYS) {
    const most = k === 'jumps' ? JUMPS[size] + (USERS[user]?.run?.n ?? 1) - 1 : WORST[k];
    assert.ok(f[k] <= most, `${what}, ${k}: ${f[k].toFixed(2)}, at most ${most.toFixed(2)}`);
  }
});
