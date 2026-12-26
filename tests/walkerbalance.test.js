// How hard a great walker is (docs/superpowers/specs/2026-12-24-planet-fights-design.md, "How hard"), flown by walkerkit.js's
// hands, and that there is no safe spot round it. The figures over many more fights: tools/walkerfight.mjs.
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { SHIP_IDS } from '../src/sim/progress.js';
import { GROUNDS, fightWalker, heldAt } from './walkerkit.js';

const FIGHTS = 32;
/** The owner's: it must be hard. Of those who never dodge at least this share die, by sector; an average pilot wins at least `wins` and at most `most`, having fallen under `low` in the middle win; a good one wins at least `good`. */
const LIMITS = { dies: { 5: 0.75, 8: 0.75, 12: 0.67 }, wins: 0.6, most: 0.9, low: 0.55, good: 0.8 };
const middle = (xs) => [...xs].sort((a, b) => a - b)[Math.floor(xs.length / 2)];
/** `n` fights of `who` in sector `sector` on every ground in turn. */
const flown = (who, sector, n = FIGHTS, with_ = {}) => Array.from({ length: n }, (_, i) => {
  const biome = ['desert', 'ice'][i % 2], turn = i >> 1, seeds = GROUNDS[biome];
  return fightWalker({ who, sector, biome, seed: seeds[turn % seeds.length], turn, ...with_ });
});
const share = (runs, what) => runs.filter((r) => r[what]).length / runs.length;

for (const sector of [5, 8, 12]) {
  test(`sector ${sector}: it kills whoever never dodges, an average pilot wins hurt, a good one wins`, () => {
    const never = share(flown('never', sector), 'died'), average = flown('average', sector, 2 * FIGHTS), low = middle(average.filter((r) => r.won).map((r) => r.low)), good = share(flown('good', sector), 'won');
    const said = `never dodges dies ${never}, average wins ${share(average, 'won')} (lowest ${low.toFixed(2)}), good wins ${good}`;
    assert.ok(never >= LIMITS.dies[sector], said);
    assert.ok(share(average, 'won') >= LIMITS.wins && share(average, 'won') <= LIMITS.most && low < LIMITS.low, said);
    assert.ok(good >= LIMITS.good, said);
    for (const r of average) assert.ok(r.won || r.died, 'a fight without an end');
  });
}

test('every ship can bring it down', () => {
  for (const ship of SHIP_IDS) {
    let won = false;
    for (let turn = 0; turn < 8 && !won; turn++) won = fightWalker({ who: 'average', sector: 8, seed: GROUNDS.desert[turn % 6], turn, ship }).won;
    assert.ok(won, `${ship}: none of 8`);
  }
});

test('no safe spot round it: circled anywhere without dodging, up or on its knees, it takes half a shield and hull a minute', () => {
  for (const down of [false, true]) for (const [out, up] of [[420, 380], [600, 500], [300, 650]]) for (const side of [0, 2]) { // as far and as high as it goes
    const lost = heldAt({ out, up, round: (side * Math.PI) / 2, down });
    assert.ok(lost >= 0.5, `${out} out, ${up} up, ${side * 90} degrees round${down ? ', on its knees' : ''}: ${lost.toFixed(2)}`);
  }
  for (const sector of [5, 8, 12]) for (const down of [false, true]) for (const [out, up] of [[30, 200], [150, 40], [150, 200], [400, 80], [800, 350]]) for (const side of [0, 1, 2, 3]) {
    if (sector !== 5 && out !== 150) continue; // (where it is quietest)
    const lost = heldAt({ out, up, round: (side * Math.PI) / 2, down, sector });
    assert.ok(lost >= 0.5, `${out} out, ${up} up, ${side * 90} degrees round, sector ${sector}${down ? ', on its knees' : ''}: ${lost.toFixed(2)}`);
  }
});
