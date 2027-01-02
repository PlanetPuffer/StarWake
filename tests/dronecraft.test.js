// The Wingman drone drawn as a small craft of the ship kit (allies PR 5): its plan, its view and its cradle.
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { Box3, Color, Group, Quaternion, SRGBColorSpace, Vector3 } from 'three';
import { createRng } from '../src/core/rng.js';
import { DRONE_GLOW, DRONE_PALETTE, DRONE_RADIUS } from '../src/gen/droneplan.js';
import { ROLE_RADIUS, planShip } from '../src/gen/shipplan.js';
import { createKit } from '../src/gen/shipkit/kit.js';
import { drawCradle, drawWingman } from '../src/gen/shipkit/wingman.js';

// Enough of a canvas for the glow and hull textures: a node test has no DOM.
const ctx = new Proxy({}, { get: (t, k) => (k in t ? t[k] : () => ctx), set: (t, k, v) => { t[k] = v; return true; } });
globalThis.document ??= { createElement: () => ({ getContext: () => ctx }) };
const { createDroneView, droneHeading } = await import('../src/render/drone.js');
const { get, specOf } = await import('../src/render/kitbuild.js');

/** How long its flames burn: their shader's own dial. */
const flameOf = (craft) => { let f; craft.traverse((o) => { f ??= o.material?.uniforms?.uLong; }); return f; };
const drawn = () => { const k = createKit(); drawWingman(k); return { k, box: new Box3().setFromBufferAttribute(k.finish().attributes.position) }; };

test('the craft is its size, two engines at its back, smaller than every player ship', () => {
  const { k, box } = drawn(), size = box.getSize(new Vector3()).multiplyScalar(0.5);
  assert.ok(Math.abs(DRONE_RADIUS - 1.2) < 0.05);
  assert.ok(size.z > 1.8 && size.z < 2.6 && size.x < DRONE_RADIUS * 2, `${size.x.toFixed(2)} wide, ${size.z.toFixed(2)} long`);
  assert.equal(k.engines.length, 2);
  assert.ok(k.engines.every((e) => e[2] > box.max.z - 0.5), 'they burn at the back');
  for (const ship of ['wayfarer', 'interceptor', 'gunship']) assert.ok(DRONE_RADIUS < ROLE_RADIUS[ship][0], ship);
});

test('its livery is a mid grey and unrimmed, its lights the drone colour', () => {
  assert.equal(DRONE_PALETTE.glow, DRONE_GLOW);
  assert.equal(DRONE_PALETTE.rim, null);
  const l = (key) => new Color(DRONE_PALETTE[key]).getHSL({}, SRGBColorSpace).l;
  assert.ok(l('dark') < l('accent') && l('accent') < l('body') && l('body') < l('patch'), 'each paint lighter than the last');
  assert.ok(l('body') > 0.4 && l('body') < 0.6, `its hull is ${l('body')}`);
});

/** A sim drone at `pos` moving at `vel`, naming the ship at `target` (null for none), and a player with its frame `quaternion`. */
function scene({ pos = new Vector3(), vel = new Vector3(), target = null, quaternion = new Quaternion() } = {}) {
  const drone = {
    active: true, pos: pos.clone(), prev: pos.clone().addScaledVector(vel, -1 / 60), vel: vel.clone(),
    target: target && { alive: true, flight: { position: target } },
  };
  return { drone, player: { flight: { quaternion } } };
}
const heading = (s) => droneHeading(s.drone, new Vector3());

test('the drone heads along its motion, and onto the ship it can fire on (the sim names it: see drone.test.js)', () => {
  const moving = { pos: new Vector3(10, 0, 0), vel: new Vector3(40, 0, 0) };
  assert.ok(heading(scene(moving)).distanceTo(new Vector3(1, 0, 0)) < 1e-9, 'along its motion');
  const aimed = heading(scene({ ...moving, target: new Vector3(10, 0, -200) }));
  assert.ok(aimed.distanceTo(new Vector3(0, 0, -1)) < 1e-9, 'onto the target');
  assert.ok(heading(scene({ ...moving, target: new Vector3(10, 0, 0) })).x > 0.99, 'a target where it is gives no heading of its own');
  assert.equal(heading(scene()), null, 'still, with nothing to aim at: it holds its heading');
});

/** The craft's -Z, in the world. */
const forward = (craft) => new Vector3(0, 0, -1).applyQuaternion(craft.quaternion);

test('the view draws the craft in 3 draw calls, unrimmed, where the drone is', () => {
  const root = new Group();
  const view = createDroneView(root);
  const [craft] = root.children;
  assert.equal(craft.visible, false, 'hidden until the drone flies');
  const draws = [];
  craft.traverse((o) => { if (o.isMesh || o.isSprite) draws.push(o); });
  assert.equal(draws.length, 3, 'one hull, its flames and its breath of light');
  assert.ok(draws.every((o) => !o.material.userData.rimBase), 'unrimmed');
  const s = scene({ pos: new Vector3(4, 2, 0), vel: new Vector3(30, 0, 0) });
  view.update(s.drone, s.player, 0.5, 0, 1 / 60);
  assert.equal(craft.visible, true);
  assert.ok(craft.position.distanceTo(new Vector3(3.75, 2, 0)) < 1e-9, 'between its last two steps');
  view.dispose();
  assert.equal(root.children.length, 0);
});

test('the craft launches facing your heading, turns onto its own and holds it when still', () => {
  const root = new Group();
  const view = createDroneView(root);
  const [craft] = root.children;
  const yours = new Quaternion().setFromAxisAngle(new Vector3(0, 1, 0), 0.7);
  const still = scene({ quaternion: yours });
  view.update(still.drone, still.player, 1, 0, 1 / 60);
  assert.ok(forward(craft).distanceTo(new Vector3(0, 0, -1).applyQuaternion(yours)) < 1e-6, 'it launches facing your way');
  const moving = scene({ vel: new Vector3(40, 0, 0), quaternion: yours });
  for (let k = 0; k < 90; k++) view.update(moving.drone, moving.player, 1, k / 60, 1 / 60);
  assert.ok(forward(craft).x > 0.99, `it turned onto its motion: ${forward(craft).toArray()}`);
  const held = forward(craft);
  for (let k = 0; k < 30; k++) view.update(still.drone, still.player, 1, k / 60, 1 / 60);
  assert.ok(forward(craft).distanceTo(held) < 1e-9, 'still, it holds its heading');
  const flame = () => flameOf(craft).value;
  view.update(still.drone, still.player, 1, 0, 1 / 60);
  const idle = flame();
  view.update(moving.drone, moving.player, 1, 0, 1 / 60);
  assert.ok(flame() > idle, 'its flame grows with its speed');
  view.dispose();
});

/** The craft's +Y, in the world. */
const upward = (craft) => new Vector3(0, 1, 0).applyQuaternion(craft.quaternion);

test('the craft turns smoothly as its heading passes over your up, and rolls with you', () => {
  const root = new Group();
  const view = createDroneView(root);
  const [craft] = root.children;
  const climbing = (z) => scene({ vel: new Vector3(0, 40, z) }); // nearly straight up your frame, a touch ahead or behind
  for (let k = 0; k < 120; k++) view.update(climbing(-0.4).drone, climbing(-0.4).player, 1, k / 60, 1 / 60);
  const before = upward(craft);
  view.update(climbing(0.4).drone, climbing(0.4).player, 1, 2, 1 / 60);
  assert.ok(upward(craft).angleTo(before) < 0.05, `one frame over the top rolled it ${upward(craft).angleTo(before).toFixed(2)} rad`);
  const rolled = new Quaternion().setFromAxisAngle(new Vector3(0, 0, -1), 0.6); // you roll right
  const level = scene({ vel: new Vector3(0, 0, -40), quaternion: rolled });
  for (let k = 0; k < 240; k++) view.update(level.drone, level.player, 1, k / 60, 1 / 60);
  assert.ok(forward(craft).z < -0.99, 'it faces along its motion again');
  assert.ok(upward(craft).angleTo(new Vector3(0, 1, 0).applyQuaternion(rolled)) < 0.02, 'and its wings are level with yours');
  view.dispose();
});

test('a ship carrying the drone has it docked on its cradle, its wings on two arms, and it leaves by itself', () => {
  const count = (craft) => { const k = createKit(); drawCradle(k, craft); return k.finish().attributes.position.count; };
  assert.ok(count((draw) => draw()) > count(() => {}) * 5, 'the craft stands in it');
  const k = createKit();
  drawCradle(k, (draw) => draw());
  assert.equal(k.engines.length, 0, 'its engines are out');
  const loadout = { primary: { id: 'pulse', level: 1 }, moduleSlots: 1, modules: [{ id: 'drone', level: 1 }] };
  for (const ship of ['wayfarer', 'interceptor', 'gunship']) {
    const plan = planShip(createRng(3), ship, null, loadout), { parts, geometry } = get(specOf(plan), true), on = parts.findIndex((p) => p.name === 'drone');
    assert.ok(on >= 0 && geometry.attributes.part.array.includes(on), ship);
  }
});

test('its flame follows its speed and how it changes', () => {
  const root = new Group();
  const view = createDroneView(root);
  const [craft] = root.children;
  const fire = flameOf(craft);
  const player = { flight: { quaternion: new Quaternion() } };
  const drone = { active: true, pos: new Vector3(), prev: new Vector3(), vel: new Vector3(0, 0, -60), target: null };
  view.update(drone, player, 1, 0, 0);
  const cruise = fire.value;
  view.beforeStep(drone);
  drone.vel.set(0, 0, -150);
  for (let k = 0; k < 60; k++) view.update(drone, player, 1, k / 60, 1 / 60);
  assert.ok(fire.value > cruise * 2, 'boosting');
  drone.vel.set(0, 0, 0);
  view.beforeStep(drone);
  for (let k = 0; k < 60; k++) view.update(drone, player, 1, 2 + k / 60, 1 / 60);
  assert.ok(fire.value < cruise, 'still');
  view.dispose();
});
