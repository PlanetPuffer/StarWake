// The Wingman drone drawn as a small craft of the ship kit (allies PR 5): its plan, its view and its cradle.
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { Color, Group, Quaternion, Vector3 } from 'three';
import { createRng } from '../src/core/rng.js';
import { DRONE_GLOW, DRONE_PALETTE, DRONE_RADIUS, dockedDrone, planDrone } from '../src/gen/droneplan.js';
import { ROLE_RADIUS, planShip } from '../src/gen/shipplan.js';
import { part } from '../src/gen/parts.js';

// Enough of a canvas for the glow and hull textures: a node test has no DOM.
const ctx = new Proxy({}, { get: (t, k) => (k in t ? t[k] : () => ctx), set: (t, k, v) => { t[k] = v; return true; } });
globalThis.document ??= { createElement: () => ({ getContext: () => ctx }) };
const { createDroneView, droneHeading } = await import('../src/render/drone.js');
const { partGeometries } = await import('../src/render/ships.js');

/**
 * A drawn part's solid, independent of how its faces are split into triangles: its corners (rounded, sorted), its
 * surface area and its signed volume, positive only when every face looks outward.
 */
function solid(g) {
  const a = g.attributes.position.array, corners = new Set();
  let area = 0, volume = 0;
  for (let t = 0; t < a.length; t += 9) {
    const [p, q, r] = [0, 3, 6].map((o) => new Vector3(a[t + o], a[t + o + 1], a[t + o + 2]));
    for (const c of [p, q, r]) corners.add(c.toArray().map((v) => (Math.round(v * 1e6) / 1e6 + 0).toFixed(6)).join(','));
    area += q.clone().sub(p).cross(r.clone().sub(p)).length() / 2;
    volume += p.dot(q.clone().cross(r)) / 6;
  }
  return { corners: [...corners].sort(), area: area.toFixed(8), volume: volume.toExponential(5) };
}

const reach = (p) => Math.hypot(...p.pos) + Math.max(...p.size) / 2;
const front = (p) => p.pos[2] - p.size[2] / 2;
const back = (p) => p.pos[2] + p.size[2] / 2;

test('the craft is about radius 1.2 and 2.4 long, smaller than every player ship', () => {
  const plan = planDrone();
  assert.equal(plan.radius, DRONE_RADIUS);
  assert.ok(Math.abs(DRONE_RADIUS - 1.2) < 0.05);
  assert.ok(Math.abs(Math.max(...plan.parts.map(reach)) - plan.radius) < 1e-9, 'sized by how far its parts reach');
  const length = Math.max(...plan.parts.map(back)) - Math.min(...plan.parts.map(front));
  assert.ok(length > 2.2 && length < 2.6, `${length.toFixed(2)} long`);
  for (const ship of ['wayfarer', 'interceptor', 'gunship']) assert.ok(plan.radius < ROLE_RADIUS[ship][0], ship);
});

test('the craft has a hull, stub wings, fins, one engine, a sensor eye at its nose and glow lines', () => {
  const { parts, engines, guns } = planDrone();
  const of = (kind) => parts.filter((p) => p.kind === kind);
  assert.equal(of('hull').length, 1);
  assert.ok(of('wing').length > 0 && of('wing').every((p) => p.mirror && p.shape === 'plate'), 'a pair of stub wings');
  assert.ok(of('fin').length > 0 && of('fin').every((p) => p.mirror), 'a pair of fins');
  assert.ok(of('engine').length > 0, 'an engine can');
  assert.ok(of('nozzle').some((p) => p.material === 'glow'), 'a lit nozzle');
  const eye = of('eye');
  assert.equal(eye.length, 1);
  assert.equal(eye[0].material, 'glow');
  assert.ok(front(eye[0]) <= Math.min(...parts.map(front)) + 0.05, 'the eye is at the very nose');
  const lines = of('line');
  assert.ok(lines.length >= 2 && lines.every((p) => p.material === 'glow'), 'glow lines');
  assert.ok(lines.some((p) => p.pos[0] === 0) && lines.some((p) => p.mirror), 'along the spine and both wings');
  assert.equal(engines.length, 1);
  assert.ok(engines[0][2] >= Math.max(...parts.map(back)) - 0.05, 'the engine burns at the back');
  assert.deepEqual(guns, []);
});

test('the craft is one fixed design, built from no rng, in the ship kit\'s three materials', () => {
  assert.equal(planDrone.length, 0);
  assert.deepEqual(planDrone(), planDrone());
  assert.deepEqual([...new Set(planDrone().parts.map((p) => p.material))].sort(), ['body', 'dark', 'glow']);
});

test('its livery is dark and unrimmed, its lights the drone colour', () => {
  assert.equal(DRONE_PALETTE.glow, DRONE_GLOW);
  assert.equal(DRONE_PALETTE.rim, undefined);
  for (const key of ['body', 'dark']) assert.ok(new Color(DRONE_PALETTE[key]).getHSL({}).l < 0.3, `${key} is dark`);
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

test('the view draws the craft in 6 draw calls, unrimmed, where the drone is', () => {
  const root = new Group();
  const view = createDroneView(root);
  const [craft] = root.children;
  assert.equal(craft.visible, false, 'hidden until the drone flies');
  const draws = [];
  craft.traverse((o) => { if (o.isMesh || o.isSprite) draws.push(o); });
  assert.equal(draws.length, 6, 'hull, trim, glow lines, the engine sprite and flame, the halo');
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
  const flame = () => { let f; craft.traverse((o) => { if (o.isMesh && o.material.vertexColors) f = o; }); return f.scale.z; };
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

test('the cradle docks the same craft, scaled, both sides of each mirrored part spelled out', () => {
  const plan = planDrone();
  const docked = dockedDrone();
  const mirrored = plan.parts.filter((p) => p.mirror).length;
  assert.equal(docked.length, plan.parts.length + mirrored);
  assert.ok(docked.every((p) => !p.opts.mirror), 'a cradle sits off the centre line: no part mirrors across it');
  const k = docked[0].size[0] / plan.parts[0].size[0];
  assert.ok(k > 0 && k < 0.3, `scaled by ${k}`);
  // Each docked part, drawn, is the flying part scaled by k and lifted onto the cradle, and each mirrored part's
  // other side is exactly the ship kit's own mirror image of it: the same triangles, facing the same ways.
  const lift = docked[0].pos[1] - plan.parts[0].pos[1] * k;
  let i = 0;
  for (const p of plan.parts) {
    const scaled = { ...p, size: p.size.map((v) => v * k), pos: [p.pos[0] * k, p.pos[1] * k + lift, p.pos[2] * k], ...(p.outline && { outline: p.outline.map(([x, z]) => [x * k, z * k]) }) };
    const wanted = partGeometries(scaled);
    for (const side of p.mirror ? [0, 1] : [0]) {
      const d = docked[i++];
      assert.equal(d.opts.material, p.material === 'glow' ? 'droneGlow' : 'droneHull');
      const [drawn] = partGeometries(part(p.kind, d.shape, d.size, d.pos, d.opts));
      const got = solid(drawn);
      assert.ok(Number(got.volume) > 0, `${p.kind}: a face looks inward`);
      assert.deepEqual(got, solid(wanted[side]), `${p.kind}${side ? ', its mirror side,' : ''} as drawn`);
    }
  }
  const belly = Math.min(...docked.map((p) => p.pos[1] - p.size[1] / 2));
  assert.ok(belly > 0.05, 'it sits on the cradle, clear of its plate');
  const length = Math.max(...docked.map((p) => p.pos[2] + p.size[2] / 2)) - Math.min(...docked.map((p) => p.pos[2] - p.size[2] / 2));
  assert.ok(length <= 0.5 + 1e-9, `${length} long: no longer than the cradle`);
});

/** Whether point [x, z] is inside polygon `poly` ([x, z] points). */
function inside([x, z], poly) {
  let hit = false;
  for (let a = 0, b = poly.length - 1; a < poly.length; b = a++) {
    const [xa, za] = poly[a], [xb, zb] = poly[b];
    if ((za > z) !== (zb > z) && x < xa + ((z - za) / (zb - za)) * (xb - xa)) hit = !hit;
  }
  return hit;
}

test("the cradle's two arms hold the docked craft under its wings", () => {
  const loadout = { primary: { id: 'pulse', level: 1 }, moduleSlots: 1, modules: [{ id: 'drone', level: 1 }] };
  for (const ship of ['wayfarer', 'interceptor', 'gunship']) {
    const mine = planShip(createRng(3), ship, null, loadout).parts.filter((p) => p.item === 'drone');
    const arms = mine.filter((p) => p.shape === 'box' && p.material === 'dark');
    const wings = mine.filter((p) => p.shape === 'plate');
    assert.equal(arms.length, 2, ship);
    assert.equal(wings.length, 2, ship);
    for (const arm of arms) {
      const wing = wings.find((w) => Math.sign(w.pos[0] - arms.reduce((s, a) => s + a.pos[0], 0) / 2) === Math.sign(arm.pos[0] - arms.reduce((s, a) => s + a.pos[0], 0) / 2));
      const outline = wing.outline.map(([x, z]) => [x + wing.pos[0], z + wing.pos[2]]);
      const [hw, hh, hd] = arm.size.map((v) => v / 2);
      for (const [sx, sz] of [[-1, -1], [-1, 1], [1, -1], [1, 1]]) {
        assert.ok(inside([arm.pos[0] + sx * hw, arm.pos[2] + sz * hd], outline), `${ship}: an arm's top reaches past its wing`);
      }
      const under = wing.pos[1] - wing.size[1] / 2;
      assert.ok(Math.abs(arm.pos[1] + hh - under) < hh * 0.1, `${ship}: the arm's top is ${(arm.pos[1] + hh - under).toFixed(4)} off the wing's underside`);
    }
    for (const wing of wings) {
      const xs = wing.outline.map(([x]) => x), zs = wing.outline.map(([, z]) => z);
      assert.ok(Math.abs(Math.max(...xs) - Math.min(...xs) - wing.size[0]) < 1e-9, `${ship}: the docked wing's outline is its width`);
      assert.ok(Math.abs(Math.max(...zs) - Math.min(...zs) - wing.size[2]) < 1e-9, `${ship}: the docked wing's outline is its length`);
    }
  }
});

test('a ship carrying the drone has the docked craft on its module slot', () => {
  const loadout = { primary: { id: 'pulse', level: 1 }, moduleSlots: 1, modules: [{ id: 'drone', level: 1 }] };
  const plan = planShip(createRng(3), 'wayfarer', null, loadout);
  const craft = plan.parts.filter((p) => p.material === 'droneHull' || p.material === 'droneGlow');
  assert.equal(craft.length, dockedDrone().length);
  assert.ok(craft.every((p) => p.item === 'drone' && p.slot === 'module-1'));
});

test('its flame follows its speed and how it changes', () => {
  const root = new Group();
  const view = createDroneView(root);
  const [craft] = root.children;
  const flame = craft.getObjectByName('flame');
  const player = { flight: { quaternion: new Quaternion() } };
  const drone = { active: true, pos: new Vector3(), prev: new Vector3(), vel: new Vector3(0, 0, -60), target: null };
  view.update(drone, player, 1, 0, 0);
  const cruise = flame.scale.z;
  view.beforeStep(drone);
  drone.vel.set(0, 0, -150);
  for (let k = 0; k < 60; k++) view.update(drone, player, 1, k / 60, 1 / 60);
  assert.ok(flame.scale.z > cruise * 2, 'boosting');
  drone.vel.set(0, 0, 0);
  view.beforeStep(drone);
  for (let k = 0; k < 60; k++) view.update(drone, player, 1, 2 + k / 60, 1 / 60);
  assert.ok(flame.scale.z < cruise, 'still');
  view.dispose();
});
