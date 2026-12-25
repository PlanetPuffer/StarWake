// The Storm Fort's hull as the sim has it (gen/warships/stormfort.js stormfortPlan): its parts stand where they are drawn,
// what is hit is what is seen, its gates and the lane inside it can be flown, and it breaks into its ring's thirds and its keep.
import { test } from 'node:test';
import assert from 'node:assert/strict';
import * as THREE from 'three';
import { CRADLES, STORMFORT } from '../src/gen/warships/stormfort.js';
import { WHEN } from '../src/gen/warships/fittings.js';
import { buildSlices, get, pending, want } from '../src/render/kitbuild.js';
import { createWarship } from '../src/render/warship.js';
import { createRng } from '../src/core/rng.js';
import { planShip } from '../src/gen/shipplan.js';
import { bossParts } from '../src/sim/bossparts.js';
import { createMount, hullGap, hullOf, pin, shipHit, solidContact } from '../src/sim/boss.js';
import { createPivots, gunPoint } from '../src/sim/pivots.js';
import { aimed } from '../src/render/warshipview.js';

globalThis.document ??= { createElement: () => ({ getContext: () => new Proxy({}, { get: () => () => {} }) }) };

const V = THREE.Vector3, { unit, fittings } = STORMFORT, THIRD = (2 * Math.PI) / 3;
const plan = planShip(createRng(1), 'stormfort');
const { geometry } = get({ warship: STORMFORT }, true), { position, act, part } = geometry.attributes;

/** The fort as the sim stands it at the origin, its parts pinned on. */
function standing() {
  const host = { role: 'stormfort', plan, hull: hullOf(plan), radius: plan.radius, flight: { position: new V(), quaternion: new THREE.Quaternion(), velocity: new V() } };
  const parts = bossParts(plan, 1).map((p) => {
    const ship = { role: p.role, plan: p.plan, radius: p.plan.radius, hull: hullOf(p.plan), pivots: createPivots(p.plan), flight: { position: new V(), quaternion: new THREE.Quaternion(), velocity: new V() } };
    ship.mount = createMount(host, p.mount);
    pin(ship);
    return ship;
  });
  return { host, parts };
}

test('the sim has a part at each fitting that can be shot off, in their order: six great coils, six spear guns', () => {
  const { parts } = standing();
  assert.deepEqual(parts.map((p) => p.role), [...Array(6).fill('stormcoil'), ...Array(6).fill('speargun')]);
  parts.forEach((p, i) => {
    assert.equal(p.role, fittings[i].kind, 'first of all its fittings, as the picture reads them');
    assert.ok(p.flight.position.distanceTo(new V(...fittings[i].at)) < 6, `${fittings[i].name} is where its part is`);
  });
});

test('a coil is hit where its stack is drawn', () => {
  const { parts } = standing(), p = new V();
  parts.forEach((ship, i) => {
    if (ship.role !== 'stormcoil') return; // a gun's: the next test
    const { min, max } = ship.hull, turn = ship.flight.quaternion.clone().invert(), seen = new THREE.Box3();
    for (let v = 0; v < position.count; v++) if (act.getX(v) === i && act.getY(v) === WHEN.whole) seen.expandByPoint(p.fromBufferAttribute(position, v).multiplyScalar(unit).sub(ship.flight.position).applyQuaternion(turn));
    for (const axis of ['x', 'z']) assert.ok(Math.abs((max[axis] - min[axis]) - (seen.max[axis] - seen.min[axis])) < 10, `${fittings[i].name}: ${(max[axis] - min[axis]).toFixed(1)} along ${axis}, drawn ${(seen.max[axis] - seen.min[axis]).toFixed(1)}`);
    assert.ok(Math.abs(max.y - seen.max.y) < 6, `${fittings[i].name}: its head at ${max.y.toFixed(1)}, drawn ${seen.max.y.toFixed(1)}`);
  });
});

test("a spear leaves the muzzle that is drawn, however its gun is turned", () => {
  const ship = createWarship(STORMFORT), { parts } = standing(), p = new V(), { uAt, uTurn, uSlide } = ship.hull.material.userData.u;
  parts.forEach((gun, i) => {
    if (gun.role !== 'speargun') return;
    for (const [yaw, pitch] of [[0, 0], [0.9, 0.5], [-2.1, 1.2]]) {
      Object.assign(gun.pivots[0], { yaw, pitch });
      const { name } = fittings[i], mouth = gunPoint(gun, 0, new V());
      let near = Infinity;
      aimed(fittings[i], gun.pivots[0], ship.fittings[name]);
      ship.pose();
      for (let v = 0; v < position.count; v++) {
        if (act.getX(v) !== i || act.getY(v) !== WHEN.whole || part.getX(v) < 0) continue;
        p.fromBufferAttribute(position, v);
        for (let k = part.getX(v); k >= 0; k = uAt.value[k].w) p.sub(uAt.value[k]).add(uSlide.value[k]).applyQuaternion(uTurn.value[k]).add(uAt.value[k]);
        near = Math.min(near, mouth.distanceTo(p.multiplyScalar(unit)));
      }
      assert.ok(near < 5, `${name} at ${yaw}, ${pitch}: its muzzle is ${near.toFixed(1)} off`);
    }
  });
  ship.dispose();
});

test('what is hit is what is drawn: most shots at it from all round meet its hull within 10 of its plates', () => {
  const { host, parts } = standing(), solid = new THREE.BufferGeometry(), at = [];
  for (let v = 0; v < position.count; v += 3) if (act.getY(v) !== WHEN.gone && part.getX(v) < 0) for (let i = v; i < v + 3; i++) at.push(position.getX(i) * unit, position.getY(i) * unit, position.getZ(i) * unit);
  solid.setAttribute('position', new THREE.Float32BufferAttribute(at, 3));
  const mesh = new THREE.Mesh(solid, new THREE.MeshBasicMaterial({ side: THREE.DoubleSide })), rng = createRng(4), ray = new THREE.Raycaster();
  let near = 0, all = 0, sure = 0, asked = 0;
  for (let i = 0; i < 160; i++) {
    const a = rng.range(0, 6.3), from = new V(rng.range(-1, 1), rng.range(-0.8, 0.8), rng.range(-1, 1)).setLength(500), to = i % 3 ? new V(-Math.sin(a) * 175, rng.range(-18, 18), -Math.cos(a) * 175) : new V(rng.range(-25, 25), rng.range(-50, 60), rng.range(-25, 25));
    const end = to.clone().sub(from).setLength(1100).add(from);
    ray.set(from, to.clone().sub(from).normalize());
    const seen = ray.intersectObject(mesh)[0]?.distance, hits = [host, ...parts].map((s) => shipHit(s, from, end, 0, 0.9)).filter((t) => t !== null);
    asked++;
    if ((seen === undefined) === (hits.length === 0)) sure++;
    if (seen === undefined || hits.length === 0) continue;
    all++;
    if (Math.abs(1100 * Math.min(...hits) - seen) < 10) near++;
  }
  assert.ok(all > 100 && near / all > 0.7, `${near} of ${all}`);
  assert.ok(sure / asked > 0.93, `${sure} of ${asked} hit or miss as they look`);
});

test('its three gates and the lane round its keep are open: a ship flies in one, round, over and under the bridges, and out of another', () => {
  const { host } = standing(), at = new V(), clear = (p, room, what) => assert.ok(hullGap(host, p) > room, `${what}: ${hullGap(host, p).toFixed(1)} to its hull`);
  for (let k = 0; k < 3; k++) {
    const a = (k + 0.5) * THIRD;
    for (let r = 110; r < 260; r += 10) clear(at.set(-Math.sin(a) * r, 0, -Math.cos(a) * r), 10, `gate ${k + 1}, ${r} out`);
  }
  for (let a = 0; a < 6.28; a += 0.05) for (const y of [26, -26]) clear(at.set(-Math.sin(a) * 114, y, -Math.cos(a) * 114), 12, `the lane at ${a.toFixed(2)}, ${y} up`);
});

test('its walls\' rods all leave the same way round the ring', () => {
  for (const { p: [x, , z], ahead: [ax, , az] } of CRADLES) assert.ok((ax * z - az * x) / Math.hypot(x, z) > 0.8, `${(ax * z - az * x) / Math.hypot(x, z)} of its way is along the ring`);
});

test('it is made in slices, and drawn in two draws of no more than 90,000 triangles', () => {
  const design = { ...STORMFORT };
  want({ warship: design }, true);
  let slices = 0;
  for (; pending() > 0; slices++) buildSlices(0);
  assert.ok(slices > 60, `${slices} slices`);
  assert.equal(get({ warship: design }, true).geometry.attributes.position.count, position.count);
  assert.ok(position.count / 3 < 90000, `${position.count / 3} triangles`);
});

test('it breaks into its ring\'s thirds and its keep: every plate in one of them, no bastion split', () => {
  const ship = createWarship(STORMFORT), pieces = ship.breakUp(), { attributes } = ship.hull.geometry, seen = new Uint8Array(position.count / 3);
  assert.equal(pieces.length, 4);
  assert.equal(plan.breaks.length, 4, 'as many as the sim has');
  pieces.forEach(({ object, at }, n) => {
    const { index } = object.children[0].geometry;
    for (let i = 0; i < index.count; i++) {
      const v = index.getX(i);
      if (i % 3 === 0) seen[v / 3]++;
      if (attributes.act.getX(v) >= 0) continue;
      const x = position.getX(v) * unit, z = position.getZ(v) * unit, r = Math.hypot(x, z);
      if (n === 3) { assert.ok(r < 95, `a plate ${r.toFixed(0)} out goes with the keep`); continue; }
      let off = Math.atan2(-x, -z) - n * THIRD;
      off -= Math.round(off / (2 * Math.PI)) * 2 * Math.PI;
      assert.ok(Math.abs(off) * r < (THIRD / 2) * r + 12, `third ${n}: a plate ${(Math.abs(off) * r).toFixed(0)} round`);
    }
    assert.ok(at.distanceTo(new V(...plan.breaks[n].center)) < 60, `piece ${n} is ${at.distanceTo(new V(...plan.breaks[n].center)).toFixed(0)} from where the sim has it`);
  });
  assert.ok(seen.every((n) => n === 1));
  ship.dispose();
});

test('a ship in the corner of a great coil and the deck is pushed out past the coil, never back down onto the deck', () => {
  const { host, parts } = standing(), coil = parts[0], out = new V(), pad = 3;
  const up = coil.mount.up, across = new V(1, 0, 0).applyQuaternion(coil.flight.quaternion), along = new V(0, 0, 1).applyQuaternion(coil.flight.quaternion);
  let tried = 0;
  for (const way of [across, along]) for (const s of [1, -1]) for (let down = 20; down < 60; down += 1) {
    const at = coil.flight.position.clone().addScaledVector(up, -down).addScaledVector(way, s * 12);
    if (hullGap(host, at) < 0 || solidContact(coil, coil.hull.solids[0], at, out, pad) >= pad) continue;
    tried++;
    assert.ok(Math.abs(out.dot(up)) < 0.5, `${down} down its coil it is pushed ${out.dot(up).toFixed(2)} along it`);
  }
  assert.ok(tried > 20, `${tried} places`);
});
