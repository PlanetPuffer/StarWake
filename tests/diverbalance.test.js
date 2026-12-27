// How hard the diving warship is, by the walkers' own limits (walkerlimits.js), flown by diverkit.js's hands; that there is no safe
// place round it; and that every way at it wins. The figures over many more fights: tools/diverfight.mjs.
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { sample } from './sample.js';
import { SEAS, fightDiver, heldAt } from './diverkit.js';
import { LIMITS, middle } from './walkerlimits.js';

const FIGHTS = 32;
const flown = (who, sector, n = FIGHTS, more = {}) => sample(`diver, ${who}, ${sector}, ${JSON.stringify(more)}`, Array.from({ length: n }, (_, i) => i), (i) => {
  const { won, died, low, time } = fightDiver({ who, sector, seed: SEAS[i % SEAS.length], turn: i, ...more });
  return { won, died, low, time };
});
const share = (runs, what) => runs.filter((r) => r[what]).length / runs.length;

for (const sector of [5, 8, 12]) {
  const fights = { never: flown('never', sector), average: flown('average', sector, 2 * FIGHTS), good: flown('good', sector) };
  test(`sector ${sector}: it kills whoever never dodges, an average pilot wins hurt, a good one wins, in a minute or two`, () => {
    const never = share(fights.never(), 'died'), average = fights.average(), wins = share(average, 'won'), low = middle(average.filter((r) => r.won).map((r) => r.low)), good = share(fights.good(), 'won'), long = middle(average.map((r) => r.time));
    const said = `never dodges dies ${never}, average wins ${wins} (lowest ${low.toFixed(2)}, ${long.toFixed(0)} s), good wins ${good}`;
    assert.ok(never >= LIMITS.dies[sector], said);
    assert.ok(wins >= LIMITS.wins && wins <= LIMITS.most && low < LIMITS.low, said);
    assert.ok(good >= LIMITS.good, said);
    assert.ok(long > 50 && long < 150, said);
    for (const r of average) assert.ok(r.won || r.died, 'a fight without an end');
  });
}

const ways = { vents: flown('good', 8, 12, { plan: 'vents' }), guns: flown('good', 8, 12, { plan: 'guns' }) };
test('its gun houses first or its vents alone: either way wins', () => {
  for (const [way, runs] of Object.entries(ways)) assert.ok(share(runs(), 'won') >= 0.7, `${way}: ${share(runs(), 'won')}`);
});

const places = [];
for (const gone of [0, 1, 2]) for (const [out, up] of [[30, 200], [150, 40], [150, 200], [400, 80], [420, 380], [800, 350], [1200, 80], [1100, 610]]) for (const side of [0, 1, 2, 3]) places.push({ gone, out, up, side });
for (const sector of [8, 12]) for (const [out, up] of [[150, 40], [400, 80], [800, 350], [1100, 610]]) for (const side of [0, 1, 2, 3]) places.push({ gone: 0, out, up, side, sector });
const held = sample('diver, held at', places, ({ side, ...at }) => heldAt({ ...at, round: (side * Math.PI) / 2 }));
test('no safe spot round it: circled anywhere without dodging, whatever is left of it, it takes half a shield and hull a minute', () => {
  held().forEach((lost, i) => {
    const { gone, out, up, side, sector = 5 } = places[i];
    assert.ok(lost >= 0.5, `${out} out, ${up} up, ${side * 90} degrees round, ${gone} gun houses gone, sector ${sector}: ${lost.toFixed(2)}`);
  });
});
