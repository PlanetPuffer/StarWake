// A fleet battle's pay, standing, war and record (the fleet battles design, §6, "Built: PR 4"). Won, the sector clears
// and pays BATTLE_PAY times the top of the sector's boss-pay band (its rival capital's parts their share, the win the
// clear's), and the finishing bonus to the pilot who finished the core; it counts as a boss downed for mastery, gives
// BATTLE_STANDING times a cleared sector's standing, moves the war line by fleetWon and is recorded per rival. Lost,
// a warp hole opens but the sector is not cleared: no clear bonus, no standing, and the line moves back by fleetLost
// (staying on after the fall is battlefall.test.js's).
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { Vector3 } from 'three';
import { BATTLE_PAY, BOSS_CLEAR_SHARE, FINISH_SHARE, battlePay, capitalPay } from '../src/sim/bosspay.js';
import { BATTLE_STANDING } from '../src/sim/battleroute.js';
import { CAPITAL_ARRIVAL } from '../src/sim/capital.js';
import { CORE_HP } from '../src/sim/capitalfight.js';
import { hullPoint } from '../src/sim/boss.js';
import { POINTS } from '../src/sim/world.js';
import { paidParts } from '../src/sim/capitalraid.js';
import { MOVES, NO_TALLY, tallySector } from '../src/sim/campaign.js';
import { advanceRun, createRun, endRun, masteryGained } from '../src/sim/run.js';
import { mergeProgress, resetProgress, startingProgress } from '../src/sim/progress.js';
import { BASE_SHIP } from '../src/sim/progress.js';
import { battleSector, capitalsOf, fly } from './battlekit.js';
import { breakPart } from './capitalkit.js';

const coreShot = (sim, cap) => {
  const from = new Vector3(...cap.plan.core).add(new Vector3(0, 130, 0)), vel = new Vector3(0, -900, 0).applyQuaternion(cap.flight.quaternion);
  sim.projectiles.spawn({ pos: hullPoint(cap, from, new Vector3()), vel, damage: CORE_HP, owner: 'player', life: 1, radius: 0.6 });
};

/** A battle sector flown past its opening, then `seconds` on. */
function battle(seconds = 20, options) {
  const sim = battleSector(options);
  fly(sim, CAPITAL_ARRIVAL + 0.5 + seconds);
  return sim;
}

/** `sim`'s battle flown to its end with `cap`'s bar down, its core shot by you when `finish`: the events seen. */
function end(sim, cap, { finish = false } = {}) {
  cap.hullBar.hp = 1;
  const seen = [];
  fly(sim, 120, (e) => {
    seen.push(e);
    if (finish && e.type === 'coreExposed' && e.id === cap.id) coreShot(sim, cap);
    return sim.gate !== null;
  });
  return seen;
}

test(`a battle pays ${BATTLE_PAY} times the top of the sector's boss-pay band; the finishing bonus a share more`, () => {
  assert.equal(BATTLE_PAY, 1.5);
  for (const s of [7, 8, 12, 20]) assert.equal(battlePay(s), Math.round(BATTLE_PAY * capitalPay(s)), `sector ${s}`);
  assert.ok(FINISH_SHARE > 0 && FINISH_SHARE <= 0.5, 'a bonus, not the battle');
});

test("the rival capital's parts share the battle's pay less the win's: all of them, half of it", () => {
  const sim = battle(0);
  const { theirs } = capitalsOf(sim);
  const parts = paidParts(theirs).reduce((n, p) => n + POINTS[p.role], 0) * theirs.payScale;
  assert.ok(Math.abs(parts - 10 * battlePay(8) * (1 - BOSS_CLEAR_SHARE)) < 1e-6, `${parts}`);
});

/** The battle's whole pay at sector 8, its win's and its parts' shares. */
const WHOLE = Math.round(10 * battlePay(8) * BOSS_CLEAR_SHARE) + Math.round(10 * battlePay(8) * (1 - BOSS_CLEAR_SHARE));
/** What `cap`'s parts paid, to you and your fleet, over the events `seen`. */
const partsPaid = (seen, cap) => {
  const roles = new Set(paidParts(cap).map((p) => p.role)); // its small guns pay their points on top (see paidParts)
  return seen.filter((e) => e.type === 'kill' && roles.has(e.role)).reduce((n, e) => n + e.points, 0);
};

test('won, finished by you: the sector clears and pays the win and the finishing bonus, a supply drop, and the rival capital counts as defeated', () => {
  const sim = battle();
  const { theirs } = capitalsOf(sim);
  const seen = end(sim, theirs, { finish: true });
  const clear = seen.find((e) => e.type === 'sectorClear');
  assert.equal(seen.find((e) => e.type === 'battleOver')?.by, 'player');
  assert.equal(clear?.battle, 'won');
  assert.ok(Math.abs(clear.boss - (WHOLE - partsPaid(seen, theirs) + Math.round(10 * battlePay(8) * FINISH_SHARE))) <= 1, `${clear.boss}`);
  assert.equal(clear.finished, true);
  assert.ok(clear.bonus > 0, "a cleared sector's bonus");
  assert.ok(seen.some((e) => e.type === 'supply' && e.from === 'boss'), "a boss sector's supply drop");
  assert.equal(sim.cleared, true);
  assert.equal(sim.battleOver, 'won');
  assert.equal(sim.defeated[theirs.design], 1, 'a boss downed (see masteryGained)');
});

test('won, finished by your capital\'s guns: the win without the finishing bonus', () => {
  const sim = battle();
  const { theirs } = capitalsOf(sim);
  const seen = end(sim, theirs);
  const clear = seen.find((e) => e.type === 'sectorClear');
  assert.notEqual(seen.find((e) => e.type === 'battleOver')?.by, 'player');
  assert.equal(clear?.battle, 'won');
  assert.ok(Math.abs(clear.boss - (WHOLE - partsPaid(seen, theirs))) <= 1, `${clear.boss}`);
  assert.equal(clear.finished, false);
  assert.equal(sim.defeated[theirs.design], 1);
});

test("won, the battle pays its whole however many parts were broken: the win pays what the parts left unpaid as it broke up", () => {
  for (const broken of [0, 4]) {
    const sim = battle(), { theirs } = capitalsOf(sim), seen = [];
    for (const part of theirs.parts.filter((p) => p.alive && !p.hidden && p.role !== 'pdturret').slice(0, broken)) seen.push(...breakPart(sim, part));
    seen.push(...end(sim, theirs));
    const clear = seen.find((e) => e.type === 'sectorClear'), paid = partsPaid(seen, theirs);
    assert.equal(clear?.battle, 'won');
    if (broken > 0) assert.ok(paid > 0, 'the parts broken paid their share');
    assert.ok(Math.abs(paid + clear.boss - WHOLE) <= 1, `${broken} broken: the parts ${paid} and the win ${clear.boss} against ${WHOLE}`);
  }
});

test('lost: a warp hole opens, but the sector is not cleared and pays no clear bonus', () => {
  const sim = battle();
  const { ours, theirs } = capitalsOf(sim);
  const seen = end(sim, ours);
  assert.equal(seen.find((e) => e.type === 'battleOver')?.won, false);
  assert.equal(seen.some((e) => e.type === 'sectorClear'), false, 'no clear, no bonus');
  assert.equal(sim.gate?.hole, true, 'a warp hole opens: the run goes on');
  assert.equal(sim.cleared, false);
  assert.equal(sim.battleOver, 'lost');
  assert.equal(sim.defeated[theirs.design], undefined);
});

// The books: the run and the bank over a battle sector's end, from a stub of the sim's state as it is left.
const left = ({ cleared = true, battleOver = null, defeated = {} } = {}) => ({
  score: 0, kills: 0, cleared, battleOver, chips: 0, bounty: 0, rescue: 0, defeated, elites: {}, sideDefeats: {}, stowed: {}, plan: { environment: 'belt' },
  scan: 0, wing: [], beacon: null, ship: BASE_SHIP, mission: null,
  player: { dmg: { hull: 100, hullMax: 100 }, secondaries: [], selected: 0, consumables: [], pick: 0, overcharge: 0 },
});
const inBattle = () => ({ ...createRun(5, [], 'wayfarer', 'compact', {}, 0), sector: 8, battle: { rival: 'hegemony' }, mix: { kind: 'battle', wing: 0 }, territory: { kind: 'rival', sides: ['hegemony'] } });
const won = () => left({ battleOver: 'won', defeated: { bastion: 1 } });
const lost = () => left({ cleared: false, battleOver: 'lost' });
const card = { index: 0, planet: false, boss: 'carrier', twist: null, mix: { kind: 'solo', wing: 0 }, territory: { kind: 'rival', sides: ['hegemony'] }, capital: null, battle: null, sectorSeed: 1 };

test('the war tallies a battle won or lost, whatever its space, and its moves are the largest of all', () => {
  const RIVAL = { kind: 'rival', sides: ['hegemony'] };
  assert.deepEqual(tallySector(NO_TALLY, RIVAL, true, { kind: 'battle', won: true }), { ...NO_TALLY, fleetWon: 1 });
  assert.deepEqual(tallySector(NO_TALLY, RIVAL, false, { kind: 'battle', won: false }), { ...NO_TALLY, fleetLost: 1 }, 'lost, never cleared');
  assert.deepEqual(tallySector({ ...NO_TALLY, fleetWon: 1 }, RIVAL, true, { kind: 'battle', won: true }), { ...NO_TALLY, fleetWon: 2 });
  const others = Object.entries(MOVES).filter(([k]) => k !== 'fleetWon' && k !== 'fleetLost').map(([, m]) => Math.abs(m));
  assert.ok(MOVES.fleetWon > Math.max(...others), `fleetWon ${MOVES.fleetWon}`);
  assert.ok(-MOVES.fleetLost > Math.max(...others), `fleetLost ${MOVES.fleetLost}`);
  const run = inBattle();
  assert.equal(advanceRun(run, won(), card).war.fleetWon, 1);
  assert.equal(advanceRun(run, won(), card).war.rivalCleared, 0, "a battle is its own mover, not its space's");
  assert.equal(advanceRun(run, lost(), card).war.fleetLost, 1);
});

test(`won: the sector cleared and a boss downed for mastery, ${BATTLE_STANDING} times a cleared sector's standing, the battle recorded by rival`, () => {
  const run = inBattle();
  assert.equal(masteryGained(run, won()), 2, 'the sector and its boss, as a cleared boss sector');
  const next = advanceRun(run, won(), card);
  assert.deepEqual(next.battlesWon, { hegemony: 1 });
  assert.equal(next.sectorsCleared, 1);
  const solo = endRun({ ...run, battle: null, mix: { kind: 'solo', wing: 0 } }, left({ defeated: { carrier: 1 } }), startingProgress(1)).summary.standing.gained;
  const bank = endRun(run, won(), startingProgress(1));
  assert.equal(bank.summary.standing.gained, BATTLE_STANDING * solo);
  assert.deepEqual(bank.progress.battlesWon, { hegemony: 1 });
  assert.deepEqual(endRun(next, left(), startingProgress(1)).progress.battlesWon, { hegemony: 1 }, 'banked from the sectors behind');
  assert.deepEqual(advanceRun(next, won(), card).battlesWon, { hegemony: 1 }, 'a sector not a battle adds none');
});

test('lost: no clear, no mastery, no standing, nothing recorded', () => {
  const run = inBattle();
  const next = advanceRun(run, lost(), card);
  assert.equal(masteryGained(run, lost()), 0);
  assert.equal(next.sectorsCleared, 0);
  assert.deepEqual(next.battlesWon, {});
  const bank = endRun(run, lost(), startingProgress(1));
  assert.equal(bank.summary.standing, null);
  assert.deepEqual(bank.progress.battlesWon, {});
});

test('the record of battles won is kept: started empty, kept through a reset, repaired from a save', () => {
  assert.deepEqual(startingProgress(1).battlesWon, {});
  assert.deepEqual(resetProgress({ ...startingProgress(1), battlesWon: { hegemony: 2 } }, 2).battlesWon, { hegemony: 2 });
  assert.deepEqual(mergeProgress({ battlesWon: { hegemony: 2, compact: 1.7, nobody: 3, bloom: -1 } }, 1).battlesWon, { hegemony: 2, compact: 1 });
  assert.deepEqual(mergeProgress({}, 1).battlesWon, {}, 'a save from before them');
});
