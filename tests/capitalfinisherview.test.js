// How a raid's finisher is drawn (render/finisher.js) and a torn shell leaves the capital's meshes (render/capital.js).
import { test } from 'node:test';
import assert from 'node:assert/strict';
import * as THREE from 'three';
import { MERIDIAN } from '../src/gen/capitalplan.js';
import { buildCapitalMesh, stripPiece } from '../src/render/capital.js';
import { MERIDIAN_DETAIL } from '../src/render/talonship.js';
import { createFinisherView } from '../src/render/finisher.js';

test('it adds at most 8 draws with the torn shells: every mesh of it drawn in one pass', () => {
  const root = new THREE.Group();
  createFinisherView({ finisher: null }, root);
  const meshes = [];
  root.traverse((o) => { if (o.isMesh) meshes.push(o); });
  for (const m of meshes) assert.ok(m.material.forceSinglePass || m.material.side !== THREE.DoubleSide, `${m.name} draws twice`);
  assert.ok(meshes.length + 2 <= 8, `${meshes.length} meshes and two torn shells`);
});

test('a torn shell leaves nothing of itself, and all the rest stays', () => {
  for (const quality of ['high', 'low']) for (const { piece } of MERIDIAN.shells) {
    const group = buildCapitalMesh(MERIDIAN, quality);
    /** The triangles still drawn, by the piece each is of. */
    const drawn = () => {
      const n = {};
      group.traverse((mesh) => {
        if (!mesh.isMesh || mesh.isInstancedMesh || mesh.name === 'flames') return;
        const { position } = mesh.geometry.attributes, index = mesh.geometry.index, count = index ? index.count : position.count;
        for (let t = 0; t + 2 < count; t += 3) {
          const c = [0, 1, 2].map((k) => new THREE.Vector3().fromBufferAttribute(position, index ? index.getX(t + k) : t + k));
          if (new THREE.Triangle(...c).getArea() < 1e-6) continue;
          const own = MERIDIAN_DETAIL.pieceAt(c[0].add(c[1]).add(c[2]).divideScalar(3).toArray());
          n[own] = (n[own] ?? 0) + 1;
        }
      });
      return n;
    };
    const before = drawn();
    assert.ok(before[piece] > 100);
    stripPiece(group, MERIDIAN, piece);
    const after = drawn(), others = (n) => Object.entries(n).filter(([k]) => k !== piece).reduce((sum, [, v]) => sum + v, 0);
    assert.ok((after[piece] ?? 0) < 0.03 * before[piece], `${quality}: ${after[piece]} of ${before[piece]} of ${piece} left`);
    assert.ok(others(after) > 0.97 * others(before), `${quality}: ${piece} took ${others(before) - others(after)} of the rest`);
  }
});
