// The story's second chapter's sector, the wound (sim/wound.js): a living hull held while its wound shuts, for a pilot of
// any side or none; its card on the route (storycard.js); what it says; and how often it is won.
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { createRng } from '../src/core/rng.js';
import { PAIRS, pairShut } from '../src/gen/hullplan.js';
import { applyDamage } from '../src/sim/damage.js';
import { DEFEND_TIME } from '../src/sim/defend.js';
import { OBJECTIVES, isObjective, objectiveCard } from '../src/sim/objectives.js';
import { shipStats, startingProgress } from '../src/sim/progress.js';
import { advanceRun, createRun, endRun, routeCards, sectorOptions } from '../src/sim/run.js';
import { SPECIAL_KINDS } from '../src/sim/sectormix.js';
import { BEACON_MIX, WOUND_MIX } from '../src/sim/storycard.js';
import { fillTerritory } from '../src/sim/territory.js';
import { chapterDue, launchVoyage, voyageAfter } from '../src/sim/voyage.js';
import { createSim } from '../src/sim/world.js';
import { TURN_GAP } from '../src/sim/destroyer.js';
import { MEND_AFTER } from '../src/sim/mending.js';
import { HULL_ROOM, MEND_REACH, START_OFF, planWound, woundClosed } from '../src/sim/wound.js';
import { phaseLabel, rosterRows } from '../src/ui/hud.js';
import { arrivalGoal, messageFor } from '../src/ui/messages.js';
import { cardLines } from '../src/ui/routemodel.js';
import { pilot } from './curvekit.js';
import { flyDefend, idle } from './escortkit.js';
import { DT, controls } from './simkit.js';

const SIDES = [null, 'compact', 'hegemony', 'bloom'];
const typed = (events, type) => events.filter((e) => e.type === type);

function woundSim({ number = 5, seed = 7, side = 'compact' } = {}) {
  const run = { ...createRun(seed, [], 'wayfarer', side), sector: number, planet: false, twist: null, boss: null, territory: fillTerritory('open', side), mix: WOUND_MIX };
  const sim = createSim({ ...sectorOptions(run), ship: shipStats({ ...startingProgress(seed), side }) });
  sim.invincible = true;
  return sim;
}
/** Step until `until(sim)`, the hull kept whole and, with `clear`, whoever comes shot down; every event of it. */
function fly(sim, until, { seconds = 200, clear = true } = {}) {
  const events = [];
  for (let t = 0; t < seconds && !until(sim); t += DT) {
    if (sim.station.alive) sim.station.dmg.hull = sim.station.dmg.hullMax;
    if (clear) for (const e of sim.enemies) if (e.alive) e.dmg.hull = Math.min(e.dmg.hull, 0.01), sim.projectiles.spawn({ pos: e.flight.position.clone().setY(e.flight.position.y + e.radius + 2), vel: { x: 0, y: -300, z: 0 }, damage: 1e6, owner: 'player', life: 1, radius: 1, source: 0, side: null });
    sim.step(DT, idle(sim));
    events.push(...sim.drainEvents());
  }
  return events;
}

test('the Reaver comes in the middle of it, with more to come after, and no draw of the mix ever deals the sector', () => {
  const { attacks } = planWound(createRng(4).fork('station'), 6), reaver = attacks.findIndex((a) => a.groups.some((g) => g.role === 'reaver'));
  assert.ok(reaver > 0 && reaver < attacks.length - 1, `attack ${reaver} of ${attacks.length}`);
  assert.ok(isObjective(WOUND_MIX));
  assert.ok(!SPECIAL_KINDS.some(([id]) => id === 'wound'));
  assert.equal(OBJECTIVES.wound.share, 0);
  assert.ok(objectiveCard(WOUND_MIX, { k: 4, planet: false, territory: fillTerritory('open', null), after: null }));
});

test('the plates shut from the wound\'s ends to its middle, all open at the start and all shut at the end', () => {
  const at = (c) => Array.from({ length: PAIRS }, (_, i) => pairShut(i, c)), mid = (PAIRS - 1) / 2;
  assert.ok(at(0).every((x) => x === 0));
  assert.ok(at(1).every((x) => x === 1));
  for (const c of [0.2, 0.5, 0.8]) for (let i = 0; i < mid; i++) {
    assert.ok(at(c)[i] >= at(c)[i + 1], `pair ${i} is no later than the one inside it at ${c}`);
    assert.equal(at(c)[i], at(c)[PAIRS - 1 - i]);
  }
  assert.equal(at(0.8)[mid], 0);
});

for (const side of SIDES) test(`flying for ${side ?? 'no one'}: rogues come for the hull, the wound shuts, those left run, and the gate opens`, () => {
  const sim = woundSim({ side }), hull = sim.station;
  assert.equal(sim.wing.length, 0);
  assert.equal(hull.role, 'livinghull');
  assert.ok(Math.abs(sim.player.flight.position.distanceTo(hull.flight.position) - START_OFF) < 1);
  assert.ok([...sim.asteroids, ...sim.hulks].every((a) => a.pos.distanceTo(hull.flight.position) - a.radius >= HULL_ROOM - 1e-6), 'it drifts alone');
  assert.equal(woundClosed(sim.mission), 0);
  const came = fly(sim, (s) => s.mission.done, { clear: true });
  assert.ok(Math.abs(sim.time - DEFEND_TIME) < 0.1);
  assert.equal(typed(came, 'reaverArrive').length, 1);
  assert.ok(typed(came, 'spawn').every((e) => !e.ship.attacker || e.ship.side === 'rogue'));
  assert.equal(sim.mission.won, true);
  for (const x of [300, 330, 360]) sim.spawnEnemy('dart', hull.flight.position.clone().setX(x), undefined, x, { side: 'rogue' }).attacker = true;
  const saw = sim.spawnEnemy('buzzsaw', hull.flight.position.clone().setX(390), undefined, 390, { side: 'rogue' });
  saw.attacker = true;
  const kills = sim.kills, after = fly(sim, (s) => s.gate !== null, { seconds: 12, clear: false });
  assert.ok(sim.gate, 'the gate opens with nobody hunted down');
  assert.equal(sim.kills, kills);
  assert.ok(typed(after, 'fleetOut').length >= 4);
  assert.ok(saw.parts.length > 0 && !saw.parts.some((p) => p.alive), 'nothing of theirs is left behind');
});

test('the hull lost, the sector is lost, costs nothing of what you earned and the run goes on', () => {
  const sim = woundSim();
  fly(sim, (s) => s.waveIndex > 0 && s.enemies.some((e) => e.attacker && e.alive));
  sim.killScore = 500;
  const score = sim.score;
  sim.station.dmg.hull = sim.station.dmg.shield = 0.01;
  sim.projectiles.spawn({ pos: sim.station.flight.position.clone().setY(sim.station.flight.position.y + 120), vel: { x: 0, y: -600, z: 0 }, damage: 1e6, owner: 'enemy', life: 1, radius: 1, source: -1, side: null });
  const events = [];
  for (let i = 0; i < 60 * 20 && !sim.gate; i++) {
    for (const e of sim.enemies) if (e.alive && e.attacker) e.alive = false;
    sim.step(DT, idle(sim));
    events.push(...sim.drainEvents());
  }
  assert.equal(sim.mission.won, false);
  assert.ok(sim.gate, 'the way on opens');
  assert.ok(sim.score >= score, 'nothing is taken');
  assert.equal(messageFor(typed(events, 'stationLost')[0], sim).news.text ?? null, 'THE HULL IS LOST · THERE ARE OTHERS');
});

test('its drones mend you beside it once you are left alone, and not far off or under fire', () => {
  const sim = woundSim(), you = sim.player.dmg, near = sim.station.flight.position.clone().setY(150);
  const stay = (pos, seconds, hit = 0) => {
    for (let t = 0; t < seconds; t += DT) {
      for (const e of sim.enemies) e.alive = false;
      sim.player.flight.position.copy(pos);
      sim.player.flight.velocity.set(0, 0, 0);
      if (hit) applyDamage(you, hit * DT);
      sim.step(DT, controls(sim));
    }
    return typed(sim.drainEvents(), 'droneMend');
  };
  you.shield = you.shieldMax;
  you.hull = you.hullMax / 2;
  stay(near.clone().setY(MEND_REACH + 60), MEND_AFTER + 3);
  assert.equal(you.hull, you.hullMax / 2, 'far off, nothing');
  const told = stay(near, MEND_AFTER + 6);
  assert.ok(you.hull > you.hullMax / 2);
  assert.equal(told.length, 1);
  assert.deepEqual([...sim.mission.mending], [sim.player.id]);
  const had = you.hull;
  stay(near, 3, 5);
  assert.ok(you.hull - had < 0.05 * you.hullMax);
  assert.equal(sim.mission.mending.length, 0, 'under fire they let go');
});

test('they let go of you as the gate opens', () => {
  const sim = woundSim(), near = sim.station.flight.position.clone().setY(150);
  sim.mission.left = 6;
  let mended = false;
  for (let t = 0; t < 40 && !sim.gate; t += DT) {
    for (const e of sim.enemies) e.alive = false;
    sim.station.dmg.hull = sim.station.dmg.hullMax;
    sim.player.dmg.hull = sim.player.dmg.hullMax / 2;
    sim.player.flight.position.copy(near);
    sim.step(DT, controls(sim));
    mended ||= sim.mission.mending.length > 0;
  }
  assert.ok(sim.gate && mended);
  assert.deepEqual([...sim.mission.mending], []);
});

const HEARD = { heard: 8, done: 1, rank: 4 };
/** (`rogueOffered`: what rogue space makes of a route with a story's card on it is tests/roguecard.test.js's.) */
const runAt = (seed, side, sector, voyage = HEARD) => ({ ...createRun(seed, [], 'wayfarer', side), sector, rogueOffered: true, voyage: launchVoyage(voyage) });

test('the chapter waits for rank 4, the first chapter and its own four recordings', () => {
  assert.equal(chapterDue(HEARD), 2);
  assert.equal(chapterDue({ ...HEARD, heard: 7 }), null);
  assert.equal(chapterDue({ ...HEARD, rank: 3 }), null);
  assert.equal(chapterDue({ ...HEARD, done: 0 }), 1);
  assert.equal(chapterDue({ ...HEARD, done: 2 }), null);
});

test('its card comes on every second draw from sector 4, one of them and never the only one, and shifts nothing else', () => {
  for (const side of SIDES) for (let seed = 1; seed <= 25; seed++) for (let sector = 1; sector <= 8; sector++) {
    const with_ = routeCards(runAt(seed, side, sector)), without = routeCards(runAt(seed, side, sector, { ...HEARD, heard: 7 }));
    const ours = with_.filter((c) => c.mix.kind === 'wound'), k = sector + 1;
    assert.equal(ours.length, k >= 4 && k % 2 === 0 ? 1 : 0, `sector ${k}`);
    assert.ok(with_.length >= 2 && !with_.some((c) => c.mix === BEACON_MIX));
    with_.forEach((c, i) => { if (c !== ours[0]) assert.deepEqual(c, without[i]); });
  }
});

test('flown by its card and won, the chapter is done at once and kept, and the run goes on; lost, it waits', () => {
  const at = runAt(12, null, 5), card = routeCards(at).find((c) => c.mix.kind === 'wound');
  const run = advanceRun(at, woundSim({ side: null }), card), sim = createSim({ ...sectorOptions(run), ship: shipStats(startingProgress(12)) });
  sim.invincible = true;
  assert.equal(sim.mission.kind, 'wound');
  assert.equal(voyageAfter(run, { mission: { kind: 'wound', won: false } }).done, 1);
  fly(sim, (s) => s.gate !== null);
  const progress = { ...startingProgress(12), voyage: { heard: 8, done: 1 } }, { progress: kept } = endRun(run, sim, progress);
  assert.equal(kept.voyage.done, 2);
  const next = advanceRun(run, sim, routeCards(run)[0]);
  assert.equal(next.voyage.done, 2);
  assert.equal(sectorOptions(next).sector.tame, true);
  assert.equal(sectorOptions(run).sector.tame, undefined);
});

test('what its card, its goal, its status line and its row in the roster say', () => {
  const card = routeCards(runAt(12, null, 5)).find((c) => c.mix.kind === 'wound'), lines = cardLines(card, 6).map((l) => l.text);
  assert.ok(lines.some((t) => t.startsWith('THE LIVING HULL · ')), lines.join('; '));
  const sim = woundSim({ side: null });
  assert.equal(arrivalGoal(sim), 'KEEP THE SCRAPPERS OFF UNTIL THE WOUND CLOSES');
  fly(sim, (s) => s.time > DEFEND_TIME / 2);
  assert.match(phaseLabel(sim), /^WOUND 50% CLOSED · HULL \d+%$/);
  assert.deepEqual(rosterRows(sim).map((r) => r.callsign), ['LIVING HULL']);
});

test('it is won about as a defend is, for every side: lost with you idle, won with a stand-in who defends at half the model\'s damage', (t) => {
  for (const side of SIDES) {
    const runs = [4, 8, 12].flatMap((number) => [1, 2].map((seed) => ({ number, seed, side }))), won = (pilotOf) => runs.filter((r) => flyDefend(woundSim(r), pilotOf(r))).length;
    const alone = won(() => null), held = won((r) => pilot(r.number <= 4 ? 3 : 5, 1, side ?? undefined));
    t.diagnostic(`${side ?? 'no side'}: ${alone} of ${runs.length} idle, ${held} defended`);
    assert.ok(alone <= 1, `idle won ${alone}`);
    assert.ok(held >= 5, `defended won ${held}`);
  }
});

test('flown alone, the Reaver says what the drones do; with a named mate mended, they do', () => {
  const alone = woundSim({ side: null }), heard = [];
  for (; !alone.mission.done; alone.step(DT, idle(alone)), heard.push(...typed(alone.drainEvents(), 'callout').map((e) => e.text))) {
    alone.station.dmg.hull = alone.station.dmg.hullMax;
    for (const e of alone.enemies) if (e.role !== 'reaver' && !e.mount) e.alive = false;
  }
  assert.ok(heard.includes("They won't touch that one. Why won't they touch that one?"));
  const sim = woundSim(), [mate] = sim.callWing({ elite: false });
  Object.assign(mate, { pilot: { id: 'kite', callsign: 'KITE', habit: 'wingmate', traits: { nerve: 0.5, aggression: 0.5 }, seed: 5, side: 'compact' }, mate: { id: 'kite', kills: 0 }, flying: { habit: 'stubborn' } });
  mate.dmg.hull = mate.dmg.hullMax / 2;
  const said = [];
  for (let t = 0; t < 20; t += DT) {
    for (const e of sim.enemies) e.alive = false;
    mate.flight.position.copy(sim.station.flight.position).setY(140);
    sim.step(DT, idle(sim));
    said.push(...typed(sim.drainEvents(), 'callout'));
  }
  assert.ok(said.some((l) => l.text === "They're not attacking us. One of them just welded my wing."), said.map((l) => l.text).join('; '));
});
test('a destroyer that jumps away in the middle of its attack takes its lane with it and leaves its side\'s turn', () => {
  const sim = woundSim(), hull = sim.station;
  fly(sim, (s) => s.mission.done, { clear: true });
  const gone = sim.spawnEnemy('destroyerhegemony', hull.flight.position.clone().setX(500), undefined, 1, { side: 'hegemony' }), { lane } = gone.attacks;
  assert.ok(gone.turns.take(gone.id, sim.time));
  gone.attacks.now = 'railgun';
  lane.phase = 'hold'; lane.t = 0.9;
  gone.attacker = true;
  const saw = fly(sim, () => !gone.alive, { seconds: 1, clear: false });
  assert.equal(typed(saw, 'fleetOut').length, 1);
  assert.equal(lane.phase, null);
  assert.ok(gone.turns.take(-1, sim.time + TURN_GAP), 'another of its side may attack');
});
