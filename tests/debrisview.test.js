// The debris's look (src/render/debris.js): a rock at each live piece, a glow over each telling or flung one.
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { Color, Group, Matrix4, Quaternion, Vector3 } from 'three';
import { createRng } from '../src/core/rng.js';
import { createDebris, fling, holdDebris, pickFling } from '../src/sim/debris.js';
import { ROLE_STATS } from '../src/sim/ai.js';
import { TYPE_COLORS } from '../src/gen/palettes.js';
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

test('each live piece is drawn at its place and size, a glowing one with a shell in its host\'s colour; the rest hidden', () => {
  const scene = new Group(), pool = createDebris(12), hold = holdDebris(pool, host(), SPEC, createRng(2));
  const view = createDebrisView(scene, 12);
  assert.equal(scene.children.length, 2);
  const flung = pickFling(pool, hold, new Vector3(500, 0, 0));
  fling(flung, new Vector3(1, 0, 0), SPEC.speed);
  view.sync(pool, 1);
  pool.pieces.forEach((p, i) => {
    if (!p.alive) {
      assert.equal(scaleAt(view.rocks, i), 0, `slot ${i} hidden`);
      return;
    }
    assert.ok(posAt(view.rocks, i).distanceTo(p.pos) < 1e-3); // the instances' matrices are 32-bit
    assert.ok(Math.abs(scaleAt(view.rocks, i) - p.radius) < 1e-4);
    assert.equal(scaleAt(view.glows, i) > 0, p === flung, `slot ${i}'s glow`);
  });
  const c = new Color(), gold = new Color(TYPE_COLORS.gold.hex);
  view.glows.getColorAt(pool.pieces.indexOf(flung), c);
  assert.ok(c.r > 0 && Math.abs(c.g / c.r - gold.g / gold.r) < 1e-4 && Math.abs(c.b / c.r - gold.b / gold.r) < 1e-4, 'pale gold');
  view.dispose();
  assert.equal(scene.children.length, 0);
});
