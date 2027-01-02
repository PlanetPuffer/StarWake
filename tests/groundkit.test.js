import test from 'node:test';
import assert from 'node:assert/strict';
import * as THREE from 'three';
import { createRng } from '../src/core/rng.js';
import { DESIGNS_OF_AIRFIELD, planAirfieldFor, planShip, planStation, planVehicle } from '../src/gen/shipplan.js';
import { DEFENCE_PAINTS } from '../src/gen/palettes.js';
import { createPivots, gunPoint } from '../src/sim/pivots.js';
import { SLOTS } from '../src/gen/shipkit/kit.js';
import { GROUND, groundOf } from '../src/gen/shipkit/ground.js';
import { ATTACKERS } from '../src/gen/shipkit/vehicles.js';

const ctx = new Proxy({}, { get: (t, k) => (k in t ? t[k] : () => ctx), set: (t, k, v) => { t[k] = v; return true; } });
globalThis.document ??= { createElement: () => ({ getContext: () => ctx }) };
const { buildShipMesh } = await import('../src/render/ships.js');

/** A plan of each defence's and each convoy vehicle's model, by its id. */
const PLANS = (() => {
  const found = {};
  for (const role of ['flak', 'battery', 'beamtower', 'mortar', 'pointdef', 'radar', 'generator', 'reactor', 'truck', 'railcar', 'spitter', 'eggsac', 'hive', 'crawler', 'popup', 'flakbattery', 'rocketcarrier', 'repairrig', 'smokegun', 'fieldgun', 'spore', 'mimic']) {
    for (let seed = 1; seed < 40; seed++) {
      const plan = planShip(createRng(seed), role);
      found[groundOf(plan)] ??= plan;
    }
  }
  for (const side of DESIGNS_OF_AIRFIELD) for (const falls of [false, true]) { const plan = planAirfieldFor(side, falls); found[plan.design] = plan; }
  for (const side of ['hegemony', 'compact', 'rogue']) { const plan = planShip(createRng(1), 'relay', null, null, 1, side); found[groundOf(plan)] = plan; }
  for (const side of ['hegemony', 'compact']) { const plan = planShip(createRng(1), 'burner', null, null, 1, side); found[groundOf(plan)] = plan; }
  for (const side of ['hegemony', 'compact']) { const plan = planStation(createRng(1), side); found[groundOf(plan)] = plan; }
  for (const id of Object.keys(ATTACKERS)) { const [side, kind] = id.split(' '); found[id] = planVehicle(createRng(1), side, kind); }
  return found;
})();
const build = (id) => {
  const mesh = buildShipMesh(PLANS[id], { ...DEFENCE_PAINTS.compact }, { ground: true });
  if (id === 'popup' || id === 'rocketcarrier' || ['siegegun', 'rack', 'greatrockets'].includes(GROUND[id].kind)) mesh.userData.setAct(1); // out of the ground, or set and fanned, or dug in, or stood up, as it fires
  if (GROUND[id].kind === 'siegegun') mesh.userData.fly(2, {});
  return mesh;
};
const hull = (mesh) => { let found = null; mesh.traverse((o) => { if (o.isMesh) found = o; }); return found; };
/** Its vertices as they stand now, in the world's units. */
function stood(mesh) {
  const object = hull(mesh), { position } = object.geometry.attributes;
  mesh.userData.setEngines(0);
  mesh.updateMatrixWorld(true);
  return Array.from({ length: position.count }, (_, v) => object.userData.standAt(v, new THREE.Vector3().fromBufferAttribute(position, v)).applyMatrix4(object.matrixWorld));
}
const moved = (a, b) => a.filter((p, v) => p.distanceTo(b[v]) > 1e-4).length;

test('every defence and vehicle has a model, drawn once', () => {
  assert.deepEqual(Object.keys(PLANS).sort(), Object.keys(GROUND).sort());
  for (const id of Object.keys(GROUND).filter((id) => id !== 'mimic')) { // (a wild mimic is its field's stone, whole and in petals: geodestone.test.js)
    let meshes = 0;
    build(id).traverse((o) => { if (o.isMesh) meshes++; });
    assert.equal(meshes, 1, id);
  }
});

test('its shots leave the muzzles it is drawn with, at any turn and lift of its mount', () => {
  for (const [id, plan] of Object.entries(PLANS)) {
    if (!plan.pivots) continue;
    const mesh = build(id), scale = plan.foot / GROUND[id].foot, rng = createRng(7);
    const ship = { plan, flight: { position: new THREE.Vector3(), quaternion: new THREE.Quaternion() }, pivots: createPivots(plan) };
    for (let n = 0; n < 6; n++) {
      plan.pivots.forEach((v, i) => {
        const turned = ship.pivots[i];
        turned.yaw = rng.range(...(v.yaw ?? [-Math.PI, Math.PI]));
        turned.pitch = rng.range(...v.pitch);
        mesh.userData.setPivot(i, turned.yaw, turned.pitch, 0);
      });
      const points = stood(mesh);
      for (const g of plan.pivots.flatMap((v) => v.guns)) {
        const muzzle = gunPoint(ship, g, new THREE.Vector3());
        const near = Math.min(...points.map((p) => p.distanceTo(muzzle)));
        assert.ok(near < ({ smokegun: 1.35, 'hegemony siegegun': 0.8, 'hegemony field-siegegun': 0.95, 'hegemony field-arcgun': 1.4, 'compact field-arcgun': 1.45, 'hegemony field-greatrockets': 1.6, 'compact field-greatrockets': 1.6, 'compact tank': 0.8, 'hegemony arcgun': 1.2, 'compact arcgun': 1.25, 'hegemony greatrockets': 1.6, 'compact greatrockets': 1.6 }[id] ?? 0.7) * scale /* (a mouth is that wide: the mortar's, a smoke gun's, a siege gun's, between a Compact tank's two rails, an arc gun's light, between its horns, and a great rocket, from its own middle) */, `${id}: gun ${g} fires ${near.toFixed(2)} from anything drawn`);
      }
    }
  }
});

test('a gun turns and lifts with its mount, its footing still', () => {
  for (const [id, plan] of Object.entries(PLANS)) {
    if (!plan.pivots || GROUND[id].kind === 'siegegun') continue; // (its hull turns it, and digging in lifts it)
    const k = ['shield', 'greatrockets'].includes(GROUND[id].kind) ? 1 : 0; // (these turn a light gun alone, on their hull)
    const mesh = build(id), rest = createPivots(plan)[k].pitch, pose = (yaw, pitch) => { mesh.userData.setPivot(k, yaw, pitch, 0); return stood(mesh); };
    const at = pose(0, rest), turned = pose(1, rest), lifted = pose(0, rest + 0.3);
    assert.ok(moved(at, turned) > 0 && moved(at, turned) < at.length, `${id}: nothing turns, or everything does`);
    if (id !== 'mortar') assert.ok(moved(at, lifted) > 0 && moved(at, lifted) < moved(at, turned), `${id}: its barrels do not lift by themselves`);
  }
});

test('a battery opens its lids and lights as its salvo comes, and shuts again', () => {
  const mesh = build('battery'), u = hull(mesh).material.userData.u;
  const shut = stood(mesh), dark = u.uFire.value;
  mesh.userData.setGlow(1);
  mesh.userData.fly(1 / 60, {});
  assert.ok(moved(shut, stood(mesh)) > 0, 'the lids stayed shut');
  assert.ok(u.uFire.value > dark, 'nothing lit');
  mesh.userData.setGlow(0);
  for (let t = 0; t < 120; t++) mesh.userData.fly(1 / 60, {});
  assert.equal(moved(shut, stood(mesh)), 0, 'the lids stayed open');
});

test("a beam tower's lights climb its mast as it charges", () => {
  const mesh = build('beamtower'), moves = [0, 0.5, 1].map((level) => {
    mesh.userData.setGlow(level);
    mesh.userData.fly(10, {});
    mesh.userData.setEngines(0);
    return [...hull(mesh).material.userData.u.uStock.value];
  });
  assert.ok(moves[0][0] < moves[1][0] && moves[1][0] < moves[2][0], `plates lit: ${moves.map((m) => m[0])}`);
});

test("a generator's core goes round, and a radar's dish where it is told", () => {
  for (const id of ['generator', 'bowl']) {
    const mesh = build(id), at = stood(mesh);
    mesh.userData.fly(1, {});
    assert.ok(moved(at, stood(mesh)) > 0, `${id}: still`);
  }
});

test('however it turns, lifts and opens, it is inside the sphere it is culled by', () => {
  for (const [id, plan] of Object.entries(PLANS).filter(([id]) => id !== 'mimic')) {
    const mesh = build(id), object = hull(mesh), { center, radius } = object.geometry.boundingSphere;
    const poses = plan.pivots ? plan.pivots[0].pitch.flatMap((pitch) => [0, 1.57, 3.14, 4.71].map((yaw) => [yaw, pitch])) : [null];
    for (const glow of [0, 1]) for (const pose of poses) {
      mesh.userData.setGlow(glow);
      mesh.userData.fly(2, {});
      if (pose) mesh.userData.setPivot(0, ...pose, 0);
      else mesh.userData.setTurn(1.57);
      const middle = center.clone().applyMatrix4(object.matrixWorld);
      const far = Math.max(...stood(mesh).map((p) => p.distanceTo(middle))) / object.getWorldScale(new THREE.Vector3()).x;
      assert.ok(far <= radius, `${id}: reaches ${(far / radius).toFixed(3)} of its sphere`);
    }
  }
});

test("each navy's relay is its own, on the same parts, inside its reach; its head turns and its lamps flash", () => {
  const relays = ['hegemony relay', 'compact relay'], [one, other] = relays.map((id) => PLANS[id]);
  const box = (plan) => new THREE.Box3().setFromPoints(stood(build(groundOf(plan))));
  assert.deepEqual(one.parts, other.parts, 'what you hit is the same');
  assert.notEqual(stood(build(relays[0])).length, stood(build(relays[1])).length, 'two drawings');
  for (const id of relays) {
    const plan = PLANS[id], mesh = build(id), at = stood(mesh), { min, max } = box(plan);
    for (const v of [...min.toArray(), ...max.toArray()]) assert.ok(Math.abs(v) <= plan.radius * 1.001, `${id}: reaches ${v} of ${plan.radius}`);
    assert.ok(Math.max(...max.toArray(), ...min.toArray().map(Math.abs)) > plan.radius * 0.8, `${id}: as big as its sphere`);
    mesh.userData.setTurn(1);
    assert.ok(moved(at, stood(mesh)) > 0 && moved(at, stood(mesh)) < at.length, `${id}: its head turns, its mast does not`);
    const { uLamp } = hull(mesh).material.userData.u, lit = (level) => { mesh.userData.setGlow(level); mesh.userData.setEngines(0); return uLamp.value; };
    assert.ok(lit(1) > lit(0.25) * 2, `${id}: it does not flash as it calls`);
  }
});

test("each navy's burner stands on the ground; what throws its fire turns all the way round clear of the ground and of the rest", () => {
  for (const id of ['hegemony burner', 'compact burner']) {
    const plan = PLANS[id], mesh = build(id), at = stood(mesh), scale = plan.radius / GROUND[id].reach;
    assert.ok(Math.abs(new THREE.Box3().setFromPoints(at).min.y + plan.foot) < 0.2, `${id}: off the ground`);
    mesh.userData.setTurn(1);
    const turned = stood(mesh), head = at.filter((p, i) => p.distanceTo(turned[i]) > 1e-4), rest = at.filter((p, i) => p.distanceTo(turned[i]) <= 1e-4);
    assert.ok(head.length > 0 && head.length < at.length, `${id}: its head turns, the rest does not`);
    assert.ok(Math.min(...head.map((p) => p.y)) + plan.foot > 0.5 * scale, `${id}: its head is in the ground`);
    if (id !== 'hegemony burner') continue;
    const out = (p) => Math.hypot(p.x, p.z), tip = Math.max(...head.map(out)), top = Math.max(...head.map((p) => p.y));
    for (const p of rest) assert.ok(p.y >= top - 0.03 * scale || out(p) > tip, `${id}: a leg at ${out(p) / scale}, ${(p.y + plan.foot) / scale} is in its way`);
  }
});

test("a station's light turrets each turn on their own, the short way round, and nothing else of it does", () => {
  for (const id of ['hegemony station', 'compact station']) {
    const mesh = build(id), before = stood(mesh);
    mesh.userData.swingGun(1, 3, 0.1);
    const one = stood(mesh), turned = before.map((p, v) => p.distanceTo(one[v]) > 1e-4), middle = new THREE.Box3().setFromPoints(before.filter((_, v) => turned[v])).getCenter(new THREE.Vector3());
    assert.ok(turned.some(Boolean) && middle.distanceTo(new THREE.Vector3(...PLANS[id].mounts[1].pos)) < 4, `${id}: another turret than its second turned`);
    for (let n = 0; n < 60; n++) mesh.userData.swingGun(1, 3, 0.1);
    const there = stood(mesh);
    for (let n = 0; n < 60; n++) mesh.userData.swingGun(1, 3 - 2 * Math.PI, 0.1);
    assert.equal(moved(there, stood(mesh)), 0, `${id}: a whole turn is no turn`);
    for (const i of PLANS[id].mounts.keys()) mesh.userData.swingGun(i, 1, 1);
    const mounts = PLANS[id].mounts.map(({ pos }) => new THREE.Vector3(...pos));
    stood(mesh).forEach((p, v) => { if (p.distanceTo(before[v]) > 1e-4) assert.ok(mounts.some((at) => at.distanceTo(p) < 8), `${id}: more than its turrets turned`); });
  }
});

test("a planet site's buildings are drawn in its holder's paint and its nests in their own, the fuel rust red whoever holds it", async () => {
  const THREE = await import('three');
  const { createSites, sitesGeometry } = await import('../src/render/sites.js');
  const { createSim } = await import('../src/sim/world.js');
  const { DEFENCE_PAINTS } = await import('../src/gen/palettes.js');
  // (a sector with a nest round its hive among its built sites)
  const sim = createSim({ seed: 1, environment: 'belt', surface: { biome: 'rocky' }, sector: { number: 9, boss: 'dreadnought', hull: null, score: 0, slot: 0 } });
  assert.ok(sim.sites.some((s) => s.nest) && sim.sites.some((s) => !s.nest), 'no nest among built sites');
  const root = new THREE.Group(), sites = createSites(sim, root);
  const meshes = root.children.filter((c) => c.name === 'siteStructures');
  sim.sites.forEach((site, i) => {
    assert.equal(meshes[i].material.customProgramCacheKey().startsWith('bloom-shell'), Boolean(site.nest), `${site.kind}: drawn in the wrong paint`);
    assert.ok(meshes[i].geometry.attributes.slot, `${site.kind}: not drawn from the kit`);
  });
  const i = sim.sites.findIndex((s) => !s.nest), { uPaint } = meshes[i].material.userData.u;
  const paint = (slot) => uPaint.value[SLOTS.indexOf(slot)].getHex(), hex = (n) => new THREE.Color(n).getHex();
  assert.equal(paint('body'), hex(DEFENCE_PAINTS[sim.raiders].body));
  assert.equal(paint('mark'), hex(0xa8482a), 'the drums are not rust red');
  const tank = sitesGeometry({ kind: 'tank', x: 0, y: 0, z: 0, yaw: 0 }).attributes.slot;
  let rust = 0;
  for (let v = 0; v < tank.count; v++) if (tank.getX(v) === SLOTS.indexOf('mark')) rust++;
  assert.ok(rust > tank.count / 5, 'the drums do not wear it');
  // (in the fog the ground under them wears, the kit's shader still there)
  const shader = { uniforms: {}, vertexShader: 'void main() {\n#include <fog_pars_vertex>\n#include <fog_vertex>\n', fragmentShader: 'void main() {\n#include <fog_pars_fragment>\n#include <fog_fragment>\n' };
  meshes[i].material.onBeforeCompile(shader);
  assert.ok(!shader.vertexShader.includes('#include <fog_vertex>') && shader.fragmentShader.includes('vShare'), 'not the kit in radial fog');
  sites.dispose();
});

test("what a creature is drawn as is what a shot can hit: its taller body is inside the sphere the sim tests", async () => {
  const { createSim } = await import('../src/sim/world.js');
  const { shipHit } = await import('../src/sim/boss.js');
  const sim = createSim({ seed: 1, environment: 'belt', surface: { biome: 'alien' } });
  // (as the sim stands it: a target and a convoy's crawler; a spitter, which may only guard, as a guard)
  for (const [role, how] of [['spitter', { guard: true }], ['eggsac', { required: true }], ['hive', { required: true }], ['crawler', { required: true }]]) {
    for (let look = 1; look <= 6; look++) {
      const e = sim.spawnGround(role, 400 * look, 0, look, how), mesh = buildShipMesh(e.plan, { ...DEFENCE_PAINTS.compact }, { ground: true });
      mesh.position.copy(e.flight.position);
      mesh.quaternion.copy(e.flight.quaternion);
      for (const charge of [0, 0.5, 1]) { // at rest, and as it swells toward a send or a spit
        mesh.userData.setGlow(charge);
        mesh.userData.fly(0, {});
        const points = stood(mesh), out = new THREE.Vector3(), from = new THREE.Vector3();
        // A shot flying straight in at a drawn point from outside must meet the creature.
        const met = points.filter((p) => shipHit(e, from.copy(e.flight.position).add(out.subVectors(p, e.flight.position).multiplyScalar(4)), p, 0, 0.9) !== null);
        assert.ok(met.length > 0.97 * points.length, `${role}/${e.plan.design} at charge ${charge}: ${(100 - (100 * met.length) / points.length).toFixed(1)}% of it drawn where no shot can meet it`);
      }
    }
  }
});

test('a creature steps, winds and swells as it is told, a rooted one footed still', () => {
  for (const [role, design, tell] of [
    ['crawler', 'long', (mesh) => mesh.userData.setWalk(8)],
    ['crawler', 'humped', (mesh) => mesh.userData.setWalk(8)],
    ['spitter', 'stalk', (mesh) => mesh.userData.setGlow(1)],
    ['eggsac', 'clutch', (mesh) => mesh.userData.setGlow(1)],
    ['hive', 'mound', (mesh) => mesh.userData.setGlow(1)],
    ['hive', 'spire', (mesh) => mesh.userData.setGlow(1)],
  ]) {
    let plan = null;
    for (let seed = 1; plan?.design !== design; seed++) plan = planShip(createRng(seed), role);
    const mesh = buildShipMesh(plan, { ...DEFENCE_PAINTS.compact }, { ground: true });
    mesh.userData.fly(0, {});
    const at = stood(mesh);
    tell(mesh);
    mesh.userData.fly(0, {});
    const gone = moved(at, stood(mesh));
    assert.ok(gone > 0 && (role === 'crawler' || gone < at.length), `${role}/${design}: ${gone} of ${at.length} points moved`); // a crawler's whole body bobs as it walks
  }
});
