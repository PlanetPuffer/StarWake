// Calling your wing home from the bay (the hangar command design, §2): in a squadron sector with your capital and in a
// fleet battle. A call enters the state the 40% rule enters, earlier; Stay out takes it back; the crews can be hurried;
// in a battle a bay destroyed, or the capital falling, meets whoever is heading in or aboard.
import { test } from 'node:test';
import { Vector3 } from 'three';
import assert from 'node:assert/strict';
import { createRun, sectorOptions } from '../src/sim/run.js';
import { isDestroyer } from '../src/sim/destroyer.js';
import { createSim } from '../src/sim/world.js';
import { shipStats, startingProgress } from '../src/sim/progress.js';
import { REPAIR_TIME } from '../src/sim/capitalraid.js';
import { bayModel, hurryAboard, hurryPrice } from '../src/sim/landing.js';
import { CALL_HOME, HURRIED_REPAIR } from '../src/sim/yourcapital.js';
import { MAX_WING } from '../src/sim/wing.js';
import { DT, run, controls } from './simkit.js';
import { approach, flyIn } from './landingkit.js';
import { createBoard, messageFor } from '../src/ui/messages.js';
import { WING_PRESENCE } from './curvekit.js';
import { HANDS, PILOTS, matesAt, squadronSim } from './handskit.js';
import { battleSector, capitalsOf, fly, launched } from './battlekit.js';

const HELD = Object.freeze({ compact: 'hegemony', hegemony: 'compact' });
const DESIGN = Object.freeze({ compact: 'meridian', hegemony: 'bastion' });

/** A squadron defence with your capital and `mates` of your squadron in `wing` places, no waves, you invincible. */
function squadron(side = 'compact', { wing = 3, mates = 2, seed = 7 } = {}) {
  const mix = { kind: 'squadron', role: 'defence', wing, capital: DESIGN[side] };
  const run0 = {
    ...createRun(seed, [], 'wayfarer', side, {}, 0, [], matesAt(side, 'regular', mates, seed)),
    sector: 3, planet: false, twist: null, territory: { kind: 'yours', sides: [HELD[side]] }, mix,
  };
  const sim = createSim({ ...sectorOptions(run0), ship: shipStats({ ...startingProgress(seed), side }) });
  sim.invincible = true;
  sim.phaseTimer = Infinity;
  run(sim, 3, () => controls(sim));
  sim.drainEvents();
  return sim;
}

/** A fleet battle flown past its opening, `mates` of your squadron with you, the enemy's ships taken off the field. */
function battle(side = 'compact', mates = 3) {
  const sim = launched(battleSector({ side, rival: HELD[side], squadron: matesAt(side, 'regular', mates, 8) }));
  sim.drainEvents();
  return sim;
}

/** Fly on, the field kept empty of enemies, until `done()` or `seconds`; every event. */
function calm(sim, seconds, done = () => false, events = []) {
  for (let i = 0; i < Math.round(seconds / DT) && !done(); i++) {
    for (const e of sim.enemies) if (!e.mount) e.stun = 1; // a capital's guns fire on
    sim.step(DT, controls(sim));
    events.push(...sim.drainEvents());
  }
  return events;
}

/** An enemy bomber's overwhelming shot inside part `part` of your capital, and the step it lands in: the events. */
function bombed(sim, part) {
  const source = sim.enemies.find((e) => e.alive && e.bomber && e.side !== sim.ship.side);
  sim.projectiles.spawn({ pos: part.flight.position.clone(), vel: sim.home.cap.flight.velocity.clone(), damage: 1e6, owner: 'enemy', life: 1, radius: 0.6, source: source.id, side: source.side });
  return calm(sim, DT);
}

/** Your capital's shields bombed down: its bays stand open to a bomb. */
const unshield = (sim, cap) => cap.parts.filter((p) => p.role === 'emitter').forEach((p) => bombed(sim, p));

/** An enemy bolt into wingman `w`. */
const struck = (sim, w) => sim.projectiles.spawn({ pos: w.flight.position.clone().add(new Vector3(0, w.radius + 3, 0)), vel: new Vector3(0, -420, 0).add(w.flight.velocity), damage: 1, owner: 'enemy', life: 0.2, radius: 0.6, source: -1 });

const aboard = (sim) => sim.home.stowed.length;
const mate = (sim, i = 0) => sim.wing.filter((w) => w.mate)[i];
const rowOf = (sim, callsign) => sim.homeStatus().rows.find((r) => r.callsign === callsign);
const typed = (events, type) => events.filter((e) => e.type === type);

/** You aboard your capital in a squadron sector. */
function land(sim) {
  approach(sim, sim.home.cap, 20);
  flyIn(sim);
  assert.equal(sim.player.landing?.phase, 'aboard');
  sim.drainEvents();
}

test('called, a whole wingman flies home, is aboard, keeps its place and comes out again', () => {
  for (const side of ['compact', 'hegemony']) {
    const sim = squadron(side), w = mate(sim), name = w.callsign, places = sim.wing.length;
    assert.equal(rowOf(sim, name).act, 'call');
    assert.equal(rowOf(sim, name).tier, 'regular');
    assert.equal(sim.callHome(w.id), true);
    assert.equal(w.dock.phase, 'approach');
    assert.equal(rowOf(sim, name).state, 'coming home');
    assert.equal(rowOf(sim, name).act, 'stay');
    const events = calm(sim, 40, () => aboard(sim) === 1);
    assert.equal(typed(events, 'allyDocked').length, 1, `${side}: docked`);
    assert.equal(rowOf(sim, name).state, 'aboard');
    assert.equal(rowOf(sim, name).seconds, REPAIR_TIME);
    assert.equal(sim.homeStatus().rows.length, places, 'its row stays');
    const back = calm(sim, REPAIR_TIME + 1, () => aboard(sim) === 0);
    assert.ok(typed(back, 'allyLaunched')[0].back, 'said as back out');
    assert.equal(rowOf(sim, name).state, 'fighting');
    assert.equal(sim.homeStatus().rows.length, places);
  }
});

test('Stay out takes the call back until the last approach, and holds the 40% rule off until the next hit', () => {
  const sim = squadron(), w = mate(sim);
  w.dmg.shield = 0;
  w.dmg.hull = 0.3 * w.dmg.hullMax;
  calm(sim, DT);
  assert.ok(w.dock, 'hurt, it goes by itself');
  assert.equal(sim.stayOut(w.id), true);
  calm(sim, 2);
  assert.equal(w.dock, null, 'held off');
  w.dmg.hull = 0.2 * w.dmg.hullMax;
  struck(sim, w);
  calm(sim, 6 * DT);
  assert.ok(w.dock, 'the next hit ends it');
  calm(sim, 40, () => w.dock?.phase === 'in' || !w.alive);
  assert.equal(sim.stayOut(w.id), false, 'on its last approach it comes in');
  assert.equal(rowOf(sim, w.callsign).act, null);
});

test('one call takes every ship under 70% of its hull, and no other', () => {
  const sim = squadron('compact', { wing: 4, mates: 4 }), [a, b, c] = sim.wing;
  a.dmg.hull = 0.5 * a.dmg.hullMax;
  b.dmg.hull = (CALL_HOME - 0.01) * b.dmg.hullMax;
  c.dmg.hull = (CALL_HOME + 0.01) * c.dmg.hullMax;
  assert.equal(sim.homeStatus().hurt, 2);
  assert.equal(sim.callHurt(), 2);
  assert.ok(a.dock && b.dock && !c.dock);
  assert.equal(sim.homeStatus().hurt, 0);
});

test('a ship on a timer does not board: a row, no call', () => {
  const sim = squadron('compact', { wing: 2, mates: 1 });
  const w = sim.wing[1];
  w.beacon = true;
  w.dmg.hull = 0.2 * w.dmg.hullMax;
  assert.equal(sim.callHome(w.id), false);
  assert.equal(sim.callHurt(), 0);
  calm(sim, 1);
  assert.equal(w.dock, null, 'nor by itself');
  assert.equal(rowOf(sim, w.callsign).act, null);
});

test('hurried crews: aboard, for the rest of the landing, those under repair too, and over at launch', () => {
  const sim = squadron(), [a, b] = sim.wing;
  assert.equal(sim.hurryCrews(), false, 'only from the bay');
  sim.callHome(a.id);
  calm(sim, 40, () => aboard(sim) === 1);
  land(sim);
  assert.equal(sim.hurryCrews(), true);
  assert.equal(sim.hurryCrews(), false, 'once a landing');
  assert.ok(sim.home.stowed.every((s) => s.repair <= HURRIED_REPAIR));
  assert.equal(sim.homeStatus().hurried, true);
  sim.callHome(b.id);
  calm(sim, 40, () => sim.home.stowed.some((s) => s.spec === b.spec));
  assert.ok(sim.home.stowed.find((s) => s.spec === b.spec).repair <= HURRIED_REPAIR);
  sim.launch();
  assert.equal(sim.homeStatus().hurried, false);
});

test('a wingman shot down is a row that says down; the rows never pass the wing\'s places', () => {
  const sim = squadron(), w = mate(sim), name = w.callsign;
  w.alive = false;
  calm(sim, DT);
  assert.deepEqual([rowOf(sim, name).state, rowOf(sim, name).act, rowOf(sim, name).hull], ['down', null, 0]);
  assert.ok(sim.homeStatus().rows.length <= MAX_WING);
});

test('with no capital of yours there is nothing to show or call', () => {
  const run0 = { ...createRun(7, [], 'wayfarer', 'compact'), sector: 3, planet: false, twist: null };
  const sim = createSim({ ...sectorOptions(run0), ship: shipStats({ ...startingProgress(7), side: 'compact' }) });
  assert.equal(sim.homeStatus(), null);
  assert.equal(sim.callHurt(), 0);
  assert.equal(sim.hurryCrews(), false);
});

test('a call ends a rescue: your order wins', () => {
  const sim = squadron(), w = mate(sim);
  sim.aid.guard = { w, until: sim.time + 8 };
  sim.callHome(w.id);
  assert.equal(sim.aid.guard, null);
});

test('bringing home a mate whose call for help is open earns their trust once they are aboard, and no penalty', () => {
  const sim = squadron(), w = mate(sim);
  sim.pilotLog[w.mate.id].trust = 1;
  sim.aid.call = { w, foe: { id: -5, alive: true, friendly: false, side: 'hegemony' }, at: sim.time, until: sim.time + 12, told: true };
  sim.callHome(w.id);
  assert.equal(sim.aid.call, null);
  assert.equal(sim.pilotLog[w.mate.id].trust, 1, 'not yet');
  const events = calm(sim, 40, () => aboard(sim) === 1);
  assert.deepEqual(typed(events, 'helped').map((e) => [e.id, e.trust, e.home]), [[w.id, 2, true]]);
  assert.equal(sim.pilotLog[w.mate.id].trust, 2);
});

test('told to stay out again, the call is not met', () => {
  const sim = squadron(), w = mate(sim);
  sim.aid.call = { w, foe: { id: -5, alive: true, friendly: false, side: 'hegemony' }, at: sim.time, until: sim.time + 12, told: true };
  sim.callHome(w.id);
  sim.stayOut(w.id);
  w.dmg.hull = 0.2 * w.dmg.hullMax;
  const events = calm(sim, 40, () => aboard(sim) === 1);
  assert.equal(typed(events, 'helped').length, 0);
});

test('in a battle your wing docks at your capital, by call and by itself, and comes out again', () => {
  for (const side of ['compact', 'hegemony']) {
    const sim = battle(side), [a, b] = [mate(sim, 0), mate(sim, 1)];
    assert.equal(sim.home.cap, capitalsOf(sim).ours);
    a.dmg.shield = 0;
    a.dmg.hull = 0.3 * a.dmg.hullMax;
    assert.equal(sim.callHome(b.id), true);
    const names = [a.callsign, b.callsign];
    const events = calm(sim, 90, () => aboard(sim) === 2);
    assert.deepEqual(typed(events, 'allyDocked').map((e) => e.callsign).sort(), [...names].sort(), `${side}: both aboard`);
    const out = calm(sim, REPAIR_TIME + 1, () => aboard(sim) === 0);
    assert.equal(typed(out, 'allyLaunched').length, 2);
    const fleet = sim.homeStatus().fleet;
    assert.ok(fleet.out > 0 && fleet.aboard > 0, `${side}: the fleet's line`);
  }
});

test('in a battle a bay destroyed turns a mate to another; all gone, it goes back to the fight and the row says so', () => {
  const sim = battle(), w = mate(sim), cap = capitalsOf(sim).ours;
  unshield(sim, cap);
  sim.callHome(w.id);
  const first = w.dock.bay, partOf = (i) => cap.parts.find((p) => p.alive && p.mount.bay === i);
  bombed(sim, partOf(first));
  assert.ok(w.dock && w.dock.bay !== first, 'another bay');
  for (const p of cap.parts) if (p.alive && p.role === 'bay') bombed(sim, p);
  assert.equal(w.dock, null);
  w.dmg.hull = 0.2 * w.dmg.hullMax;
  calm(sim, DT);
  assert.equal(sim.callHome(w.id), false);
  assert.deepEqual([rowOf(sim, w.callsign).state, rowOf(sim, w.callsign).act], ['no bay', null]);
});

test('aboard as its bay goes, a named mate is lost with it, burned', () => {
  const sim = battle(), w = mate(sim), cap = capitalsOf(sim).ours, name = w.callsign, lost = sim.wingLost;
  sim.callHome(w.id);
  unshield(sim, cap);
  calm(sim, 90, () => aboard(sim) === 1);
  const bay = sim.home.stowed[0].bay;
  const events = bombed(sim, cap.parts.find((p) => p.alive && p.mount.bay === bay));
  const down = typed(events, 'wingDown').find((e) => e.callsign === name);
  assert.deepEqual([down.how, down.aboard], ['burned', true]);
  assert.equal(sim.pilotLog[w.mate.id].downed.how, 'burned');
  assert.equal(sim.wingLost, lost + 1);
  assert.equal(aboard(sim), 0);
  assert.equal(rowOf(sim, name).state, 'down');
});

test('your capital\'s bar down, whoever is aboard is thrown out as they went in, and nobody else comes home', () => {
  const sim = battle(), [a, b] = [mate(sim, 0), mate(sim, 1)], cap = capitalsOf(sim).ours;
  a.dmg.hull = 0.55 * a.dmg.hullMax;
  sim.callHome(a.id);
  calm(sim, 90, () => aboard(sim) === 1);
  sim.home.stowed[0].repair = 1000; // still aboard as the bar goes
  sim.loseBattle(); // the next broadside takes the bar down and bares the core
  calm(sim, 120, () => Boolean(cap.core));
  calm(sim, DT);
  assert.equal(aboard(sim), 0);
  assert.ok(sim.wing.every((w) => !w.dock), 'nobody makes for a bay');
  assert.ok(b.alive);
  const again = sim.wing.find((w) => w.callsign === a.callsign);
  assert.ok(again?.alive, 'thrown out');
  assert.ok(Math.abs(again.dmg.hull / again.dmg.hullMax - 0.55) < 0.05, 'as it went in');
  assert.equal(sim.homeStatus(), null);
});

test('hurried crews in a battle speed your fleet\'s repairs too', () => {
  const sim = battle();
  const l = sim.player;
  sim.invincible = true;
  const cap = capitalsOf(sim).ours, bay = cap.plan.bays[0];
  l.landing = { cap, bay, phase: 'aboard', t: 2, aboardT: 0, from: l.flight.position.clone().set(0, 0, 0), ease: 1, turn: l.flight.quaternion.clone(), swapped: false };
  assert.equal(sim.hurryCrews(), true);
  const e = sim.enemies.find((x) => x.alive && x.carrier === cap.id && !isDestroyer(x.role)); // (it never docks)
  e.dmg.hull = 0.2 * e.dmg.hullMax;
  const events = [];
  fly(sim, 90, (x) => { events.push(x); return x.type === 'fighterDocked' && x.id === e.id; });
  assert.ok(events.some((x) => x.type === 'fighterDocked' && x.id === e.id), 'it docked');
  const stowed = sim.home.fleet.stowed.at(-1);
  assert.ok(stowed.repair <= HURRIED_REPAIR, `${stowed.repair}`);
});

test('the bay\'s model: your wing\'s rows, and hurrying the crews bought once from the run', () => {
  const sim = squadron(), progress = { ...startingProgress(7), side: 'compact', credits: 1000 };
  const run0 = createRun(7, [], 'wayfarer', 'compact');
  land(sim);
  const m = bayModel(run0, sim, progress);
  assert.equal(m.home.rows.length, sim.wing.length);
  assert.equal(m.home.fleet, null);
  const price = hurryPrice(sim);
  assert.deepEqual(m.home.crews, { price: `${price}`, done: false, disabled: false });
  assert.deepEqual(bayModel(run0, sim, { ...progress, credits: price - 1 }).home.crews, { price: `${price}, short`, done: false, disabled: true });
  assert.deepEqual(hurryAboard(run0, sim, { ...progress, credits: price - 1 }), { ok: false, reason: 'credits' });
  const r = hurryAboard(run0, sim, progress);
  assert.equal(r.run.spent, run0.spent + price);
  sim.hurryCrews();
  assert.deepEqual(hurryAboard(r.run, sim, progress), { ok: false, reason: 'hurried' });
  assert.equal(bayModel(r.run, sim, progress).home.crews.done, true);
});

test('the news says who is heading home, home and back out, and counts several', () => {
  const sim = squadron(), board = createBoard(), at = (type, callsign, more = {}) => messageFor({ type, id: 1, callsign, ...more }, sim);
  assert.equal(at('allyRetreat', 'LARK').news.text, 'LARK HEADING HOME');
  assert.equal(at('allyRetreat', 'LARK', { called: true }), null, 'you called them: the row says it');
  assert.equal(at('allyLaunched', 'LARK'), null, 'the sector\'s first launch');
  assert.equal(at('helped', 'LARK', { trust: 2, home: true }).news.text, 'YOU BROUGHT LARK HOME · TRUST 2 OF 3');
  for (const callsign of ['LARK', 'KITE']) board.show(at('allyDocked', callsign));
  for (const callsign of ['DOVE']) board.show(at('allyLaunched', callsign, { back: true }));
  assert.deepEqual(board.news.map((l) => l.text), ['2 SHIPS HOME', 'DOVE BACK OUT']);
});

test('calling every ship under 70% once a wave, crews hurried, keeps the wing out as much as the harness takes it to be (§8)', () => {
  let out = 0, places = 0, calls = 0;
  for (const [side, number, seed] of [['hegemony', 20, 4], ['compact', 20, 8]]) { // each seed has a wingman hurt enough to call, by enemy fire: none flies into its own capital
    const sim = squadronSim({ side, number, wing: 3, seed, gunRank: 4, level: HANDS.good.level, capital: side === 'compact' ? 'meridian' : 'bastion' });
    const pilot = PILOTS.good(seed), p = sim.player;
    let wave = -1;
    for (let i = 0; i < Math.round(300 / DT) && !sim.cleared; i++) {
      sim.step(DT, pilot(sim));
      p.dmg.hull = p.dmg.hullMax;
      sim.drainEvents();
      if (sim.phase !== 'wave') continue;
      if (sim.waveIndex !== wave) {
        wave = sim.waveIndex;
        sim.home.hurried = true;
        calls += sim.homeStatus().hurt;
        sim.callHurt();
      }
      for (const row of sim.homeStatus().rows) {
        places++;
        if (row.state !== 'aboard' && row.state !== 'down') out++;
      }
    }
  }
  assert.ok(calls >= 2, `somebody was called: ${calls}`);
  assert.ok(out / places >= WING_PRESENCE, `out ${((100 * out) / places).toFixed(1)}% of the waves`);
});

test('a ship that misses the mouth on its way in lines up again, and can be told to stay out again', () => {
  const sim = squadron(), w = mate(sim), cap = sim.home.cap;
  sim.callHome(w.id);
  calm(sim, 90, () => w.dock?.phase === 'in');
  const bay = cap.plan.bays[w.dock.bay], along = bay.open[2] === 0 ? 2 : 0; // along the hull, beside the slot
  const beside = new Vector3(...bay.center);
  beside.setComponent(along, beside.getComponent(along) + bay.half[along] + 30);
  beside.addScaledVector(new Vector3(...bay.open), Math.abs(new Vector3(...bay.open).dot(new Vector3(...bay.half))) - 2);
  w.flight.position.copy(beside.applyQuaternion(cap.flight.quaternion).add(cap.flight.position));
  calm(sim, DT);
  assert.equal(w.dock.phase, 'approach');
  assert.equal(rowOf(sim, w.callsign).act, 'stay');
  calm(sim, 90, () => aboard(sim) === 1);
  assert.equal(aboard(sim), 1, 'and docks');
});

test('told to stay out, only a hit sends it home: not a star\'s heat or a scrape', () => {
  const sim = squadron(), w = sim.wing.find((x) => !x.mate); // no pilot to lose its nerve
  sim.callHome(w.id);
  sim.stayOut(w.id);
  w.dmg.shield = 0;
  const rock = sim.asteroids.find((a) => a.alive);
  rock.pos.copy(w.flight.position).add(new Vector3(rock.radius, 0, 0));
  sim.obstacleGrid.clear();
  sim.obstacleGrid.insert(rock, rock.pos, rock.radius);
  w.flight.velocity.set(80, 0, 0);
  const hull = w.dmg.hull;
  calm(sim, DT);
  assert.ok(w.alive && w.dmg.hull < hull, 'it scraped');
  assert.equal(w.stayOut, true);
  rock.pos.multiplyScalar(50);
  sim.obstacleGrid.clear();
  w.flight.velocity.set(0, 0, 0); // its knock over
  w.dmg.hull = 0.2 * w.dmg.hullMax;
  struck(sim, w);
  calm(sim, 0.2);
  assert.equal(w.stayOut, false);
});

test('a ship turned against you, aboard already, or gone cannot be called', () => {
  const sim = squadron(), [a, b] = [mate(sim, 0), mate(sim, 1)];
  a.taken = { from: a.side, turned: true, rider: { alive: true } };
  assert.equal(rowOf(sim, a.callsign).state, 'turned');
  assert.equal(sim.callHome(a.id), false);
  a.taken = null;
  sim.callHome(b.id);
  calm(sim, 90, () => aboard(sim) === 1);
  assert.equal(sim.callHome(b.id), false, 'aboard');
  b.alive = false;
  assert.equal(sim.callHome(999), false);
});

test('a mate thrown out of your falling capital does not say it has been repaired', () => {
  const sim = battle(), cap = sim.home.cap, b = mate(sim);
  sim.callHome(b.id);
  calm(sim, 90, () => aboard(sim) === 1);
  sim.home.stowed[0].repair = 1000;
  sim.loseBattle();
  const events = calm(sim, 120, () => Boolean(cap.core));
  calm(sim, DT, () => false, events);
  assert.equal(aboard(sim), 0);
  assert.deepEqual(typed(events, 'callout').filter((e) => e.what === 'relaunch'), []);
});

test('a mate called home who has only ever fought flies on when told to stay out', () => {
  const sim = squadron();
  const w = sim.wing.find((x) => x.mate);
  Object.assign(w.mind, { spot: null, think: 5 }); // it has never kept station, and will not think again for a while
  assert.ok(sim.callHome(w.id));
  sim.step(DT, controls(sim));
  assert.ok(sim.stayOut(w.id));
  assert.doesNotThrow(() => calm(sim, 1));
  assert.ok(w.alive);
});

test("in a fleet battle your Bastion's doors stay as they were: nothing holds them open for want of an enemy", () => {
  const sim = battle('hegemony');
  const cap = sim.home.cap;
  for (const e of sim.enemies) if (!e.mount) e.flight.position.addScalar(9000);
  for (const d of cap.doors) Object.assign(d, { hold: 0, swing: 0 });
  sim.step(DT, controls(sim));
  assert.ok(cap.doors.length > 0 && cap.doors.every((d) => d.hold === 0));
});
