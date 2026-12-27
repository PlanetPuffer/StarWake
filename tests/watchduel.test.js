// The last watch's duel, flown (tests/watchkit.js): a hard fight, won by how you fly it and not by what you fly. By tests/tools/watchduel.mjs.
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { ITEMS } from '../src/sim/arsenal.js';
import { SHIPS } from '../src/sim/progress.js';
import { watchFight } from './watchkit.js';

const guns = Object.keys(ITEMS).filter((id) => ITEMS[id].kind === 'primary');
const fights = (n, of) => Array.from({ length: n }, (_, i) => watchFight({ number: 8, seed: i + 1, ...of }));
const won = (list) => list.filter((f) => f.won).length;
const middle = (list) => list.map((f) => f.seconds).sort((a, b) => a - b)[list.length >> 1];

/** Of 20 fights, half improved: how many each hand wins, by the owner's word that a story sector is hard. */
const TERMS = { good: [13, 16], average: [6, 8], weak: [0, 3] };
for (const [hands, [least, most]] of Object.entries(TERMS)) test(`${hands} hands win ${least} to ${most} of 20`, () => {
  const got = fights(60, { hands }), n = won(got) / 3;
  assert.ok(n >= least && n <= most, `${n.toFixed(1)} of 20`);
  assert.ok(got.every((f) => f.won || f.died), 'decided, and never a wait');
  if (hands !== 'good') return;
  const t = middle(got.filter((f) => f.won));
  assert.ok(t >= 60 && t <= 150, `won in ${t.toFixed(0)} s`);
});

for (const ship of Object.keys(SHIPS)) test(`${ship}: a good pilot can beat him in it`, () => {
  const n = won(fights(8, { hands: 'good', ship }));
  assert.ok(n >= 2, `${n} of 8`);
});
for (const primary of guns) test(`${primary}: a good pilot can beat him with it, half improved or as first fitted`, () => {
  const n = [3, 1].map((gunLevel) => won(fights(8, { hands: 'good', primary, gunLevel })));
  assert.ok(n[0] >= 2 && n[1] >= 1, `${n} of 8`);
});
