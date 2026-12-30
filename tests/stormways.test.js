// Every way to beat a Storm Fort wins, and shooting at it from far off is the slowest (docs/superpowers/specs/2026-12-25-storm-fort-design.md §3): flown by
// a pilot with the ship you start with, who sees two of every three attacks in time (stormways.js).
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { LOADOUTS } from './bosstimekit.js';
import { WAYS, flyStorm, strongFight } from './stormways.js';

const LATE = 1 / 3, LONGEST = 480;
const flown = Object.fromEntries(Object.keys(WAYS).map((way) => [way, [1, 2, 3].map((seed) => flyStorm(way, { sector: 4, seed, misses: LATE, limit: LONGEST }))]));
const say = (fights) => fights.map((f) => (f.time === Infinity ? `${f.died ? 'fell' : 'stood'} at ${f.for.toFixed(0)}, ${(100 * f.left).toFixed(0)}% left` : f.time.toFixed(0))).join('; ');

for (const way of Object.keys(WAYS).filter((w) => w !== 'sniper')) test(`${way}: a stock ship can win so`, (t) => {
  t.diagnostic(say(flown[way]));
  assert.ok(flown[way].some((f) => f.time < Infinity), say(flown[way]));
});

const mean = (fights) => fights.reduce((n, f) => n + f.time, 0) / fights.length;

test('its bubble slows a stock ship outside, and never stops it: under five minutes, and under seven from as far off as its gun reaches', (t) => {
  const outside = [1, 2, 3].map((seed) => flyStorm('outside', { sector: 4, seed, misses: LATE, limit: LONGEST, whole: true })); // timed to its end, whatever the pilot lost
  t.diagnostic(`${say(outside)} against ${say(flown.sniper)}`);
  assert.ok(mean(outside) <= 300, say(outside));
  assert.ok(mean(flown.sniper) <= 400, say(flown.sniper));
});

test('no way is the only one: the quickest is not three times as quick as the slowest that stays in the fight, and farthest off is slowest of all', () => {
  const pace = (way) => flown[way].reduce((n, f) => n + (1 - f.left) / f.for, 0) / flown[way].length; // the share of its hull a second
  const paces = Object.fromEntries(Object.keys(WAYS).map((way) => [way, pace(way)])), near = Object.entries(paces).filter(([way]) => way !== 'sniper').map(([, v]) => v);
  assert.ok(Math.max(...near) < 3 * Math.min(...near), JSON.stringify(paces));
  assert.ok(near.every((v) => v > paces.sniper), JSON.stringify(paces));
});

test('nor is it the quickest of the ways outside with every gun fully upgraded, whose shots reach that far', (t) => {
  const strong = (way) => [1, 2, 3, 4, 5, 6, 7, 8, 9].map((seed) => flyStorm(way, { name: 'rail', sector: 12, seed, misses: LATE, limit: LONGEST })), far = strong('sniper'), near = strong('outside');
  t.diagnostic(`${say(far)} against ${say(near)}`);
  assert.ok(mean(far) > mean(near), `${say(far)} against ${say(near)}`);
});

test('fully upgraded at sector 12, every ship lives to see its great strike or has it dead first, and most see all it does', (t) => {
  for (const misses of [null, LATE]) { // one who never dodges, its hull never out, and one who does, with its own
    const fights = Object.keys(LOADOUTS).map((name) => [name, strongFight(name, { misses, mortal: misses !== null })]);
    const missed = fights.map(([name, { first }]) => [name, ['dart', 'bolt', 'wall', 'surge', 'chain', 'strike', 'great'].filter((what) => !(what in first))]).filter(([, whats]) => whats.length > 0);
    t.diagnostic(`${misses === null ? 'never dodging' : 'dodging'}: ${fights.map(([name, f]) => `${name} ${f.died ? 'fell' : f.time.toFixed(0)}`).join(', ')}; not seen: ${missed.map(([name, whats]) => `${name} ${whats}`).join('; ') || 'nothing'}`);
    for (const [name, f] of fights) assert.ok(!f.died && f.time < Infinity, `${name} fell`);
    assert.ok(missed.length <= 2, missed.join('; '));
  }
});

for (const sector of [4, 8, 12]) test(`at sector ${sector} its last stage outlasts one round of its cloud: the great one strikes at every fully upgraded ship twice at least, and that stage is longer than the one before`, (t) => {
  const fights = Object.keys(LOADOUTS).map((name) => [name, strongFight(name, { sector })]), said = fights.map(([name, f]) => `${name} ${f.greats} (${f.marks.slice(0, 2).map((s) => s.toFixed(0)).join(', ')} of ${f.time.toFixed(0)} s)`).join('; ');
  t.diagnostic(said);
  for (const [, { greats, marks, time }] of fights) assert.ok(greats >= 2 && time - marks[1] > marks[1] - marks[0] && marks[0] > 7, said);
});
