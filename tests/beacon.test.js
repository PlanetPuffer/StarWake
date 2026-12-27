// The story's first sector (the story design, "The five sectors" 1; sim/beacon.js): the tender crosses to the beacon,
// docks, and the beacon is lit in LIGHT_TIME; rogues come for it, the last as it docks. Any pilot may fly it.
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { Vector3 } from 'three';
import { createSim } from '../src/sim/world.js';
import { advanceRun, createRun, endRun, routeCards, sectorOptions } from '../src/sim/run.js';
import { bankVoyage, chapterDue, launchVoyage, voyageAfter } from '../src/sim/voyage.js';
import { cardLines } from '../src/ui/routemodel.js';
import { arrivalGoal } from '../src/ui/messages.js';
import { phaseLabel, rosterRows } from '../src/ui/hud.js';
import { shipStats, startingProgress } from '../src/sim/progress.js';
import { fillTerritory } from '../src/sim/territory.js';
import { BEACON_ROUTE, DOCK_TIME, LIGHT_TIME, planBeacon } from '../src/sim/beacon.js';
import { BEACON_MIX } from '../src/sim/beaconcard.js';
import { createRng } from '../src/core/rng.js';
import { OBJECTIVES, isObjective, objectiveCard } from '../src/sim/objectives.js';
import { SPECIAL_KINDS } from '../src/sim/sectormix.js';
import { pilot } from './curvekit.js';
import { flyEscort, idle } from './escortkit.js';
import { DT, controls, run as step } from './simkit.js';

const SIDES = [null, 'compact', 'hegemony', 'bloom'];
const typed = (events, type) => events.filter((e) => e.type === type);

function beaconSim({ number = 5, seed = 7, side = 'compact' } = {}) {
  const run = { ...createRun(seed, [], 'wayfarer', side), sector: number, planet: false, twist: null, boss: null, territory: fillTerritory('open', side), mix: BEACON_MIX };
  const sim = createSim({ ...sectorOptions(run), ship: shipStats({ ...startingProgress(seed), side }) });
  sim.invincible = true;
  return sim;
}
const tenderOf = (sim) => sim.freighters[0];
/** Step until `until(sim)`, the attackers shot down as they come and the tender kept whole; every event of it. */
function fly(sim, until, { seconds = 200, clear = true } = {}) {
  const events = [];
  for (let t = 0; t < seconds && !until(sim); t += DT) {
    const f = tenderOf(sim);
    if (f?.alive) f.dmg.hull = f.dmg.hullMax;
    if (clear) for (const e of sim.enemies) if (e.alive) e.dmg.hull = Math.min(e.dmg.hull, 0.01), sim.projectiles.spawn({ pos: e.flight.position.clone().setY(e.flight.position.y + e.radius + 2), vel: { x: 0, y: -300, z: 0 }, damage: 1e6, owner: 'player', life: 1, radius: 1, source: 0, side: null });
    sim.player.flight.position.set(0, 1200, 0);
    sim.player.flight.velocity.set(0, 0, 0);
    sim.step(DT, controls(sim));
    events.push(...sim.drainEvents());
  }
  return events;
}

test('its plan is an escort\'s, of one, its last attack held until the tender docks', () => {
  const plan = planBeacon(createRng(4).fork('convoy'), 6, { territory: fillTerritory('open', null), mix: BEACON_MIX });
  assert.equal(plan.looks.length, 1);
  assert.equal(plan.attacks[0].at, 0);
  assert.equal(plan.attacks.at(-1).at, 1);
  assert.ok(['left', 'right'].includes(plan.attacks.at(-1).from));
  assert.ok(plan.attacks.slice(1).every((a, i) => a.at > plan.attacks[i].at), 'one after another');
});

test('it is an objective in open space that no draw of the mix ever deals', () => {
  assert.ok(isObjective(BEACON_MIX));
  assert.ok(!SPECIAL_KINDS.some(([id]) => id === 'beacon'));
  assert.equal(OBJECTIVES.beacon.share, 0);
  assert.ok(objectiveCard(BEACON_MIX, { k: 3, planet: false, territory: fillTerritory('open', null), after: null }));
});

for (const side of SIDES) test(`flying for ${side ?? 'no one'}: the tender crosses, docks and lights the beacon, and the gate opens beside it`, () => {
  const sim = beaconSim({ side });
  const arrived = sim.drainEvents();
  assert.equal(typed(arrived, 'tenderArrive').length, 1);
  assert.equal(sim.freighters.length, 1);
  assert.equal(sim.wing.length, 0, 'no wing comes');
  const { place } = sim.mission;
  for (const o of [...sim.asteroids, ...sim.hulks]) assert.ok(o.pos.distanceTo(place.foot) - o.radius >= 95 && o.pos.distanceTo(place.gate.pos) - o.radius >= 95, 'nothing drifts in the way');
  fly(sim, (s) => s.mission.progress > 0.98);
  assert.equal(sim.waveIndex, sim.waveTotal - 1, 'one attack still to come');
  const way = fly(sim, (s) => s.mission.docked > 0);
  assert.equal(typed(way, 'tenderDocked').length, 1);
  assert.ok(sim.time > 60 && sim.time < BEACON_ROUTE / 25 + 30, `docked after ${sim.time.toFixed(0)} s`);
  assert.equal(sim.waveIndex, sim.waveTotal, 'the last comes as it docks');
  const began = sim.time, lit = fly(sim, (s) => s.mission.fired !== null);
  assert.ok(Math.abs(sim.time - began - DOCK_TIME - LIGHT_TIME) < 0.5, `lit after ${(sim.time - began).toFixed(1)} s`);
  assert.equal(typed(lit, 'beaconLit').length, 1);
  assert.ok(tenderOf(sim).flight.position.distanceTo(place.dock.pos) < 0.5, 'in its berth');
  assert.equal(sim.mission.won, true);
  const after = fly(sim, (s) => s.gate !== null, { seconds: 30 });
  assert.ok(sim.gate.pos.distanceTo(place.gate.pos) < 1e-6, 'the gate that stood there opens');
  assert.equal(typed(after, 'sectorClear')[0].objective.won, true);
  assert.ok(sim.cleared);
});

test('once it is lit those left jump away, unpaid for, and the gate does not wait on them', () => {
  const sim = beaconSim();
  fly(sim, (s) => s.mission.docked > 0);
  fly(sim, (s) => s.mission.fired !== null, { clear: false });
  const left = sim.enemies.filter((e) => e.alive).length, kills = sim.kills;
  assert.ok(left > 0, 'some are still there');
  const events = fly(sim, (s) => s.gate !== null, { clear: false, seconds: 20 });
  assert.equal(typed(events, 'fleetOut').length, left);
  assert.equal(sim.kills, kills);
  assert.equal(sim.enemies.filter((e) => e.alive).length, 0);
});

test('the tender lost, the sector is lost, costs nothing of what you earned and the run goes on', () => {
  const sim = beaconSim();
  fly(sim, (s) => s.kills > 2);
  const before = sim.score, f = tenderOf(sim);
  Object.assign(f.dmg, { hull: 0.01, shield: 0 });
  sim.projectiles.spawn({ pos: f.flight.position.clone().setY(f.flight.position.y + f.radius + 3), vel: { x: 0, y: -400, z: 0 }, damage: 1e7, owner: 'enemy', life: 1, radius: 0.6, source: -1, side: null });
  sim.step(DT, controls(sim));
  const now = sim.drainEvents(), lost = typed(now, 'freighterLost');
  assert.equal(lost.length, 1);
  assert.equal(lost[0].tender, true);
  assert.equal(sim.mission.won, false);
  const events = fly(sim, (s) => s.gate !== null, { seconds: 60 }), [clear] = typed([...now, ...events], 'sectorClear');
  assert.equal(clear.objective.won, false);
  assert.equal(clear.objective.deduction, 0);
  assert.ok(sim.score >= before);
});

const HEARD = { heard: 4, done: 0, rank: 2 };
const runAt = (seed, side, sector, voyage = HEARD) => ({ ...createRun(seed, [], 'wayfarer', side), sector, voyage: launchVoyage(voyage) });

test('the chapter waits for its sector once its four recordings are heard, and no longer once it is won', () => {
  assert.equal(chapterDue({ ...HEARD, heard: 3 }), null);
  assert.equal(chapterDue({ ...HEARD, rank: 1 }), null);
  assert.equal(chapterDue(HEARD), 1);
  assert.equal(chapterDue({ ...HEARD, done: 1 }), null);
  assert.equal(chapterDue(null), null);
});

test('its card comes on every second draw from sector 3, one of them and never the only one, and shifts nothing else', () => {
  const taken = {};
  for (const side of SIDES) for (let seed = 1; seed <= 60; seed++) for (let sector = 1; sector <= 8; sector++) {
    const with_ = routeCards(runAt(seed, side, sector)), without = routeCards(runAt(seed, side, sector, { ...HEARD, heard: 3 }));
    const ours = with_.filter((c) => c.mix.kind === 'beacon'), k = sector + 1;
    assert.equal(ours.length, k >= 3 && k % 2 === 1 ? 1 : 0, `sector ${k}`);
    assert.ok(with_.length >= 2);
    with_.forEach((c, i) => { if (c !== ours[0]) assert.deepEqual(c, without[i]); });
    if (!ours.length) continue;
    const [c] = ours, was = without[c.index];
    assert.equal(c.sectorSeed, was.sectorSeed);
    assert.deepEqual([c.planet, c.boss, c.twist, c.capital, c.battle, c.territory.kind], [false, null, null, null, null, 'open']);
    assert.ok(with_.some((o) => o !== c && !isObjective(o.mix)), 'another way on that is no objective');
    const what = was.capital || was.battle ? 'great' : was.planet ? 'planet' : was.mix.kind;
    taken[what] = (taken[what] ?? 0) + 1;
  }
  assert.ok(taken.solo > 300 && !(taken.great > 40), JSON.stringify(taken));
});

test('the sector just flown counts: its last recording offers the card, and winning takes it away', () => {
  const run = runAt(3, null, 4), kinds = (voyage) => routeCards(run, undefined, {}, run.home, voyage).map((c) => c.mix.kind);
  assert.ok(kinds({ ...run.voyage }).includes('beacon'));
  assert.ok(!kinds({ ...run.voyage, done: 1 }).includes('beacon'));
});

test('won, the chapter is done at once and kept, dying after or not; lost, it waits', () => {
  const run = runAt(3, 'compact', 5), won = { mission: { kind: 'beacon', won: true } };
  assert.equal(voyageAfter(run, won).done, 1);
  assert.equal(voyageAfter(run, { mission: { kind: 'beacon', won: false } }).done, 0);
  assert.equal(voyageAfter(run, { mission: { kind: 'escort', won: true } }).done, 0);
  assert.equal(voyageAfter({ ...run, voyage: null }, won), null);
  assert.equal(bankVoyage({ heard: 2, done: 0 }, voyageAfter(run, won)).done, 1);
});

test('flown by its card, won, and the run goes on with the chapter done', () => {
  const at = runAt(12, null, 4), card = routeCards(at).find((c) => c.mix.kind === 'beacon');
  const quietSim = beaconSim({ side: null });
  const run = advanceRun(at, quietSim, card), sim = createSim({ ...sectorOptions(run), ship: shipStats(startingProgress(12)) });
  sim.invincible = true;
  assert.equal(sim.mission.kind, 'beacon');
  fly(sim, (s) => s.gate !== null, { seconds: 260 });
  const progress = { ...startingProgress(12), voyage: { heard: 4, done: 0 } }, { progress: kept } = endRun(run, sim, progress);
  assert.equal(kept.voyage.done, 1);
  assert.equal(advanceRun(run, sim, routeCards(run)[0]).voyage.done, 1);
});

test('what its card, its goal, its status line and its row in the roster say', () => {
  const run = runAt(12, null, 4), card = routeCards(run).find((c) => c.mix.kind === 'beacon'), lines = cardLines(card, 5).map((l) => l.text);
  assert.ok(lines.some((t) => t.endsWith('BEACON')), lines.join('; '));
  assert.ok(lines.some((t) => t.startsWith('THE TENDER · ')), lines.join('; '));
  const sim = beaconSim({ side: null });
  assert.equal(arrivalGoal(sim), 'GUARD THE TENDER UNTIL THE BEACON FIRES');
  fly(sim, (s) => s.phase === 'escort');
  assert.match(phaseLabel(sim), /^GUARD THE TENDER · \d+% OF THE WAY$/);
  assert.deepEqual(rosterRows(sim).map((r) => r.callsign), ['TENDER']);
  fly(sim, (s) => s.mission.lit > 1);
  assert.match(phaseLabel(sim), /^GUARD THE TENDER · REACTOR \d+%$/);
});

test('it is won about as an escort is, for every side: lost with you idle, won with a stand-in who defends at half the model\'s damage', (t) => {
  for (const side of SIDES) {
    const runs = [4, 8, 12].flatMap((number) => [1, 2].map((seed) => ({ number, seed, side }))), won = (pilotOf) => runs.filter((r) => flyEscort(beaconSim(r), pilotOf(r)) > 0).length;
    const idle = won(() => null), defended = won((r) => pilot(r.number <= 4 ? 3 : 5, 1, side ?? undefined));
    t.diagnostic(`${side ?? 'no side'}: won ${idle} of ${runs.length} idle, ${defended} defended`);
    assert.ok(idle <= 1, `idle, it won ${idle}`);
    assert.ok(defended >= runs.length - 1, `defended, it won ${defended}`);
  }
});

test('lit, nothing takes the tender; lost, the debug key clears what is left and the gate opens', () => {
  const doomed = (sim) => { const [t] = sim.freighters; t.dmg.shield = 0; t.dmg.hull = 1; t.dmg.armor = 0; sim.projectiles.spawn({ pos: t.flight.position.clone().add(new Vector3(0, t.radius + 2, 0)), vel: new Vector3(0, -400, 0), damage: 5000, owner: 'enemy', life: 1, radius: 0.6, source: -1, side: null }); };
  const lit = beaconSim({ side: null });
  Object.assign(lit.mission, { docked: DOCK_TIME, lit: LIGHT_TIME, progress: 1 });
  fly(lit, (s) => s.mission.fired !== null);
  doomed(lit);
  step(lit, 1, () => idle(lit));
  assert.equal(lit.mission.lost, 0);
  assert.ok(lit.freighters[0].alive);
  const lost = beaconSim({ side: null });
  fly(lost, (s) => s.enemies.some((e) => e.attacker));
  doomed(lost);
  step(lost, 1, () => idle(lost));
  assert.equal(lost.mission.lost, 1);
  lost.skipWave();
  step(lost, 1, () => idle(lost));
  assert.equal(lost.phase, 'gate');
});

test('flown before its recordings are heard (a debug key), the chapter is not done', () => {
  const run = runAt(3, null, 4), won = { mission: { kind: 'beacon', won: true } };
  assert.equal(voyageAfter({ ...run, voyage: { ...run.voyage, heard: 2 } }, won).done, 0);
});
