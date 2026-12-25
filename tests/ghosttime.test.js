// How long a Ghost lasts where it is first met, that no part of it has to go first, and what it takes off a pilot (the Ghost's spec, §6, §9 and §11),
// by bosstimekit.js's pilot, who knows in the dark only what a person can make out. tests/bosstime.test.js has it at 8 and 12.
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { LOADOUTS, loadFights } from './bosstimekit.js';
import { GHOST } from './curvekit.js';
import { averaged } from './fightkit.js';

const { fight } = await loadFights((path) => import(`../src/${path}`));
/** The middle of `n` fights, all of them won. */
function middle(n, name, options) {
  const times = Array.from({ length: n }, (_, k) => fight('ghost', name, { seed: k + 1, ...options }).time).sort((a, b) => a - b);
  assert.ok(times.every(Number.isFinite), `${name}: every one is won`);
  return times[n >> 1];
}

test('the difficulty model has it soft and dark for the shares its fights are', (t) => {
  let steps = 0, dark = 0, soft = 0;
  const watch = (sim, { hidden, ai }) => { steps++; dark += hidden ? 1 : 0; soft += !hidden && ai.soft > 0 ? 1 : 0; };
  for (const name of ['stock', 'half', 'rail']) for (const sector of [5, 12]) for (const seed of [1, 2, 3]) fight('ghost', name, { sector, seed, watch });
  const shares = { dark: dark / steps, soft: soft / (steps - dark) };
  t.diagnostic(`dark ${shares.dark.toFixed(3)}, soft ${shares.soft.toFixed(3)} of the rest`);
  for (const what of ['dark', 'soft']) assert.ok(Math.abs(shares[what] - GHOST[what]) < 0.06, `${what}: ${shares[what].toFixed(3)}`);
});

test('where it is first met, at sector 5, it lasts every fully upgraded loadout 30 to 60 s, and a stock ship no more than 150', (t) => {
  const times = [...Object.keys(LOADOUTS), 'stock'].map((name) => [name, middle(3, name, { sector: 5 })]);
  t.diagnostic(times.map(([name, s]) => `${name} ${s.toFixed(1)}`).join(', '));
  for (const [name, s] of times) assert.ok(s >= 30 && s <= (name === 'stock' ? 150 : 60), `${name}: ${s.toFixed(1)} s`);
});

for (const first of ['veilmast', 'drive', 'tailgun', 'nose']) {
  test(`going for its ${first} first beats it too: a stock ship in 150 s, an upgraded one in 60`, (t) => {
    const stock = middle(5, 'stock', { sector: 8, first }), rail = middle(3, 'rail', { sector: 8, first });
    t.diagnostic(`stock ${stock.toFixed(1)}, rail ${rail.toFixed(1)}`);
    assert.ok(stock <= 150 && rail <= 60 && rail >= 30, `stock ${stock.toFixed(1)}, rail ${rail.toFixed(1)}`);
  });
}

test('one who circles it and never dodges loses 60 of hull a minute and more in every phase, one who dodges 15 at most', (t) => {
  for (const phase of [1, 2, 3]) {
    const [strafer, ace] = ['strafer', 'ace'].map((pilot) => averaged('ghost', phase, pilot));
    t.diagnostic(`phase ${phase}: ${strafer.hull.toFixed(0)} of ${strafer.taken.toFixed(0)}, ${ace.hull.toFixed(1)} of ${ace.taken.toFixed(0)}`);
    assert.ok(strafer.hull >= 60 && ace.hull <= 15, `phase ${phase}: ${strafer.hull.toFixed(0)}, ${ace.hull.toFixed(1)}`);
  }
});
