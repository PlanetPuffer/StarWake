// What any great walker's fight is held to (docs/superpowers/specs/2026-12-24-planet-fights-design.md, "How hard"), flown by
// walkerkit.js's hands: how hard it is, and that there is no safe spot round it. Each walker's file of tests calls these (not a
// test file). The figures over many more fights: tools/walkerfight.mjs.
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { sample } from './sample.js';
import { GROUNDS, biomesOf, fightWalker, heldAt, shootsFrom } from './walkerkit.js';

const FIGHTS = 32;
/** The owner's: it must be hard. Of those who never dodge at least this share die, by sector; an average pilot wins at least `wins` and at most `most`, having fallen under `low` in the middle win; a good one wins at least `good`. */
export const LIMITS = { dies: { 5: 0.75, 8: 0.75, 12: 0.67 }, wins: 0.6, most: 0.9, low: 0.55, good: 0.8 };
export const middle = (xs) => [...xs].sort((a, b) => a - b)[Math.floor(xs.length / 2)];
/** `n` fights of `who` against `walker` in sector `sector` on every ground in turn, a sample (sample.js); `more` as fightWalker's. */
export const flown = (walker, who, sector, n = FIGHTS, more = {}) => sample(`${walker}, ${who}, ${sector}, ${JSON.stringify(more)}`, Array.from({ length: n }, (_, i) => i), (i) => {
  const biome = biomesOf(walker)[i % 2], turn = i >> 1, seeds = GROUNDS[biome];
  const { won, died, low, time } = fightWalker({ who, sector, biome, seed: seeds[turn % seeds.length], turn, walker, ...more });
  return { won, died, low, time };
});
const share = (runs, what) => runs.filter((r) => r[what]).length / runs.length;

/** The tests of how hard `walker` is, over `n` fights of each kind of pilot, and of the average one twice that. */
export function heldHard(walker, n = FIGHTS) {
  for (const sector of [5, 8, 12]) {
    const fights = { never: flown(walker, 'never', sector, n), average: flown(walker, 'average', sector, 2 * n), good: flown(walker, 'good', sector, n) };
    test(`sector ${sector}: it kills whoever never dodges, an average pilot wins hurt, a good one wins`, () => {
      const never = share(fights.never(), 'died'), average = fights.average(), low = middle(average.filter((r) => r.won).map((r) => r.low)), good = share(fights.good(), 'won');
      const said = `never dodges dies ${never}, average wins ${share(average, 'won')} (lowest ${low.toFixed(2)}), good wins ${good}`;
      assert.ok(never >= LIMITS.dies[sector], said);
      assert.ok(share(average, 'won') >= LIMITS.wins && share(average, 'won') <= LIMITS.most && low < LIMITS.low, said);
      assert.ok(good >= LIMITS.good, said);
      for (const r of average) assert.ok(r.won || r.died, 'a fight without an end');
    });
  }
}

/** The test that a plan of two of `walker`'s guns first (walkerkit.js `plan`), named by `name`, pays for itself, and that neither way is the only one; `fights` of each kind of pilot each way. */
export function heldPlan(walker, name, fights) {
  const flights = Object.entries(fights).map(([who, n]) => [who, [0, 2].map((plan) => flown(walker, who, 8, n, { plan }))]);
  test(`${name} pays for itself: the fight is shorter, and neither way is the only one`, () => {
    for (const [who, ways] of flights) {
      const [straight, plan] = ways.map((runs) => runs()), time = (runs) => middle(runs.map((r) => r.time)), low = (runs) => middle(runs.filter((r) => r.won).map((r) => r.low));
      const said = `${who}: straight ${time(straight).toFixed(0)} s, lowest ${low(straight).toFixed(2)}, wins ${share(straight, 'won')}; by the plan ${time(plan).toFixed(0)} s, lowest ${low(plan).toFixed(2)}, wins ${share(plan, 'won')}`;
      assert.ok(time(plan) < 0.92 * time(straight) && low(plan) > low(straight) - 0.03 && share(plan, 'won') >= share(straight, 'won') - 0.03, said);
      assert.ok(share(straight, 'won') >= 0.6, said);
    }
  });
}

/** The test that no place round `walker` that a gun of yours reaches it from is safe. */
export function heldEverywhere(walker) {
  const places = []; // where, and how a failure names it
  for (const down of [false, true]) for (const [out, up] of [[420, 380], [600, 500], [300, 650], [525, 290], [690, 400], [700, 375], [1200, 80], [1100, 610]]) for (const side of [0, 1, 2, 3]) { // high, at the edge of its gun's lift, and as far off as any gun of yours reaches
    places.push({ out, up, side, down, hills: true });
  }
  for (const sector of [5, 8, 12]) for (const down of [false, true]) for (const [out, up] of [[30, 200], [150, 40], [150, 200], [400, 80], [800, 350]]) for (const side of [0, 1, 2, 3]) {
    if (sector !== 5 && out !== 150) continue; // (where it is quietest)
    places.push({ out, up, side, down, sector });
  }
  const held = sample(`${walker}, held at`, places, ({ side, hills, ...at }) => {
    const round = (side * Math.PI) / 2;
    if (hills && !shootsFrom({ walker, out: at.out, up: at.up, round })) return null; // (behind a hill)
    return heldAt({ walker, round, ...at });
  });
  test('no safe spot round it: circled anywhere without dodging, up or on its knees, it takes half a shield and hull a minute', () => {
    held().forEach((lost, i) => {
      const { out, up, side, down, sector } = places[i];
      if (lost === null) return;
      assert.ok(lost >= 0.5, `${out} out, ${up} up, ${side * 90} degrees round${sector ? `, sector ${sector}` : ''}${down ? ', on its knees' : ''}: ${lost.toFixed(2)}`);
    });
  });
}
