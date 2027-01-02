// A fleet battle's cruisers drawn from the sim (src/render/cruiserfight.js): each where the sim has it, what is broken gone
// from it, its lamps and great gun as they work, its end, and the beaten side's jump.
import { test } from 'node:test';
import assert from 'node:assert/strict';
import * as THREE from 'three';
import { DYING } from '../src/gen/cruiserplan.js';
import { createCruisers } from '../src/render/cruiser.js';
import { createCruiserFight } from '../src/render/cruiserfight.js';
import { createLanes } from '../src/render/lanes.js';
import { LEAVE_TIME } from '../src/render/capital.js';
import { GREAT_GUN } from '../src/sim/cruiser.js';
import { battleSector, launched } from './battlekit.js';
import { DT, controls } from './simkit.js';

const ctx = new Proxy({}, { get: (t, k) => (k in t ? t[k] : () => ctx), set: (t, k, v) => { t[k] = v; return true; } });
globalThis.document ??= { createElement: () => ({ getContext: () => ctx }) };
const EYE = new THREE.Vector3(0, 0, 400);

/** `sim`'s cruisers drawn, their effects counted by name: `frame(seconds)` steps the sim and the picture together. */
function shown(sim) {
  const root = new THREE.Group(), counts = {}, effects = new Proxy({}, { get: (_, name) => () => { counts[name] = (counts[name] ?? 0) + 1; return 0; } });
  const cruisers = createCruisers(root, effects, new THREE.Vector3(0, 0, -5000)), fight = createCruiserFight(sim, root, effects, cruisers, (ship) => ship.flight);
  for (const _ of fight.build());
  sim.drainEvents();
  let time = 0;
  const frame = (dt = DT, make = () => controls(sim)) => {
    fight.beforeStep();
    if (make) sim.step(DT, make());
    for (const e of sim.drainEvents()) fight.handle(e);
    fight.sync(dt, 1, EYE);
    cruisers.update(dt, time += dt, 'high', EYE);
  };
  const of = (design) => cruisers.ships.find((s) => s.design === design);
  return { root, counts, cruisers, fight, frame, of };
}

test('each is drawn where the sim has it, its small guns turned as theirs are', () => {
  const sim = launched(battleSector({ seed: 3 })), { cruisers, frame, of } = shown(sim);
  assert.equal(cruisers.ships.length, 2);
  for (let i = 0; i < 30; i++) frame();
  for (const c of sim.cruisers) {
    const { object, state } = of(c.design);
    assert.ok(object.position.distanceTo(c.flight.position) < 1e-6 && object.quaternion.angleTo(c.flight.quaternion) < 1e-6);
    c.plan.mounts.filter((m) => m.kind === 'twin').forEach((m, i) => assert.equal(state.guns[i].yaw, c.parts.find((p) => p.of === m.name).pivots[0].yaw));
  }
});

test('a lamp swings to its missile, its thin beam on it, and the beam is bright as it burns', () => {
  const sim = launched(battleSector({ seed: 3 })), { fight, frame, of, counts } = shown(sim), c = sim.cruisers.find((k) => k.design === 'vigil');
  sim.ordnance.forEachActive((o) => sim.ordnance.kill(o));
  sim.ordnance.spawn({ kind: 'missile', pos: c.flight.position.clone().add(new THREE.Vector3(60, 200, 0)), vel: new THREE.Vector3(0, 0, -1), damage: 1, owner: 'enemy', side: 'hegemony', life: 60, radius: 1, speed: 1, turn: 0, target: null });
  let lit = false;
  for (let i = 0; i < 60 && !counts.sparks; i++) {
    frame();
    if (c.lamps.some((l) => l.shot)) { assert.ok(fight.lit > 0); lit = true; }
  }
  assert.ok(lit && counts.sparks === 1);
  assert.ok(of('vigil').state.lamps.some((l) => l.pitch > 0.5), 'one looks up');
  frame();
  assert.ok(fight.lit > 0, 'the bright beam lingers');
  sim.ordnance.forEachActive((o) => sim.ordnance.kill(o));
  for (let i = 0; i < 20; i++) { sim.ordnance.forEachActive((o) => sim.ordnance.kill(o)); frame(); }
  assert.equal(fight.lit, 0);
});

test('the Bombard\'s breech brightens as it charges, its one lane lit, and its barrel runs back at the shot', () => {
  const sim = launched(battleSector({ seed: 3 })), { root, frame, of } = shown(sim), c = sim.cruisers.find((k) => k.design === 'bombard'), { state } = of('bombard');
  const lanes = createLanes(sim, root);
  c.wait = GREAT_GUN.charge;
  frame();
  for (const cap of sim.capitals) cap.volley = null;
  lanes.sync(1, 1);
  assert.equal(lanes.shown, 1);
  const early = state.charge;
  for (let i = 0; i < 180; i++) frame();
  assert.ok(early < 0.02 && Math.abs(state.charge - 0.5) < 0.02, `${early} then ${state.charge}`);
  while (c.volley?.shells[0].state === 'laid') frame();
  assert.ok(state.recoil > 0.95);
  for (let i = 0; i < 120; i++) frame();
  assert.equal(state.recoil, 0);
  assert.equal(state.charge, 0);
});

test('what is broken is gone from it, and the last of them breaks it up where it lies', () => {
  const sim = launched(battleSector({ seed: 3, side: 'hegemony', rival: 'compact' })), { frame, of } = shown(sim), c = sim.cruisers.find((k) => k.design === 'vigil'), ship = of('vigil');
  const hurts = () => ship.u.uWound.value.filter((w) => w.w > 0).length;
  const down = (p) => { // by one of your shots
    p.dmg.staying = null; // broken by hand (parthold.js)
    sim.projectiles.spawn({ pos: p.flight.position.clone().addScaledVector(p.mount.up, p.radius + 6), vel: p.mount.up.clone().multiplyScalar(-400), damage: 1e6, owner: 'player', life: 1, radius: 0.6 });
    frame();
    frame();
  };
  down(c.vital[0]);
  assert.equal(hurts(), 1);
  assert.ok(!ship.apart);
  for (const p of c.vital.slice(1)) down(p);
  assert.ok(!c.alive);
  for (let i = 0; i < (DYING + 0.1) / DT; i++) frame();
  assert.ok(ship.apart);
});

test('the beaten side\'s is drawn out along its way and gone', () => {
  const sim = launched(battleSector({ seed: 3 })), { cruisers, frame, of } = shown(sim), ship = of('vigil'), at = ship.object.position.clone();
  sim.loseBattle();
  for (let i = 0; i < 60 * 60 && sim.cruisers.length === 2; i++) frame();
  assert.equal(sim.cruisers.length, 1);
  assert.equal(cruisers.ships.length, 2);
  for (let i = 0; i < (0.8 * LEAVE_TIME) / DT; i++) frame();
  assert.ok(ship.object.position.distanceTo(at) > 200);
  for (let i = 0; i < LEAVE_TIME / DT; i++) frame();
  assert.deepEqual(cruisers.ships.map((s) => s.design), ['bombard']);
});

test('put away, nothing of it is left', () => {
  const sim = launched(battleSector({ seed: 3 })), { root, cruisers, fight, frame } = shown(sim);
  frame();
  fight.dispose();
  cruisers.dispose();
  assert.equal(root.children.length, 0);
});
