// The war in a run (the war design, §1): a run reads the front line as it stood at launch, tallies what it does, and
// moves the line once, when it is banked.
import { test } from 'node:test';
import { isObjective } from '../src/sim/objectives.js';
import { isBattle } from '../src/sim/battleroute.js';
import assert from 'node:assert/strict';
import { createRng, hashSeed } from '../src/core/rng.js';
import { advanceRun, createRun, endRun, mergeSummary, routeCards, warReport } from '../src/sim/run.js';
import { BASE_SHIP, mergeProgress, resetProgress, startingProgress } from '../src/sim/progress.js';
import { LINE_END, LOSS_PAY, MOVES, NO_TALLY, WIN_PAY, lineFor, mergeWar, newWar } from '../src/sim/campaign.js';
import { drawTerritory } from '../src/sim/territory.js';
import { SOLO, drawMix } from '../src/sim/sectormix.js';

/** A stand-in for a finished sector's sim: only the fields the run reads. */
const sectorSim = (over = {}) => ({
  score: 0, kills: 0, cleared: true, chips: 0, bounty: 0, rescue: 0, defeated: {}, elites: {}, sideDefeats: {}, stowed: {}, plan: { environment: 'belt' },
  scan: 0, wing: [], beacon: null, ship: BASE_SHIP,
  player: { dmg: { hull: 30, hullMax: 100 }, secondaries: [], selected: 0, consumables: [], pick: 0, overcharge: 0 },
  ...over,
});
const RIVAL = { kind: 'rival', sides: ['hegemony'] };
const FRONT = { kind: 'yours', sides: ['hegemony'] };
/** What the pilots' push moved in war line `line` (see warpilots.test.js): the run's own movers are the rest. */
const pilotsMoved = (line) => line.reasons.filter((x) => x.key.endsWith('Pilots')).reduce((n, x) => n + x.move, 0);
/** `x` of push from the middle, where nothing resists, as the line rounds it. */
const rounded = (x) => Math.sign(x) * Math.round(Math.abs(x));
/** Progress flying for the Compact in a war whose line stands at `line` (the Compact's view: it is the first side). */
const atWar = (line = 0, over = {}) => {
  const p = { ...startingProgress(1), side: 'compact' };
  return { ...p, war: { ...p.war, campaign: { ...p.war.campaign, line, ...over } } };
};

test('the save holds a war: a fresh save, a save from before it and a reset all have one; a reset keeps it', () => {
  assert.deepEqual(startingProgress(5).war, newWar(5));
  const old = mergeProgress({ credits: 50, shipSeed: 77 }, 3);
  assert.deepEqual(old.war, newWar(77), 'a save from before the war starts its first campaign, from its ship seed');
  const p = atWar(40);
  assert.deepEqual(mergeProgress(JSON.parse(JSON.stringify(p)), 3).war, p.war);
  assert.deepEqual(mergeProgress({ ...p, war: 'junk' }, 3).war, newWar(p.shipSeed));
  assert.deepEqual(mergeProgress(p, 3).war, mergeWar(p.war, p.shipSeed));
  assert.deepEqual(resetProgress(p, 9).war, p.war, 'the war is not bought: a reset keeps it');
});

test('a run fixes the line it launched with, and starts its tally at nothing; none when not given', () => {
  assert.deepEqual(createRun(1, [], 'wayfarer', 'compact', {}, 30).war, { line: 30, ...NO_TALLY, pilots: [], squadron: [], hires: [], met: {}, forced: false });
  assert.deepEqual(createRun(1).war, { line: null, ...NO_TALLY, pilots: [], squadron: [], hires: [], met: {}, forced: false });
});

test("each card's mix is drawn from the run's line, and its territory from the mix, on the same streams; sector 1 solo at any line", () => {
  for (const line of [-LINE_END, 0, 60]) {
    const run = createRun(9, [], 'wayfarer', 'hegemony', {}, line);
    assert.deepEqual(run.territory, drawTerritory(createRng(hashSeed(9, 'territory', 1)), 'hegemony', 1, SOLO));
    assert.equal(run.mix, SOLO);
    const later = { ...run, sector: 3, route: [1, 0] };
    const mixes = createRng(hashSeed(9, 'sector mix', 4, '1.0')), stream = createRng(hashSeed(9, 'territory', 4, '1.0'));
    for (const card of routeCards(later)) {
      const drawn = drawMix(mixes, 'hegemony', 4, line), { capital, ...mix } = card.mix; // your capital beside it, on a stream of its own (see yourcapital.test.js)
      // An objective or a fleet battle the card rules drop is solo, in the slot the map drew (see run.js keepObjectives
      // and battleroute.js battleCard: none before BATTLE_FROM).
      const dropped = (isObjective(drawn) || isBattle(drawn)) && card.mix === SOLO;
      assert.deepEqual(mix, dropped ? SOLO : drawn, 'an objective or a battle the card rules drop is solo');
      assert.deepEqual(card.territory, drawTerritory(stream, 'hegemony', 4, dropped ? SOLO : drawn));
    }
  }
  const strip = (line) => routeCards({ ...createRun(4, [], 'wayfarer', 'compact', {}, line), sector: 5 }).map(({ territory, mix, ...rest }) => rest);
  assert.deepEqual(strip(-LINE_END), strip(LINE_END), 'the line changes nothing else on a card');
  assert.deepEqual(routeCards(createRun(4, [], 'wayfarer', 'compact', {}, null)), routeCards(createRun(4, [], 'wayfarer', 'compact', {}, 0)), 'no war: the middle');
});

test("a run's route never depends on its own sectors: what it has tallied leaves its cards as they were", () => {
  const run = { ...createRun(6, [], 'wayfarer', 'compact', {}, 20), sector: 4, route: [0, 1, 0] };
  const tallied = { ...run, war: { line: 20, rivalCleared: 3, borderCleared: 1, frontLost: 2 } };
  assert.deepEqual(routeCards(tallied), routeCards(run));
});

test('a warp tallies the sector left: a rival sector cleared, a front line not', () => {
  const run = { ...createRun(2, [], 'wayfarer', 'compact', {}, 0), territory: RIVAL };
  const card = routeCards(run)[0];
  const next = advanceRun(run, sectorSim({ cleared: true }), card);
  assert.deepEqual(next.war, { line: 0, ...NO_TALLY, rivalCleared: 1, pilots: [], squadron: [], hires: [], met: {}, forced: false });
  const lost = advanceRun({ ...run, territory: FRONT }, sectorSim({ cleared: false }), card);
  assert.deepEqual(lost.war, { line: 0, ...NO_TALLY, frontLost: 1, pilots: [], squadron: [], hires: [], met: {}, forced: false });
});

// The sector mix: the war counts ground, not company. A squadron's attack is a sector of rival space and its defence
// one of yours, so each counts as that space does, alone or with a wing.
test("a squadron's attack cleared counts as rival space cleared, its defence lost as a front line lost; neither counts otherwise", () => {
  const run = createRun(2, [], 'wayfarer', 'compact', {}, 0);
  const card = routeCards(run)[0];
  const attack = { ...run, territory: RIVAL, mix: { kind: 'squadron', role: 'attack', wing: 3 } };
  const defence = { ...run, territory: FRONT, mix: { kind: 'squadron', role: 'defence', wing: 3 } };
  assert.deepEqual(advanceRun(attack, sectorSim({ cleared: true }), card).war, { line: 0, ...NO_TALLY, pilots: [], squadron: [], hires: [], met: {}, forced: false, rivalCleared: 1 });
  assert.deepEqual(advanceRun(attack, sectorSim({ cleared: false }), card).war, { line: 0, ...NO_TALLY, pilots: [], squadron: [], hires: [], met: {}, forced: false });
  assert.deepEqual(advanceRun(defence, sectorSim({ cleared: false }), card).war, { line: 0, ...NO_TALLY, pilots: [], squadron: [], hires: [], met: {}, forced: false, frontLost: 1 });
  assert.deepEqual(advanceRun(defence, sectorSim({ cleared: true }), card).war, { line: 0, ...NO_TALLY, pilots: [], squadron: [], hires: [], met: {}, forced: false }, 'a defence held is the line held');
});

test('banking moves the line once, by the whole run, the last sector too; the summary says what moved and why', () => {
  const progress = atWar(0);
  const run = { ...createRun(3, [], 'wayfarer', 'compact', {}, 0), sector: 6, territory: FRONT, war: { line: 0, ...NO_TALLY, rivalCleared: 3 } };
  const r = endRun(run, sectorSim({ cleared: false }), progress);
  const moved = rounded(3 * MOVES.rivalCleared + MOVES.frontLost + pilotsMoved(r.summary.war));
  assert.equal(r.progress.war.campaign.line, moved);
  assert.equal(r.progress.war.campaign.runs, 1);
  assert.equal(r.summary.war.from, 0);
  assert.equal(r.summary.war.to, moved);
  assert.deepEqual(r.summary.war.reasons.map((x) => x.key), ['rivalCleared', 'frontLost', 'ourPilots', 'theirPilots']);
  assert.equal(r.summary.fromWar, 0);
  assert.equal(progress.war.campaign.line, 0, 'the progress passed in is unchanged');
  assert.deepEqual(mergeSummary(JSON.parse(JSON.stringify(r.summary))), r.summary, 'a saved summary comes back as it was');
  const heg = endRun({ ...run, side: 'hegemony' }, sectorSim({ cleared: false }), { ...progress, side: 'hegemony' });
  assert.equal(heg.progress.war.campaign.line, -rounded(3 * MOVES.rivalCleared + MOVES.frontLost + pilotsMoved(heg.summary.war)), 'switching sides leaves the line, read from the other end');
});

test('the warp screen\'s pending shift is what banking now would move, the sector being left counted cleared', () => {
  const progress = atWar(10);
  const run = { ...createRun(3, [], 'wayfarer', 'compact', {}, 10), sector: 5, territory: RIVAL, war: { line: 10, ...NO_TALLY, rivalCleared: 1 } };
  const pending = warReport(run, sectorSim({ cleared: true }), progress);
  assert.equal(pending.to - pending.from, rounded(2 * MOVES.rivalCleared + pilotsMoved(pending)));
  assert.deepEqual(pending, endRun(run, sectorSim({ cleared: true }), progress).summary.war);
});

test('an unaligned run and a run launched with no line leave the war as it was', () => {
  const progress = atWar(10);
  const t = { line: 10, ...NO_TALLY, rivalCleared: 4 };
  for (const run of [
    { ...createRun(3, [], 'wayfarer', null, {}, 10), war: t },
    { ...createRun(3, [], 'wayfarer', 'compact', {}, null), war: { ...t, line: null } },
  ]) {
    const r = endRun(run, sectorSim(), progress);
    assert.equal(r.progress.war, progress.war);
    assert.equal(r.summary.war, null);
    assert.equal(r.summary.fromWar, 0);
  }
});

test('a won campaign pays its credits and standing to the side flown; a lost one less; a new front opens', () => {
  const progress = { ...atWar(97, { runs: 7, path: [97] }), standing: { compact: { points: 20 } } };
  const run = { ...createRun(3, [], 'wayfarer', 'compact', {}, 97), sector: 6, territory: RIVAL, war: { line: 97, ...NO_TALLY, rivalCleared: 5 } };
  const plain = endRun({ ...run, war: { ...run.war, rivalCleared: 0 } }, sectorSim({ cleared: false }), progress);
  const r = endRun(run, sectorSim({ cleared: false }), progress);
  assert.equal(r.summary.war.resolved.won, true);
  assert.equal(r.summary.fromWar, WIN_PAY.credits);
  assert.equal(r.summary.credits, plain.summary.credits + WIN_PAY.credits);
  assert.equal(r.progress.credits, plain.progress.credits + WIN_PAY.credits);
  assert.equal(r.progress.standing.compact.points, plain.progress.standing.compact.points + WIN_PAY.standing);
  assert.equal(r.progress.war.campaign.number, 2);
  assert.equal(r.progress.war.campaign.line, 0);
  assert.equal(r.progress.war.history[0].won, true);
  assert.deepEqual(mergeSummary(JSON.parse(JSON.stringify(r.summary))), r.summary);
  const lostProgress = { ...progress, side: 'hegemony' };
  const lost = endRun({ ...run, side: 'hegemony', territory: FRONT, war: { line: -97, ...NO_TALLY, frontLost: 2 } }, sectorSim({ cleared: false }), lostProgress);
  assert.equal(lost.summary.war.resolved.won, false);
  assert.equal(lost.summary.fromWar, LOSS_PAY.credits);
  assert.equal(lost.progress.standing.hegemony.points, LOSS_PAY.standing, 'the loss pays its standing even with none earned');
  assert.equal(lineFor(lost.progress.war.campaign, 'hegemony'), 0);
});

test('a saved summary\'s war line is repaired, or none', () => {
  const base = { score: 1, sector: 1 };
  assert.equal(mergeSummary(base).war, null);
  assert.equal(mergeSummary(base).fromWar, 0);
  for (const war of [null, 'x', { name: '', side: 'compact' }, { name: 'A', side: 'bloom' }]) assert.equal(mergeSummary({ ...base, war }).war, null, JSON.stringify(war));
  const w = mergeSummary({ ...base, war: { name: 'A B', side: 'compact', from: 3.4, to: 900, runs: -1, weight: 2, reasons: [{ key: 'rivalCleared', count: 2, move: 12 }, { key: 'nope', count: 1, move: 3 }, 'x'], resolved: { won: 'yes', runs: 2.5, path: [1, 'x', 300], next: 7 } } }).war;
  assert.deepEqual(w, { name: 'A B', side: 'compact', from: 3, to: LINE_END, runs: 0, weight: 1, reasons: [{ key: 'rivalCleared', count: 2, move: 12 }], pilots: [], squadron: [], resolved: { won: false, runs: 2, path: [1, LINE_END], next: '' } });
});
