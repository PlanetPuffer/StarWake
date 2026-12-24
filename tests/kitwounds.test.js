// Where a kit ship is wounded (src/gen/shipkit/spots.js, src/render/kitbuild.js `wounds`) and how its hurt is shown over
// time (src/render/playership.js `setHurt`, src/render/damagelook.js).
import { test } from 'node:test';
import assert from 'node:assert/strict';
import * as THREE from 'three';
import { stubCanvas } from './kithull.js';
import { planBuilt } from './shipkit.js';
import { anyState, carried } from './kitpose.js';
import { createRng } from '../src/core/rng.js';
import { planShip } from '../src/gen/shipplan.js';
import { wornPalette } from '../src/gen/palettes.js';
import { createKit } from '../src/gen/shipkit/kit.js';
import { DRAW } from '../src/gen/shipkit/ships.js';
import { KIT_DESIGNS } from '../src/gen/shipkit/fit.js';
import { RAIDER_ROLES, buildersFor, layoutsOf } from '../src/gen/shipkit/raiders.js';
import { createMoves } from '../src/gen/shipkit/motion.js';
import { WOUNDS, placesOn, woundsFrom } from '../src/gen/shipkit/spots.js';
import { CHASE } from '../src/render/camera.js';
import { createDamageLook, hurtOf } from '../src/render/damagelook.js';
import { createEffects } from '../src/render/effects.js';
import { buildSlices, get, raiderSpec, specOf } from '../src/render/kitbuild.js';
import { buildShipMesh } from '../src/render/ships.js';

stubCanvas();
const PALETTE = wornPalette(createRng(2), null);
const item = (id) => ({ id, level: 5 });
const loadout = (primary, secondaries = []) => ({ primary: item(primary), secondarySlots: secondaries.length, secondaries: secondaries.map(item), shield: null, moduleSlots: 0, modules: [] });
const plan = (design, kit = null) => planShip(createRng(3), design, null, kit);
const at = (list) => list.map((p) => p.toArray());
const hullOf = (id, turrets = 0) => { const k = createKit(), made = DRAW[id](k, { turrets }); return { k, clear: [...made.guns.map(({ at: [x, y, z], u }) => ({ at: [x, y, z + u], u })), ...made.secondary] }; };

/** How far `p` is from the nearest triangle of `geometry` that `takes(first corner)`. */
function off(geometry, p, takes = () => true) {
  const pos = geometry.attributes.position, tri = new THREE.Triangle(), near = new THREE.Vector3();
  let least = Infinity;
  for (let v = 0; v < pos.count; v += 3) if (takes(v)) least = Math.min(least, tri.setFromAttributeAndIndices(pos, v, v + 1, v + 2).closestPointToPoint(p, near).distanceTo(p));
  return least;
}

test('a ship may be wounded only on painted plates of its hull, off its seats, seen from the camera behind it', () => {
  for (const id of KIT_DESIGNS) {
    const { k, clear } = hullOf(id, id === 'ironclad' ? 4 : 0), hull = k.sketch(), { slot } = hull.attributes, eye = new THREE.Vector3(...CHASE);
    const places = placesOn(hull, createRng(5), { parts: k.parts, clear, eye });
    assert.ok(places.length >= WOUNDS, `${id}: ${places.length}`);
    for (const p of places) {
      assert.ok(off(hull, p, (v) => slot.getX(v) <= 2.5) < 1e-3, `${id}: ${p.toArray()} is on no plate`);
      assert.ok(clear.every(({ at: [x, , z], u }) => Math.hypot(Math.abs(p.x) - Math.abs(x), p.z - z) >= 0.85 * u), `${id}: ${p.toArray()} is under a weapon`);
      // Nothing but a plate laid close over it is in the way of the eye.
      const way = eye.clone().sub(p).normalize(), hit = new THREE.Raycaster(p.clone().addScaledVector(way, 0.15), way).intersectObject(new THREE.Mesh(hull, new THREE.MeshBasicMaterial({ side: THREE.DoubleSide })));
      assert.equal(hit.length, 0, `${id}: ${p.toArray()} is hidden`);
    }
  }
});

test('a wound is on nothing that moves far, however the ship flies and its turrets turn', () => {
  const rng = createRng(4), v = new THREE.Vector3();
  for (const id of KIT_DESIGNS) {
    const { k, clear } = hullOf(id, id === 'ironclad' ? 4 : 0), hull = k.sketch(), part = hull.attributes.part.clone(), moves = createMoves(k.parts);
    const places = placesOn(hull, createRng(5), { parts: k.parts, clear, eye: new THREE.Vector3(...CHASE) });
    for (const p of places) {
      let on = -1, least = Infinity;
      for (let i = 0; i < part.count; i += 3) { const d = off(hull, p, (w) => w === i); if (d < least) { least = d; on = part.getX(i); } if (least < 1e-6) break; }
      for (let n = 0; n < 12; n++) {
        const turrets = Array.from({ length: 4 }, () => ({ yaw: rng.range(-3, 3), pitch: rng.range(-1, 1), kick: 1, load: 1 }));
        moves.set({ ...anyState(rng, n % 2), turrets });
        const gone = carried(moves.uniforms, v.copy(p), on).distanceTo(p);
        assert.ok(gone < 0.6, `${id}: a wound goes ${gone.toFixed(2)} with part ${on}`);
      }
    }
  }
});

test('a hull is wounded in the same places near and far, whatever it carries, grown over or not', () => {
  const bare = specOf(plan('gunship', loadout('pulse'))), armed = specOf(plan('gunship', loadout('massdriver', ['seeker', 'swarm'])));
  const same = at(get(bare, true).wounds);
  assert.deepEqual(at(get(bare, false).wounds), same, 'far');
  assert.deepEqual(at(get(armed, true).wounds), same, 'armed');
  assert.deepEqual(at(get({ ...armed, growth: true }, false).wounds), same, 'grown over');
});

test('every raider has its wounds, on its hull and inside its sphere, near and far alike', () => {
  for (const role of RAIDER_ROLES) for (const side of buildersFor(role)) for (const alt of layoutsOf(role)) {
    const near = get(raiderSpec(role, side, { alt }), true), far = get(raiderSpec(role, side, { alt }), false);
    assert.ok(near.wounds.length >= WOUNDS, `${role} ${side}`);
    assert.deepEqual(at(far.wounds), at(near.wounds), `${role} ${side}`);
    for (const p of near.wounds) assert.ok(off(near.geometry, p) < 0.05 && p.length() < near.geometry.boundingSphere.radius, `${role} ${side}: ${p.toArray()}`);
  }
});

test("a ship's three wounds are its own: the same for its id, not every ship's, and its near and far versions share them", () => {
  const { wounds, woundUnit } = get(specOf(plan('wayfarer')), true), pick = (id) => at(woundsFrom(wounds, createRng(id).fork('wounds'), woundUnit));
  assert.deepEqual(pick(7), pick(7));
  assert.equal(new Set(pick(7).map(String)).size, WOUNDS);
  assert.ok([1, 2, 3, 4, 5, 6].some((id) => String(pick(id)) !== String(pick(7))));
  const mesh = buildShipMesh(plan('wayfarer'), PALETTE, { far: true, seed: 7 }), hulls = [];
  for (let i = 0; i < 1000 && hulls.length < 2; i++) { buildSlices(0); mesh.userData.lod(new THREE.PerspectiveCamera(), 1000); hulls.length = 0; mesh.traverse((o) => { if (o.material?.userData.u?.uWound) hulls.push(o); }); }
  assert.equal(hulls.length, 2, 'near and far');
  for (const h of hulls) assert.deepEqual(at(h.material.userData.u.uWound.value), pick(7));
  mesh.userData.dispose();
});

test('a part on its host’s left is wounded where its mirror image is torn', () => {
  const scrap = planShip(createRng(3), 'scrap'), made = (mirrored) => buildShipMesh(scrap, PALETTE, { mirrored, seed: 4 }).userData.wounds;
  assert.deepEqual(at(made(true)), at(made(false)).map(([x, y, z]) => [-x, y, z]));
});

test('what a ship carries is told from its hull, and none of it is taken for a spent round', () => {
  const built = get(specOf(plan('wayfarer', loadout('rail', ['emp']))), true), { round } = built.geometry.attributes;
  const inHull = (t) => built.ranges.hull.some(([from, to]) => t >= from && t < to);
  for (let v = 0; v < round.count; v += 3) assert.equal(round.getX(v) === 0, inHull(v / 3), `triangle ${v / 3}: ${round.getX(v)}`);
  const moves = createMoves(built.parts);
  for (let slot = 0; slot < 2; slot++) moves.stock(slot, 0);
  assert.equal(moves.gone(-1, -1), false);
});

test('the hull is hurt in steps: clean, scorched, torn, burning, nearly gone, a little worse within each', () => {
  const shares = [1, 0.76, 0.75, 0.51, 0.5, 0.26, 0.25, 0.11, 0.1, 0], hurts = shares.map(hurtOf);
  assert.deepEqual(hurts.map(Math.floor), [0, 0, 1, 1, 2, 2, 3, 3, 4, 4]);
  hurts.forEach((h, i) => assert.ok(!i || h >= hurts[i - 1], `${shares[i]}: ${h}`));
  assert.ok(hurtOf(0) <= 4.4 && hurtOf(-1) <= 4.4 && hurtOf(NaN) === 0);
});

const hurtNow = (mesh) => { let h; mesh.traverse((o) => { h ??= o.material?.userData.u?.uHurt?.value; }); return h; };
test('a hurt tears open quickly and closes slowly as the hull comes back, the same whatever the frame rate, down to nothing', () => {
  const run = (want, seconds, rate, mesh) => { for (let i = 0; i < seconds * rate; i++) { mesh.userData.setHurt(want, 1 / rate); mesh.userData.setEngines(1); } return hurtNow(mesh); };
  const [a, b, c] = [60, 120, 60].map(() => buildShipMesh(plan('wayfarer'), PALETTE));
  assert.equal(run(3, 1 / 60, 60, a), 3, 'the first time it is told, at once');
  run(3, 1 / 120, 120, b);
  const mended = [run(0, 1, 60, a), run(0, 1, 120, b)];
  assert.ok(mended[0] > 0.8 && mended[0] < 2 && Math.abs(mended[0] - mended[1]) < 0.02, `${mended}`);
  assert.equal(run(0, 9, 60, a), 0);
  run(0, 1 / 60, 60, c);
  const torn = run(2, 0.4, 60, c);
  assert.ok(torn > 1.5 && torn <= 2, `${torn}`);
});

/** `own`: yours, else a wingman; hurt to `share`, flying ahead at `speed` for a second; where its smoke was laid and how fast it went. */
function fly(own, share, speed = 30) {
  const p = plan('wayfarer'), mesh = buildShipMesh(p, PALETTE, { seed: 3 }), laid = [], fx = createEffects(new THREE.Group());
  const ship = { id: 3, role: own ? 'player' : 'wingman', plan: p, palette: PALETTE, radius: p.radius, alive: true, arrival: 0, hidden: false, flight: { velocity: new THREE.Vector3(0, 0, -speed) }, dmg: { hull: share * 100, hullMax: 100 } };
  const spy = { ...fx, room: () => true, damageSmoke: (at) => laid.push({ at: at.clone().sub(mesh.position), flow: null }), ownDamage: (at, flow, what) => { if (what === 'smoke') laid.push({ at: at.clone().sub(mesh.position), flow: flow.clone() }); } };
  const look = createDamageLook(spy), entry = { ship, mesh };
  for (let i = 0; i < 60; i++) { mesh.position.z -= speed / 60; look.update(entry, 1 / 60); }
  return { laid, mesh };
}

test('a kit ship smokes from where its plates are torn', () => {
  for (const own of [true, false]) {
    const { laid, mesh } = fly(own, 0.05), { wounds } = mesh.userData;
    assert.equal(wounds.length, WOUNDS);
    assert.ok(laid.length > 20);
    for (const { at: p } of laid) assert.ok(wounds.some((w) => w.distanceTo(p) < 1e-6), `${p.toArray()}`);
    for (const w of wounds) assert.ok(laid.some(({ at: p }) => p.distanceTo(w) < 1e-6), 'a wound that does not smoke');
  }
});

test('your own smoke goes with your ship and falls back along it, so it is never left in the camera’s way', () => {
  for (const { flow } of fly(true, 0.3).laid) assert.ok(flow.z > -30 && flow.z < -15 && flow.x === 0, `${flow.toArray()}`);
});

test('a ship not built yet neither smokes nor fails, and is hurt from its first sight', () => {
  const p = plan('mattock'), mesh = buildShipMesh(p, PALETTE, { far: true, seed: 9 }), look = createDamageLook(createEffects(new THREE.Group()));
  const ship = { id: 9, role: 'wingman', plan: p, palette: PALETTE, radius: p.radius, alive: true, arrival: 0, hidden: false, flight: { velocity: new THREE.Vector3() }, dmg: { hull: 20, hullMax: 100 } };
  assert.equal(mesh.userData.wounds, null);
  look.update({ ship, mesh }, 1 / 60);
  for (let i = 0; i < 1000 && !mesh.userData.version; i++) { buildSlices(0); mesh.userData.lod(new THREE.PerspectiveCamera(), 1000); }
  assert.ok(hurtNow(mesh) >= 3 && mesh.userData.wounds.length === WOUNDS);
  mesh.userData.dispose();
});

test('a raider of any size burns from its three wounds, a dropship as big as a boss too', () => {
  for (const role of RAIDER_ROLES) {
    const p = planBuilt(createRng(3), role), mesh = buildShipMesh(p, PALETTE, { seed: 5 }), look = createDamageLook(createEffects(new THREE.Group()));
    const ship = { id: 5, role, plan: p, palette: PALETTE, radius: p.radius, alive: true, arrival: 0, hidden: false, flight: { velocity: new THREE.Vector3() }, dmg: { hull: 5, hullMax: 100 } };
    for (let i = 0; i < 30; i++) look.update({ ship, mesh }, 1 / 60);
  }
});
