// The Bloom's shield walker as it is drawn (src/gen/shipkit/bulwark.js, src/render/bulwarks.js).
import test from 'node:test';
import assert from 'node:assert/strict';
import { BoxGeometry, Group, Matrix4, Mesh, MeshBasicMaterial, Quaternion, Vector3 } from 'three';
import { BULWARK as DRAWN, BULWARK_NOSE, BULWARK_OVER, RACKS } from '../src/gen/shipkit/bulwark.js';
import { createKit } from '../src/gen/shipkit/kit.js';
import { armyShapes, createBloomArmyView } from '../src/render/bloomarmy.js';
import { BULWARK, LEANS } from '../src/sim/bulwark.js';
import { DT, controls } from './simkit.js';
import { baseSim, baseWith } from './basefightkit.js';

const made = Object.fromEntries(Object.entries(DRAWN).map(([name, draw]) => { const k = createKit(); draw(k); const g = k.finish(); g.computeBoundingBox(); return [name, g]; }));
const tris = (g) => (g.index ? g.index.count : g.attributes.position.count) / 3;

test('it is drawn where the sim has it: how high it hangs, where its gate is', () => {
  assert.ok(Math.abs(BULWARK_OVER - BULWARK.over) < 0.01 && Math.abs(BULWARK_NOSE - BULWARK.nose) < 0.01);
  const front = Math.min(made['gate 1'].boundingBox.min.z, made['gate -1'].boundingBox.min.z), wide = made['side 1'].boundingBox.max.x;
  assert.ok(Math.abs(-front - BULWARK.nose) < 0.4, `its gate ${-front} ahead`);
  assert.ok(Math.abs(wide - BULWARK.half) < 2, `${wide} out`);
  assert.ok(made.body.boundingBox.min.y > -BULWARK.over + 1, 'clear of the ground');
});

test('whole under 5,000 triangles, far off under 800, as wide, high and long either way', () => {
  const whole = Object.entries(made).reduce((n, [name, g]) => n + (name === 'far' ? 0 : tris(g) * (name === 'flare' ? RACKS.length : 1)), 0);
  assert.ok(whole < 5000 && tris(made.far) < 800, `${whole}, ${tris(made.far)}`);
  const { min, max } = made.far.boundingBox, of = (name) => made[name].boundingBox;
  for (const [is, was] of [[min.z, Math.min(of('gate 1').min.z, of('gate -1').min.z)], [max.y, Math.max(of('gate 1').max.y, of('gate -1').max.y)], [min.y, of('body').min.y], [max.z, Math.max(of('side 1').max.z, of('side -1').max.z)]]) assert.ok(Math.abs(is - was) < 0.7, `${is}, ${was}`);
});

test('it is seen in its pod as that opens, out of it, among its pack, leaning on a gun that gives under it, with its flares up, and lost', () => {
  const sim = baseSim({ by: 'bloom', size: 'assault', sector: 8, seed: 1, base: baseWith({ o1: 'popup', o2: 'popup', o3: 'popup', o4: 'popup', o5: 'popup', o6: 'popup' }) });
  for (const { ship } of sim.baseFight.guns.guns) { ship.ai.power = 0; ship.dmg.hull = ship.dmg.hullMax = 500; }
  for (const _ of armyShapes()); // eslint-disable-line no-unused-vars
  const meshes = new Map(), meshOf = (ship) => { if (!meshes.has(ship)) meshes.set(ship, new Mesh(new BoxGeometry(6, 14, 6, 3, 9, 3), new MeshBasicMaterial())); return meshes.get(ship); };
  const called = new Set(), effects = new Proxy({}, { get: (_, name) => () => called.add(name) }), root = new Group(), view = createBloomArmyView(sim, root, effects, meshOf), eye = new Vector3();
  const drawn = (name) => { const mesh = root.getObjectByName(`bloom bulwark ${name}`), m = new Matrix4(), s = new Vector3(); let n = 0; for (let i = 0; i < mesh.count; i++) { mesh.getMatrixAt(i, m); assert.ok(m.elements.every(Number.isFinite)); if (s.setFromMatrixScale(m).x > 1e-6) n++; } return n; };
  const look = () => { for (const [ship, mesh] of meshes) { mesh.position.copy(ship.flight.position); mesh.quaternion.copy(ship.flight.quaternion); } view.sync(1 / 60, sim.time, eye); };
  const shields = () => sim.baseFight.packs.flatMap((p) => p.bells).filter((b) => b.bulwark);
  const until = (done, most = 150) => { for (let i = 0; i < most / DT; i++) { for (const e of sim.enemies) if (!e.ofLanding && !e.grounded && !e.friendly) e.alive = false; sim.step(DT, controls(sim)); sim.drainEvents(); if (done()) return; } assert.fail('never'); };
  look();
  assert.equal(drawn('body'), 0);
  until(() => sim.baseFight.packs.some((p) => p.bears && p.bells.length === 0));
  eye.copy(sim.baseFight.landings.find((k) => k.pack?.bears).at);
  look();
  assert.equal(drawn('body'), 1, 'in its pod');
  until(() => shields().some((b) => b.gun && b.lean === 1));
  const b = shields().find((s) => s.lean === 1), stood = meshOf(b.gun);
  eye.copy(b.ship.flight.position).add(new Vector3(0, 60, 0));
  for (let i = 0; i < 60; i++) look();
  assert.equal(drawn('body') >= 1 && drawn('flare'), 6 * drawn('body'));
  assert.ok(stood.quaternion.angleTo(b.gun.flight.quaternion) > 0.08, 'the gun is pushed over');
  assert.ok(new Vector3(0, 1, 0).applyQuaternion(b.gun.flight.quaternion.clone().invert()).applyQuaternion(stood.quaternion).dot(new Vector3(-Math.sin(b.yaw), 0, -Math.cos(b.yaw))) > 0.05, 'away from it');
  eye.y += 900;
  look();
  assert.ok(drawn('far') >= 1 && drawn('body') === 0);
  eye.y -= 900;
  b.ship.alive = false;
  look();
  const left = stood.quaternion.angleTo(b.gun.flight.quaternion);
  assert.ok(left > 0.05, `the gun does not snap upright: ${left}`);
  for (let i = 0; i < 90; i++) look();
  assert.ok(stood.quaternion.angleTo(b.gun.flight.quaternion) < 1e-3, 'it stands up again');
  assert.ok(called.has('sapBurst') && !called.has('explosion'));
  view.dispose();
});

test('it heaves: slowly back and in till its slabs are on the gun, farther over as that wears; let go of midway neither jumps', () => {
  const sim = baseSim({ by: 'bloom', size: 'assault', sector: 8, seed: 1, base: baseWith({ o1: 'popup', o2: 'popup', o3: 'popup', o4: 'popup', o5: 'popup', o6: 'popup' }) });
  for (const _ of armyShapes()); // eslint-disable-line no-unused-vars
  const meshes = new Map(), meshOf = (ship) => { if (!meshes.has(ship)) meshes.set(ship, new Mesh(new BoxGeometry(6, 14, 6, 3, 9, 3), new MeshBasicMaterial())); return meshes.get(ship); };
  const effects = new Proxy({}, { get: () => () => {} }), root = new Group(), view = createBloomArmyView(sim, root, effects, meshOf), eye = new Vector3(), m = new Matrix4(), at = new Vector3();
  const shields = () => sim.baseFight.packs.flatMap((p) => p.bells).filter((b) => b.bulwark && b.ship.alive);
  let b = null;
  const step = () => {
    for (const e of sim.enemies) if (!e.ofLanding && !e.grounded && !e.friendly) e.alive = false;
    for (const { ship } of sim.baseFight.guns.guns) { meshOf(ship); ship.ai.power = 0; if (!b) ship.dmg.hull = ship.dmg.hullMax = 500; }
    sim.step(DT, controls(sim)); sim.drainEvents();
    for (const [ship, mesh] of meshes) { mesh.position.copy(ship.flight.position); mesh.quaternion.copy(ship.flight.quaternion); }
    if (b) eye.copy(b.ship.flight.position).add(new Vector3(0, 60, 0));
    view.sync(DT, sim.time, eye);
  };
  for (let i = 0; i < 150 / DT && !b; i++) { step(); b = shields().find((o) => o.gun && o.lean === 1) ?? null; }
  /** How far ahead of where it is it is drawn, and how far its gun is over. */
  const look = () => {
    const body = root.getObjectByName('bloom bulwark body'), p = b.ship.flight.position, all = Array.from({ length: body.count }, (_, i) => { body.getMatrixAt(i, m); return at.setFromMatrixPosition(m).clone(); });
    const own = all.sort((u, w) => u.distanceTo(p) - w.distanceTo(p))[0], gun = b.gun ?? gunWas;
    return { ahead: -Math.sin(b.yaw) * (own.x - p.x) - Math.cos(b.yaw) * (own.z - p.z), over: meshes.get(gun).quaternion.angleTo(gun.flight.quaternion) };
  };
  const gunWas = b.gun, heave = () => { const seen = []; for (let i = 0; i < LEANS.every / DT; i++) { step(); seen.push(look()); } return seen; };
  const calm = (seen, what) => { for (let i = 1; i < seen.length; i++) assert.ok(Math.abs(seen[i].ahead - seen[i - 1].ahead) < 0.5 && Math.abs(seen[i].over - seen[i - 1].over) < 0.05, `${what}: a jump at ${i}`); };
  heave();
  const whole = heave(), most = (seen, k) => Math.max(...seen.map((s) => s[k])), least = (seen, k) => Math.min(...seen.map((s) => s[k]));
  calm(whole, 'a heave');
  assert.ok(most(whole, 'ahead') - least(whole, 'ahead') > 5, 'seen from far off');
  const slabs = Math.hypot(b.gun.flight.position.x - b.ship.flight.position.x, b.gun.flight.position.z - b.ship.flight.position.z) - BULWARK.nose - most(whole, 'ahead');
  assert.ok(slabs > 0 && slabs < 5.5, `its slabs ${slabs} from the middle of a gun 3 to 4 half across`);
  b.gun.dmg.hull = 60;
  const worn = heave();
  assert.ok(most(worn, 'over') > 1.8 * most(whole, 'over') && most(worn, 'over') > 0.45, `${most(whole, 'over')}, then ${most(worn, 'over')} over`);
  while (b.wait > LEANS.every * 0.45) step();
  const before = look(), after = [before];
  b.ship.stun = 3; // (drawn back)
  for (let i = 0; i < 90; i++) { step(); after.push(look()); }
  calm(after, 'let go');
  assert.ok(Math.abs(after.at(-1).ahead) < 0.5 && after.at(-1).over < 0.02);
  view.dispose();
});
