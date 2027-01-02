// The Hegemony's destroyer as a run draws it (src/render/actors.js, src/render/destroyerview.js): there as it comes, what is shot off it drifting, its breaking up.
import { test } from 'node:test';
import assert from 'node:assert/strict';
import * as THREE from 'three';
import { DT, arena, controls, openSpace } from './simkit.js';
import { RAILGUN } from '../src/sim/hegemonyattacks.js';
import { HULK_LIFE } from '../src/sim/wreck.js';

// Enough of a 2D canvas for the textures, as actors.test.js has; there is no WebGL in node.
const ctx = new Proxy({}, { get: (t, k) => (k in t ? t[k] : () => ctx), set: (t, k, v) => { t[k] = v; return true; } });
const canvas = () => ({ getContext: (kind) => (kind === '2d' ? ctx : null), addEventListener() {}, removeEventListener() {}, style: {}, width: 300, height: 150 });
globalThis.document ??= { createElement: canvas, createElementNS: canvas };
const { buildActors } = await import('../src/render/actors.js');
const { createDestroyers } = await import('../src/render/destroyerview.js');
const { EMBERS } = await import('../src/render/burningline.js');
const { inOneGo } = await import('../src/core/steps.js');

const EYE = new THREE.Vector3();
/** One drawn, `far` from you. */
function drawn(side = 'hegemony', far = 450) {
  const sim = openSpace(arena()), root = new THREE.Group(), all = createDestroyers(root, new THREE.Vector3(0, 0, -1)), actors = inOneGo(buildActors(sim, root, null, null, all));
  const ship = sim.spawnEnemy(`destroyer${side}`, new THREE.Vector3(0, 0, -far).add(sim.player.flight.position), new THREE.Quaternion(0, 1, 0, 0), { side });
  const frame = () => { sim.step(DT, controls(sim)); sim.player.dmg.hull = sim.player.dmg.hullMax; const events = actors.sync(DT, 1, sim.time); all.update(DT, sim.time, 'high', EYE); return events; };
  frame();
  const shoot = (at, out, damage) => {
    const q = ship.flight.quaternion, way = new THREE.Vector3(...out).applyQuaternion(q), to = new THREE.Vector3(...at).applyQuaternion(q).add(ship.flight.position);
    ship.dmg.shield = 0;
    sim.projectiles.spawn({ pos: to.addScaledVector(way, 60), vel: way.multiplyScalar(-900), damage, owner: 'player', life: 0.2, radius: 0.6, source: sim.player.id });
    for (let i = 0; i < 12; i++) frame();
  };
  return { sim, root, all, actors, ship, frame, shoot };
}

test('it stands where the sim has it, whole as it comes, and a plate and an engine shot off it drift away from it and are gone in time', () => {
  const { root, all, actors, ship, frame, shoot } = drawn(), mesh = actors.meshOf(ship), [view] = all.ships;
  assert.ok(mesh === view.object && mesh.visible && mesh.position.distanceTo(ship.flight.position) < 1);
  const before = new Set(root.children);
  for (let n = 0; n < 12 && !ship.plates.some((p) => p.off); n++) shoot([20, 2, 15.25], [1, 0, 0], 20);
  const off = ship.plates.filter((p) => p.off).map((p) => p.name);
  assert.ok(off.length === 1 && view.fittings[off[0]].gone, `${off} off`);
  const adrift = root.children.filter((o) => !before.has(o) && o.children[0]?.material?.userData.u);
  assert.equal(adrift.length, 1, 'it is drawn adrift');
  const from = adrift[0].position.clone();
  frame();
  assert.ok(adrift[0].position.distanceTo(from) > 0.01, 'on its way');
  for (let t = 0; t < 17; t += DT) frame();
  assert.equal(all.ships.length, 1);
  assert.equal(adrift[0].parent, null, 'gone');
});

test('dying it holds together, then goes as two pieces, and nothing of it is left after', () => {
  const { sim, root, all, actors, ship, frame } = drawn(), mesh = actors.meshOf(ship), has = (o) => { for (; o; o = o.parent) if (o === root) return true; return false; };
  ship.dmg.shield = 0;
  ship.dmg.hull = 0.01;
  for (const p of ship.plates) p.off = true;
  sim.projectiles.spawn({ pos: new THREE.Vector3(0, 70, -33).applyQuaternion(ship.flight.quaternion).add(ship.flight.position), vel: new THREE.Vector3(0, -900, 0), damage: 400, owner: 'player', life: 0.2, radius: 0.6, source: sim.player.id });
  for (let i = 0; i < 20; i++) frame();
  assert.ok(!ship.alive && has(mesh), 'still whole');
  const at = mesh.position.clone();
  assert.ok(at.distanceTo(ship.flight.position) < 8, `${at.distanceTo(ship.flight.position).toFixed(1)} off where it died`);
  const was = new Set(root.children);
  for (let t = 0; t < 3.2; t += DT) frame();
  assert.ok(root.children.filter((o) => !was.has(o)).length >= 2, 'two pieces');
  for (let t = 0; t < HULK_LIFE.big; t += DT) frame();
  assert.equal(all.ships.length, 0);
  assert.ok(!has(mesh));
});

test('its railgun is seen: the tip opens and the lane grows out of the muzzle, a line of hot metal and embers burns along the line, after its death too, and then nothing is left', () => {
  const { sim, root, all, ship, frame } = drawn(), { lane } = ship.attacks, [view] = all.ships, { gun } = view.fittings;
  const lines = root.getObjectByName('slug lines'), embers = root.getObjectByName('burning lines'), burning = () => (embers.visible ? embers.geometry.instanceCount : 0), count = () => (lines.visible ? lines.geometry.instanceCount : 0), until = (phase) => { for (let t = 0; lane.phase !== phase && t < 15; t += DT) frame(); assert.equal(lane.phase, phase); };
  assert.equal(count(), 0);
  until('follow');
  for (let i = 0; i < 20; i++) frame();
  const muzzle = new THREE.Vector3(...RAILGUN.from).applyQuaternion(view.object.quaternion).add(view.object.position), from = lines.geometry.attributes.aFrom;
  assert.ok(count() > 0 && new THREE.Vector3().fromBufferAttribute(from, 0).distanceTo(muzzle) < 0.1, 'from its muzzle');
  assert.ok(gun.open > 0.05 && gun.open < 0.4 && gun.heat > 0.05, `${gun.open} open`);
  until('wait');
  assert.ok(gun.open > 0.95 && gun.heat > 0.95);
  ship.dmg.shield = 0; ship.dmg.hull = 0.01;
  for (const p of ship.plates) p.off = true;
  sim.projectiles.spawn({ pos: new THREE.Vector3(0, 70, -33).applyQuaternion(ship.flight.quaternion).add(ship.flight.position), vel: new THREE.Vector3(0, -900, 0), damage: 400, owner: 'player', life: 0.2, radius: 0.6, source: sim.player.id });
  for (let t = 0; t < 1.5; t += DT) frame();
  assert.ok(!ship.alive && lane.phase === 'burn' && burning() === EMBERS + 1, `${burning()} embers after it`);
  assert.ok(embers.material.uniforms.uFrom.value[0].distanceTo(lane.from) < 1e-6 && embers.material.uniforms.uTo.value[0].distanceTo(lane.to) < 1e-6, 'along the lane');
  until(null);
  frame();
  assert.equal(count() + burning(), 0);
});
test('one that waits has its ring, drum and lamps wait with it, to be made ready before the first charge', () => {
  const root = new THREE.Group(), view = createDestroyers(root, new THREE.Vector3(0, 0, -1)), held = () => { let n = 0; root.traverse((o) => { if (o.userData.waits && /seismic/.test(o.name)) n++; }); return n; };
  const ship = view.waiting('hegemony');
  assert.equal(held(), 3);
  view.remove(ship);
  assert.equal(held(), 0);
});

test("the Compact's dish stands up, lights and turns to the missile it is about to turn back, wherever that is, and folds again after", () => {
  const { sim, all, ship, frame } = drawn('compact', 3000), { dish } = all.ships[0].fittings;
  assert.deepEqual([dish.open, dish.heat], [0, 0], 'folded and dark till then');
  const away = (o) => { const q = o.pos.clone().sub(ship.flight.position).applyQuaternion(ship.flight.quaternion.clone().invert()); return Math.abs(Math.atan2(Math.sin(Math.atan2(-q.x, -q.z) - dish.yaw), Math.cos(Math.atan2(-q.x, -q.z) - dish.yaw))); };
  for (const [x, z] of [[300, -60], [-60, 320]]) {
    const pos = new THREE.Vector3(x, 30, z).applyQuaternion(ship.flight.quaternion).add(ship.flight.position);
    const o = sim.ordnance.spawn({ kind: 'missile', pos, vel: new THREE.Vector3(0, 0, 0), damage: 5, owner: 'player', life: 9, turnRate: 1, source: sim.player.id });
    ship.attacks.turnback.wait = 0;
    let least = 9, lit = 0, last = dish.yaw, most = 0;
    for (let i = 0; i < 1.1 / DT; i++) { frame(); least = Math.min(least, away(o)); lit = Math.max(lit, dish.heat); most = Math.max(most, Math.abs(Math.sin(dish.yaw - last))); last = dish.yaw; }
    assert.equal(ship.attacks.turnback.phase, 'lights');
    assert.ok(least < 0.05 && lit === 1 && dish.open === 1, `${least} ${lit} ${dish.open}`);
    assert.ok(most < 0.15, 'it swings, it does not jump');
    o.active = false;
    for (let i = 0; i < 4 / DT; i++) frame();
    assert.deepEqual([dish.open, dish.heat], [0, 0], 'folded again');
  }
});

test("while it jams your radar the Compact's dish stands, its face low and steady on you", () => {
  const { sim, all, ship, frame } = drawn('compact', 700), { dish } = all.ships[0].fittings;
  ship.attacks.rest = ship.attacks.turnback.wait = Infinity;
  for (let i = 0; i < 2 / DT; i++) frame();
  assert.equal(sim.snow, ship);
  const { open, heat } = dish;
  assert.ok(open === 1 && heat > 0.1 && heat < 0.6, `${open} ${heat}`);
  for (let i = 0; i < 1 / DT; i++) { frame(); assert.ok(Math.abs(dish.heat - heat) < 0.02); }
});
