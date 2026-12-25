// The Ovarch's hull (gen/warships/ovarch.js): what the sim hits and breaks stands where it is drawn, and what it does
// shows on it (render/ovarchview.js).
import { test } from 'node:test';
import assert from 'node:assert/strict';
import * as THREE from 'three';
import { OVARCH, REACH, ovarchPlan } from '../src/gen/warships/ovarch.js';
import { WHEN } from '../src/gen/warships/fittings.js';
import { SEAT } from '../src/sim/boss.js';
import { SAC_TELL } from '../src/sim/ovarchfight.js';
import { BURST } from '../src/sim/ovarch.js';
import { planShip } from '../src/gen/shipplan.js';
import { bossParts } from '../src/sim/bossparts.js';
import { createRng } from '../src/core/rng.js';
import { DIALS, SITES, shapeSteps } from '../src/render/warshipshape.js';
import { poseOvarch } from '../src/render/ovarchview.js';
import { createActors } from '../src/render/actors.js';
import { pin, shipHit } from '../src/sim/boss.js';
import { DT, arena, controls, landed } from './simkit.js';

// Enough of a canvas for the textures the view draws (see actors.test.js); there is no WebGL in node.
const ctx = new Proxy({}, { get: (t, k) => (k in t ? t[k] : () => ctx), set: (t, k, v) => { t[k] = v; return true; } });
const canvas = () => ({ getContext: (kind) => (kind === '2d' ? ctx : null), addEventListener() {}, removeEventListener() {}, style: {}, width: 300, height: 150 });
globalThis.document ??= { createElement: canvas, createElementNS: canvas };

const shape = (() => { const it = shapeSteps(OVARCH); let r; while (!(r = it.next()).done); return r.value; })();
const plan = ovarchPlan();
const parts = bossParts(planShip(createRng(1), 'ovarch'), 5);

/** The middle of what is drawn of fitting `name` while it stands, in the world's units. */
function drawnAt(name) {
  const i = OVARCH.fittings.findIndex((f) => f.name === name), { act, position } = shape.geometry.attributes;
  const lo = [1e9, 1e9, 1e9], hi = [-1e9, -1e9, -1e9];
  for (let v = 0; v < position.count; v++) {
    if (act.getX(v) !== i || act.getY(v) === WHEN.gone) continue;
    [position.getX(v), position.getY(v), position.getZ(v)].forEach((c, k) => { lo[k] = Math.min(lo[k], c * OVARCH.unit); hi[k] = Math.max(hi[k], c * OVARCH.unit); });
  }
  return lo.map((c, k) => (c + hi[k]) / 2);
}

test('it keeps within what a warship may be fitted with, and breaks in three', () => {
  assert.ok(OVARCH.fittings.length <= DIALS && OVARCH.fittings.length + OVARCH.scars.length <= SITES);
  assert.equal(shape.broken.length, 3);
  assert.equal(plan.breaks.length, 3);
  for (const g of shape.broken) assert.ok(g.attributes.position.count > 0);
});

test('its parts come in the order of its fittings, four plates then the gland under each', () => {
  assert.deepEqual(parts.map((p) => p.role), OVARCH.fittings.slice(0, 8).map((f) => f.kind));
  parts.slice(4).forEach((p, k) => assert.equal(p.mount.under, k));
});

test('each plate and gland is hit where it is drawn', () => {
  parts.forEach(({ role, plan: p, mount }, i) => {
    // A part's middle is SEAT of its radius out from its mount (sim/boss.js).
    const hit = mount.pos.map((v, k) => v + mount.normal[k] * SEAT[role] * p.radius), drawn = drawnAt(OVARCH.fittings[i].name);
    assert.ok(Math.hypot(...hit.map((v, k) => v - drawn[k])) < 4, `${OVARCH.fittings[i].name}: hit at ${hit.map((v) => v.toFixed(1))}, drawn at ${drawn.map((v) => v.toFixed(1))}`);
  });
});

test('its hit boxes fill what is drawn of its hull: little of it stands far outside them', () => {
  const { act, position } = shape.geometry.attributes;
  const gaps = [];
  for (let v = 0; v < position.count; v++) {
    if (act.getX(v) >= 0) continue;
    const p = [position.getX(v), position.getY(v), position.getZ(v)].map((c) => c * OVARCH.unit);
    gaps.push(Math.min(...plan.boxes.map((b) => Math.hypot(...[0, 1, 2].map((k) => Math.max(0, Math.abs(p[k] - b[k]) - b[k + 3]))))));
  }
  gaps.sort((a, b) => a - b);
  const at = (q) => gaps[Math.floor(q * (gaps.length - 1))];
  assert.ok(at(0.9) < 3, `a tenth of it stands ${at(0.9).toFixed(1)} or more outside`);
  assert.ok(at(1) < 9, `as much as ${at(1).toFixed(1)} outside`);
});

test('nothing of it is drawn past its size, and its maw is at the gun', () => {
  const { position } = shape.geometry.attributes;
  let far = 0;
  for (let v = 0; v < position.count; v++) far = Math.max(far, Math.hypot(position.getX(v), position.getY(v), position.getZ(v)) * OVARCH.unit);
  assert.ok(far <= REACH + 2, `${far.toFixed(1)}`);
  assert.ok(plan.guns[0][2] < -0.5 * REACH);
});

test('its doors part before a birth, its sacs stand out green before a burst, and a dead gland stops beating', () => {
  const fittings = Object.fromEntries(OVARCH.fittings.map((f) => [f.name, { open: 0, heat: 0 }]));
  const host = { role: 'ovarch', phase: 1, ai: { brood: SAC_TELL + 1, burst: BURST.tell + 1, next: 9, pick: null, volley: null } };
  const rows = parts.map((p, i) => ({ part: { role: p.role, alive: true }, state: fittings[OVARCH.fittings[i].name] }));
  const pose = (t) => poseOvarch(fittings, rows, host, t);
  pose(0);
  assert.equal(fittings.doors.open, 0);
  assert.equal(fittings.bays.heat, 0);
  assert.ok(fittings.maw.heat < 0.3);
  assert.ok(fittings['gland-1'].heat > 0.2);
  host.ai.brood = 0;
  pose(1);
  assert.equal(fittings.doors.open, 1);
  host.ai.brood = SAC_TELL + 1;
  host.ai.burst = 0.01;
  rows[4].part.alive = false;
  pose(9);
  assert.ok(fittings.bays.open > 0.9 && fittings.bays.heat > 0.6);
  assert.equal(fittings['gland-1'].heat, 0);
  host.ai.volley = {};
  pose(9.1);
  assert.ok(fittings.maw.heat > 0.55);
});

test('what is hit is what is drawn: most shots at it from all round meet it within 7 of its drawing, and few pass through it', () => {
  const sim = arena();
  const boss = landed(sim.spawnBoss(new THREE.Vector3(), 'ovarch'));
  boss.flight.quaternion.identity();
  for (const p of boss.parts) { p.arrival = 0; pin(p); }
  const { act, position } = shape.geometry.attributes, at = [];
  for (let v = 0; v < position.count; v += 3) if (act.getY(v) !== WHEN.gone) for (let i = v; i < v + 3; i++) at.push(position.getX(i) * OVARCH.unit, position.getY(i) * OVARCH.unit, position.getZ(i) * OVARCH.unit);
  const solid = new THREE.BufferGeometry().setAttribute('position', new THREE.Float32BufferAttribute(at, 3));
  const mesh = new THREE.Mesh(solid, new THREE.MeshBasicMaterial({ side: THREE.DoubleSide })), rng = createRng(4), ray = new THREE.Raycaster();
  let near = 0, all = 0, drawn = 0, through = 0;
  for (let i = 0; i < 300; i++) {
    const from = new THREE.Vector3(rng.range(-1, 1), rng.range(-1, 1), rng.range(-1, 1)).setLength(300), to = new THREE.Vector3(rng.range(-28, 28), rng.range(-24, 24), rng.range(-70, 62)), end = to.clone().sub(from).setLength(700).add(from);
    ray.set(from, to.clone().sub(from).normalize());
    const seen = ray.intersectObject(mesh)[0]?.distance, hits = [boss, ...boss.parts.filter((p) => !p.hidden)].map((t) => shipHit(t, from, end, 0, 0.9)).filter((t) => t !== null);
    if (seen !== undefined) { drawn++; if (hits.length === 0) through++; }
    if (seen === undefined || hits.length === 0) continue;
    all++;
    if (Math.abs(700 * Math.min(...hits) - seen) < 7) near++;
  }
  assert.ok(all > 100 && near / all > 0.7, `${near} of ${all}`);
  assert.ok(through / drawn < 0.05, `${through} of ${drawn} passed through it`);
});

test('drawn in the sim, a plate shot off is thrown from it, and killed by your own shot it falls into its pieces', () => {
  const sim = arena({}, {}, 5), group = new THREE.Group(), actors = createActors(sim, group);
  const boss = landed(sim.spawnBoss(new THREE.Vector3(0, 0, -260), 'ovarch'));
  const frames = (n) => { for (let i = 0; i < n; i++) { actors.beforeStep(); sim.step(DT, controls(sim)); actors.sync(DT, 1, sim.time); } };
  const shoot = (target, out) => { // your own round, down onto it from `out` above
    const from = target.flight.position.clone().add(out);
    sim.projectiles.spawn({ pos: from, vel: out.clone().setLength(-800), damage: 1e7, owner: 'player', life: 1, radius: 0.6, pierce: 1 });
    frames(12);
  };
  const named = (n) => { let c = 0; group.traverse((o) => { if (o.name === n) c++; }); return c; };
  frames(3);
  assert.equal(named('ovarch'), 2, 'its group and its hull');
  const plate = boss.parts.find((p) => p.role === 'plate');
  shoot(plate, plate.mount.up.clone().multiplyScalar(50));
  assert.equal(plate.alive, false);
  assert.ok(named('ovarch piece') > 0, 'the plate, thrown');
  const thrown = named('ovarch piece');
  for (const p of boss.parts) p.alive = false;
  boss.dmg.hull = 1;
  boss.dmg.shield = 0;
  shoot(boss, new THREE.Vector3(0, 80, 0));
  assert.equal(boss.alive, false);
  frames(Math.ceil(3 / DT));
  assert.equal(named('ovarch piece') - thrown, 3, 'the three it breaks into');
  actors.dispose();
});
