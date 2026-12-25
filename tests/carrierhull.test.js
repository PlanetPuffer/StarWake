// The Carrier's hull (gen/warships/carrier.js): what each of its forms carries, that what the sim hits, aims and fires
// is what is drawn, and what comes off it and how it breaks (render/warship.js).
import { test } from 'node:test';
import assert from 'node:assert/strict';
import * as THREE from 'three';
import { CARRIERS, CUTS, FITS } from '../src/gen/warships/carrier.js';
import { WHEN } from '../src/gen/warships/fittings.js';
import { buildSlices, get, peek, pending, want } from '../src/render/kitbuild.js';
import { createWarship } from '../src/render/warship.js';
import { DIALS, SITES } from '../src/render/warshipshape.js';
import { PARTS } from '../src/gen/shipkit/kit.js';
import { createRng } from '../src/core/rng.js';
import { planShip } from '../src/gen/shipplan.js';
import { bossParts } from '../src/sim/bossparts.js';
import { createMount, hullOf, pin, shipHit } from '../src/sim/boss.js';
import { createPivots, gunPoint } from '../src/sim/pivots.js';
import { aimed } from '../src/render/warshipview.js';

const shapeOf = (design) => get({ warship: design }, true);

globalThis.document ??= { createElement: () => ({ getContext: () => new Proxy({}, { get: () => () => {} }) }) };

const FORMS = [1, 2, 3], V = THREE.Vector3;
const count = (fit, kind) => CARRIERS[fit].fittings.filter((f) => f.kind === kind).length;

test('each form is fitted with more: 4, 6 and 8 deck guns, 2, 4 and 4 bays, always four flak guns and a bridge', () => {
  assert.deepEqual(FORMS.map((f) => count(f, 'turret')), [4, 6, 8]);
  assert.deepEqual(FORMS.map((f) => count(f, 'bay')), [2, 4, 4]);
  assert.deepEqual(FORMS.map((f) => [FITS[f].guns, FITS[f].bays]), [[4, 2], [6, 4], [8, 4]]);
  for (const f of FORMS) assert.deepEqual([count(f, 'flak'), count(f, 'bridge'), count(f, 'prow'), count(f, 'break')], [4, 1, 1, CUTS.length]);
});

test('it is one length in every form, 420, and there is room in the shader for all it carries', () => {
  for (const f of FORMS) {
    const design = CARRIERS[f], { geometry, parts } = shapeOf(design), { position, act } = geometry.attributes, box = new THREE.Box3(), p = new V();
    for (let v = 0; v < position.count; v++) if (act.getY(v) !== WHEN.gone) box.expandByPoint(p.fromBufferAttribute(position, v));
    const long = 10 * (box.max.z - box.min.z);
    assert.ok(Math.abs(long - 420) < 15, `form ${f}: ${long.toFixed(0)} long`);
    assert.ok(design.fittings.length <= DIALS && design.fittings.length + design.scars.length <= SITES && parts.length <= PARTS);
    assert.ok(position.count / 3 < 87600, `form ${f}: ${position.count / 3} triangles`); // the design's: 57,000 more than the old Carrier's 30,600 at most
  }
});

/** The ship in form `fit` as the sim stands it at the origin, its parts pinned on. */
function standing(fit) {
  const plan = planShip(createRng(1), 'carrier', null, null, 1, fit);
  const host = { role: 'carrier', plan, hull: hullOf(plan), radius: plan.radius, flight: { position: new V(), quaternion: new THREE.Quaternion(), velocity: new V() } };
  const parts = bossParts(plan, 1).map((p) => {
    const ship = { role: p.role, plan: p.plan, radius: p.plan.radius, hull: hullOf(p.plan), pivots: createPivots(p.plan), flight: { position: new V(), quaternion: new THREE.Quaternion(), velocity: new V() } };
    ship.mount = createMount(host, p.mount);
    pin(ship);
    return ship;
  });
  return { host, parts };
}

/** The drawn corners of `form`'s whole ship where `keep(vertex)`, in the world's units, as a mesh. */
function drawn(form, keep) {
  const { geometry } = shapeOf(CARRIERS[form]), { position } = geometry.attributes, at = [];
  for (let v = 0; v < position.count; v += 3) if (keep(geometry.attributes, v)) for (let i = v; i < v + 3; i++) at.push(position.getX(i) * 10, position.getY(i) * 10, position.getZ(i) * 10);
  const solid = new THREE.BufferGeometry();
  solid.setAttribute('position', new THREE.Float32BufferAttribute(at, 3));
  return new THREE.Mesh(solid, new THREE.MeshBasicMaterial({ side: THREE.DoubleSide }));
}

test('the sim has a part at each deck gun and bay and the bridge, in their order, and none at the rest', () => {
  const roles = { turret: 'deckgun', bay: 'hangar', bridge: 'bridge' };
  for (const f of FORMS) {
    const { parts } = standing(f), fittings = CARRIERS[f].fittings;
    assert.deepEqual(parts.map((p) => p.role), fittings.slice(0, parts.length).map((x) => roles[x.kind]));
    assert.ok(fittings.slice(parts.length).every((x) => !roles[x.kind]));
    parts.forEach((p, i) => assert.ok(p.flight.position.distanceTo(new V(...fittings[i].at)) < 14, `form ${f}: ${fittings[i].name} is where its part is`));
  }
});

test("a deck gun's shot leaves the mouth that is drawn, however it is turned", () => {
  const design = CARRIERS[3], ship = createWarship(design), { geometry } = shapeOf(design), { position, act, part } = geometry.attributes, { parts } = standing(3), p = new V();
  const { uAt, uTurn, uSlide } = ship.hull.material.userData.u;
  parts.forEach((gun, i) => {
    if (gun.role !== 'deckgun') return;
    for (const [yaw, pitch] of [[0, 0.2], [0.9, 0.7], [-1.1, 1.2]]) {
      Object.assign(gun.pivots[0], { yaw, pitch });
      const { name } = design.fittings[i], want = gun.plan.guns.map((_, g) => gunPoint(gun, g, new V()));
      aimed(design.fittings[i], gun.pivots[0], ship.fittings[name]);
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
  const { host, parts } = standing(3), mesh = drawn(3, ({ act, part }, v) => act.getY(v) !== WHEN.gone && part.getX(v) < 0);
  const rng = createRng(4), ray = new THREE.Raycaster();
  let near = 0, all = 0;
  for (let i = 0; i < 120; i++) {
    const from = new V(rng.range(-1, 1), rng.range(-1, 1), rng.range(-1, 1)).setLength(500), to = new V(rng.range(-30, 30), rng.range(-30, 25), rng.range(-170, 170)), end = to.clone().sub(from).setLength(1100).add(from);
    ray.set(from, to.clone().sub(from).normalize());
    const seen = ray.intersectObject(mesh)[0]?.distance, hits = [host, ...parts].map((s) => shipHit(s, from, end, 0, 0.9)).filter((t) => t !== null);
    if (seen === undefined || hits.length === 0) continue;
    all++;
    if (Math.abs(1100 * Math.min(...hits) - seen) < 8) near++;
  }
  assert.ok(all > 60 && near / all > 0.6, `${near} of ${all}`);
});

test('its fore deck thrown off is that deck, and it leaves its wound', () => {
  const ship = createWarship(CARRIERS[2]), deck = ship.throwOff('foredeck'), { max, min } = deck.object.children[0].geometry.boundingBox;
  assert.ok(10 * (max.z - min.z) > 90, `${10 * (max.z - min.z)} long`);
  assert.ok(10 * max.z < -80, 'all of it forward');
  assert.equal(ship.fittings.foredeck.gone, true);
  deck.dispose();
  ship.dispose();
});

test('it is made in slices, ready for its fight, and the same as made at once', () => {
  const design = { ...CARRIERS[1] };
  assert.equal(peek({ warship: design }, true), null);
  want({ warship: design }, true);
  let slices = 0;
  for (; pending() > 0; slices++) buildSlices(0);
  assert.ok(slices > 40 && peek({ warship: design }, true), `${slices} slices`);
  assert.equal(shapeOf(design).geometry.attributes.position.count, shapeOf(CARRIERS[1]).geometry.attributes.position.count);
});

test('it breaks in three where it is cut, every plate in one piece', () => {
  const ship = createWarship(CARRIERS[3]);
  ship.hurt('gun-1');
  const pieces = ship.breakUp(), seen = new Uint8Array(ship.hull.geometry.attributes.position.count / 3);
  assert.equal(pieces.length, 3);
  for (const { object } of pieces) { const { index } = object.children[0].geometry; for (let i = 0; i < index.count; i += 3) seen[index.getX(i) / 3]++; }
  assert.ok(seen.every((n) => n === 1));
  ship.dispose();
});
