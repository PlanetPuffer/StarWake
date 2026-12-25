// The Ghost's hull (gen/warships/ghost.js) as the sim has it and as it is drawn (render/ghostview.js): its parts stand
// where they are drawn, what is hit is what is seen, its hull moves as it flies, its veil comes and goes, and it breaks
// into its two side hulls and its middle.
import { test } from 'node:test';
import assert from 'node:assert/strict';
import * as THREE from 'three';
import { createRng } from '../src/core/rng.js';
import { planShip } from '../src/gen/shipplan.js';
import { GHOST, LINES } from '../src/gen/warships/ghost.js';
import { WHEN } from '../src/gen/warships/fittings.js';
import { get } from '../src/render/kitbuild.js';
import { glimpse, veilOf } from '../src/render/ghostview.js';
import { restState } from '../src/gen/shipkit/motion.js';
import { bossParts } from '../src/sim/bossparts.js';
import { createMount, hullOf, pin, shipHit } from '../src/sim/boss.js';
import { FADE } from '../src/sim/ghostfight.js';

globalThis.document ??= { createElement: () => ({ getContext: () => new Proxy({}, { get: () => () => {} }) }) };
const { createWarship } = await import('../src/render/warship.js');

const V = THREE.Vector3, { unit, fittings } = GHOST, plan = planShip(createRng(1), 'ghost');
const { geometry, parts: moving } = get({ warship: GHOST }, true), { position, act } = geometry.attributes;

/** The Ghost as the sim has it at the origin, its parts pinned on. */
function standing() {
  const flight = () => ({ position: new V(), quaternion: new THREE.Quaternion(), velocity: new V() });
  const host = { role: 'ghost', plan, hull: hullOf(plan), radius: plan.radius, flight: flight(), ai: { up: 0 } };
  const parts = bossParts(plan, 1).map((p) => {
    const ship = { role: p.role, plan: p.plan, radius: p.plan.radius, hull: hullOf(p.plan), flight: flight() };
    ship.mount = createMount(host, p.mount);
    pin(ship);
    return ship;
  });
  return { host, parts };
}

test('it is about 54 long, three hulls, small beside every other boss', () => {
  const box = geometry.boundingBox ?? (geometry.computeBoundingBox(), geometry.boundingBox), long = (box.max.z - box.min.z) * unit;
  assert.ok(long > 50 && long < 58, `${long.toFixed(1)} long`);
  for (const [x, y, z, w, h, l] of plan.boxes) assert.ok(Math.hypot(Math.abs(x) + w, Math.abs(y) + h, Math.abs(z) + l) <= plan.radius + 0.5, `a box ${x}, ${y}, ${z} reaches past its radius`);
  assert.ok(position.count / 3 < 8000, `${position.count / 3} triangles`);
});

test('the sim has a part at each fitting that can be shot off, in their order: its nose guns, three engines, four masts, its tail gun', () => {
  const { parts } = standing();
  assert.deepEqual(parts.map((p) => p.role), ['nose', 'drive', 'drive', 'drive', 'veilmast', 'veilmast', 'veilmast', 'veilmast', 'tailgun']);
  parts.forEach((p, i) => {
    assert.equal(p.role, fittings[i].kind, 'first of all its fittings, as the picture reads them');
    assert.ok(p.flight.position.distanceTo(new V(...fittings[i].at)) < 3, `${fittings[i].name} is ${p.flight.position.distanceTo(new V(...fittings[i].at)).toFixed(1)} from where its part is`);
  });
});

test('a shot that looks like a hit is one, never later than it looks: its hull and its parts are hit a little wider than they are drawn', () => {
  const { host, parts } = standing(), solid = new THREE.BufferGeometry(), at = [];
  for (let v = 0; v < position.count; v += 3) if (act.getY(v) !== WHEN.gone) for (let i = v; i < v + 3; i++) at.push(position.getX(i) * unit, position.getY(i) * unit, position.getZ(i) * unit);
  solid.setAttribute('position', new THREE.Float32BufferAttribute(at, 3));
  const mesh = new THREE.Mesh(solid, new THREE.MeshBasicMaterial({ side: THREE.DoubleSide })), rng = createRng(4), ray = new THREE.Raycaster();
  let near = 0, all = 0, missed = 0, late = 0;
  for (let i = 0; i < 400; i++) {
    const from = new V(rng.range(-1, 1), rng.range(-0.6, 0.6), rng.range(-1, 1)).setLength(200), to = new V(rng.range(-9, 9), rng.range(-3, 2), rng.range(-20, 20)), end = to.clone().sub(from).setLength(400).add(from);
    ray.set(from, to.clone().sub(from).normalize());
    const seen = ray.intersectObject(mesh)[0]?.distance;
    if (seen === undefined) continue;
    all++;
    const hits = [host, ...parts].map((s) => shipHit(s, from, end, 0, 0.9)).filter((t) => t !== null);
    const after = 400 * Math.min(...hits) - seen; // units past the plate it is seen to meet
    if (!hits.length) missed++;
    else if (after > 3) late++;
    else if (after > -3) near++;
  }
  assert.ok(all > 200 && (missed + late) / all < 0.02, `${missed} of ${all} shots that look like hits go through, ${late} go in deep`);
  assert.ok(near / all > 0.55, `${near} of ${all} within 3`);
});

test('its hull moves as it flies, and an engine shot off takes what moved with it', () => {
  const ship = createWarship(GHOST), { uTurn, uAt } = ship.hull.material.userData.u, still = uTurn.value.map((q) => q.clone());
  assert.ok(moving.length >= 11, `${moving.length} moving parts`);
  for (let i = 0; i < 60; i++) ship.fly({ ...restState(), pitch: 1, roll: 1, boost: 1 }, 1 / 60);
  ship.pose();
  assert.ok(uTurn.value.filter((q, i) => still[i] && q.angleTo(still[i]) > 0.02).length >= 6, 'its flaps, rudders and foreplanes turn');
  const i = moving.findIndex((p) => p.name === 'left engine');
  const mouth = ship.stood(LINES[0].at, LINES[0].rides, new V());
  assert.ok(mouth.distanceTo(new V(...LINES[0].at)) < 4, `its mouth is ${mouth.distanceTo(new V(...LINES[0].at)).toFixed(1)} from where it is at rest`);
  assert.ok(uAt.value[i].w > -1.5, 'its left engine is on it');
  ship.hurt('engine-1');
  ship.pose();
  assert.ok(uAt.value[i].w < -1.5, 'its left engine is gone');
  ship.dispose();
});

test('its veil comes from the nose aft over a second, stands still in the dark, and draws off forward as it strikes', () => {
  const at = (mode, t, far = 200, since = Infinity, lifts = true) => ({ ...veilOf({ mode, t, lifts }, far, since, {}) });
  assert.equal(at('hunt', 3).aft, null, 'none on it as it hunts');
  const run = [0.2, 0.4, 0.6, 0.8, 1].map((t) => at('fade', t * FADE));
  for (let i = 1; i < run.length; i++) assert.ok(run[i].aft > run[i - 1].aft, 'further aft all the way');
  assert.equal(run.at(-1).out, 1, 'nothing at all by its end');
  assert.equal(at('dark', 2).out, 1, 'and nothing far off in the dark');
  const back = [0.1, 0.4, 0.7].map((t) => at('strike', t).aft);
  assert.ok(back[0] > back[1] && back[1] > back[2] && at('strike', 0.8).aft === null, `${back}`);
  assert.equal(at('strike', 0.1, 200, Infinity, false).aft, null, 'none on a strike in plain sight');
});

test('in the dark a faint edge of it shows close by, and where a shot of yours has just landed', () => {
  assert.equal(glimpse(120, Infinity), 0);
  assert.ok(glimpse(40, Infinity) >= 0.2 && glimpse(40, Infinity) <= 0.3);
  assert.ok(glimpse(60, Infinity) > 0 && glimpse(60, Infinity) < glimpse(50, Infinity));
  assert.ok(glimpse(300, 0.05) > 0.1 && glimpse(300, 0.4) === 0);
});

test('a veiled hull is drawn as its depth and its edges, a sound one as any warship', () => {
  const ship = createWarship(GHOST), shown = () => ship.object.children.filter((o) => o.visible && o !== ship.flame).length;
  assert.deepEqual([ship.hull.visible, shown()], [true, 1]);
  ship.veil(0);
  assert.deepEqual([ship.hull.visible, shown()], [false, 2]);
  ship.veil(1e3, 1);
  assert.equal(shown(), 0, 'nothing at all once it is out');
  ship.veil(null);
  assert.deepEqual([ship.hull.visible, shown()], [true, 1]);
  ship.dispose();
});

test('it breaks into its two side hulls and its middle: every plate in one of them', () => {
  const ship = createWarship(GHOST), pieces = ship.breakUp(), seen = new Uint8Array(position.count / 3);
  assert.equal(pieces.length, 3);
  assert.equal(plan.breaks.length, 3, 'as many as the sim has');
  pieces.forEach(({ object, at }, n) => {
    const { index } = object.children[0].geometry;
    for (let i = 0; i < index.count; i += 3) seen[index.getX(i) / 3]++;
    assert.ok(at.distanceTo(new V(...plan.breaks[n].center)) < 14, `piece ${n} is ${at.distanceTo(new V(...plan.breaks[n].center)).toFixed(0)} from where the sim has it`);
  });
  assert.ok(seen.every((n) => n === 1));
  ship.dispose();
});
