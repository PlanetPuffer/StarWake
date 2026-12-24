// The dead ship drawn (see src/render/deadship.js, deadshiphull.js and deadshiplight.js): onto the very solids the sim
// collides with, its light by what they hide, in steps.
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { Group, Quaternion, Vector3 } from 'three';
import { deadShip } from '../src/gen/deadshipplan.js';
import { hullGap, hullOf, shipHit } from '../src/sim/boss.js';
import { createRng } from '../src/core/rng.js';
import { inOneGo } from '../src/core/steps.js';
import { drawPiece, lampsOf } from '../src/render/deadshiphull.js';
import { createLight, createSight, createSunMap, firstLight } from '../src/render/deadshiplight.js';
import { createDeadShipView } from '../src/render/deadship.js';

const SUN = new Vector3(0.45, 0.78, -0.42).normalize();
const standing = (plan) => ({ plan, hull: hullOf(plan), flight: { position: new Vector3(), quaternion: new Quaternion() } });
/** Dead ship `seed` drawn: its plan, its sight, and the geometries of its hull and of its fine parts. */
function drawn(seed) {
  const plan = deadShip(seed), sight = createSight(plan.solids), lamps = lampsOf(plan);
  const pieces = plan.pieces.map((_, i) => inOneGo(drawPiece(plan, i, sight, lamps)));
  return { plan, sight, lamps, hull: pieces.map((p) => p.hull.geometry()), fine: pieces.map((p) => p.fine.geometry()) };
}
const corners = (geometries) => geometries.flatMap((g) => Array.from({ length: g.attributes.position.count }, (_, i) => new Vector3().fromBufferAttribute(g.attributes.position, i)));
const unit = (rng) => { const u = rng.range(-1, 1), a = rng.range(0, 2 * Math.PI), s = Math.sqrt(1 - u * u); return new Vector3(s * Math.cos(a), u, s * Math.sin(a)); };
/** How far along from `a` the way `d` first meets a triangle of `geometries`, or Infinity, and whether that shows its face, not its back. */
function meets(geometries, a, d) {
  let near = Infinity, faces = true;
  for (const { attributes: { position: { array: p } } } of geometries) {
    for (let i = 0; i < p.length; i += 9) {
      const ux = p[i + 3] - p[i], uy = p[i + 4] - p[i + 1], uz = p[i + 5] - p[i + 2], vx = p[i + 6] - p[i], vy = p[i + 7] - p[i + 1], vz = p[i + 8] - p[i + 2];
      const qx = d.y * vz - d.z * vy, qy = d.z * vx - d.x * vz, qz = d.x * vy - d.y * vx, det = ux * qx + uy * qy + uz * qz;
      if (Math.abs(det) < 1e-9) continue;
      const sx = a.x - p[i], sy = a.y - p[i + 1], sz = a.z - p[i + 2], b = (sx * qx + sy * qy + sz * qz) / det;
      if (b < 0 || b > 1) continue;
      const rx = sy * uz - sz * uy, ry = sz * ux - sx * uz, rz = sx * uy - sy * ux, c = (d.x * rx + d.y * ry + d.z * rz) / det;
      if (c < 0 || b + c > 1) continue;
      const t = (vx * rx + vy * ry + vz * rz) / det;
      if (t > 0 && t < near) { near = t; faces = det > 0; }
    }
  }
  return { near, faces };
}

test('what its solids hide is what the sim stops a shot on', () => {
  for (const seed of [1, 2, 3, 4]) {
    const plan = deadShip(seed), ship = standing(plan), sight = createSight(plan.solids), rng = createRng(seed), end = new Vector3();
    for (let i = 0; i < 1500; i++) {
      const a = new Vector3(rng.range(-130, 130), rng.range(-90, 110), rng.range(-520, 520)), d = unit(rng), reach = rng.range(40, 900);
      const hit = shipHit(ship, a, end.copy(a).addScaledVector(d, reach), 0, 1), first = sight.first(a.x, a.y, a.z, d.x, d.y, d.z);
      assert.equal(sight.hidden(a.x, a.y, a.z, d.x, d.y, d.z, reach), hit !== null);
      assert.equal(first < reach, hit !== null);
      assert.equal(sight.within(a.x, a.y, a.z), hullGap(ship, a) < 0);
    }
  }
});

/** An engine's corners are cut by 11, so they are 5.5 inside its solid's: a look this deep in any solid has met what is drawn of it. */
const DEEP = 6;

test('what looks solid is, and what is solid is drawn: seen from anywhere, in it or out', () => {
  for (const seed of [1, 2, 5, 8]) {
    const { plan, sight, hull } = drawn(seed), ship = standing(plan), rng = createRng(seed).fork('views'), end = new Vector3(), last = plan.pieces.at(-1);
    const core = createSight(plan.solids.map((b) => ({ ...b, half: b.half.map((h) => h - Math.min(DEEP, h / 2)) })));
    /** Whether `p` is in the mouth of an engine's bell, a lining seen from its open end. */
    const inBell = (p) => { const v = p.clone().sub(last.center); return (last.turn ? v.applyQuaternion(last.turn.clone().invert()) : v).z > 90; };
    for (let i = 0; i < 260; i++) {
      const a = i % 2 ? rng.pick(plan.points).clone() : unit(rng).multiplyScalar(620).add(new Vector3(0, 0, rng.range(-400, 400)));
      if (sight.within(a.x, a.y, a.z)) continue;
      const to = new Vector3(rng.range(-110, 110), rng.range(-80, 80), rng.range(-500, 500)), d = to.sub(a).normalize();
      const deep = core.first(a.x, a.y, a.z, d.x, d.y, d.z), { near: seen, faces } = meets(hull, a, d);
      if (shipHit(ship, a, end.copy(a).addScaledVector(d, 1500), 5, 1) === null) assert.equal(seen, Infinity, `seed ${seed}: something hangs where nothing is solid`);
      if (seen < Infinity) assert.ok(faces || inBell(end.copy(a).addScaledVector(d, seen)), `seed ${seed}: the back of a plate shows`);
      if (deep < Infinity) assert.ok(seen <= deep, `seed ${seed}: a wall that cannot be seen`);
    }
  }
});

test('the plates on its flanks, its bridge and its jaw stand on them, their faces out', () => {
  for (const seed of [1, 2, 3, 4]) {
    const { plan, sight, hull } = drawn(seed), rng = createRng(seed).fork('plates');
    let proud = 0, looks = 0;
    plan.pieces.forEach(({ kind, flip, center, turn, size: [x, y] }, i) => {
      const at = (...p) => { const v = new Vector3(...p); return (turn ? v.applyQuaternion(turn) : v).add(center); };
      const look = (from, to) => {
        const a = at(...from), d = at(...to).sub(a).normalize(), { near, faces } = meets(hull, a, d), out = sight.first(a.x, a.y, a.z, d.x, d.y, d.z) - near;
        assert.ok(faces, `seed ${seed}, ${kind}: the back of a plate shows`);
        looks++;
        if (out > 1.9) proud++; // more than the hull's own plates
      };
      for (const s of kind === 'sideless' ? [flip] : ['hall', 'heart', 'roofless'].includes(kind) ? [1, -1] : []) {
        for (let k = 0; k < 40; k++) { const h = rng.range(-22, 6), z = rng.range(-32, 32); if (i < plan.pieces.length - 1) look([s * (x + 90), h, z], [0, h, z]); } // the last has its engines there
      }
      if (kind === 'hall') for (let k = 0; k < 20; k++) for (const s of [1, -1]) { const h = y + rng.range(3, 17), z = rng.range(-10, 14); look([s * 90, h, z], [0, h, z]); }
      if (i === 0) for (let k = 0; k < 20; k++) { const u = rng.range(-16, 16), z = rng.range(-130, -50); look([u, 60, z], [u, -y, z]); }
    });
    assert.ok(proud / looks > 0.45, `seed ${seed}: ${proud} of ${looks}`);
  }
});

test('nothing drawn stands far off a solid, and the line through it is clear to the eye', () => {
  for (let seed = 1; seed <= 12; seed++) {
    const { plan, hull, fine } = drawn(seed), ship = standing(plan);
    /** The farthest any corner of `list` is off a solid, and any edge's middle. */
    const off = (list) => {
      const at = corners(list), middle = new Vector3();
      let far = 0;
      at.forEach((p, i) => { far = Math.max(far, hullGap(ship, p), hullGap(ship, middle.copy(p).add(at[i % 3 === 2 ? i - 2 : i + 1]).multiplyScalar(0.5))); });
      return far;
    };
    assert.ok(off(hull) < 6, `seed ${seed}: ${off(hull).toFixed(1)} off`);
    const all = corners([...hull, ...fine]), on = new Vector3();
    for (let i = 0; i + 1 < plan.line.length; i++) {
      const a = plan.line[i], along = plan.line[i + 1].clone().sub(a), len = along.lengthSq();
      for (const p of all) {
        const t = Math.min(1, Math.max(0, on.copy(p).sub(a).dot(along) / len));
        assert.ok(on.copy(a).addScaledVector(along, t).distanceTo(p) > 15, `seed ${seed}: something ${on.distanceTo(p).toFixed(1)} off the line`);
      }
    }
  }
});

test('its light: open sky on its back, dim in its ways but never less than some, amber by the reactor alone', () => {
  const { plan, sight, lamps, hull } = drawn(3), light = createLight(sight, SUN, lamps, plan.seed);
  hull.forEach((g, i) => { firstLight(g, plan.pieces[i].center); inOneGo(light.light(g)); });
  /** The mean of channel `c` over the corners that `pick(position, normal)` takes. */
  const mean = (c, pick) => {
    let sum = 0, n = 0;
    for (const g of hull) for (let i = 0; i < g.attributes.position.count; i++) {
      if (!pick(new Vector3().fromBufferAttribute(g.attributes.position, i), new Vector3().fromBufferAttribute(g.attributes.normal, i))) continue;
      sum += g.attributes.aLight.getComponent(i, c);
      n++;
    }
    return sum / n;
  };
  const way = plan.pieces.find((p) => p.kind === 'way').middles[0], reactor = lamps.find((l) => l.amber).at;
  const back = mean(0, (p, n) => p.y > 74 && n.y > 0.9), tight = mean(0, (p) => p.distanceTo(way) < 40);
  assert.ok(back > 0.9, `its back: ${back}`);
  assert.ok(tight < 0.45, `the tight way: ${tight}`);
  assert.ok(mean(1, (p) => p.distanceTo(way) < 40) > 0.15, 'the tight way is lit by its lamps');
  assert.ok(mean(2, (p) => p.distanceTo(reactor) < 60) > 0.05);
  assert.equal(mean(2, (p) => p.distanceTo(reactor) > 130), 0);
});

test("the sun's map holds all of it, whichever way the sun is", () => {
  const { solids } = deadShip(4), rng = createRng(4), p = new Vector3();
  for (const sun of [SUN, new Vector3(0, 1, 0), unit(rng), unit(rng)]) {
    const { uSunMatrix } = createSunMap(solids, sun).uniforms;
    for (const { center, half, turn } of solids) for (let i = 0; i < 8; i++) {
      p.set(i & 1 ? half[0] : -half[0], i & 2 ? half[1] : -half[1], i & 4 ? half[2] : -half[2]);
      if (turn) p.applyQuaternion(turn);
      p.add(new Vector3(...center)).applyMatrix4(uSunMatrix.value);
      assert.ok([p.x, p.y, p.z].every((v) => v > 0 && v < 1), p.toArray().join());
    }
    const a = new Vector3(0, 0, 0).applyMatrix4(uSunMatrix.value).z, b = sun.clone().multiplyScalar(50).applyMatrix4(uSunMatrix.value).z;
    assert.ok(b < a, 'nearer the sun is nearer in the map');
  }
});

test('its view is made in small steps, its sun drawn once, its fine parts left out on Low and far off, and all of it let go', () => {
  const root = new Group(), ship = { ...standing(deadShip(6)), guns: [], crates: [] }, baked = [];
  let clock = 0; // a millisecond on each time it is asked
  const view = createDeadShipView(ship, root, { pos: SUN.clone().multiplyScalar(4000).toArray() }, () => clock++);
  const gfx = { bake: (draw) => { baked.push(draw); return () => baked.splice(baked.indexOf(draw), 1); } };
  let steps = 1;
  for (const work = view.build(gfx); !work.next().done;) steps++;
  assert.ok(steps > 120, `${steps} steps`);
  assert.equal(baked.length, 1);
  const meshes = [];
  root.traverse((o) => { if (o.isMesh && !o.isInstancedMesh) meshes.push(o); }); // its hull's: what is inside it is tests/wreckinside.test.js's
  assert.ok(meshes.length <= 27, `${meshes.length} meshes`);
  const triangles = meshes.reduce((n, m) => n + m.geometry.attributes.position.count / 3, 0);
  assert.ok(triangles < 135000, `${triangles} triangles`);
  const shown = (quality, at) => { view.sync({ position: new Vector3(...at) }, quality); return meshes.filter((m) => m.visible).length; };
  const lit = () => meshes.filter((m) => m.geometry.attributes.aLight?.version > 0).length;
  const near = shown('high', [0, 0, 0]);
  assert.equal(lit(), 0, 'its light is not all done in the first frame');
  let frames = 1;
  for (; lit() < 18 && frames < 5000; frames++) shown('high', [0, 0, 0]);
  assert.equal(lit(), 18);
  shown('high', [0, 0, 0]);
  const asked = clock;
  shown('high', [0, 0, 0]);
  assert.ok(clock - asked <= 2, 'and once it is, there is no more to do');
  assert.equal(near, meshes.length);
  assert.equal(shown('low', [0, 0, 0]), near - 9);
  assert.equal(shown('high', [0, 1500, 0]), near - 9);
  view.dispose();
  assert.equal(baked.length, 0);
});
