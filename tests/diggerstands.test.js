// Where the Bloom's digger drills, held to the drawing: src/sim/diggerstands.js is made from that by tests/tools/diggerstands.mjs, and is made anew when the look of what it drills has changed.
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { DIGGER } from '../src/sim/digger.js';
import { DIGGER_MADE, DIGGER_STANDS } from '../src/sim/diggerstands.js';
import { MEETS, SHOT_WAYS, drawnFor, drillPlaces, facesAt, isShot, shotsIn, tablePlaces } from './diggerkit.js';
import { BASES, baseSim, withLoad } from './basefightkit.js';
import { madeFrom, things } from './tools/diggerstands.mjs';

const full = withLoad(BASES.full, 'light'), at = (level) => ({ ...full, lots: Object.fromEntries(Object.entries(full.lots).map(([k, v]) => [k, { ...v, level }])), walls: Object.fromEntries(Object.entries(full.walls).map(([k, v]) => [k, { ...v, level }])) });

for (const level of [3, 2, 1]) test(`at every place it drills from its blades meet the thing as that is drawn, and no more than they are through it (level ${level})`, () => {
  const base = at(level), { places } = drillPlaces(base), drawn = drawnFor(base), off = [], names = new Set(places.map(({ name }) => name));
  assert.ok(names.size >= 25, [...names].join());
  assert.ok(places.length > 90, `${places.length} places`);
  for (const p of places) {
    const { all, ring } = facesAt(p, drawn), near = Math.min(...all), met = ring.filter((v) => v <= MEETS).length;
    if (!(near >= DIGGER.close - 0.5 && near <= MEETS && met >= 3)) off.push(`${p.name} ${p.way}: nearest ${near.toFixed(1)}, ${met} of ${ring.length} meet it`);
  }
  assert.deepEqual(off, [], `${off.length} of ${places.length}`);
});

const fight = (base) => baseSim({ by: 'bloom', size: 'assault', sector: 8, seed: 1, base });
test('at every place of the table a shot of yours strikes it from straight above and from half the other ways at least, whatever else is gone from the base', () => {
  const off = [], had = new Set();
  let all = 0;
  for (const level of [3, 2, 1]) {
    const sim = fight(at(level)), landed = shotsIn(sim);
    for (const p of tablePlaces(sim)) {
      if (level < 3 && (!p.on.stand || p.key === 'tower')) continue;
      had.add(p.key); all++;
      const by = landed(p, true);
      if (!isShot(by)) off.push(`${p.key} ${p.way}: ${by[0] ? '' : 'not from above, '}${by.slice(1).filter(Boolean).length} of ${SHOT_WAYS.length - 1}`);
    }
  }
  assert.deepEqual(Object.keys(DIGGER_STANDS).filter((key) => !had.has(key)), []);
  assert.deepEqual(off, [], `${off.length} of ${all}`);
});

test('nor do its neighbours in a full base hide it where the sim sends it: from straight above and from a quarter of the ways there is a shot, at any level', () => {
  const off = [];
  for (const level of [3, 2, 1]) {
    const { places } = drillPlaces(at(level)), landed = shotsIn(fight(at(level)));
    for (const p of places) { const [above, ...round] = landed(p), n = round.filter(Boolean).length; if (!above || n < round.length / 4) off.push(`${p.name} ${p.way} (level ${level}): ${above ? '' : 'not from above, '}${n} of ${round.length}`); }
  }
  assert.deepEqual(off, []);
});

test('the table is as it was made, and from what is drawn now', () => {
  const stale = [], had = [];
  for (const { name, drawn } of things()) { had.push(name); if (madeFrom(drawn, DIGGER_STANDS[name] ?? []) !== DIGGER_MADE[name]) stale.push(name); }
  assert.deepEqual(stale, [], 'what the digger drills there looks otherwise than when its places were looked for, or they were changed by hand: make them anew with `node tests/tools/diggerstands.mjs`');
  assert.deepEqual(Object.keys(DIGGER_STANDS), had);
});
