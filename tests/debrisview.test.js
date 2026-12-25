// The held pieces' look (src/render/debris.js): a black orb at each live piece, its rim lit when telling or flung.
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { Group, Matrix4, Quaternion, Vector3 } from 'three';
import { createRng } from '../src/core/rng.js';
import { createDebris, fling, holdDebris, pickFling } from '../src/sim/debris.js';
import { ROLE_STATS } from '../src/sim/ai.js';
import { createDebrisView, debrisGlow } from '../src/render/debris.js';

const SPEC = ROLE_STATS.maelstrom.debris;
const host = () => ({ alive: true, role: 'maelstrom', radius: 100, flight: { position: new Vector3(), quaternion: new Quaternion() } });
const matrixAt = (mesh, i) => { const m = new Matrix4(); mesh.getMatrixAt(i, m); return m; };
const scaleAt = (mesh, i) => new Vector3().setFromMatrixScale(matrixAt(mesh, i)).x;
const posAt = (mesh, i) => new Vector3().setFromMatrixPosition(matrixAt(mesh, i));

test('a piece glows not at all in orbit, rising through its tell, and fully flung', () => {
  const pool = createDebris(4), hold = holdDebris(pool, host(), SPEC, createRng(1));
  const p = pool.pieces[0];
  assert.equal(debrisGlow(p), 0);
  const told = pickFling(pool, hold, p.pos);
  assert.equal(debrisGlow(told), 0);
  told.tell = SPEC.tell / 2;
  assert.ok(Math.abs(debrisGlow(told) - 0.5) < 1e-9);
  fling(told, new Vector3(1, 0, 0), SPEC.speed);
  assert.equal(debrisGlow(told), 1);
});

test('each live piece is drawn at its place and size, a glowing one lit; those drawn into their host, and dead slots, hidden', () => {
  const scene = new Group(), pool = createDebris(12), hold = holdDebris(pool, host(), SPEC, createRng(2));
  const view = createDebrisView(scene, 12);
  assert.equal(scene.children.length, 1);
  const flung = pickFling(pool, hold, new Vector3(500, 0, 0));
  fling(flung, new Vector3(1, 0, 0), SPEC.speed);
  view.sync(pool);
  const glow = view.orbs.geometry.getAttribute('aGlow');
  pool.pieces.forEach((p, i) => {
    if (!p.alive) return assert.equal(scaleAt(view.orbs, i), 0, `slot ${i} hidden`);
    assert.ok(posAt(view.orbs, i).distanceTo(p.pos) < 1e-3); // the instances' matrices are 32-bit
    assert.ok(Math.abs(scaleAt(view.orbs, i) - p.radius) < 1e-4);
    assert.equal(glow.array[i], p === flung ? 1 : 0, `slot ${i}'s glow`);
  });
  hold.draw = 1;
  view.sync(pool);
  pool.pieces.forEach((p, i) => assert.equal(scaleAt(view.orbs, i) > 0, p === flung, `slot ${i}, drawn in`));
  view.dispose();
  assert.equal(scene.children.length, 0);
});
