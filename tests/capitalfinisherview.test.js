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

test('a torn shell leaves nothing of itself, and takes nothing of the rest', () => {
  const PIECES = MERIDIAN_DETAIL.pieces;
  for (const quality of ['high', 'low']) for (const { piece } of MERIDIAN.shells) {
    const group = buildCapitalMesh(MERIDIAN, quality, true, { levels: { bays: 3, defences: 3, engines: 3, decks: 3 }, dark: [] });
    /** The triangles still drawn: how many of each piece, as they were marked when they were built, and how many are marked of `piece` and do not lie on it, or the other way about. */
    const drawn = () => {
      const n = {}, c = [0, 1, 2].map(() => new THREE.Vector3()), one = new THREE.Triangle(...c);
      let astray = 0;
      group.traverse((mesh) => {
        if (!mesh.isMesh || mesh.isInstancedMesh || mesh.name === 'flames') return;
        const { position } = mesh.geometry.attributes, { index } = mesh.geometry, { pieces } = mesh.userData, count = index ? index.count : position.count;
        if (pieces) assert.equal(pieces.length, count / 3, `${mesh.name}: a mark to every triangle`);
        for (let t = 0; t + 2 < count; t += 3) {
          c.forEach((v, k) => v.fromBufferAttribute(position, index ? index.getX(t + k) : t + k));
          if (one.getArea() < 1e-6) continue;
          const own = pieces ? PIECES[pieces[t / 3]] : 'none', by = MERIDIAN_DETAIL.pieceAt(one.getMidpoint(new THREE.Vector3()).toArray());
          n[own] = (n[own] ?? 0) + 1;
          if ((own === piece) !== (by === piece)) astray++;
        }
      });
      return { n, astray };
    };
    const { n: before, astray } = drawn();
    assert.ok(before[piece] > 100);
    assert.ok(astray < 0.1 * before[piece], `${quality}: ${astray} marked otherwise than where they lie, of ${before[piece]} of ${piece}`);
    stripPiece(group, MERIDIAN, piece);
    const { [piece]: left = 0, ...rest } = drawn().n, { [piece]: _, ...others } = before;
    assert.equal(left, 0, `${quality}: ${left} of ${before[piece]} of ${piece} left`);
    assert.deepEqual(rest, others, `${quality}: ${piece} took some of the rest`);
  }
});
