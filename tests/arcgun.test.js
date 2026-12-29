// The arc gun (src/sim/vehicles.js `arcgun`, arcgun.js): its sign, whom it strikes and jumps to, what stops it, and its back (the ground war's design, section 7b).
import test from 'node:test';
import assert from 'node:assert/strict';
import { Quaternion, Vector3 } from 'three';
import { createRng } from '../src/core/rng.js';
import { atCoils } from '../src/sim/arcgun.js';
import { gunPoint } from '../src/sim/pivots.js';
import { VEHICLES } from '../src/sim/vehicles.js';
import { createExchanges } from '../src/sim/warexchange.js';
import { WALL, createWall, placeSheet } from '../src/sim/walls.js';
import { alone } from './groundwarkit.js';
import { DT } from './simkit.js';

const A = VEHICLES.arcgun, of = (events, what) => events.filter((e) => e.type === 'warArc' && e.what === what);
const took = (e) => 1e5 - e.dmg.hull;

test('its horns fill for a second and a half, then it strikes one, and two more near that at half, and no further', () => {
  for (const a of [0, 1]) {
    const { it, foes, before, run } = alone('arcgun', a, { n: 5 });
    if (foes.length < 5) assert.fail(`${foes.length} tanks`);
    [[120, 0], [120, 40], [120, -42], [120, 88], [158, 0]].forEach(([d, v], i) => foes[i].flight.position.copy(before(d, v)));
    const events = run(5), fills = of(events, 'fills'), [stroke] = of(events, 'strikes');
    assert.ok(Math.abs(stroke.at - fills[0].at - 1.5) < 0.05, `army ${a}: ${stroke.at - fills[0].at}`);
    assert.equal(of(events, 'strikes').length, 1, 'and rests');
    assert.equal(stroke.links.length, 3);
    const hits = foes.map(took).sort((p, q) => q - p);
    assert.ok(hits[0] > 10 && Math.abs(hits[1] - hits[0] / 2) < 1 && Math.abs(hits[2] - hits[0] / 2) < 1 && hits[3] === 0 && hits[4] === 0, `${hits}`);
    assert.ok(Math.abs(stroke.links[0].from.distanceTo(it.ship.flight.position)) < 30 && stroke.links[1].from.distanceTo(stroke.links[0].to) < 1e-6);
  }
});

test('it reaches 160 and no further, and one who gets out of it in time is not struck', () => {
  const far = alone('arcgun', 1, { n: 1 });
  far.foes[0].flight.position.copy(far.before(200));
  assert.equal(of(far.run(4), 'fills').length, 0);
  const { foes, before, run } = alone('arcgun', 1, { n: 1 });
  foes[0].flight.position.copy(before(120));
  const events = run(3, (t) => { if (t > 1.2) foes[0].flight.position.copy(before(260)); });
  assert.equal(of(events, 'fills').length, 1);
  assert.equal(of(events, 'strikes').length, 0);
  assert.equal(of(events, 'dies').length, 1);
  assert.equal(took(foes[0]), 0);
});

test('a wall of light stops it and takes it as strain, and what stands behind is not struck, nor jumped to', () => {
  const { sim, it, foes, before, run } = alone('arcgun', 1, { n: 2 });
  foes[0].flight.position.copy(before(130));
  foes[1].flight.position.copy(before(130, 36));
  const p = foes[0].flight.position, q = it.ship.flight.position, wall = createWall(-5, true, 1.25);
  placeSheet(wall.sheet, p.x, p.y - 6, p.z, Math.atan2(p.x - q.x, p.z - q.z)); // (turned to the gun, whose own hull may stand askew)
  wall.up = true;
  sim.walls.push(wall);
  const events = run(3), [stroke] = of(events, 'strikes');
  assert.equal(stroke.stopped, true);
  assert.equal(stroke.links.length, 1);
  assert.ok(Math.abs(stroke.links[0].to.distanceTo(p) - 1.25 * WALL.ahead) < 8, 'it ends on the sheet');
  assert.deepEqual(foes.map(took), [0, 0]);
  assert.ok(Math.abs(wall.strain - A.damage * sim.difficulty.damage) < 1e-6, `${wall.strain}`);
});

test('over the strip it goes for you first within 160, and on to a squadmate near you; from over that you are safe', () => {
  const { sim, it, foes, before, run, stay } = alone('arcgun', 1, { n: 1 });
  sim.invincible = false;
  const p = sim.player.dmg;
  p.shield = p.shieldMax = 0;
  p.hull = p.hullMax = 1e5;
  foes[0].flight.position.copy(before(120));
  stay(before(70, 0, 180));
  assert.ok(it.ship.flight.position.distanceTo(before(70, 0, 180)) > 160);
  const over = of(run(4), 'strikes');
  assert.ok(over.length > 0 && over.every((e) => e.links.every((l) => l.id === foes[0].id)), 'its own on the ground, and not you');
  foes[0].flight.position.copy(before(900));
  run(3);
  it.wait = 0;
  stay(before(110, 0, 70));
  sim.callWing({ elite: false });
  const [mate] = sim.wing;
  mate.arrival = 0;
  assert.ok(mate, 'somebody flies with you');
  const events = run(3, () => { mate.flight.position.copy(before(110, 30, 70)); mate.flight.velocity.set(0, 0, 0); });
  const [stroke] = of(events, 'strikes');
  assert.equal(stroke.links[0].id, sim.player.id);
  assert.ok(1e5 - p.hull > 20, `${1e5 - p.hull}`);
  assert.ok(stroke.links.some((l) => l.id === mate.id), 'and on to them');
});

test('what strikes its back does twice as much, wherever its horns are turned', () => {
  for (const turned of [0, 1.2, -2]) {
    const { sim, it, run } = alone('arcgun', 1), { ship } = it, dealt = {};
    run(0.1);
    it.ship.stun = 1e9; // (its mount stays where it is)
    ship.pivots[0].yaw = turned;
    const back = new Vector3(0, 0, -1).applyAxisAngle(new Vector3(0, 1, 0), it.yaw + turned);
    for (const [name, dir] of [['behind', back], ['before', back.clone().negate()], ['above and behind', back.clone().multiplyScalar(0.8).setY(-0.6)], ['above', new Vector3(0, -1, 0)]]) {
      const was = ship.dmg.hull;
      sim.projectiles.spawn({ pos: ship.flight.position.clone().addScaledVector(dir, -40), vel: dir.clone().multiplyScalar(400), damage: 20, owner: 'player', life: 0.4, radius: 0.5, source: -1 });
      run(0.3);
      dealt[name] = was - ship.dmg.hull;
    }
    assert.ok(dealt.before > 0 && Math.abs(dealt.behind - 2 * dealt.before) < 0.1 && Math.abs(dealt['above and behind'] - dealt.behind) < 0.1 && Math.abs(dealt.above - dealt.before) < 0.1, `${turned}: ${JSON.stringify(dealt)}`);
  }
});

test('on a slope it stands with, its horns still turn on whoever is uphill, downhill or across, the stroke leaves between them, and its back is its back', () => {
    for (const a of [0, 1]) for (const [d, aside] of [[110, 0], [90, 60], [70, -60]]) {
    const { it, foes, before, run } = alone('arcgun', a, { n: 1 }), { ship } = it;
    foes[0].flight.position.copy(before(d, aside));
    // 24 degrees, steeper than any vehicle stands in a battle (warform: 15).
    const events = [], lean = new Quaternion().setFromAxisAngle(new Vector3(1, 0, 0.6).normalize(), 0.42);
    let from = null;
    for (let i = 0; i < 300; i++) {
      ship.flight.quaternion.copy(lean).multiply(new Quaternion().setFromAxisAngle(new Vector3(0, 1, 0), it.yaw));
      const now = run(DT);
      if (!from && of(now, 'strikes').length) from = gunPoint(ship, 0, new Vector3());
      events.push(...now);
    }
    const [stroke] = of(events, 'strikes');
    assert.ok(stroke, `army ${a}, ${d} on and ${aside} aside: it strikes`);
    assert.equal(stroke.links[0].id, foes[0].id);
    assert.ok(stroke.links[0].from.distanceTo(from) < 0.5, `from between its horns: ${stroke.links[0].from.distanceTo(from)}`);
    // from behind along the way the mount faces, whatever the lean
    ship.flight.quaternion.copy(lean).multiply(new Quaternion().setFromAxisAngle(new Vector3(0, 1, 0), it.yaw));
    const faces = new Vector3(0, 0, -1).applyAxisAngle(new Vector3(0, 1, 0), ship.pivots[0].yaw).applyQuaternion(ship.flight.quaternion);
    assert.ok(atCoils(ship, faces, null) && !atCoils(ship, faces.clone().negate(), null) && atCoils(ship, null, faces.clone().negate()));
  }
});

test('broken as its horns fill, it strikes nobody', () => {
  for (const a of [0, 1]) for (const filled of [0.1, 0.7, 1.4]) {
    const { it, foes, before, run } = alone('arcgun', a, { n: 2 });
    foes.forEach((e, i) => e.flight.position.copy(before(110, 30 * i)));
    for (let t = 0; t < 4 && !(it.lit > 0 && it.lit <= A.lit - filled); t += DT) run(DT);
    assert.ok(it.lit > 0, 'it fills');
    it.ship.dmg.hull = 0;
    it.ship.alive = false;
    const events = run(4);
    assert.equal(events.filter((e) => e.type === 'warArc').length, 0, `army ${a}, ${filled} s in`);
    assert.ok(foes.every((e) => took(e) === 0));
  }
});

test('it waits for no exchange: one that opens holds a tank back, never its horns', () => {
  const vehicle = (kind, e) => ({ kind, wait: 0, gap: 0, ship: { alive: true }, aim: e ? { e } : null }), foe = { alive: true, ai: {} };
  const tank = vehicle('tank', foe), gun = vehicle('arcgun'), squad = { all: [tank, gun], exchange: null, rests: 0, across: 0 }, armies = [{ squads: [squad] }, { squads: [] }];
  let t = 0;
  const exchanges = createExchanges({ armies, rng: createRng(1), now: () => t });
  for (; t < 20 && !squad.exchange; t += DT) exchanges.step(DT);
  assert.ok(squad.exchange && tank.wait > 0);
  assert.equal(gun.wait, 0);
});
