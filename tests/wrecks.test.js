import { test } from 'node:test';
import assert from 'node:assert/strict';
import { DoubleSide, Mesh, MeshBasicMaterial, Raycaster, Vector3 } from 'three';
import { planSector } from '../src/gen/scene.js';
import { hulkGeometry } from '../src/render/wrecks.js';

const hulksOf = (seed) => planSector(seed, 'wrecks').wrecks;

test('every part of a hulk is drawn inside its collision spheres', () => {
  const a = new Vector3(), b = new Vector3(), c = new Vector3(), p = new Vector3();
  for (const seed of [1, 2, 3]) {
    for (const wreck of hulksOf(seed)) {
      const spheres = wreck.pieces.flatMap((q) => q.centers.map((cc) => ({ pos: new Vector3(...cc), radius: q.radius })));
      const inside = (pt) => spheres.some((s) => pt.distanceTo(s.pos) <= s.radius + 1e-6);
      const pos = hulkGeometry(wreck).attributes.position;
      for (let i = 0; i < pos.count; i += 3) {
        a.fromBufferAttribute(pos, i); b.fromBufferAttribute(pos, i + 1); c.fromBufferAttribute(pos, i + 2);
        const samples = [a, b, c, p.copy(a).add(b).multiplyScalar(0.5), a.clone().add(c).multiplyScalar(0.5),
          b.clone().add(c).multiplyScalar(0.5), a.clone().add(b).add(c).divideScalar(3)];
        for (const s of samples) assert.ok(inside(s), `seed ${seed}: hull point ${s.toArray().map(Math.round)} outside its spheres`);
      }
    }
  }
});

test('the hull fills its spheres all round (no invisible walls)', () => {
  // Rays aimed square at the axis, at every sphere centre and halfway between, must meet the hull at least
  // 0.8 radii out: the collision surface there is 0.92–1 radii out.
  const ray = new Raycaster();
  for (const wreck of hulksOf(2)) {
    const mesh = new Mesh(hulkGeometry(wreck), new MeshBasicMaterial({ side: DoubleSide }));
    for (const piece of wreck.pieces) {
      const axis = new Vector3(...piece.axis), R = piece.radius;
      const side = new Vector3().crossVectors(axis, Math.abs(axis.y) < 0.9 ? new Vector3(0, 1, 0) : new Vector3(1, 0, 0)).normalize();
      const points = piece.centers.flatMap((c, i) => {
        const here = new Vector3(...c);
        return i === 0 ? [here] : [here, here.clone().add(new Vector3(...piece.centers[i - 1])).multiplyScalar(0.5)];
      });
      for (const at of points) {
        for (let k = 0; k < 16; k++) {
          const dir = side.clone().applyAxisAngle(axis, (k / 16) * Math.PI * 2);
          ray.set(at.clone().addScaledVector(dir, 2 * R), dir.clone().negate());
          const [hit] = ray.intersectObject(mesh);
          const out = hit ? (2 * R - hit.distance) / R : 0;
          assert.ok(out >= 0.8, `hull surface only ${out.toFixed(2)} radii out`);
        }
      }
    }
  }
});

test('hulk geometry is deterministic', () => {
  const [wreck] = hulksOf(1);
  assert.deepEqual(Array.from(hulkGeometry(wreck).attributes.position.array), Array.from(hulkGeometry(wreck).attributes.position.array));
  const g = hulkGeometry(wreck);
  assert.ok(g.attributes.normal && g.attributes.color, 'normals and colours');
  assert.equal(g.index, null);
});
