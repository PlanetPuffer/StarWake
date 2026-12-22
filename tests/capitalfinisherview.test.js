// How a raid's finisher is drawn (render/finisher.js) and a torn ring leaves the capital's meshes (render/capital.js).
import { test } from 'node:test';
import assert from 'node:assert/strict';
import * as THREE from 'three';
import { MERIDIAN } from '../src/gen/capitalplan.js';
import { buildCapitalMesh, stripRing } from '../src/render/capital.js';
import { createFinisherView } from '../src/render/finisher.js';

test('it adds at most 8 draws with the torn rings: every mesh of it drawn in one pass', () => {
  const root = new THREE.Group();
  createFinisherView({ finisher: null }, root);
  const meshes = [];
  root.traverse((o) => { if (o.isMesh) meshes.push(o); });
  for (const m of meshes) assert.ok(m.material.forceSinglePass || m.material.side !== THREE.DoubleSide, `${m.name} draws twice`);
  assert.ok(meshes.length + 2 <= 8, `${meshes.length} meshes and two torn rings`);
});

test('a torn ring leaves nothing of itself off the spine, and the other rings stay', () => {
  for (const quality of ['high', 'low']) {
    for (let i = 0; i < 3; i++) {
      const group = buildCapitalMesh(MERIDIAN, quality);
      const [w, h] = MERIDIAN.solids.find((s) => s.part === 'spine').half;
      /** The triangles with a corner off the spine, wholly beside the plane of ring `r`. */
      const offSpine = (r) => {
        let n = 0;
        group.traverse((mesh) => {
          if (!mesh.isMesh || mesh.isInstancedMesh || mesh.name === 'flames') return;
          const { position } = mesh.geometry.attributes, index = mesh.geometry.index;
          const count = index ? index.count : position.count;
          for (let t = 0; t + 2 < count; t += 3) {
            const c = [0, 1, 2].map((k) => new THREE.Vector3().fromBufferAttribute(position, index ? index.getX(t + k) : t + k));
            const area = new THREE.Triangle(...c).getArea();
            if (area > 1e-6 && c.every((v) => Math.abs(v.z - MERIDIAN.rings[r].z) <= 19) && c.some((v) => Math.abs(v.x) > w + 4 || Math.abs(v.y) > h + 4)) n++;
          }
        });
        return n;
      };
      const before = [0, 1, 2].map(offSpine);
      stripRing(group, MERIDIAN, i);
      assert.equal(offSpine(i), 0, `${quality} ring ${i}`);
      for (const r of [0, 1, 2]) if (r !== i) assert.equal(offSpine(r), before[r], `${quality} ring ${r} after ${i}`);
    }
  }
});
