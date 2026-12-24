// How the Hive-ark is drawn and hit (see render/hiveship.js, gen/hiveplan.js and the ark look design, §8 Tests): what
// you see stays what you hit, its parts stay the size the sim has them, its maw stays open to fly into, it comes apart
// into the hulls it was bound of, and its membrane is lost in a nebula's gas as its body is.
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { BoxGeometry, CylinderGeometry, DoubleSide, LatheGeometry, Mesh, MeshBasicMaterial, MeshStandardMaterial, Quaternion, Raycaster, Vector2, Vector3 } from 'three';
import { mergeGeometries } from 'three/addons/utils/BufferGeometryUtils.js';
import { HIVE, MAW } from '../src/gen/hiveplan.js';
import { MOUTH_Y } from '../src/gen/hivehull.js';
import { planHivePart } from '../src/gen/hiveparts.js';
import { spitterDesign, finishPlan } from '../src/gen/shipplan.js';
import { createRng } from '../src/core/rng.js';
import { HIVE_DETAIL, createIris } from '../src/render/hiveark.js';
import { buildSectionMesh } from '../src/render/capital.js';
import { shieldMaterial } from '../src/render/shield.js';
import { createCapital } from '../src/sim/capital.js';
import { splitCapital } from '../src/sim/capitalbreak.js';
import { hullOf } from '../src/sim/boss.js';
import { hullGap, hullPoint } from '../src/sim/boss.js';
import { solidGap } from '../src/sim/solids.js';
import { raidSector } from './capitalkit.js';
import { DT, controls } from './simkit.js';

const PIECES = ['core', 'over', 'port', 'starboard'];
/** Everything drawn of its hull: the old warships' and what grew. */
const drawn = (quality = 'high') => [...HIVE_DETAIL.structure(HIVE, quality), ...HIVE_DETAIL.growth(HIVE, quality)];
const each = (geometry, fn) => {
  const p = geometry.attributes.position;
  for (let i = 0; i < p.count; i++) fn(p.getX(i), p.getY(i), p.getZ(i));
};

/** Positions alone, unindexed, to merge for a ray. */
const bare = (g) => {
  const out = g.index ? g.toNonIndexed() : g.clone();
  for (const name of Object.keys(out.attributes)) if (name !== 'position') out.deleteAttribute(name);
  return out;
};
const solidGeometry = (s) => {
  const g = s.type === 'box' ? new BoxGeometry(...s.half.map((h) => h * 2))
    : s.type === 'cylinder' ? new CylinderGeometry(s.radius, s.radius, s.half * 2, 32).rotateX(Math.PI / 2)
      : new LatheGeometry([[s.inner, -s.half], [s.outer, -s.half], [s.outer, s.half], [s.inner, s.half], [s.inner, -s.half]].map((p) => new Vector2(...p)), 32).rotateX(Math.PI / 2);
  if (s.turn) g.applyQuaternion(s.turn);
  return g.translate(...s.center);
};
const meshOf = (geometries) => new Mesh(mergeGeometries(geometries.map(bare)), new MeshBasicMaterial({ side: DoubleSide }));

test('every solid names one of its four hulls, and it collides as no more than 80', () => {
  assert.deepEqual([...new Set(HIVE.solids.map((s) => s.piece))].sort(), PIECES);
  assert.ok(HIVE.solids.length <= 80, `${HIVE.solids.length} solids`);
});

test('a shot at what is drawn of it meets its solids within 8 units, three times in five', () => {
  const seen = meshOf(drawn()), solid = meshOf(HIVE.solids.map(solidGeometry)), rng = createRng(1).fork('fit'), ray = new Raycaster();
  const p = seen.geometry.attributes.position, at = new Vector3();
  let near = 0, hit = 0;
  for (let i = 0; i < 700; i++) { // from all round, each aimed by a point of the drawn ship
    at.fromBufferAttribute(p, rng.int(0, p.count - 1)).add(new Vector3(rng.range(-6, 6), rng.range(-6, 6), rng.range(-6, 6)));
    const way = new Vector3(rng.range(-1, 1), rng.range(-1, 1), rng.range(-1, 1)).normalize();
    ray.set(at.clone().addScaledVector(way, -900), way);
    const a = ray.intersectObject(seen)[0]?.distance, b = ray.intersectObject(solid)[0]?.distance;
    if (a === undefined && b === undefined) continue;
    hit++;
    if (a !== undefined && b !== undefined && Math.abs(a - b) <= 8) near++;
  }
  assert.ok(near / hit >= 0.6, `${(100 * near / hit).toFixed(1)}% within 8`);
});

test('nothing of it reaches past 210 of its axis, drawn or solid, at both qualities', () => {
  for (const quality of ['high', 'low']) for (const g of drawn(quality)) each(g, (x, y) => assert.ok(Math.hypot(x, y) <= 210, `drawn ${Math.hypot(x, y).toFixed(1)}`));
  for (const g of HIVE.solids.map(solidGeometry)) each(g, (x, y) => assert.ok(Math.hypot(x, y) <= 210, `solid ${Math.hypot(x, y).toFixed(1)}`));
});

test('the way into its maw is 34 clear, drawn and solid, from far ahead of the prows to the lips', () => {
  const solids = hullOf(HIVE).solids, lips = HIVE.solids.find((s) => s.type === 'ring').center[2], at = new Vector3();
  for (let z = -600; z <= lips; z += 4) for (let k = 0; k < 24; k++) {
    const a = (k / 24) * Math.PI * 2;
    at.set(Math.cos(a) * 34, MOUTH_Y + Math.sin(a) * 34, z);
    for (const s of solids) assert.ok(solidGap(s, at) > 0, `solid in the way at z ${z}`);
  }
  for (const quality of ['high', 'low']) for (const g of drawn(quality)) each(g, (x, y, z) => {
    if (z < lips) assert.ok(Math.hypot(x, y - MOUTH_Y) >= 34, `drawn in the way at z ${z.toFixed(0)}`);
  });
  assert.ok(MAW.half[0] < 34);
});

test('its iris hides the light down its throat while shut, and slides out of the way open', () => {
  const iris = createIris(new MeshStandardMaterial()), p = iris.mesh.geometry.attributes.position;
  const nearest = () => {
    let r = Infinity;
    for (let i = 0; i < p.count; i++) r = Math.min(r, Math.hypot(p.getX(i), p.getY(i) - MOUTH_Y));
    return r;
  };
  const shut = [...p.array];
  assert.ok(nearest() < 10, 'its blades cross the throat');
  iris.step(true, 5);
  assert.equal(iris.open, 1);
  assert.ok(nearest() >= 34, `open to ${nearest().toFixed(1)}`);
  iris.step(false, 5);
  assert.deepEqual([...p.array], shut);
});

test('its break-up is its three hulls and what grew between them, each drawn as it was where it was', () => {
  const cap = createCapital(1, HIVE, new Vector3(), new Quaternion()), material = new MeshStandardMaterial();
  let id = 2;
  const sections = splitCapital(cap, createRng(3), () => id++);
  assert.deepEqual(sections.map((s) => s.solids[0].piece).sort(), PIECES);
  for (const s of sections) {
    assert.equal(new Set(s.solids.map((o) => o.piece)).size, 1);
    const mesh = buildSectionMesh(s.solids, s.colors, material, 'high', null, s.mid);
    mesh.geometry.computeBoundingBox();
    const box = mesh.geometry.boundingBox;
    for (const solid of s.solids) assert.ok(box.distanceToPoint(new Vector3(...solid.center)) < 25, `${solid.piece}: drawn where it is solid`);
  }
  const by = Object.fromEntries(sections.map((s) => [s.solids[0].piece, s.flight.velocity]));
  assert.ok(by.over.y > 0 && by.starboard.x > 0 && by.port.x < 0, 'up, out to starboard, out to port');
  assert.equal(by.core.length(), 0, 'what grew between them drifts where it was');
});

test('its parts are drawn within their size, and its spitters keep the muzzle and mount of the bare one', () => {
  for (const role of ['bay', 'engine', 'emitter', 'firenode', 'pdturret']) {
    const plan = planHivePart(createRng(7), role);
    for (const p of plan.parts) {
      const points = p.path ? p.path.map((v) => ({ at: v.map((x, i) => x + p.pos[i]), size: p.girth })) : [{ at: p.pos, size: Math.max(...p.size) }];
      for (const { at, size } of points) assert.ok(Math.hypot(...at) + size / 2 <= plan.radius * 1.0001, `${role} ${p.kind}`);
    }
  }
  for (let seed = 0; seed < 20; seed++) {
    const rng = createRng(seed), plain = finishPlan(rng, 'pdturret', spitterDesign(rng)), grown = planHivePart(createRng(seed), 'pdturret');
    assert.equal(grown.radius, plain.radius);
    assert.deepEqual(grown.guns, plain.guns);
    assert.deepEqual(grown.pivots, plain.pivots);
  }
});

test('its own hull hides no more of its spitters\' sky than the old body did: a tenth', () => {
  const solid = meshOf(HIVE.solids.map(solidGeometry)), rng = createRng(1).fork('arcs'), ray = new Raycaster(), way = new Vector3(), up = new Vector3();
  let blocked = 0, shots = 0;
  for (const m of HIVE.mounts) {
    up.fromArray(m.up);
    const muzzle = new Vector3(...m.pos).addScaledVector(up, 8);
    for (let n = 0; n < 200;) {
      way.set(rng.range(-1, 1), rng.range(-1, 1), rng.range(-1, 1));
      const length = way.length();
      if (length > 1 || length < 0.1 || way.divideScalar(length).dot(up) < Math.sin(Math.PI / 12)) continue; // its cone
      n++, shots++;
      ray.set(muzzle, way);
      ray.far = 500;
      if (ray.intersectObject(solid).length) blocked++;
    }
  }
  assert.ok(blocked / shots <= 0.1, `${(100 * blocked / shots).toFixed(1)}% blocked`);
});

test('no ship is held against it for 6 seconds in ten flights through the gaps between its hulls', () => {
  for (let n = 0; n < 10; n++) {
    const sim = raidSector(3 + n, 8, 'bloom'), cap = sim.capitals[0] ?? (() => { for (let i = 0; i < 600 && !sim.capitals[0]; i++) sim.step(DT, controls(sim)); return sim.capitals[0]; })();
    sim.killAllEnemies();
    const a = (n / 10) * Math.PI * 2 + 0.3, z = -330 + 14 * n, at = (r, back) => hullPoint(cap, new Vector3(Math.cos(a) * r * back, MOUTH_Y + Math.sin(a) * r * back, z), new Vector3());
    sim.player.flight.position.copy(at(330, -1));
    const ship = sim.spawnEnemy('dart', at(330, 1), new Quaternion().setFromUnitVectors(new Vector3(0, 0, -1), at(330, -1).sub(at(330, 1)).normalize()));
    let held = 0, worst = 0;
    for (let i = 0; i < 20 / DT && ship.alive; i++) {
      sim.player.flight.position.copy(at(330, -1));
      sim.player.flight.velocity.set(0, 0, 0);
      sim.step(DT, controls(sim));
      held = hullGap(cap, ship.flight.position) < ship.radius + 1 ? held + DT : 0;
      worst = Math.max(worst, held);
    }
    assert.ok(worst < 6, `flight ${n}: held ${worst.toFixed(1)} s`);
  }
});

test('its membrane takes the scene\'s fog, so a nebula never shows it clearer than the ship inside it', () => {
  const material = shieldMaterial();
  assert.equal(material.fog, true);
  // Only an exponential fog declares a density: a surface's linear fog must still compile it.
  assert.match(material.fragmentShader, /#ifdef FOG_EXP2\s+if \( uSkin/);
  assert.match(material.fragmentShader, /uSkin > 0\.5 \) gl_FragColor\.rgb \*= exp\( -fogDensity/);
});
