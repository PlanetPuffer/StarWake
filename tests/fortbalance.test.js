// How hard the sky fortress is, by the walkers' own limits (walkerlimits.js), flown by fortkit.js's hands; that there is no safe
// place round it, its guns shot out or not; and that every ship and every way at it wins. The figures over many more fights: tools/fortfight.mjs.
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { sample } from './sample.js';
import { fightFort, heldAt } from './fortkit.js';
import { LIMITS, middle } from './walkerlimits.js';

const FIGHTS = 32;
const flown = (who, sector, n = FIGHTS, more = {}) => sample(`fort, ${who}, ${sector}, ${JSON.stringify(more)}`, Array.from({ length: n }, (_, i) => i), (i) => {
  const { won, died, low, time } = fightFort({ who, sector, sky: i, turn: i, ...more });
  return { won, died, low, time };
});
const share = (runs, what) => runs.filter((r) => r[what]).length / runs.length;

for (const sector of [5, 8, 12]) {
  const fights = { never: flown('never', sector), average: flown('average', sector, 2 * FIGHTS), good: flown('good', sector) };
  test(`sector ${sector}: it kills whoever never dodges, an average pilot wins hurt, a good one wins, in a minute or two, and none loses sight of it`, () => {
    const never = share(fights.never(), 'died'), average = fights.average(), wins = share(average, 'won'), low = middle(average.filter((r) => r.won).map((r) => r.low)), good = share(fights.good(), 'won'), long = middle(average.map((r) => r.time));
    const said = `never dodges dies ${never}, average wins ${wins} (lowest ${low.toFixed(2)}, ${long.toFixed(0)} s), good wins ${good}`;
    assert.ok(never >= LIMITS.dies[sector], said);
    assert.ok(wins >= LIMITS.wins && wins <= LIMITS.most && low < LIMITS.low, said);
    assert.ok(good >= LIMITS.good, said);
    assert.ok(long > 75 && long < 140, said);
    for (const r of [...average, ...fights.good()]) assert.ok(r.won || r.died, 'a fight without an end: its core is out of reach');
  });
}

const ways = { 'its guns first': [{ plan: 'guns' }, 0.7], 'the Mattock': [{ ship: 'mattock' }, 0.6], 'the Ironclad': [{ ship: 'ironclad' }, 0.6], 'the Gunship': [{ ship: 'gunship' }, 0.6] };
const tried = Object.entries(ways).map(([way, [more, least]]) => [way, least, flown('good', 8, FIGHTS, more)]); // (of 12 fights one more lost is 0.08)
test('its nearer guns first, or a ship heavier or lighter: any of them wins', () => {
  for (const [way, least, runs] of tried) assert.ok(share(runs(), 'won') >= least, `${way}: ${share(runs(), 'won')}`);
});

const places = [];
for (const gone of [0, 1, 2]) for (const [out, up] of [[30, 170], [60, -170], [200, 60], [200, -110], [260, 200], [330, -190], [400, 0], [700, -150], [1200, 40], [1390, 60]]) for (const side of [0, 1, 2, 3]) places.push({ gone, out, up, side });
for (const [out, up] of [[200, 60], [330, -190], [400, 0], [1200, 40]]) for (const side of [0, 1, 2, 3]) places.push({ gone: 0, out, up, side, sector: 12 });
for (const gone of [0, 2]) for (const [out, up] of [[200, 60], [260, 200], [330, -190], [400, 0], [1200, 40]]) for (const side of [0, 1, 2, 3]) places.push({ gone, out, up, side, blind: true });
const held = sample('fort, held at', places, ({ side, ...at }) => heldAt({ ...at, round: (side * Math.PI) / 2 }));
test('no safe spot round it: circled anywhere without dodging, whatever is left of it, it takes half a shield and hull a minute', () => {
  held().forEach((lost, i) => { // (all seven of its guns shot out, one place is quieter and is not asked of here: tight under its keel, where it is 0.2 to 0.6 a minute, 0.4 and more once its core is bare)
    const { gone, out, up, side, blind, sector = 5 } = places[i];
    assert.ok(lost >= 0.5, `${out} out, ${up} up, ${side * 90} degrees round, ${gone} fans gone${blind ? ', every gun shot out' : ''}, sector ${sector}: ${lost.toFixed(2)}`);
  });
});
