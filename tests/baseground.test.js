// The base's ground and the rock round its edge: nothing of the cliffs shows through the grass beside the strip.
import test from 'node:test';
import assert from 'node:assert/strict';
import { createRng } from '../src/core/rng.js';
import { BASE_PLAN, STRIP } from '../src/gen/baseplan.js';
import { createTerrain } from '../src/gen/terrain.js';
import { createBaseTerrain } from '../src/sim/baseground.js';
import { groundShape } from '../src/render/base/ground.js';
import { cliffs, createSite, sinkRim } from '../src/render/base/parts.js';

/** The height of the ground as drawn (its triangles, not topAt) at (x, z); null off it. */
function drawnGround() {
  const g = groundShape(), p = g.attributes.position.array, ix = g.index.array, cells = new Map(), CELL = 8;
  for (let i = 0; i < ix.length; i += 3) {
    const t = [0, 1, 2].map((k) => Array.from(p.subarray(ix[i + k] * 3, ix[i + k] * 3 + 3)));
    const [xs, zs] = [t.map((v) => Math.floor(v[0] / CELL)), t.map((v) => Math.floor(v[2] / CELL))];
    for (let a = Math.min(...xs); a <= Math.max(...xs); a++) for (let b = Math.min(...zs); b <= Math.max(...zs); b++) (cells.get(`${a},${b}`) ?? cells.set(`${a},${b}`, []).get(`${a},${b}`)).push(t);
  }
  return (x, z) => {
    for (const [a, b, c] of cells.get(`${Math.floor(x / CELL)},${Math.floor(z / CELL)}`) ?? []) {
      const den = (b[2] - c[2]) * (a[0] - c[0]) + (c[0] - b[0]) * (a[2] - c[2]);
      if (!den) continue;
      const u = ((b[2] - c[2]) * (x - c[0]) + (c[0] - b[0]) * (z - c[2])) / den, w = ((c[2] - a[2]) * (x - c[0]) + (a[0] - c[0]) * (z - c[2])) / den;
      if (u >= -1e-6 && w >= -1e-6 && u + w <= 1 + 1e-6) return u * a[1] + w * b[1] + (1 - u - w) * c[1];
    }
    return null;
  };
}

test('no rock of the cliffs shows through the grass beside the strip', () => {
  const c = createSite(), ground = drawnGround(), N = 8, over = [];
  cliffs(c, createRng(12), () => false); // the cliffs, with none of the boulders that lie on top
  sinkRim(c);
  const s = c.s.pos;
  for (let i = 0; i < s.length; i += 9) {
    for (let u = 0; u <= N; u++) {
      for (let w = 0; u + w <= N; w++) {
        const [x, y, z] = [0, 1, 2].map((k) => (s[i + k] * u + s[i + 3 + k] * w + s[i + 6 + k] * (N - u - w)) / N);
        if (x < 0 || Math.abs(z - STRIP.z) > 60) continue;
        const under = ground(x, z);
        if (under !== null && y > under + 0.2) over.push([x, y, z].map(Math.round).join(','));
      }
    }
  }
  assert.deepEqual(over.slice(0, 5), []);
});

test('past the plateau the ground kept is the land itself, no more than a grid\'s square to the side, and nothing drops at the seam', () => {
  const base = createBaseTerrain(), land = createTerrain(BASE_PLAN);
  for (let i = 0; i < 3000; i++) {
    const a = i * 2.39996, r = 845 + (i / 3000) * 560, x = Math.cos(a) * r, z = Math.sin(a) * r;
    if (Math.max(Math.abs(x), Math.abs(z)) > 1430) continue;
    const by = []; // the land round about, within a square of the far grid
    for (let u = -12; u <= 12; u += 6) for (let v = -12; v <= 12; v += 6) by.push(land.surfaceAt(x + u, z + v));
    const y = base.surfaceAt(x, z);
    assert.ok(y >= Math.min(...by) - 1 && y <= Math.max(...by) + 1, `${y} at ${Math.round(x)}, ${Math.round(z)}, the land ${Math.min(...by)} to ${Math.max(...by)}`);
  }
});
