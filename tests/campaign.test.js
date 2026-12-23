// The war (the war design, §1): one campaign at a time on one front, a front line that moves once a run is banked, and
// a new front when it resolves.
import { test } from 'node:test';
import assert from 'node:assert/strict';
import {
  FRONT_ENVIRONMENTS, HISTORY_MAX, LINE_END, LOSS_PAY, MOVES, PATH_MAX, WIN_PAY,
  NO_TALLY, bankWar, lineFor, mergeWar, newWar, nextCampaign, runWeight, shiftOf, tallySector,
} from '../src/sim/campaign.js';
import { SIDE_IDS } from '../src/sim/sides.js';
import { ENVIRONMENTS } from '../src/gen/scene.js';

const ZERO = Object.freeze({ rivalCleared: 0, borderCleared: 0, frontLost: 0 });
const tally = (t) => ({ ...ZERO, ...t });
const RIVAL = { kind: 'rival', sides: ['hegemony'] };
const BORDER = { kind: 'border', sides: ['hegemony', 'rogue'] };
const FRONT = { kind: 'yours', sides: ['hegemony'] };
const OPEN = { kind: 'open', sides: ['rogue'] };

test('a new war: one campaign between the two playable sides, the line in the middle, nothing flown, no history', () => {
  const war = newWar(7);
  const c = war.campaign;
  assert.deepEqual(c.sides, [...SIDE_IDS]);
  assert.equal(c.line, 0);
  assert.equal(c.runs, 0);
  assert.equal(c.number, 1);
  assert.deepEqual(c.path, []);
  assert.deepEqual(war.history, []);
  assert.ok(Number.isInteger(c.seed) && c.seed >= 0 && c.seed < 2 ** 32);
  assert.equal(typeof c.front.name, 'string');
  assert.ok(c.front.name.length > 0);
  assert.equal(c.front.environments.length, FRONT_ENVIRONMENTS);
  for (const e of c.front.environments) assert.ok(ENVIRONMENTS.includes(e));
  assert.equal(new Set(c.front.environments).size, FRONT_ENVIRONMENTS);
  assert.deepEqual(newWar(7), war, 'drawn from the seed');
  assert.notDeepEqual(newWar(8).campaign.seed, c.seed);
});

test('the line from a side\'s view: the first side\'s as it is, the second\'s mirrored, none for a side not at war', () => {
  const c = { ...newWar(1).campaign, line: 30 };
  assert.equal(lineFor(c, c.sides[0]), 30);
  assert.equal(lineFor(c, c.sides[1]), -30);
  assert.equal(lineFor(c, null), null);
  assert.equal(lineFor(c, 'bloom'), null);
  assert.equal(lineFor({ ...c, line: 0 }, c.sides[1]), 0, 'no negative zero');
});

test('a run tallies each sector it leaves: rival space and borders cleared, front lines entered and not cleared', () => {
  let t = tally({});
  t = tallySector(t, RIVAL, true);
  t = tallySector(t, RIVAL, false);
  t = tallySector(t, BORDER, true);
  t = tallySector(t, FRONT, true);
  t = tallySector(t, FRONT, false);
  t = tallySector(t, OPEN, true);
  t = tallySector(t, null, true);
  assert.deepEqual(t, { rivalCleared: 1, borderCleared: 1, frontLost: 1 });
});

test('what moves the line: forward for rival space and borders cleared, back for front lines lost, a fleet battle either way (see battlepay.test.js); the movers not on the route yet are zero', () => {
  assert.ok(MOVES.rivalCleared > 0);
  assert.ok(MOVES.borderCleared > 0 && MOVES.borderCleared < MOVES.rivalCleared);
  assert.ok(MOVES.frontLost < 0);
  assert.ok(MOVES.fleetWon > 0 && MOVES.fleetLost < 0);
  for (const k of ['capitalRaid', 'warpHole']) assert.equal(MOVES[k], 0, k);
  const s = shiftOf(0, tally({ rivalCleared: 2, frontLost: 1 }), 8);
  assert.equal(s.to, 2 * MOVES.rivalCleared + MOVES.frontLost);
  assert.deepEqual(s.reasons, [
    { key: 'rivalCleared', count: 2, move: 2 * MOVES.rivalCleared },
    { key: 'frontLost', count: 1, move: MOVES.frontLost },
  ]);
  assert.equal(shiftOf(10, tally({}), 8).to, 10, 'nothing to move it');
});

test('a short run moves it less than a long one', () => {
  assert.ok(runWeight(1) < runWeight(2) && runWeight(2) < runWeight(3));
  assert.equal(runWeight(10), 1);
  const t = tally({ frontLost: 1 });
  assert.ok(Math.abs(shiftOf(0, t, 1).to) < Math.abs(shiftOf(0, t, 8).to), 'dying on a front line in sector 1 costs less');
  assert.equal(shiftOf(0, t, 1).weight, runWeight(1));
});

test('the last stretch to either end resists: the same push moves the line less near an end, and more coming away from it', () => {
  const push = tally({ rivalCleared: 3 });
  const mid = shiftOf(0, push, 8).to - 0;
  const near = shiftOf(70, push, 8).to - 70;
  assert.ok(near < mid, `near the end ${near}, from the middle ${mid}`);
  const back = tally({ frontLost: 1 });
  assert.ok(Math.abs(shiftOf(-70, back, 8).to + 70) < Math.abs(shiftOf(0, back, 8).to), 'toward your own end too');
  assert.equal(shiftOf(70, back, 8).to - 70, MOVES.frontLost, 'away from an end moves freely');
  assert.equal(shiftOf(95, tally({ rivalCleared: 20 }), 8).to, LINE_END, 'it still gets there');
  assert.equal(shiftOf(-95, tally({ frontLost: 20 }), 8).to, -LINE_END);
});

const fakeRun = (over) => ({ side: 'compact', sector: 8, war: { line: 0, ...tally({}) }, ...over });

test('banking a run for a side at war moves the line from that side\'s view and counts the run', () => {
  const war = newWar(3);
  const run = fakeRun({ war: { line: 0, ...tally({ rivalCleared: 2 }) } });
  const r = bankWar(war, run, run.war);
  // The run's own movers and the pilots' push (see warpilots.test.js), near the middle with no resistance.
  const pilots = (line) => line.reasons.filter((x) => x.key.endsWith('Pilots')).reduce((n, x) => n + x.move, 0);
  const moved = (line) => {
    const x = 2 * MOVES.rivalCleared + pilots(line);
    return Math.sign(x) * Math.round(Math.abs(x));
  };
  assert.equal(r.war.campaign.line, moved(r.line));
  assert.equal(r.war.campaign.runs, 1);
  assert.deepEqual(r.war.campaign.path, [moved(r.line)]);
  assert.equal(r.line.from, 0);
  assert.equal(r.line.to, moved(r.line));
  assert.equal(r.line.runs, 1);
  assert.equal(r.line.side, 'compact');
  assert.equal(r.line.name, war.campaign.front.name);
  assert.equal(r.line.resolved, null);
  assert.deepEqual(r.pay, { credits: 0, standing: 0 });
  const heg = bankWar(war, { ...run, side: 'hegemony' }, run.war);
  assert.equal(heg.war.campaign.line, -moved(heg.line), 'the Hegemony pushes the other way');
  assert.equal(heg.line.to, moved(heg.line), 'forward from its own view');
  assert.equal(war.campaign.line, 0, 'the war passed in is unchanged');
});

test('an unaligned run, a run not at war or launched with no line moves nothing and is not counted', () => {
  const war = newWar(3);
  const t = tally({ rivalCleared: 4 });
  for (const run of [fakeRun({ side: null }), fakeRun({ side: 'bloom' }), fakeRun({ war: { line: null, ...t } })]) {
    const r = bankWar(war, run, { ...t });
    assert.equal(r.war, war, JSON.stringify(run));
    assert.equal(r.line, null);
    assert.deepEqual(r.pay, { credits: 0, standing: 0 });
  }
});

test('at either end the campaign resolves for the side flown: a win pays big, a loss small, and a new front opens', () => {
  const war = newWar(5);
  const near = { ...war, campaign: { ...war.campaign, line: 96, runs: 7, path: [10, 30, 50, 70, 85, 92, 96] } };
  const win = bankWar(near, fakeRun({ war: { line: 96, ...tally({ rivalCleared: 5 }) } }), tally({ rivalCleared: 5 }));
  assert.equal(win.line.to, LINE_END);
  assert.deepEqual(win.line.resolved.won, true);
  assert.equal(win.line.resolved.runs, 8);
  assert.deepEqual(win.line.resolved.path, [10, 30, 50, 70, 85, 92, 96, 100]);
  assert.deepEqual(win.pay, WIN_PAY);
  assert.equal(win.line.resolved.next, win.war.campaign.front.name);
  assert.deepEqual(win.war.history, [{ name: war.campaign.front.name, side: 'compact', won: true, runs: 8, dead: [] }]);
  const next = win.war.campaign;
  assert.equal(next.number, 2);
  assert.equal(next.line, 0);
  assert.equal(next.runs, 0);
  assert.deepEqual(next.path, []);
  assert.deepEqual(next.sides, war.campaign.sides, 'the rival is the same other human side for now');
  assert.notEqual(next.front.name, war.campaign.front.name, 'a different front');
  assert.deepEqual(next.front, nextCampaign(near.campaign, []).front, 'drawn from the finished one\'s seed');
  assert.deepEqual(bankWar(near, fakeRun({ war: { line: 96, ...tally({ rivalCleared: 5 }) } }), tally({ rivalCleared: 5 })).war.campaign, next, 'the whole of it, the same each time');
  // The Hegemony flying at +96 (−96 from its view) and losing a front line: lost for the Hegemony.
  const lost = bankWar(near, fakeRun({ side: 'hegemony', war: { line: -96, ...tally({ frontLost: 3 }) } }), tally({ frontLost: 3 }));
  assert.equal(lost.line.to, -LINE_END);
  assert.equal(lost.line.resolved.won, false);
  assert.deepEqual(lost.pay, LOSS_PAY);
  assert.deepEqual(lost.war.history[0], { name: war.campaign.front.name, side: 'hegemony', won: false, runs: 8, dead: [] });
  assert.deepEqual(lost.line.resolved.path, [-10, -30, -50, -70, -85, -92, -96, -100], 'the path from the side flown\'s view');
  assert.ok(WIN_PAY.credits > LOSS_PAY.credits && LOSS_PAY.credits > 0);
  assert.ok(WIN_PAY.standing > LOSS_PAY.standing && LOSS_PAY.standing > 0);
});

test('the history keeps the last five campaigns, newest first, and a new front never takes a name in it', () => {
  let war = newWar(11);
  const names = [war.campaign.front.name];
  for (let i = 0; i < 12; i++) {
    const at = { ...war, campaign: { ...war.campaign, line: 99 } };
    war = bankWar(at, fakeRun({ war: { line: 99, ...tally({ rivalCleared: 9 }) } }), tally({ rivalCleared: 9 })).war;
    assert.ok(!war.history.some((h) => h.name === war.campaign.front.name), `campaign ${war.campaign.number}`);
    names.push(war.campaign.front.name);
  }
  assert.equal(war.history.length, HISTORY_MAX);
  assert.deepEqual(war.history.map((h) => h.name), names.slice(-HISTORY_MAX - 1, -1).reverse());
  assert.equal(war.campaign.number, 13);
});

test("a new front's flavour is never the finished front's environment mix", () => {
  for (let seed = 0; seed < 300; seed++) {
    const c = newWar(seed).campaign;
    const next = nextCampaign(c, []);
    assert.notDeepEqual([...next.front.environments].sort(), [...c.front.environments].sort(), `seed ${seed}`);
  }
});

test('rounding is even-handed: the same push forward and back moves the line as far either way', () => {
  for (const sectors of [1, 2, 3]) {
    for (const n of [1, 2, 3]) {
      const back = shiftOf(0, tally({ frontLost: n }), sectors).to;
      const fwd = shiftOf(0, tally({ rivalCleared: n }), sectors).to;
      assert.equal(-back, Math.round(Math.abs(MOVES.frontLost * n * runWeight(sectors))), `back ${n} at ${sectors}`);
      assert.equal(fwd, Math.round(MOVES.rivalCleared * n * runWeight(sectors)), `forward ${n} at ${sectors}`);
    }
  }
  assert.equal(shiftOf(0, tally({ frontLost: 1 }), 2).to, -5, '−4.5 rounds away from the middle, as +4.5 does');
});

test('the path keeps the last PATH_MAX runs', () => {
  let war = newWar(2);
  for (let i = 0; i < PATH_MAX + 5; i++) {
    const held = { ...war, campaign: { ...war.campaign, line: 0 } }; // held at the middle, so the pilots' push never resolves it
    war = bankWar(held, fakeRun({ war: { line: 0, ...tally({ rivalCleared: 1, frontLost: 1 }) } }), tally({ rivalCleared: 1, frontLost: 1 })).war;
  }
  assert.equal(war.campaign.path.length, PATH_MAX);
  assert.equal(war.campaign.runs, PATH_MAX + 5);
});

test('a saved war is repaired field by field; a save from before the war starts its first campaign', () => {
  const fresh = newWar(9);
  assert.deepEqual(mergeWar(undefined, 9), fresh);
  for (const junk of [null, 'war', 4, [], { campaign: 'x' }, { campaign: { seed: -1 } }]) assert.deepEqual(mergeWar(junk, 9), fresh, JSON.stringify(junk));
  const war = bankWar(newWar(4), fakeRun({ war: { line: 0, ...tally({ rivalCleared: 3 }) } }), tally({ rivalCleared: 3 })).war;
  assert.deepEqual(mergeWar(JSON.parse(JSON.stringify(war)), 9), war, 'a real war comes back as it was');
  const c = war.campaign;
  const bad = mergeWar({
    campaign: { ...c, number: 0, sides: ['compact', 'compact'], line: 400, runs: -2.5, path: [5, 'x', 300, -7.6], front: { name: 7, environments: ['belt', 'nope'] } },
    history: [{ name: 'Test Reach', side: 'hegemony', won: true, runs: 6.7 }, { name: '', side: 'compact', won: true, runs: 1 }, 'x', { name: 'A', side: 'bloom', won: 'yes', runs: 2 }],
  }, 9);
  assert.equal(bad.campaign.seed, c.seed);
  assert.equal(bad.campaign.number, 1);
  assert.deepEqual(bad.campaign.sides, [...SIDE_IDS]);
  assert.equal(bad.campaign.line, LINE_END - 1, 'an end is a resolved campaign: the line stays short of it');
  assert.equal(bad.campaign.runs, 0);
  assert.deepEqual(bad.campaign.path, [5, LINE_END - 1, -8]);
  assert.deepEqual(bad.campaign.front, nextFront(c.seed), 'a broken front is drawn again from the seed');
  assert.deepEqual(bad.history, [{ name: 'Test Reach', side: 'hegemony', won: true, runs: 6, dead: [] }], 'an entry with no name or no playable side is dropped');
});

/** The front campaign seed `seed` draws (see campaign.js): a campaign started from it with nothing in the history. */
function nextFront(seed) {
  return mergeWar({ campaign: { seed } }, 0).campaign.front;
}

test("a sector in the Bloom's own space (the Hive-ark's raid) moves nothing in the navies' war", () => {
  const t = tallySector(NO_TALLY, { kind: 'rival', sides: ['bloom'] }, true);
  assert.deepEqual(t, NO_TALLY);
});
