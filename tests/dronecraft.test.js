// The Wingman drone drawn as a small craft of the ship kit (allies PR 5): its plan, its view and its cradle.
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { Color, Group, Quaternion, Vector3 } from 'three';
import { createRng } from '../src/core/rng.js';
import { DRONE_GLOW, DRONE_PALETTE, DRONE_RADIUS, dockedDrone, planDrone } from '../src/gen/droneplan.js';
import { ROLE_RADIUS, planShip } from '../src/gen/shipplan.js';

// Enough of a canvas for the glow and hull textures: a node test has no DOM.
const ctx = new Proxy({}, { get: (t, k) => (k in t ? t[k] : () => ctx), set: (t, k, v) => { t[k] = v; return true; } });
globalThis.document ??= { createElement: () => ({ getContext: () => ctx }) };
const { createDroneView, droneHeading, droneThrust } = await import('../src/render/drone.js');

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

/** A sim drone at `pos` moving at `vel`, and a player with its frame `quaternion`, `target` and drone module. */
function scene({ pos = new Vector3(), vel = new Vector3(), target = null, cloaked = false, quaternion = new Quaternion() } = {}) {
  const drone = { active: true, pos: pos.clone(), prev: pos.clone().addScaledVector(vel, -1 / 60), vel: vel.clone() };
  const player = {
    flight: { quaternion }, cloaked,
    target: target && { alive: true, flight: { position: target } },
    modules: [{ id: 'drone', active: 5, stats: { range: 450 } }],
  };
  return { drone, player };
}
const heading = (s) => droneHeading(s.drone, s.player, new Vector3());

test('the drone heads along its motion, and onto your target while it can fire on it', () => {
  const moving = { pos: new Vector3(10, 0, 0), vel: new Vector3(40, 0, 0) };
  assert.ok(heading(scene(moving)).distanceTo(new Vector3(1, 0, 0)) < 1e-9, 'along its motion');
  const aimed = heading(scene({ ...moving, target: new Vector3(10, 0, -200) }));
  assert.ok(aimed.distanceTo(new Vector3(0, 0, -1)) < 1e-9, 'onto the target');
  assert.ok(heading(scene({ ...moving, target: new Vector3(10, 0, -500) })).x > 0.99, 'not a target past its range');
  assert.ok(heading(scene({ ...moving, target: new Vector3(10, 0, -200), cloaked: true })).x > 0.99, 'not while you cloak');
  const dead = scene({ ...moving, target: new Vector3(10, 0, -200) });
  dead.player.target.alive = false;
  assert.ok(heading(dead).x > 0.99, 'not a dead target');
  assert.equal(heading(scene()), null, 'still, with nothing to aim at: it holds its heading');
});

test('its engine follows its thrust: idle when still, full at top speed, boosting past it', () => {
  assert.deepEqual(droneThrust(0), { throttle: 0, boost: 0 });
  assert.deepEqual(droneThrust(60), { throttle: 1, boost: 0 });
  assert.deepEqual(droneThrust(150), { throttle: 1, boost: 1 });
  assert.ok(droneThrust(30).throttle > 0 && droneThrust(30).throttle < 1);
  assert.ok(droneThrust(100).boost > 0 && droneThrust(100).boost < 1);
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

test('the cradle docks the same craft, scaled, both sides of each mirrored part spelled out', () => {
  const plan = planDrone();
  const docked = dockedDrone();
  const mirrored = plan.parts.filter((p) => p.mirror).length;
  assert.equal(docked.length, plan.parts.length + mirrored);
  assert.ok(docked.every((p) => !p.opts.mirror), 'a cradle sits off the centre line: no part mirrors across it');
  const k = docked[0].size[0] / plan.parts[0].size[0];
  assert.ok(k > 0 && k < 0.3, `scaled by ${k}`);
  let i = 0;
  for (const p of plan.parts) {
    for (const side of p.mirror ? [1, -1] : [1]) {
      const d = docked[i++];
      assert.equal(d.shape, p.shape);
      assert.equal(d.opts.material, p.material === 'glow' ? 'droneGlow' : 'droneHull');
      p.size.forEach((v, j) => assert.ok(Math.abs(d.size[j] - v * k) < 1e-9, `${p.kind} size`));
      assert.ok(Math.abs(d.pos[0] - side * p.pos[0] * k) < 1e-9, `${p.kind} across`);
      assert.ok(Math.abs(d.pos[2] - p.pos[2] * k) < 1e-9, `${p.kind} along`);
      const [rx, ry, rz] = p.rot;
      assert.deepEqual(d.opts.rot, [rx, side * ry, side * rz], `${p.kind} turned`);
      p.outline?.forEach(([x, z], j) => {
        const [dx, dz] = d.opts.outline[j];
        assert.ok(Math.abs(dx - side * x * k) < 1e-9 && Math.abs(dz - z * k) < 1e-9, `${p.kind} outline`);
      });
    }
  }
  const lift = Math.min(...docked.map((p) => p.pos[1] - p.size[1] / 2));
  assert.ok(lift > 0.05, 'it sits on the cradle, clear of its plate');
  const length = Math.max(...docked.map((p) => p.pos[2] + p.size[2] / 2)) - Math.min(...docked.map((p) => p.pos[2] - p.size[2] / 2));
  assert.ok(length <= 0.5 + 1e-9, `${length} long: no longer than the cradle`);
});

test('a ship carrying the drone has the docked craft on its module slot', () => {
  const loadout = { primary: { id: 'pulse', level: 1 }, moduleSlots: 1, modules: [{ id: 'drone', level: 1 }] };
  const plan = planShip(createRng(3), 'wayfarer', null, loadout);
  const craft = plan.parts.filter((p) => p.material === 'droneHull' || p.material === 'droneGlow');
  assert.equal(craft.length, dockedDrone().length);
  assert.ok(craft.every((p) => p.item === 'drone' && p.slot === 'module-1'));
});
