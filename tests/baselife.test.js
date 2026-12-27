// The life of Cairn (src/render/base/life.js): what moves there goes where it can, whatever has been built, and costs a frame next to nothing.
import { test } from 'node:test';
import assert from 'node:assert/strict';
import * as THREE from 'three';
import { bare } from '../src/gen/baseplan.js';
import { drawPiece, piecesOf } from '../src/render/base/build.js';
import { BASE_STATES } from '../src/render/base/showing.js';
import { moversOf } from '../src/render/base/life.js';
import { createShade } from '../src/render/base/shade.js';

const sites = new Map(); // a piece drawn once for all the states that share it
/** `state` as it stands: its triangles' points, piece by piece, and what moves over it. */
function stood(state) {
  const pieces = Object.entries(piecesOf(state)).map(([name, part]) => { const key = name + JSON.stringify(part); if (!sites.has(key)) { const { s, vines } = drawPiece(name, part, bare); s.join(vines); sites.set(key, Float32Array.from(s.pos)); } return [name, sites.get(key)]; });
  const shade = createShade();
  for (const [, p] of pieces) shade.add(p);
  const m = moversOf(state, shade.top);
  m.finish();
  return { pieces, m };
}
const PEACE = Object.entries(BASE_STATES).filter(([, s]) => !s.fight);

test('nothing that moves goes through anything that stands, whatever has been built or broken', () => {
  const { floor, round } = Math, key = (x, y, z) => (floor(x) + 1024) * 4194304 + (floor(y) + 512) * 2048 + floor(z) + 1024, turn = new THREE.Euler(0, 0, 0, 'YXZ'), p = new THREE.Vector3();
  const all = [];
  for (const [name, state] of PEACE) {
    const { pieces, m } = stood(state), taken = new Map(), columns = new Set();
    m.list.forEach((mover, row) => {
      const { pos } = m.shapes.get(mover.name).soup, points = [];
      for (let t = 0; t < pos.length; t += 9) for (const [a, b, c] of [[1, 0, 0], [0.5, 0.5, 0], [1 / 3, 1 / 3, 1 / 3]]) points.push([0, 1, 2].map((i) => 0.94 * (pos[t + i] * a + pos[t + 3 + i] * b + pos[t + 6 + i] * c)));
      const seen = new Set(), solid = points.filter((q) => { const k = key(q[0] * 2, q[1] * 2, q[2] * 2); return q[1] > 0.9 && !seen.has(k) && seen.add(k); });
      for (let i = 0; i < 400; i++) {
        const { yaw = 0, pitch = 0 } = mover.way(i / 400), at = m.at(row, (i / 400 - mover.phase) * mover.period);
        turn.set(pitch, yaw, 0);
        for (const q of solid) { p.fromArray(q).multiplyScalar(mover.size).applyEuler(turn); const [x, y, z] = [p.x + at[0], p.y + at[1], p.z + at[2]]; taken.set(key(x, y, z), mover.name); columns.add(floor(x / 8) * 4096 + floor(z / 8)); }
      }
    });
    const hit = new Map();
    for (const [piece, pos] of pieces) for (let t = 0; t < pos.length; t += 9) {
      const u = [0, 1, 2].map((i) => pos[t + 3 + i] - pos[t + i]), v = [0, 1, 2].map((i) => pos[t + 6 + i] - pos[t + i]), x0 = Math.min(pos[t], pos[t + 3], pos[t + 6]), x1 = Math.max(pos[t], pos[t + 3], pos[t + 6]), z0 = Math.min(pos[t + 2], pos[t + 5], pos[t + 8]), z1 = Math.max(pos[t + 2], pos[t + 5], pos[t + 8]);
      let near = false;
      for (let a = floor(x0 / 8); a <= floor(x1 / 8) && !near; a++) for (let b = floor(z0 / 8); b <= floor(z1 / 8) && !near; b++) near = columns.has(a * 4096 + b);
      if (!near) continue;
      const A = Math.ceil(Math.hypot(...u) / 0.8) + 1, B = Math.ceil(Math.hypot(...v) / 0.8) + 1;
      for (let i = 0; i <= A; i++) for (let j = 0; i / A + j / B <= 1 + 1e-9; j++) {
        const [x, y, z] = [0, 1, 2].map((k) => pos[t + k] + (u[k] * i) / A + (v[k] * j) / B), by = taken.get(key(x, y, z));
        if (by) { const w = `${by} in the ${piece} at ${round(x / 10) * 10}, ${round(y / 10) * 10}, ${round(z / 10) * 10}`; hit.set(w, (hit.get(w) ?? 0) + 1); }
      }
    }
    all.push(...[...hit].map(([w, n]) => `${name}: ${w} (${n})`));
  }
  assert.deepEqual(all, []);
});
