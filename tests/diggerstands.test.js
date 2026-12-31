// Where the Bloom's digger drills, held to the drawing: src/sim/diggerstands.js is made from that by tests/tools/diggerstands.mjs, and is made anew when the look of what it drills has changed.
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { DIGGER } from '../src/sim/digger.js';
import { DIGGER_MADE, DIGGER_STANDS } from '../src/sim/diggerstands.js';
import { MEETS, SHOT_WAYS, drawnFor, drillPlaces, facesAt, isShot, shotsIn, tablePlaces } from './diggerkit.js';
import { BASES, baseSim, withLoad } from './basefightkit.js';
import { madeFrom, things } from './tools/diggerstands.mjs';

// (Of the guns that lie outside the wall there, one of each kind is put inside: it goes for nothing out there.)
const full = withLoad({ ...BASES.full, spots: { ...BASES.full.spots, i2: { id: 'fieldgun', level: 3 }, i5: { id: 'flak', level: 3 }, i8: { id: 'popup', level: 3 } } }, 'light'), at = (level) => ({ ...full, lots: Object.fromEntries(Object.entries(full.lots).map(([k, v]) => [k, { ...v, level }])), walls: Object.fromEntries(Object.entries(full.walls).map(([k, v]) => [k, { ...v, level }])) });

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

// By itself every place is open from half of the ways (above). In a full base what stands beside a thing shuts more of them, and nothing the sim could ask simply would spare it that: the places with the fewest have
// the tower or a next lot 13 to 16 units off, but others a wall as far off as 46. So this is what was found, over levels I to III: 6 of 24 at the worst (the builders' yard's side to the lot beside it), under half at 36 of 386.
test('nor do its neighbours in a full base hide it where the sim sends it: there is a shot from straight above at every place and at any level, from 6 of the 24 other ways at the least, and from half of them at nine places in ten', () => {
  const off = [], few = [];
  let all = 0;
  for (const level of [3, 2, 1]) {
    const { places } = drillPlaces(at(level)), landed = shotsIn(fight(at(level)));
    for (const p of places) {
      const [above, ...round] = landed(p), n = round.filter(Boolean).length, said = `${p.name} ${p.way} (level ${level}): ${above ? '' : 'not from above, '}${n} of ${round.length}`;
      all++;
      if (!above || n < 6) off.push(said);
      if (n < round.length / 2) few.push(said);
    }
  }
  assert.deepEqual(off, []);
  assert.ok(few.length <= all / 10, `${few.length} of ${all}: ${few.join('; ')}`);
});

test('the table is as it was made, and from what is drawn now', () => {
  const stale = [], had = [];
  for (const { name, drawn } of things()) { had.push(name); if (madeFrom(drawn, DIGGER_STANDS[name] ?? []) !== DIGGER_MADE[name]) stale.push(name); }
  assert.deepEqual(stale, [], 'what the digger drills there looks otherwise than when its places were looked for, or they were changed by hand: make them anew with `node tests/tools/diggerstands.mjs`');
  assert.deepEqual(Object.keys(DIGGER_STANDS), had);
});
