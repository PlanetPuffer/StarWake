// The cruisers' plans and their pictures (docs/superpowers/specs/2026-12-24-cruisers-design.md §12, build 1): what the
// owner decided is in the plans, the drawn hull is where the plan says it is, and a cruiser is hurt and breaks up as told.
import { test } from 'node:test';
import assert from 'node:assert/strict';
import * as THREE from 'three';
import { BOMBARD, CRUISER_OF, CRUISER_PLANS, UNIT, VIGIL } from '../src/gen/cruiserplan.js';
import { DRAW_CRUISER } from '../src/gen/shipkit/cruisers.js';
import { createKit } from '../src/gen/shipkit/kit.js';
import { DYING, createCruiser, createCruisers } from '../src/render/cruiser.js';
import { createCruiserShow } from '../src/render/cruisershow.js';
import { makeSolid, solidGap } from '../src/sim/solids.js';

const ctx = new Proxy({}, { get: (t, k) => (k in t ? t[k] : () => ctx), set: (t, k, v) => { t[k] = v; return true; } });
globalThis.document ??= { createElement: () => ({ getContext: () => ctx }) }; // the hull's panel lines are drawn on a canvas

const drawn = (design, fine) => { const k = createKit({ fine }); DRAW_CRUISER[design](k); return { k, geometry: k.finish() }; };
const DRAWN = Object.fromEntries(Object.keys(CRUISER_PLANS).map((d) => [d, { fine: drawn(d, true), far: drawn(d, false) }]));
const hullOf = (plan, kind) => plan.parts.filter((p) => p.kind === kind).map((p) => p.hull);
const EYE = new THREE.Vector3(0, 0, 400);

test('the plans hold what the owner decided: each ship\'s guns, what kills it and how tough it is', () => {
  assert.deepEqual(CRUISER_OF, { compact: 'vigil', hegemony: 'bombard' });
  assert.deepEqual(hullOf(VIGIL, 'lamp'), Array(6).fill(125));
  assert.deepEqual(hullOf(VIGIL, 'twin'), Array(4).fill(45));
  assert.deepEqual(hullOf(BOMBARD, 'breech'), [525]);
  assert.deepEqual(hullOf(BOMBARD, 'ram'), [260, 260]);
  assert.deepEqual(hullOf(BOMBARD, 'twin'), Array(4).fill(45));
  for (const plan of Object.values(CRUISER_PLANS)) {
    assert.ok(Object.isFrozen(plan) && Object.isFrozen(plan.solids[0].center) && Object.isFrozen(plan.parts[0]), plan.name);
    for (const p of plan.parts) assert.equal(p.vital, p.kind !== 'twin', `${plan.name} ${p.name}`);
    assert.equal(new Set(plan.parts.map((p) => p.name)).size, plan.parts.length);
  }
});

test('the Vigil\'s four guns face up and down, fore and aft, so no side of it is bare', () => {
  const guns = VIGIL.mounts.filter((m) => m.kind === 'twin'), where = guns.map((m) => `${m.up[1] > 0 ? 'above' : 'below'} ${m.pos[2] < 0 ? 'fore' : 'aft'}`);
  assert.deepEqual(where.sort(), ['above aft', 'above fore', 'below aft', 'below fore']);
});

for (const plan of Object.values(CRUISER_PLANS)) {
  const { fine, far } = DRAWN[plan.design];
  test(`the ${plan.name} is drawn within its budget, and its far version moves as the near one does`, () => {
    // §9's target is about 15,000 triangles a ship; the two together keep to it, the Vigil a little over with its lamps.
    assert.ok(fine.k.size() <= 18000, `${fine.k.size()} triangles`);
    assert.ok(far.k.size() <= 9000, `${far.k.size()} triangles far off`);
    assert.deepEqual(far.k.parts.map((p) => p.name), fine.k.parts.slice(0, far.k.parts.length).map((p) => p.name));
    for (const p of plan.parts) assert.ok(fine.k.parts.some((q) => q.name === p.name), `${p.name} is drawn`);
  });

  test(`the ${plan.name}'s guns are set into its hull`, () => {
    const part = far.geometry.attributes.part, mesh = new THREE.Mesh(far.geometry, new THREE.MeshBasicMaterial({ side: THREE.DoubleSide })), ray = new THREE.Raycaster();
    for (const { name, kind, pos: [x, y, z], up, size } of plan.mounts) {
      const out = up[1], deck = [];
      for (let a = 0; a < 8; a++) { // the plate just outside its rim, all round, looked down on
        const r = size * 1.46, t = (a * Math.PI) / 4 + 0.2;
        ray.set(new THREE.Vector3(x + r * Math.cos(t), y + out * 2 * size, z + r * Math.sin(t)).divideScalar(UNIT), new THREE.Vector3(0, -out, 0));
        const hit = ray.intersectObject(mesh).find((h) => part.getX(h.face.a) < 0);
        deck.push(hit ? 2 * size - hit.distance * UNIT : -Infinity); // how far the plate stands out past the mount
      }
      const near = kind === 'twin' ? 1 : size; // a gun stands on a level casemate, a lamp in the crescent's slope
      assert.ok(deck.filter((d) => Math.abs(d) <= near).length >= 6, `${name}: the plate round it is ${deck.map((d) => d.toFixed(1))} from its ring`);
    }
  });

  test(`the ${plan.name} is hit where it is drawn`, () => {
    const at = far.geometry.attributes.position, solids = plan.solids.map(makeSolid), p = new THREE.Vector3(), box = new THREE.Box3();
    for (let i = 0; i < at.count; i++) {
      p.fromBufferAttribute(at, i).multiplyScalar(UNIT);
      box.expandByPoint(p);
      const gap = Math.min(...solids.map((s) => solidGap(s, p)));
      assert.ok(gap < 12, `${p.toArray().map(Math.round)} is drawn ${gap.toFixed(1)} outside every solid`);
    }
    assert.ok(Math.abs(box.max.z - box.min.z - plan.length) < 8, `drawn ${(box.max.z - box.min.z).toFixed(0)} long`);
    for (const s of solids) assert.ok(box.containsPoint(s.center), 'no solid stands outside the drawing');
  });

  test(`the ${plan.name} is one mesh and its flames; hurt, it burns; dying, it comes apart in three`, () => {
    const ship = createCruiser(plan.design), blasts = [], blast = (at, size) => blasts.push(size), { material } = ship.object.children[0];
    ship.update(0.1, EYE, blast);
    assert.equal(ship.draws, 2);
    const vital = plan.parts.filter((p) => p.vital);
    for (const p of plan.parts) { ship.hurt(p.name); ship.hurt(p.name); }
    assert.throws(() => ship.hurt('rudder'));
    assert.equal(ship.u.uWound.value.filter((w) => w.w > 0).length, plan.parts.length);
    assert.equal(ship.fires[0].tongues.length, 3 * plan.parts.length);
    assert.ok(vital.length > 2);
    ship.breakUp();
    for (let t = 0; t < DYING - 0.2; t += 0.1) ship.update(0.1, EYE, blast);
    assert.equal(ship.apart, false);
    assert.equal(blasts.length, 3);
    assert.equal(ship.u.uWound.value.filter((w) => w.w > 0).length, plan.parts.length + 3); // none is dropped for want of room
    for (let i = 0; i < 4; i++) ship.update(0.1, EYE, blast);
    assert.equal(ship.apart, true);
    assert.equal(ship.draws, 3);
    assert.equal(blasts.length, 5);
    const pieces = ship.object.children.filter((o) => o.visible), fine = DRAWN[plan.design].fine.k.size();
    for (const o of pieces) assert.equal(o.material.customProgramCacheKey(), material.customProgramCacheKey()); // no shader to make as it breaks
    assert.ok(pieces.reduce((n, o) => n + o.geometry.index.count / 3, 0) < 1.6 * fine, 'a piece draws its own stretch, not the whole ship');
    assert.deepEqual(pieces.map((o) => [o.material.userData.u.uKeep.value.x, o.material.userData.u.uKeep.value.y]).flat().slice(1, 5), [plan.breaks[0], plan.breaks[0], plan.breaks[1], plan.breaks[1]]);
    const where = () => pieces.map((o) => o.localToWorld(new THREE.Vector3()).z), before = where();
    for (let i = 0; i < 60; i++) ship.update(0.1, EYE, blast);
    ship.object.updateMatrixWorld(true);
    const after = where();
    assert.ok(after[0] < before[0] && after[2] > before[2], 'the bow drifts ahead and the stern falls back');
    assert.equal(ship.fires.length, 3);
    ship.dispose();
  });

  test(`far off, the ${plan.name} is drawn without its fittings`, () => {
    const ship = createCruiser(plan.design), size = () => ship.object.children[0].geometry.attributes.position.count / 3;
    ship.update(0.1, EYE, () => {});
    assert.equal(size(), fine.k.size());
    ship.update(0.1, new THREE.Vector3(0, 0, 3000), () => {});
    assert.equal(size(), far.k.size());
    ship.dispose();
  });
}

test('the Bombard\'s barrel ends where the plan says its shot leaves, its chamber glows as it charges, and is cold once broken', () => {
  const at = DRAWN.bombard.fine.geometry.attributes.position, [x, y, z] = BOMBARD.muzzle;
  let mouth = Infinity;
  for (let i = 0; i < at.count; i++) if (Math.hypot(at.getX(i) * UNIT - x, at.getY(i) * UNIT - y) < 14) mouth = Math.min(mouth, at.getZ(i) * UNIT);
  assert.ok(Math.abs(mouth - z) < 1, `its mouth is at ${mouth}`);
  const ship = createCruiser('bombard'), glow = (charge) => { ship.state.charge = charge; ship.pose(); return ship.u.uGun.value; };
  assert.ok(glow(1) > glow(0.5) && glow(0.5) > glow(0) && glow(0) > 0);
  ship.hurt('breech');
  assert.equal(glow(1), 0);
  ship.dispose();
});

test('the debug key steps through both, whole, hurt and breaking up, and then none', () => {
  const root = new THREE.Group(), cruisers = createCruisers(root, { explosion() {} }, new THREE.Vector3(0, 0, -5000)), show = createCruiserShow(cruisers);
  const flight = { position: new THREE.Vector3(10, 20, 30), quaternion: new THREE.Quaternion() }, said = [];
  for (let i = 0; i < 8; i++) {
    said.push(show.next(flight));
    show.update(0.1);
    cruisers.update(0.1, i, 'high', flight.position);
    const [ship] = cruisers.ships, wounds = ship?.u.uWound.value.filter((w) => w.w > 0).length;
    if (said.at(-1) === 'NO CRUISER') assert.equal(ship, undefined);
    else if (said.at(-1).endsWith('HURT')) assert.ok(wounds > 0 && wounds < ship.plan.parts.length, said.at(-1));
    else if (said.at(-1).endsWith('UP')) {
      for (let t = 0; t < DYING; t += 0.1) cruisers.update(0.1, i, 'high', flight.position);
      assert.ok(ship.apart, said.at(-1));
    } else assert.equal(wounds, 0, said.at(-1));
  }
  assert.deepEqual(said, ['VIGIL', 'VIGIL HURT', 'VIGIL BREAKING UP', 'BOMBARD', 'BOMBARD HURT', 'BOMBARD BREAKING UP', 'NO CRUISER', 'VIGIL']);
  cruisers.dispose();
  assert.equal(root.children.length, 0);
});
