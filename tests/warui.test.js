// The war's readouts in words (the war design, §1): the warp screen's caption over the front map, with the line, the
// run count and the shift pending. What moved and why on the run-over screen: summarymodel.test.js; the map and the War
// tab: frontmap.test.js.
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { frontFlavour, lineText, routeWarText, warReadout } from '../src/ui/warmodel.js';
import { createRun, warReport } from '../src/sim/run.js';
import { BASE_SHIP, startingProgress } from '../src/sim/progress.js';
import { MOVES, NO_TALLY } from '../src/sim/campaign.js';

const sim = (cleared) => ({ cleared, score: 0, sectorScore: 0, bounty: 0, rescue: 0, chips: 0, ship: BASE_SHIP });
const atWar = (line, side = 'compact') => {
  const p = { ...startingProgress(3), side };
  return { ...p, war: { ...p.war, campaign: { ...p.war.campaign, line, runs: 3, front: { name: 'Ostrel Narrows', environments: ['nebula', 'wrecks'] } } } };
};

test('the line in words: forward, back or at the middle, of the hundred to the end', () => {
  assert.equal(lineText(12), '+12 of 100');
  assert.equal(lineText(-8), '−8 of 100');
  assert.equal(lineText(0), 'at the middle');
  assert.equal(frontFlavour({ name: 'x', environments: ['nebula', 'wrecks'] }), 'Nebula and wreck field');
});

test("the warp screen: the front, the line from your side's view as it stood at launch, this run's number and what it has earned so far", () => {
  const progress = atWar(-20, 'hegemony');
  const run = { ...createRun(1, [], 'wayfarer', 'hegemony', {}, 20), sector: 5, territory: { kind: 'rival', sides: ['compact'] }, war: { line: 20, ...NO_TALLY, rivalCleared: 1 } };
  const r = warReadout(progress, run, sim(true));
  const banked = warReport(run, sim(true), progress); // the run's own movers and the pilots' push (see warpilots.test.js)
  assert.ok(banked.reasons.some((x) => x.key === 'rivalCleared' && x.move === 2 * MOVES.rivalCleared));
  assert.deepEqual(r, { name: 'Ostrel Narrows', line: 20, run: 4, pending: banked.to - banked.from });
  assert.equal(routeWarText({ ...r, pending: 14 }), 'WAR · OSTREL NARROWS · LINE +20 OF 100 · RUN 4 · +14 PENDING');
  assert.equal(warReadout(progress, { ...run, side: null, war: { ...run.war, line: null } }, sim(true)), null, 'not at war: no line');
  assert.equal(routeWarText(null), null);
});
