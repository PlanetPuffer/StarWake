// The Dreadnought's hull (gen/warships/dreadnought.js): what each of its forms carries, that what the sim hits, aims and
// fires is what is drawn, and what comes off it and how it breaks (render/warship.js).
import { test } from 'node:test';
import assert from 'node:assert/strict';
import * as THREE from 'three';
import { CUTS, DREADNOUGHTS, FITS, dreadnoughtPlan } from '../src/gen/warships/dreadnought.js';
import { WHEN } from '../src/gen/warships/fittings.js';
import { buildSlices, get, peek, pending, want } from '../src/render/kitbuild.js';
import { createWarship } from '../src/render/warship.js';
import { DIALS, SITES } from '../src/render/warshipshape.js';
import { PARTS } from '../src/gen/shipkit/kit.js';
import { createRng } from '../src/core/rng.js';
import { planShip } from '../src/gen/shipplan.js';
import { bossParts } from '../src/sim/bossparts.js';
import { createMount, hullGap, hullOf, pin, shipHit } from '../src/sim/boss.js';
import { createPivots, gunPoint } from '../src/sim/pivots.js';
import { aimed } from '../src/render/warshipview.js';

const shapeOf = (design) => get({ warship: design }, true);

globalThis.document ??= { createElement: () => ({ getContext: () => new Proxy({}, { get: () => () => {} }) }) };

const FORMS = [1, 2, 3], V = THREE.Vector3;
const count = (fit, kind) => DREADNOUGHTS[fit].fittings.filter((f) => f.kind === kind).length;

/** The ship in form `fit` as the sim stands it at the origin, its parts pinned on. */
function standing(fit) {
  const plan = planShip(createRng(1), 'dreadnought', null, null, 1, fit);
  const host = { role: 'dreadnought', plan, hull: hullOf(plan), radius: plan.radius, flight: { position: new V(), quaternion: new THREE.Quaternion(), velocity: new V() } };
  const parts = bossParts(plan, 1).map((p) => {
    const ship = { role: p.role, plan: p.plan, radius: p.plan.radius, hull: hullOf(p.plan), pivots: createPivots(p.plan), flight: { position: new V(), quaternion: new THREE.Quaternion(), velocity: new V() } };
    ship.mount = createMount(host, p.mount);
    pin(ship);
    return ship;
  });
  return { host, parts };
}

test('each form carries more: great guns, slabs that come off, always three racks and four small turrets', () => {
  assert.deepEqual(FORMS.map((f) => count(f, 'gun') / 2), [3, 4, 5]);
  assert.deepEqual(FORMS.map((f) => count(f, 'slab') / 2), [2, 3, 4]);
  for (const f of FORMS) assert.deepEqual([count(f, 'rack'), count(f, 'turret'), count(f, 'core'), count(f, 'prow'), count(f, 'break')], [3, 4, 1, 2, CUTS.length]);
  assert.deepEqual(FITS[1].guns, [0, 2, 4]);
});

test('it is one length in every form, 425, and there is room in the shader for all it carries', () => {
  for (const f of FORMS) {
    const design = DREADNOUGHTS[f], { geometry, parts } = shapeOf(design), { position, act } = geometry.attributes, box = new THREE.Box3(), p = new V();
    for (let v = 0; v < position.count; v++) if (act.getY(v) !== WHEN.gone) box.expandByPoint(p.fromBufferAttribute(position, v));
    const long = 10 * (box.max.z - box.min.z);
    assert.ok(Math.abs(long - 425) < 25, `form ${f}: ${long.toFixed(0)} long`);
    assert.ok(design.fittings.length <= DIALS && design.fittings.length + design.scars.length <= SITES && parts.length <= PARTS);
    assert.ok(position.count / 3 < 74000, `form ${f}: ${position.count / 3} triangles`);
  }
});

test('the sim has a part at each of its fittings that works, in their order, and none at its prow or its breaks', () => {
  const roles = { gun: 'broadside', slab: 'slab', rack: 'rack', turret: 'turret', core: 'core' };
  for (const f of FORMS) {
    const { parts } = standing(f), fittings = DREADNOUGHTS[f].fittings;
    assert.deepEqual(parts.map((p) => p.role), fittings.slice(0, parts.length).map((x) => roles[x.kind]));
    assert.deepEqual([...new Set(fittings.slice(parts.length).map((x) => x.kind))], ['prow', 'break']);
    parts.forEach((p, i) => assert.ok(p.flight.position.distanceTo(new V(...fittings[i].at)) < 12, `form ${f}: ${fittings[i].name} is where its part is`));
  }
});

test("a gun's shot leaves the mouth that is drawn, however it is turned", () => {
  const design = DREADNOUGHTS[3], ship = createWarship(design), { geometry } = shapeOf(design), { position, act, part } = geometry.attributes, { parts } = standing(3), p = new V();
  const { uAt, uTurn, uSlide } = ship.hull.material.userData.u;
  parts.forEach((gun, i) => {
    if (!gun.plan.pivots) return;
    for (const [yaw, pitch] of [[0, 0], [0.9, 0.5], [-1.1, -0.05]]) {
      Object.assign(gun.pivots[0], { yaw, pitch });
      const { name } = design.fittings[i], f = ship.fittings[name], want = gun.plan.guns.map((_, g) => gunPoint(gun, g, new V()));
      aimed(design.fittings[i], gun.pivots[0], f);
      ship.pose();
      const near = want.map(() => Infinity);
      for (let v = 0; v < position.count; v++) {
        if (act.getX(v) !== i || act.getY(v) !== WHEN.whole || part.getX(v) < 0) continue;
        p.fromBufferAttribute(position, v);
        for (let k = part.getX(v); k >= 0; k = uAt.value[k].w) p.sub(uAt.value[k]).add(uSlide.value[k]).applyQuaternion(uTurn.value[k]).add(uAt.value[k]);
        p.multiplyScalar(design.unit);
        want.forEach((w, k) => { near[k] = Math.min(near[k], w.distanceTo(p)); });
      }
      for (const d of near) assert.ok(d < 3, `${name} at ${yaw}, ${pitch}: its mouth is ${d.toFixed(1)} off`);
    }
  });
  ship.dispose();
});

test('what is hit is what is drawn: most shots at it from all round meet its hull within 8 of its plates', () => {
  const { host, parts } = standing(3), { geometry } = shapeOf(DREADNOUGHTS[3]), { position, act } = geometry.attributes, turn = createWarship(DREADNOUGHTS[3]);
  const solid = new THREE.BufferGeometry(), at = [];
  for (let v = 0; v < position.count; v += 3) if (act.getY(v) !== WHEN.gone && geometry.attributes.part.getX(v) < 0) for (let i = v; i < v + 3; i++) at.push(position.getX(i) * 10, position.getY(i) * 10, position.getZ(i) * 10);
  solid.setAttribute('position', new THREE.Float32BufferAttribute(at, 3));
  const mesh = new THREE.Mesh(solid, new THREE.MeshBasicMaterial({ side: THREE.DoubleSide })), rng = createRng(4), ray = new THREE.Raycaster();
  let near = 0, all = 0;
  for (let i = 0; i < 60; i++) {
    const from = new V(rng.range(-1, 1), rng.range(-1, 1), rng.range(-1, 1)).setLength(500), to = new V(rng.range(-24, 24), rng.range(-30, 24), rng.range(-180, 170)), end = to.clone().sub(from).setLength(1100).add(from);
    ray.set(from, to.clone().sub(from).normalize());
    const seen = ray.intersectObject(mesh)[0]?.distance, hits = [host, ...parts].map((s) => shipHit(s, from, end, 0, 0.9)).filter((t) => t !== null);
    if (seen === undefined || hits.length === 0) continue;
    all++;
    if (Math.abs(1100 * Math.min(...hits) - seen) < 8) near++;
  }
  turn.dispose();
  assert.ok(all > 50 && near / all > 0.6, `${near} of ${all}`);
});

test('with its prow gone the sim has the bare barrel in its place, inside where the prow was', () => {
  const { host } = standing(2), bare = { ...host, hull: hullOf({ boxes: host.plan.bared }) };
  assert.ok(hullGap(host, new V(22, 0, -150)) < 0 && hullGap(bare, new V(22, 0, -160)) > 5);
  assert.ok(hullGap(bare, new V(0, -3, -200)) < 0, 'the barrel is still there');
});

test('it is made in slices, ready for its fight, and the same as made at once', () => {
  const design = { ...DREADNOUGHTS[1] };
  assert.equal(peek({ warship: design }, true), null);
  want({ warship: design }, true);
  let slices = 0;
  for (; pending() > 0; slices++) buildSlices(0);
  assert.ok(slices > 60 && peek({ warship: design }, true), `${slices} slices`);
  assert.equal(shapeOf(design).geometry.attributes.position.count, shapeOf(DREADNOUGHTS[1]).geometry.attributes.position.count);
});

test('a slab thrown off is that slab, about its own middle, and leaves its wound', () => {
  const ship = createWarship(DREADNOUGHTS[3]), slab = ship.throwOff('slab-r2'), at = DREADNOUGHTS[3].fittings.find((f) => f.name === 'slab-r2').at, [mesh] = slab.object.children;
  assert.deepEqual(slab.at.toArray(), [...at]);
  const { max, min } = mesh.geometry.boundingBox, long = 10 * (max.z - min.z), middle = mesh.geometry.boundingBox.getCenter(new V()).add(mesh.position).multiplyScalar(10);
  assert.ok(Math.abs(long - 62) < 4 && middle.length() < 8, `${long} long, its middle ${middle.length().toFixed(1)} from its own`);
  assert.equal(ship.fittings['slab-r2'].gone, true);
  assert.equal(mesh.geometry.attributes.position, ship.hull.geometry.attributes.position, 'over the same corners: nothing new to send');
  assert.equal(mesh.material.customProgramCacheKey(), ship.hull.material.customProgramCacheKey(), 'and no new shader');
  slab.dispose();
  ship.dispose();
});

test('it breaks in three where it is cut: every plate in one piece, and none on the wrong side', () => {
  const ship = createWarship(DREADNOUGHTS[3]);
  ship.hurt('gun-r1');
  assert.equal(shapeOf(DREADNOUGHTS[3]).broken.length, 3, 'its pieces are made with it, so that none is sorted out as it breaks');
  const pieces = ship.breakUp(), { attributes } = ship.hull.geometry, seen = new Uint8Array(attributes.position.count / 3);
  assert.equal(pieces.length, 3);
  assert.equal(ship.hull.visible, false);
  const edges = [-Infinity, ...CUTS, Infinity];
  pieces.forEach(({ object, at }, n) => {
    const { index, boundingBox } = object.children[0].geometry;
    for (let i = 0; i < index.count; i += 3) seen[index.getX(i) / 3]++;
    assert.ok(10 * boundingBox.min.z > edges[n] - 60 && 10 * boundingBox.max.z < edges[n + 1] + 60, `piece ${n} runs ${10 * boundingBox.min.z} to ${10 * boundingBox.max.z}`);
    assert.ok(at.z > edges[n] && at.z < edges[n + 1]);
    let past = 0; // the hull's own plates, not the guns and slabs that lie over a cut
    for (let i = 0; i < index.count; i++) if (attributes.act.getX(index.getX(i)) < 0) { const z = 10 * attributes.position.getZ(index.getX(i)); past = Math.max(past, edges[n] - z, z - edges[n + 1]); }
    assert.ok(past < 9, `piece ${n}: a plate ${past.toFixed(0)} past the cut`);
  });
  assert.ok(seen.every((n) => n === 1));
  assert.equal(ship.fires.length, 1 + CUTS.length, 'its fires burn on, and at the breaks');
  pieces[0].object.position.set(500, 0, 0);
  ship.update(0.1);
  const [{ mesh }] = ship.fires;
  assert.ok(Math.abs(mesh.position.x - (500 - pieces[0].at.x)) < 1e-6, 'and each goes with its piece');
  ship.dispose();
});
