// The war's plain readouts (the war design, §1, until the front map of PR 4): the line and the run count on the warp
// screen with the shift pending, what moved and why on the summary, and the campaign in the hangar.
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { frontFlavour, lineText, routeWarText, warCard, warReadout, warRows } from '../src/ui/warmodel.js';
import { summaryRows } from '../src/ui/screens.js';
import { hangarSections } from '../src/ui/hangar.js';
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
  assert.equal(routeWarText({ ...r, pending: null }), 'WAR · OSTREL NARROWS · LINE +20 OF 100 · RUN 4 · ASSISTED: THE LINE HOLDS');
  assert.deepEqual(warReadout(progress, { ...run, assisted: true }, sim(true)).pending, null);
  assert.equal(warReadout(progress, { ...run, side: null, war: { ...run.war, line: null } }, sim(true)), null, 'not at war: no line');
  assert.equal(routeWarText(null), null);
});

test('the summary: the shift and the line now, why it moved, and a resolved war\'s ending and next front', () => {
  const war = {
    name: 'Ostrel Narrows', side: 'compact', from: 10, to: 18, runs: 4, weight: 0.75,
    reasons: [{ key: 'rivalCleared', count: 2, move: 14 }, { key: 'frontLost', count: 1, move: -9 }, { key: 'borderCleared', count: 1, move: 3.5 }], resolved: null,
  };
  assert.deepEqual(warRows(war), [
    ['Front line · Ostrel Narrows', '+8 · now +18 of 100 · run 4'],
    ['Why', '2 rival sectors cleared +14 · 1 front line lost −9 · 1 border cleared +3.5 · a short run ×0.75'],
  ]);
  const won = { ...war, to: 100, reasons: [war.reasons[0]], weight: 1, resolved: { won: true, runs: 4, path: [10, 40, 70, 100], next: 'Varga Shoals' } };
  assert.deepEqual(warRows(won), [
    ['Front line · Ostrel Narrows', '+90 · now +100 of 100 · run 4'],
    ['Why', '2 rival sectors cleared +14'],
    ['War won', 'Ostrel Narrows in 4 runs · the line 0 → +10 → +40 → +70 → +100'],
    ['Next front', 'Varga Shoals'],
  ]);
  assert.equal(warRows({ ...won, resolved: { ...won.resolved, won: false } })[2][0], 'War lost');
  assert.equal(warRows({ ...won, resolved: { ...won.resolved, runs: 41 } })[2][1], 'Ostrel Narrows in 41 runs · the line … → +10 → +40 → +70 → +100', 'a path that kept only its last runs does not start at 0');
  assert.deepEqual(warRows({ ...war, from: 5, to: 5, reasons: [] }), [['Front line · Ostrel Narrows', 'held · now +5 of 100 · run 4']]);
  assert.deepEqual(warRows(null), []);
  const base = { score: 0, best: 0, sectorsCleared: 0, kills: 0, credits: 4000, fromScore: 0, fromSectors: 0, fromChips: 0, fromTwists: 0, fromRescues: 0, spent: 0, assisted: false, mastery: [], standing: null };
  const rows = summaryRows({ ...base, fromWar: 4000, war: won });
  assert.ok(rows.some(([l, v]) => l === 'From the war' && v === '+4,000'), JSON.stringify(rows));
  assert.ok(rows.some(([l]) => l === 'War won'));
  assert.ok(!summaryRows({ ...base, fromWar: 0, war: null }).some(([l]) => l === 'From the war' || l.startsWith('Front line')));
});

test("the hangar's War section: the front, its flavour, the line from your side's view, runs flown and the last campaigns", () => {
  const progress = atWar(-20, 'hegemony');
  const card = warCard(progress);
  assert.equal(card.name, 'Ostrel Narrows');
  assert.equal(card.standing, 'Campaign 1 · 3 runs · line +20 of 100');
  assert.equal(card.blurb, 'Nebula and wreck field · the Compact against the Hegemony');
  assert.equal(card.effect, 'No campaign finished yet');
  assert.equal(card.action, null);
  assert.equal(card.label, 'At war');
  const done = { ...progress, war: { ...progress.war, history: [{ name: 'Varga Shoals', side: 'compact', won: true, runs: 8 }, { name: 'Ilith Gulf', side: 'hegemony', won: false, runs: 7 }] } };
  assert.equal(warCard(done).effect, 'Last: Varga Shoals, won for the Compact in 8 runs · Ilith Gulf, lost for the Hegemony in 7 runs');
  assert.equal(warCard({ ...progress, side: null }).label, 'No side');
  assert.equal(warCard({ ...progress, side: null }).standing, 'Campaign 1 · 3 runs · line −20 of 100 for the Compact');
  const sections = hangarSections(progress);
  assert.equal(sections[1].title, 'War');
  assert.deepEqual(sections[1].cards, [card]);
});
