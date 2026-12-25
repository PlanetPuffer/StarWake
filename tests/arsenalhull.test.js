// The Arsenal's hull as the sim has it (gen/warships/arsenal.js arsenalPlan): its parts stand where they are drawn, every
// missile has a mouth, what is hit is what is seen, and it breaks in two where it is cut.
import { test } from 'node:test';
import assert from 'node:assert/strict';
import * as THREE from 'three';
import { ARSENAL, CUTS } from '../src/gen/warships/arsenal.js';
import { HOW, WHEN } from '../src/gen/warships/fittings.js';
import { createWarship, makeShapes, shapeMade, shapeOf, wantShape } from '../src/render/warship.js';
import { createRng } from '../src/core/rng.js';
import { planShip } from '../src/gen/shipplan.js';
import { bossParts } from '../src/sim/bossparts.js';
import { createMount, hullGap, hullOf, pin, shipHit } from '../src/sim/boss.js';
import { DOORS, FRAMES, RELOAD, sideOf } from '../src/sim/launchdoors.js';
import { ON_AIM, createPivots, gunPoint, pivotPoint, restOf, turnPivot } from '../src/sim/pivots.js';
import { aimed } from '../src/render/warshipview.js';

globalThis.document ??= { createElement: () => ({ getContext: () => new Proxy({}, { get: () => () => {} }) }) };

const V = THREE.Vector3, { unit } = ARSENAL;
const plan = planShip(createRng(1), 'arsenal');
const { geometry } = shapeOf(ARSENAL), { position, act, part } = geometry.attributes;

/** The ship as the sim stands it at the origin, its parts pinned on. */
function standing() {
  const host = { role: 'arsenal', plan, hull: hullOf(plan), radius: plan.radius, flight: { position: new V(), quaternion: new THREE.Quaternion(), velocity: new V() } };
  const parts = bossParts(plan, 1).map((p) => {
    const ship = { role: p.role, plan: p.plan, radius: p.plan.radius, hull: hullOf(p.plan), pivots: createPivots(p.plan), flight: { position: new V(), quaternion: new THREE.Quaternion(), velocity: new V() } };
    ship.mount = createMount(host, p.mount);
    pin(ship);
    return ship;
  });
  return { host, parts };
}

test('the sim has a part at each fitting that can be shot off, in their order, each frame its own number', () => {
  const { parts } = standing(), { fittings } = ARSENAL;
  assert.deepEqual(parts.map((p) => p.role), fittings.filter((f) => !['reload', 'break'].includes(f.kind)).map((f) => f.kind));
  assert.deepEqual(parts.map((p) => p.role), fittings.slice(0, parts.length).map((f) => f.kind), 'first of all its fittings, as the picture reads them');
  assert.deepEqual(['frame', 'hatch', 'rockets', 'turret'].map((k) => parts.filter((p) => p.role === k).length), [6, 2, 2, 4]);
  parts.forEach((p, i) => assert.ok(p.flight.position.distanceTo(new V(...fittings[i].at)) < 6, `${fittings[i].name} is where its part is`));
  const frames = parts.filter((p) => p.role === 'frame');
  assert.deepEqual(frames.map((p) => p.mount.door), [0, 1, 2, 3, 4, 5]);
  assert.ok(parts.every((p) => p.role === 'frame' || p.mount.door === null));
  frames.forEach((p, i) => assert.equal(Math.sign(p.flight.position.x), sideOf(i), 'on the side the rules have it'));
  for (const side of [0, 3]) assert.ok(frames[side].flight.position.z < frames[side + 1].flight.position.z && frames[side + 1].flight.position.z < frames[side + 2].flight.position.z, 'from bow to stern');
});

test('a part is hit where it is drawn: its solid holds its fitting, and not much more', () => {
  const { parts } = standing(), p = new V();
  parts.forEach((ship, i) => {
    if (ship.role === 'turret') return; // its guns: the next test
    const { min, max } = ship.hull, turn = ship.flight.quaternion.clone().invert(), seen = new THREE.Box3();
    for (let v = 0; v < position.count; v++) if (act.getX(v) === i && act.getY(v) === WHEN.whole) seen.expandByPoint(p.fromBufferAttribute(position, v).multiplyScalar(unit).sub(ship.flight.position).applyQuaternion(turn));
    for (const axis of ['x', 'z']) assert.ok(Math.abs((max[axis] - min[axis]) - (seen.max[axis] - seen.min[axis])) < 6, `${ARSENAL.fittings[i].name}: ${(max[axis] - min[axis]).toFixed(1)} along ${axis}, drawn ${(seen.max[axis] - seen.min[axis]).toFixed(1)}`);
    assert.ok(max.y > seen.max.y - 3, `${ARSENAL.fittings[i].name} is not buried`);
  });
});

test("a turret's shot leaves the mouth that is drawn, however it is turned", () => {
  const ship = createWarship(ARSENAL), { parts } = standing(), p = new V(), { uAt, uTurn, uSlide } = ship.hull.material.userData.u;
  parts.forEach((gun, i) => {
    if (gun.role !== 'turret') return;
    for (const [yaw, pitch] of [[0, 0], [0.9, 0.5], [-1.1, 0.1]]) {
      Object.assign(gun.pivots[0], { yaw, pitch });
      const { name } = ARSENAL.fittings[i], want = gun.plan.guns.map((_, g) => gunPoint(gun, g, new V())), near = want.map(() => Infinity);
      aimed(ARSENAL.fittings[i], gun.pivots[0], ship.fittings[name]);
      ship.pose();
      for (let v = 0; v < position.count; v++) {
        if (act.getX(v) !== i || act.getY(v) !== WHEN.whole || part.getX(v) < 0) continue;
        p.fromBufferAttribute(position, v);
        for (let k = part.getX(v); k >= 0; k = uAt.value[k].w) p.sub(uAt.value[k]).add(uSlide.value[k]).applyQuaternion(uTurn.value[k]).add(uAt.value[k]);
        p.multiplyScalar(unit);
        want.forEach((w, k) => { near[k] = Math.min(near[k], w.distanceTo(p)); });
      }
      for (const d of near) assert.ok(d < 3, `${name} at ${yaw}, ${pitch}: its mouth is ${d.toFixed(1)} off`);
    }
  });
  ship.dispose();
});

test('wherever you are but over its stern, a turret bears on you with its muzzle clear of the hull: level with it too', () => {
  const { host, parts } = standing(), guns = parts.filter((p) => p.role === 'turret'), way = new V();
  /** Whether `gun` may fire at `at`: inside its mount's cone, its barrels on it, no muzzle in the hull (ai.js turret). */
  const bears = (gun, at) => {
    way.copy(at).sub(gun.flight.position).normalize();
    if (way.dot(gun.mount.up) <= gun.mount.cone) return false;
    for (let k = 0; k < 200; k++) if (turnPivot(gun, 0, way.copy(at).sub(pivotPoint(gun, 0, new V())).normalize(), 0.1) < ON_AIM) return gun.plan.guns.some((_, g) => hullGap(host, gunPoint(gun, g, new V())) > 0);
    return false;
  };
  for (const off of [250, 480]) for (const up of [-300, -120, -40, -15, 0, 15, 40, 120, 300]) for (let k = 0; k < 24; k++) {
    const at = new V(Math.sin((k * Math.PI) / 12) * off, up, -Math.cos((k * Math.PI) / 12) * off);
    if (up > 0 && k >= 9 && k <= 15) continue; // over its stern quarters: its bridge stands before the one gun on its deck
    assert.ok(guns.some((g) => bears(g, at)), `${off} off, ${15 * k}° round from the bow, ${up} up: nothing bears`);
  }
  for (const g of guns) assert.ok(Math.abs(hullGap(host, g.mount.offset)) < 0.5 * g.radius, 'and each stands on the hull');
});

test('every missile has a mouth of its own, over the one drawn there, in the order they are drawn to go: the frames, then the reload hatch', () => {
  assert.equal(plan.guns.length, FRAMES * DOORS + RELOAD.rounds);
  assert.deepEqual(plan.pivots.map((p) => p.guns.length), [...Array(FRAMES).fill(DOORS), RELOAD.rounds]);
  const { host } = standing(), banks = ARSENAL.fittings.filter((f) => f.kind === 'frame' || f.kind === 'reload'), p = new V();
  for (const [k, { face, guns }] of plan.pivots.entries()) {
    const { name, normal } = banks[k], dial = ARSENAL.fittings.indexOf(banks[k]), out = new V(...face), drawn = new Map(); // its missiles, by when each goes
    for (let v = 0; v < position.count; v++) {
      if (act.getX(v) !== dial || act.getZ(v) !== HOW.round) continue;
      const goes = act.getW(v);
      if (!drawn.has(goes)) drawn.set(goes, new THREE.Box3());
      drawn.get(goes).expandByPoint(p.fromBufferAttribute(position, v).multiplyScalar(unit));
    }
    const missiles = [...drawn].sort(([a], [b]) => a - b).map(([, box]) => box.getCenter(new V()));
    assert.equal(missiles.length, guns.length, name);
    assert.ok(out.distanceTo(new V(...normal).normalize()) < 1e-3 && new V(0, 0, -1).applyQuaternion(restOf(plan.pivots[k])).distanceTo(out) < 1e-3, `${name}: they leave straight out of it`);
    guns.forEach((g, i) => {
      const mouth = new V(...plan.guns[g]), off = mouth.clone().sub(missiles[i]), ahead = off.dot(out);
      assert.ok(ahead > 0 && ahead < 10 && off.addScaledVector(out, -ahead).length() < 2, `${name}: mouth ${i} is over its missile`);
      assert.ok(hullGap(host, mouth) > 0, `${name}: mouth ${i} is ${(-hullGap(host, mouth)).toFixed(1)} in the hull`);
    });
  }
});

test('what is hit is what is drawn: most shots at it from all round meet its hull within 8 of its plates', () => {
  const { host, parts } = standing(), solid = new THREE.BufferGeometry(), at = [];
  for (let v = 0; v < position.count; v += 3) if (act.getY(v) !== WHEN.gone && part.getX(v) < 0) for (let i = v; i < v + 3; i++) at.push(position.getX(i) * unit, position.getY(i) * unit, position.getZ(i) * unit);
  solid.setAttribute('position', new THREE.Float32BufferAttribute(at, 3));
  const mesh = new THREE.Mesh(solid, new THREE.MeshBasicMaterial({ side: THREE.DoubleSide })), rng = createRng(4), ray = new THREE.Raycaster();
  let near = 0, all = 0;
  for (let i = 0; i < 80; i++) {
    const from = new V(rng.range(-1, 1), rng.range(-1, 1), rng.range(-1, 1)).setLength(400), to = new V(rng.range(-18, 18), rng.range(-18, 18), rng.range(-118, 110)), end = to.clone().sub(from).setLength(900).add(from);
    ray.set(from, to.clone().sub(from).normalize());
    const seen = ray.intersectObject(mesh)[0]?.distance, hits = [host, ...parts].map((s) => shipHit(s, from, end, 0, 0.9)).filter((t) => t !== null);
    if (seen === undefined || hits.length === 0) continue;
    all++;
    if (Math.abs(900 * Math.min(...hits) - seen) < 8) near++;
  }
  assert.ok(all > 65 && near / all > 0.75, `${near} of ${all}`);
});

test('it is made in slices, ready for its fight, and the same as made at once', () => {
  const design = { ...ARSENAL };
  wantShape(design);
  let slices = 1;
  while (makeShapes(0)) slices++;
  assert.ok(slices > 60 && shapeMade(design), `${slices} slices`);
  assert.equal(shapeOf(design).geometry.attributes.position.count, position.count);
});

test('it breaks in two at its cut: every plate in one half, and no frame of doors split', () => {
  const ship = createWarship(ARSENAL), pieces = ship.breakUp(), { attributes } = ship.hull.geometry, seen = new Uint8Array(position.count / 3), edges = [-Infinity, ...CUTS, Infinity];
  assert.equal(pieces.length, 2);
  assert.equal(plan.breaks.length, 2, 'as many as the sim has');
  pieces.forEach(({ object, at }, n) => {
    const { index } = object.children[0].geometry;
    let past = 0;
    for (let i = 0; i < index.count; i++) {
      const v = index.getX(i);
      if (i % 3 === 0) seen[v / 3]++;
      if (attributes.act.getX(v) < 0) past = Math.max(past, edges[n] - unit * position.getZ(v), unit * position.getZ(v) - edges[n + 1]);
    }
    assert.ok(past < 8, `half ${n}: a plate ${past.toFixed(0)} past the cut`);
    assert.ok(at.distanceTo(new V(...plan.breaks[n].center)) < 25, `half ${n} is ${at.distanceTo(new V(...plan.breaks[n].center)).toFixed(0)} from where the sim has it`);
  });
  assert.ok(seen.every((n) => n === 1));
  for (const f of ARSENAL.fittings.filter((x) => x.kind === 'frame')) assert.ok(CUTS.every((z) => Math.abs(z - f.at[2]) > f.size[0] / 2), `${f.name} is whole`);
  ship.dispose();
});
