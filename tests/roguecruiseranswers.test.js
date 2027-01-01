// The rogues' cruiser leads whoever it fires at along the turn they are in, so no steady flying is out of its way; changing how
// they fly once a warning shows is. Of every attack, and of every two and three it does together, at least two such answers.
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { ANSWERS, answered, clean, FLIES } from './answerkit.js';
import { sample } from './sample.js';
import { COMBOS } from '../src/sim/roguecruiserguns.js';

const ASIDE = 'breaks aside, boosting', UP = 'breaks up, boosting', ROUND = 'turns back on round, boosting', BOTH = [ASIDE, UP];
/** Two that answer each, done 0.45 s after the first warning that lies still, by a stock ship's pilot who flew straight on or held a turn. */
const ALONE = { charge: BOTH, lamps: BOTH, lightning: BOTH, great: BOTH, volley: BOTH, rockets: BOTH, thorns: BOTH, spit: BOTH };
const TOGETHER = {
  'charge lightning': BOTH, 'lightning volley': BOTH, 'lamps thorns': BOTH, 'rockets spit': [ASIDE, ROUND],
  'volley thorns': BOTH, 'lightning spit': BOTH, 'great lamps': BOTH, 'lamps volley thorns': BOTH,
};
const seeds = (n) => Array.from({ length: n }, (_, i) => i + 1);
const flown = (name, does, how, n) => { const runs = sample(name, Object.keys(FLIES).flatMap((flies) => seeds(n).map((seed) => ({ flies, seed }))), (key) => answered({ ...key, ...how, does })); return () => runs().flat(); };
const WAYS = [['alone', ALONE, { left: 0.9, opens: true }, 10, BOTH], ['together', TOGETHER, { left: 0.3 }, 12, [ASIDE, UP, ROUND]]].map(([name, answers, how, n, all]) => ({
  name, answers, none: flown(`${name}, nothing`, null, how, n), by: Object.fromEntries(all.map((does) => [does, flown(`${name}, ${does}`, does, how, n)])),
}));

test('every attack it has, and all it does together, has two answers named here', () => {
  const seen = (i) => [...new Set(WAYS[i].none().map(([key]) => key))].sort();
  assert.deepEqual(seen(0), Object.keys(ALONE).sort());
  assert.deepEqual(seen(1).filter((key) => key.includes(' ')), Object.keys(TOGETHER).sort());
  for (const { parts } of COMBOS) assert.ok(TOGETHER[parts.join(' ')], parts.join(' '));
  for (const named of [...Object.values(ALONE), ...Object.values(TOGETHER)]) assert.ok(named.length >= 2 && named.every((a) => a in ANSWERS));
});
for (const { name, answers, none, by } of WAYS) {
  for (const [key, named] of Object.entries(answers)) test(`${key}, ${name}: whoever changes how they fly as the warning shows is clear of it nine times in twelve, each of ${named.length} ways`, () => {
    for (const does of named) {
      const tries = by[does]().filter(([k]) => k === key);
      assert.ok(tries.length >= 12 && clean(tries) >= 9 / 12, `${does}: ${Math.round(clean(tries) * tries.length)} of ${tries.length}`);
    }
  });
  test(`${name}, they hit whoever holds one turn as they do whoever flies straight on: two times in three at least`, () => {
    const tries = none();
    assert.ok(tries.length >= 60 && clean(tries) <= 1 / 3, `${clean(tries)} of ${tries.length} clean`);
  });
}
