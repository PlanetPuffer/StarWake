import { test } from 'node:test';
import assert from 'node:assert/strict';
import { Vector3 } from 'three';
import {
  createSim, EVENT_TYPES, POINTS, COMBO_WINDOW, COMBO_MAX, DROP_LIFE, MAX_PICKUPS, MAGNET, ARRIVE_TIME, BREATHER, BOSS_DELAY,
} from '../src/sim/world.js';
import { forwardOf } from '../src/sim/flight.js';
import { BOSS_CLEAR_SHARE, bossPay } from '../src/sim/bosspay.js';
import { DT, arena, controls, run } from './simkit.js';

const ofType = (events, type) => events.filter((e) => e.type === type);
const hold = (sim) => () => controls(sim);

/**
 * A `role` spawned `offset` from the player (in the player's frame: -z is ahead) and killed by one huge player
 * bolt this step. Returns the step's events.
 */
function playerKill(sim, role = 'dart', ahead = 80) {
  const f = sim.player.flight;
  const dir = forwardOf(f.quaternion, new Vector3()).multiplyScalar(Math.sign(ahead));
  const e = sim.spawnEnemy(role, f.position.clone().addScaledVector(dir, Math.abs(ahead)));
  e.stun = 100;
  e.flight.velocity.set(0, 0, 0);
  sim.projectiles.spawn({ pos: e.flight.position.clone().addScaledVector(dir, -4), vel: dir.clone().multiplyScalar(300), damage: 1e6, owner: 'player', life: 1, radius: 0.6 });
  const ev = run(sim, DT, hold(sim));
  assert.equal(e.alive, false, `the ${role} survived`);
  return ev;
}

/** Put a pickup of `kind` at `pos`, at rest with a full life, in a free slot of the pool. */
function inject(sim, kind, pos) {
  const p = sim.pickups.find((x) => !x.alive);
  Object.assign(p, { kind, alive: true, life: DROP_LIFE });
  p.pos.copy(pos);
  p.vel.set(0, 0, 0);
  return p;
}

test('the scoring events are known', () => {
  for (const type of ['kill', 'sectorClear', 'drop', 'pickup']) assert.ok(EVENT_TYPES.includes(type), type);
  assert.deepEqual(POINTS, { vehicle: 300, dart: 100, strafer: 150, grazer: 150, rammer: 120, sniper: 175, minelayer: 150, courier: 400, frigate: 200, shielder: 200, gunboat: 300, warden: 300, airfield: 300, pulsedrone: 180, scavenger: 220, buzzsaw: 160, aegis: 350, aegisring: 100, tether: 375, tetherarm: 75, carrier: 2000, turret: 100, deckgun: 100, hangar: 250, dreadnought: 2500, arsenal: 2500, frame: 250, hatch: 150, rockets: 150, vent: 250, broadside: 150, slab: 250, rack: 250, leech: 90, jelly: 160, spore: 20, mimic: 200, devilfish: 3000, rayhorn: 200, raywing: 200, raytail: 200, generator: 300, flak: 250, hive: 350, spitter: 250, eggsac: 350, battery: 275, beamtower: 300, mortar: 250, pointdef: 200, radar: 300, popup: 275, flakbattery: 350, rocketcarrier: 325, fieldgun: 275, repairrig: 300, smokegun: 275, truck: 300, railcar: 300, crawler: 300, relay: 300, tender: 250, needlefin: 30, veilwing: 260, barbshell: 220, skimmer: 60, rider: 140, wingman: 150, stormfort: 3000, stormcoil: 200, speargun: 150, stormrod: 0, organ: 3500, organgun: 100, organsat: 0, organbay: 0, fork: 0, anvil: 0, ghost: 2500, nose: 200, drive: 200, veilmast: 150, tailgun: 150, ovarch: 3500, plate: 150, gland: 250, ironmaw: 4500, capacitor: 200, pulser: 100, launcher: 150, maelstrom: 3200, clamp: 250, reflector: 200, prism: 4000, lancer: 300, guard: 300, splinter: 300, reaver: 400, scrap: 50, pdturret: 60, terracegun: 150, bay: 300, engine: 300, emitter: 250, firenode: 400, coolant: 200, lampgun: 150, breech: 500, recoilram: 250, linewinch: 150, sterngate: 150, hornpeak: 50, sterndrive: 50, coupling: 0, forge: 0, root: 0, droneswarm: 0, commanddrone: 800, rival: 165, dropship: 450, burner: 250 });
  assert.equal(COMBO_WINDOW, 3);
  assert.equal(COMBO_MAX, 8);
});

test('chained kills raise the combo to ×8 and score at the raised multiplier', () => {
  const sim = arena();
  assert.deepEqual([sim.score, sim.combo, sim.comboTimer], [0, 1, 0]);
  const points = [];
  for (let i = 0; i < 9; i++) {
    const kill = ofType(playerKill(sim), 'kill');
    assert.equal(kill.length, 1);
    points.push(kill[0].points);
    assert.equal(kill[0].role, 'dart');
    run(sim, 1 - DT, hold(sim));
  }
  assert.deepEqual(points, [100, 200, 300, 400, 500, 600, 700, 800, 800]);
  assert.equal(sim.score, points.reduce((a, b) => a + b, 0));
  assert.equal(sim.combo, 8);
  assert.equal(sim.kills, 9);
});

test('three seconds without a kill reset the combo', () => {
  const sim = arena();
  playerKill(sim);
  playerKill(sim);
  assert.equal(sim.combo, 2);
  run(sim, COMBO_WINDOW + 0.1, hold(sim));
  assert.equal(sim.combo, 1);
  assert.equal(sim.comboTimer, 0);
  const [kill] = ofType(playerKill(sim, 'strafer'), 'kill');
  assert.deepEqual([kill.points, kill.combo], [150, 1]);
});

test("only the player's kills score", () => {
  const sim = arena();
  sim.spawnEnemy('dart', new Vector3(0, 0, -300));
  sim.killAllEnemies();
  const f = sim.player.flight;
  sim.spawnEnemy('rammer', f.position.clone().add(forwardOf(f.quaternion, new Vector3()).multiplyScalar(4)));
  const ev = run(sim, 0.2, hold(sim));
  assert.ok(ofType(ev, 'explode').length >= 1, 'the rammer blew up');
  assert.equal(ofType(ev, 'kill').length, 0);
  assert.equal(sim.score, 0);
});

/** Skip every wave of a sector sim, then its boss; returns the events from the boss going down through the next step. */
function clearSector(sim) {
  for (let w = 0; w < sim.waveTotal; w++) {
    run(sim, (w === 0 ? ARRIVE_TIME : BREATHER) + 0.1, hold(sim));
    sim.skipWave();
    run(sim, DT, hold(sim));
  }
  run(sim, BOSS_DELAY + 0.1, hold(sim));
  assert.ok(sim.boss, 'the boss arrived');
  sim.skipWave();
  return run(sim, DT, hold(sim));
}

test('clearing a sector pays 500 × sector, plus 300 × sector when the hull took no damage, plus the clear share of the boss pay', () => {
  const boss = Math.round(10 * bossPay('dreadnought', 3) * BOSS_CLEAR_SHARE);
  const flawless = createSim({ seed: 3, environment: 'belt', sector: { number: 3, boss: 'dreadnought' } });
  flawless.invincible = true;
  const ev = clearSector(flawless);
  const types = ev.map((e) => e.type);
  assert.ok(types.indexOf('sectorClear') >= 0 && types.indexOf('sectorClear') < types.indexOf('gateOpen'), 'the bonus comes before the gate');
  assert.deepEqual(ofType(ev, 'sectorClear').map(({ bonus, flawless: f, boss }) => [bonus, f, boss]), [[2400, true, boss]]);
  assert.equal(flawless.score, 2400 + boss, 'a debug kill of the boss scores no kill points');
  assert.equal(flawless.cleared, true);

  const hurt = createSim({ seed: 3, environment: 'belt', sector: { number: 3, boss: 'dreadnought' } });
  hurt.player.dmg.shield = 0;
  const p = hurt.player.flight.position;
  hurt.projectiles.spawn({ pos: p.clone().add(new Vector3(0, 0, -3)), vel: new Vector3(0, 0, 300), damage: 5, owner: 'enemy', life: 1, radius: 0.6 });
  run(hurt, DT * 2, hold(hurt));
  assert.equal(hurt.flawless, false);
  hurt.invincible = true;
  assert.deepEqual(ofType(clearSector(hurt), 'sectorClear').map((e) => [e.bonus, e.boss]), [[1500, boss]]);
  assert.equal(createSim({ seed: 3 }).cleared, false);
});

test('shield damage keeps a sector flawless; hull damage does not', () => {
  const sim = arena();
  sim.invincible = false;
  const shot = () => {
    const p = sim.player.flight.position;
    sim.projectiles.spawn({ pos: p.clone().add(new Vector3(0, 0, -3)), vel: new Vector3(0, 0, 300), damage: 5, owner: 'enemy', life: 1, radius: 0.6 });
    return run(sim, DT * 2, hold(sim));
  };
  assert.ok(ofType(shot(), 'playerHit').length === 1);
  assert.equal(sim.flawless, true, 'the shield took it');
  sim.player.dmg.shield = 0;
  shot();
  assert.equal(sim.flawless, false);
});

test('a new sector starts the combo at ×1 on top of the carried score', () => {
  const sim = createSim({ seed: 3, environment: 'belt', sector: { number: 2, boss: 'carrier', score: 5000 } });
  sim.invincible = true;
  assert.deepEqual([sim.score, sim.combo], [5000, 1]);
  const [kill] = ofType(playerKill(sim), 'kill');
  assert.equal(kill.combo, 1);
  assert.equal(sim.score, 5100);
});

test('kills drop hull patches and credit chips at about 10% and 12%', () => {
  const sim = arena();
  const drops = { hull: 0, credits: 0 };
  for (let i = 0; i < 1000; i++) {
    for (const d of ofType(playerKill(sim, 'dart', -80), 'drop')) drops[d.kind]++;
    for (const p of sim.pickups) p.alive = false;
  }
  assert.ok(drops.hull >= 70 && drops.hull <= 130, `hull patches ${drops.hull}`);
  assert.ok(drops.credits >= 90 && drops.credits <= 150, `credit chips ${drops.credits}`);
});

test('a drop drifts to a nearby ship and is collected', () => {
  const sim = arena();
  const f = sim.player.flight;
  sim.player.dmg.hull = 50;
  const side = new Vector3(1, 0, 0).applyQuaternion(f.quaternion);
  inject(sim, 'hull', f.position.clone().addScaledVector(side, MAGNET - 20));
  let ev = run(sim, 2, hold(sim));
  assert.deepEqual(ofType(ev, 'pickup').map((e) => e.kind), ['hull']);
  assert.equal(sim.player.dmg.hull, 65, '15% of a 100 hull');
  sim.player.dmg.hull = 95;
  inject(sim, 'hull', f.position.clone().addScaledVector(side, 10));
  run(sim, 1, hold(sim));
  assert.equal(sim.player.dmg.hull, 100, 'a patch never overfills the hull');
  inject(sim, 'credits', f.position.clone().addScaledVector(side, -10));
  ev = run(sim, 1, hold(sim));
  assert.deepEqual(ofType(ev, 'pickup').map((e) => e.kind), ['credits']);
  assert.equal(sim.chips, 25);
  const far = inject(sim, 'credits', f.position.clone().addScaledVector(side, 200));
  const at = far.pos.clone();
  run(sim, 2, hold(sim));
  assert.ok(far.alive && far.pos.distanceTo(at) < 1, 'a far drop only drifts');
  assert.ok(sim.pickups.every((p) => !p.alive || p === far), 'collected pickups leave the pool');
});

test('drops fade after 20 s, and at most 12 float at once', () => {
  const sim = arena();
  const behind = (d) => sim.player.flight.position.clone().addScaledVector(forwardOf(sim.player.flight.quaternion, new Vector3()), -d);
  const p = inject(sim, 'hull', behind(200));
  run(sim, DROP_LIFE - 0.1, hold(sim));
  assert.equal(p.alive, true);
  run(sim, 0.2, hold(sim));
  assert.equal(p.alive, false);

  assert.equal(sim.pickups.length, MAX_PICKUPS);
  let announced = 0;
  for (let i = 0; i < 300; i++) {
    announced += ofType(playerKill(sim, 'dart', -80), 'drop').length;
    assert.ok(sim.pickups.filter((x) => x.alive).length <= MAX_PICKUPS);
  }
  assert.equal(sim.pickups.filter((x) => x.alive).length, MAX_PICKUPS, 'the pool filled');
  assert.equal(announced, MAX_PICKUPS, 'no drop is made, or announced, past the cap');
});
