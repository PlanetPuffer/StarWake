// Your side's capital in a squadron sector (see docs/superpowers/specs/2026-11-26-capital-ships-design.md §3 and
// "Built: PR 4"), in the sim: there as the sector opens, untouchable; your wing launches from its bays, a hurt ally
// flies back in to be repaired and comes out again; its turrets cover the space near its hull, never hurting the
// sector's boss or its adds, and pay you nothing; you can land on it, and enemies do not camp the bay you are in.
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { Vector3 } from 'three';
import { createRun, sectorOptions } from '../src/sim/run.js';
import { MAX_WING, createFlying, eliteCount } from '../src/sim/wing.js';
import { createSim } from '../src/sim/world.js';
import { hullGap, hullPoint } from '../src/sim/boss.js';
import { shipStats, startingProgress } from '../src/sim/progress.js';
import { STANDING_RANKS } from '../src/sim/sides.js';
import { REPAIR_TIME, RETREAT_AT } from '../src/sim/capitalraid.js';
import { COVER_REACH, SQUAD, STATION_RANGE, clearOfEnemies } from '../src/sim/yourcapital.js';
import { DOOR_HOLD, DOOR_OPENING } from '../src/sim/capitaldoors.js';
import { pilotFlying } from '../src/sim/pilots.js';
import { DT, controls, run } from './simkit.js';
import { approach, flyIn } from './landingkit.js';

const typed = (events, type) => events.filter((e) => e.type === type);
const DEFENCE = Object.freeze({ kind: 'squadron', role: 'defence', wing: 3 });
const HELD = Object.freeze({ compact: Object.freeze({ kind: 'yours', sides: ['hegemony'] }), hegemony: Object.freeze({ kind: 'yours', sides: ['compact'] }) });
const DESIGN = Object.freeze({ compact: 'meridian', hegemony: 'bastion' });

/** A pilot of `side` at rank `rank` (its standing at that rank's threshold). */
const pilotOf = (side, seed, rank = 0) => shipStats({ ...startingProgress(seed), side, standing: { [side]: { points: rank ? STANDING_RANKS[rank - 1] : 0 } } });

/** Sector `number` of a run for `side`, a squadron's defence with your capital (`capital`: false, without), invincible. */
function sector(side = 'compact', { number = 3, seed = 7, wing = 3, capital = true, rank = 0 } = {}) {
  const mix = { ...DEFENCE, wing, ...(capital ? { capital: DESIGN[side] } : {}) };
  const run0 = { ...createRun(seed, [], 'wayfarer', side), sector: number, planet: false, twist: null, territory: HELD[side], mix };
  const sim = createSim({ ...sectorOptions(run0), ship: pilotOf(side, seed, rank) });
  sim.invincible = true;
  return sim;
}

/** The world point off bay `i`'s mouth of `cap`, `out` beyond it. */
const mouthOf = (cap, i, out = 0) => {
  const b = cap.plan.bays[i], n = new Vector3(...b.open);
  const local = new Vector3(...b.center).addScaledVector(n, Math.abs(n.x) * b.half[0] + Math.abs(n.y) * b.half[1] + Math.abs(n.z) * b.half[2] + out);
  return hullPoint(cap, local, new Vector3());
};

test("your capital is there as the sector opens, already arrived, flown for your side, with nothing to break; a squadron without it has none", () => {
  for (const side of ['compact', 'hegemony']) {
    const sim = sector(side);
    assert.equal(sim.capitals.length, 1);
    const [cap] = sim.capitals;
    assert.equal(cap.design, DESIGN[side]);
    assert.equal(cap.side, side);
    assert.equal(cap.arrival, 0, 'it holds the line: it is there when you arrive');
    assert.equal(cap.parts, undefined, 'no parts to break');
    assert.equal(cap.hullBar, null, 'nothing hurts it');
    assert.equal(sim.home.cap, cap);
    assert.equal(typed(sim.drainEvents(), 'capitalIn').length, 0, 'no jump in');
    assert.ok(cap.flight.position.distanceTo(sim.player.flight.position) < 800, 'in view ahead');
  }
  const plain = sector('compact', { capital: false });
  assert.equal(plain.capitals.length, 0);
  assert.equal(plain.home, null);
});

test('your wing launches from its bays instead of warping in, each the capital\'s; a Bastion opens their doors', () => {
  for (const side of ['compact', 'hegemony']) {
    for (const wing of [2, 4]) {
      const sim = sector(side, { wing });
      const [cap] = sim.capitals, events = sim.drainEvents();
      const n = sim.wing.length;
      assert.ok(n === wing || n === eliteCount(wing), `${n} wingmen`);
      assert.equal(typed(events, 'warpIn').length, 0, 'none warps in');
      for (const w of sim.wing) {
        assert.equal(w.carrier, cap.id);
        assert.equal(w.arrival, 0);
        const near = cap.plan.bays.map((_, i) => mouthOf(cap, i).distanceTo(w.flight.position));
        const i = near.indexOf(Math.min(...near));
        assert.ok(near[i] < 30, `out of a bay's mouth (${near[i].toFixed(1)} off)`);
        const out = mouthOf(cap, i, 10).sub(mouthOf(cap, i)).normalize();
        assert.ok(w.flight.velocity.clone().sub(cap.flight.velocity).dot(out) > 20, 'flung out of it');
        if (cap.doors.length) assert.ok(cap.doors[i].hold > 0 || cap.doors[i].swing > 0, 'its door opening');
      }
    }
  }
});

test('a hurt ally breaks off for a bay, flies in, is repaired aboard, and comes out again whole from that bay', () => {
  for (const side of ['compact', 'hegemony']) {
    const sim = sector(side);
    const [cap] = sim.capitals, w = sim.wing[0], callsign = w.callsign;
    run(sim, 1, () => controls(sim));
    w.dmg.hull = RETREAT_AT * w.dmg.hullMax * 0.9;
    let docked = null, launched = null, fired = 0;
    for (let t = 0; t < 60 && !launched; t += DT) {
      sim.step(DT, controls(sim));
      for (const e of sim.drainEvents()) {
        if (e.type === 'allyDocked' && e.callsign === callsign) docked = sim.time;
        if (e.type === 'allyLaunched' && e.callsign === callsign) launched = sim.time;
        if (e.type === 'shot' && e.id === w.id && docked === null && w.dock) fired++;
      }
      if (docked !== null && launched === null) {
        assert.equal(w.alive, false, 'stowed, off the field');
        assert.equal(sim.home.stowed.length, 1);
      }
    }
    assert.ok(docked !== null, `${side}: it docked`);
    assert.equal(fired, 0, 'it holds its fire making for its bay');
    assert.ok(launched !== null && launched - docked >= REPAIR_TIME - 1e-6, `${side}: out again after its repair`);
    const back = sim.wing.find((x) => x.alive && x.callsign === callsign);
    assert.ok(back, 'the same pilot');
    assert.equal(back.carrier, cap.id);
    assert.equal(back.dmg.hull, back.dmg.hullMax, 'whole');
    assert.equal(sim.home.stowed.length, 0);
  }
});

test("an ally a rider turns to the Bloom is none of your capital's while it is: it drops its way home and never docks", () => {
  const sim = sector('compact');
  const w = sim.wing[0];
  run(sim, 1, () => controls(sim));
  w.dmg.hull = RETREAT_AT * w.dmg.hullMax * 0.9;
  run(sim, 0.5, () => controls(sim));
  assert.ok(w.dock, 'making for its bay');
  w.side = 'bloom'; // as the world's turn does
  let docked = false;
  for (let t = 0; t < 30; t += DT) {
    sim.step(DT, controls(sim));
    if (typed(sim.drainEvents(), 'allyDocked').some((e) => e.id === w.id)) docked = true;
  }
  assert.equal(w.dock, null);
  assert.equal(docked, false);
  assert.equal(sim.home.stowed.length, 0);
});

test('an ally aboard keeps its place in the wing: a beacon fills none of it', () => {
  const sim = sector('compact', { wing: 4 });
  const w = sim.wing[0];
  w.dmg.hull = 0.1 * w.dmg.hullMax;
  for (let t = 0; t < 30 && sim.home.stowed.length === 0; t += DT) {
    sim.step(DT, controls(sim));
    sim.drainEvents();
  }
  assert.equal(sim.home.stowed.length, 1, 'stowed');
  sim.callWing();
  assert.ok(sim.wing.filter((x) => x.alive).length + sim.home.stowed.length <= MAX_WING, 'the wing never past its count');
});

test('its turrets shoot an enemy near its hull, off any bay too, not one far off; their kills pay you nothing', () => {
  for (const side of ['compact', 'hegemony']) {
    const sim = sector(side);
    const [cap] = sim.capitals;
    for (const w of sim.wing) w.alive = false; // the turrets alone
    sim.step(DT, controls(sim));
    sim.drainEvents();
    const near = sim.spawnEnemy('dart', mouthOf(cap, 0, 120));
    const far = sim.spawnEnemy('dart', mouthOf(cap, 0, COVER_REACH + 900));
    const score = sim.score;
    let coverShots = 0;
    for (let t = 0; t < 30 && near.alive; t += DT) {
      near.flight.position.copy(mouthOf(cap, 0, 120));
      near.flight.velocity.copy(cap.flight.velocity); // held off the bay
      far.flight.position.copy(mouthOf(cap, 0, COVER_REACH + 900));
      sim.step(DT, controls(sim));
      for (const e of sim.drainEvents()) if (e.type === 'shot' && e.owner === 'cover') coverShots++;
    }
    assert.ok(coverShots > 0, `${side}: its turrets fired`);
    assert.equal(near.alive, false, `${side}: the near one shot down`);
    assert.equal(far.dmg.hull, far.dmg.hullMax, `${side}: the far one untouched`);
    assert.equal(sim.score, score, `${side}: nothing paid for it`);
  }
});

test("its turrets leave a bounty's ace to you, as the wing does: never shot at, and a stray bolt passes through", () => {
  for (const side of ['compact', 'hegemony']) {
    const sim = sector(side);
    const [cap] = sim.capitals;
    for (const w of sim.wing) w.alive = false; // the turrets alone
    sim.step(DT, controls(sim));
    sim.drainEvents();
    const ace = sim.spawnEnemy('dart', mouthOf(cap, 0, 120));
    ace.ace = 'VEX';
    let coverShots = 0;
    for (let t = 0; t < 15; t += DT) {
      for (const e of sim.enemies) if (e !== ace) e.alive = false; // the ace alone (the waves held off)
      ace.flight.position.copy(mouthOf(cap, 0, 120));
      ace.flight.velocity.copy(cap.flight.velocity);
      sim.step(DT, controls(sim));
      for (const e of sim.drainEvents()) if (e.type === 'shot' && e.owner === 'cover') coverShots++;
    }
    assert.equal(coverShots, 0, `${side}: never shot at`);
    assert.equal(ace.dmg.hull, ace.dmg.hullMax, `${side}: untouched`);
    assert.ok(!sim.foesOf('cover', side).includes(ace), `${side}: its bolts pass through it`);
  }
});

test("a turret's hit leaves a named pilot's grudge as it was, and a guardian's charge: the capital is no ship a pilot can hold one against", () => {
  const sim = sector('compact');
  const [cap] = sim.capitals;
  for (const w of sim.wing) w.alive = false;
  sim.step(DT, controls(sim));
  sim.drainEvents();
  const d = sim.spawnEnemy('dart', mouthOf(cap, 0, 120));
  d.dmg.hull = d.dmg.hullMax = 1e6; // it lives through the hits
  d.pilot = { broke: false, breakT: 0 }; // a named pilot's state, as the world's addRival keeps it
  d.flying = { ...createFlying({ traits: { accuracy: 0.5, aggression: 0.5, nerve: 1, reflexes: 0.5 }, habit: 'grudge' }, pilotFlying, null), hurtBy: sim.player.id };
  const was = { by: sim.player.id, of: d.id, at: 0 };
  sim.hurtSide[d.side] = { ...was };
  let hit = false;
  for (let t = 0; t < 15 && !hit; t += DT) {
    d.flight.position.copy(mouthOf(cap, 0, 120));
    d.flight.velocity.copy(cap.flight.velocity);
    sim.step(DT, controls(sim));
    sim.drainEvents();
    hit = d.dmg.hull < d.dmg.hullMax;
  }
  assert.ok(hit, 'the cover hit it');
  assert.equal(d.flying.hurtBy, sim.player.id);
  assert.deepEqual(sim.hurtSide[d.side], was, "a guardian rival's charge (see ai.js guardOf) as it was");
});

test("a shot an ally of your capital fired spares the boss's adds after the ally has gone (docked or down)", () => {
  const sim = sector('compact', { number: 6 });
  const [cap] = sim.capitals;
  const w = sim.wing[0], id = w.id;
  const add = sim.spawnEnemy('dart', mouthOf(cap, 0, 600), undefined, undefined, { fenced: true });
  w.alive = false;
  sim.step(DT, controls(sim)); // the wing compacted: it is gone from sim.wing
  assert.ok(!sim.wing.some((x) => x.id === id));
  const from = add.flight.position.clone().add(new Vector3(0, 0, -20));
  sim.projectiles.spawn({ pos: from, vel: new Vector3(0, 0, 400).add(add.flight.velocity), damage: 10, owner: 'wing', life: 2, radius: 1, damageKind: 'energy', source: id, side: 'compact' });
  for (let t = 0; t < 0.5; t += DT) {
    sim.step(DT, controls(sim));
    sim.drainEvents();
  }
  assert.equal(add.dmg.hull, add.dmg.hullMax);
});

test("neither its turrets nor its allies ever hurt a fenced ship (the sector's boss, its parts and adds)", () => {
  const sim = sector('compact', { number: 6 });
  const [cap] = sim.capitals;
  const add = sim.spawnEnemy('dart', mouthOf(cap, 0, 100), undefined, undefined, { fenced: true });
  for (let t = 0; t < 20; t += DT) {
    add.flight.position.copy(mouthOf(cap, 0, 100));
    sim.step(DT, controls(sim));
    sim.drainEvents();
  }
  assert.equal(add.alive, true);
  assert.equal(add.dmg.hull, add.dmg.hullMax, 'untouched by the cover and the wing');
  for (const w of sim.wing) assert.notEqual(w.mind.foe, add, 'no ally goes for it');
});

test('you land on it as on any capital of yours (a Bastion opens the bay you line up on)', () => {
  for (const side of ['compact', 'hegemony']) {
    const sim = sector(side);
    const [cap] = sim.capitals;
    sim.invincible = false;
    approach(sim, cap, 60, { bay: 0, out: 60 });
    flyIn(sim, 4);
    assert.equal(sim.player.landing?.phase, 'aboard', side);
  }
});

test("enemies do not camp the bay's mouth while you are aboard: its turrets drive them off", () => {
  for (const side of ['compact', 'hegemony']) {
    const sim = sector(side, { number: 6 });
    const [cap] = sim.capitals;
    approach(sim, cap, 60, { bay: 0, out: 60 });
    flyIn(sim, 4);
    assert.equal(sim.player.landing?.phase, 'aboard', side);
    const campers = [0, 1, 2].map((k) => sim.spawnEnemy('dart', mouthOf(cap, 0, 60 + 30 * k)));
    run(sim, 25, () => controls(sim));
    const mouth = mouthOf(cap, 0);
    const left = campers.filter((e) => e.alive && e.flight.position.distanceTo(mouth) < COVER_REACH);
    assert.equal(left.length, 0, `${side}: ${left.length} still at the mouth`);
  }
});

test("a Colonel's capital launches its allies as regulars: every one an elite, the wing's count kept", () => {
  for (let seed = 1; seed <= 6; seed++) {
    const sim = sector('compact', { seed, wing: 3, rank: 6 });
    assert.equal(sim.wing.length, 3, `seed ${seed}`);
    assert.ok(sim.wing.every((w) => w.kit), 'every one an elite');
  }
  const below = Array.from({ length: 6 }, (_, k) => sector('compact', { seed: k + 1, wing: 3, rank: 5 }));
  assert.ok(below.some((sim) => sim.wing.some((w) => !w.kit)), 'below Colonel, plain wingmen still come');
});

test("a General's capital holds an extra squad aboard, launching an ally in place of each one lost", () => {
  const sim = sector('compact', { wing: 2, rank: 8 });
  assert.equal(sim.home.reserve, SQUAD);
  const lost = sim.wing[0];
  lost.alive = false; // shot down
  const events = run(sim, 3, () => controls(sim));
  assert.equal(typed(events, 'allyLaunched').length >= 1, true, 'a reserve ally launched');
  assert.equal(sim.home.reserve, SQUAD - 1);
  assert.equal(sim.wing.filter((w) => w.alive).length, 2, 'the wing back to its count');
  assert.equal(sector('compact', { wing: 2, rank: 7 }).home.reserve, 0, 'none below General');
});

test('a capital is clear of enemies with none of a hostile side, alive and here, within STATION_RANGE of its hull', () => {
  const sim = sector('hegemony');
  const [cap] = sim.capitals, far = mouthOf(cap, 0, 5000);
  const off = (gap) => { // out from a bay's mouth to `gap` off its hull: its shelf stands out over the mouth
    let out = 0;
    while (hullGap(cap, mouthOf(cap, 0, out)) < gap) out++;
    return mouthOf(cap, 0, out);
  };
  const near = off(STATION_RANGE - 5);
  const ship = (at, more = {}) => ({ alive: true, arrival: 0, side: 'compact', flight: { position: at }, ...more });
  const clear = (e) => clearOfEnemies(cap, { enemies: [e], wing: [], player: sim.player });
  sim.player.flight.position.copy(near);
  assert.equal(clear(ship(far)), true, 'you beside it are no enemy of it');
  assert.equal(clear(ship(near)), false);
  assert.equal(clear(ship(off(STATION_RANGE + 5))), true);
  for (const more of [{ alive: false }, { arrival: 1 }, { mount: {} }, { side: 'hegemony' }]) assert.equal(clear(ship(near, more)), true, JSON.stringify(more));
  assert.equal(clearOfEnemies(cap, { enemies: [], wing: [ship(near)], player: sim.player }), false, 'one of your wing turned against you is one');
});

test('your Bastion holds its doors open while no enemy is near its hull, and shuts them its hold after one comes', () => {
  const sim = sector('hegemony');
  const [cap] = sim.capitals;
  let foe = null;
  const fly = (seconds) => {
    for (let i = 0; i < Math.round(seconds / DT); i++) {
      const above = hullPoint(cap, new Vector3(0, 600, 0), new Vector3()), close = mouthOf(cap, 0, 100);
      for (const e of sim.enemies) { e.stun = 1; e.flight.position.copy(e === foe ? close : above); }
      sim.player.flight.position.copy(above); // far off, cueing no bay
      if (foe) foe.dmg.hull = foe.dmg.hullMax; // the guns do not take it away
      sim.step(DT, controls(sim));
    }
  };
  fly(DOOR_HOLD + 2 * DOOR_OPENING);
  assert.ok(cap.doors.every((d) => d.swing === 1), 'every door open');
  for (let t = 0; t < 30 && !sim.enemies.some((e) => e.alive); t++) fly(1);
  foe = sim.enemies.find((e) => e.alive);
  assert.ok(foe, 'an enemy to bring up');
  fly(DOOR_HOLD - 0.5);
  assert.ok(cap.doors.every((d) => d.swing === 1), 'held its hold');
  fly(0.5 + DOOR_OPENING + 0.5);
  assert.ok(cap.doors.every((d) => d.swing === 0), 'then shut');
  foe = null;
  fly(DOOR_OPENING + 0.1);
  assert.ok(cap.doors.every((d) => d.swing === 1), 'open again once it has gone');
});
