// The kit's finishing sums (gen/shipkit/kit.js, ids.js): numbers in a table do what text keys of them would, however near a key's
// edge, however large and however many; a hull's faces are smoothed as three.js smooths them, worn where two of them meet, and shaded as they were before the tables came.
import { test } from 'node:test';
import assert from 'node:assert/strict';
import * as THREE from 'three';
import { toCreasedNormals } from 'three/addons/utils/BufferGeometryUtils.js';
import { createRng } from '../src/core/rng.js';
import { createIds } from '../src/gen/shipkit/ids.js';
import { createKit } from '../src/gen/shipkit/kit.js';

/** What `createIds` is to do, as a Map of text keys does it. */
const byText = () => { const seen = new Map(); return (...of) => { const key = of.map((v) => `${v}`).join(); if (!seen.has(key)) seen.set(key, seen.size); return seen.get(key); }; };

test('numbers get the ids that text keys of them would, in the order they come', () => {
  const rng = createRng(4), odd = [0, -0, 1, -1, 2 ** 31 - 1, 2 ** 31, -(2 ** 31), 2 ** 32, 2 ** 32 + 1, -(2 ** 32), 2 ** 52, 1e15, 3e9, NaN, Infinity, -Infinity];
  for (const size of [2, 3, 6]) {
    const ids = createIds(size), text = byText(), pick = () => (rng.range(0, 1) < 0.5 ? odd[Math.floor(rng.range(0, odd.length))] : Math.round(rng.range(-9, 9)));
    for (let i = 0; i < 20000; i++) { const of = Array.from({ length: size }, pick); assert.equal(ids(...of), text(...of), of.join()); }
  }
});

test('nought and minus nought are one', () => {
  const ids = createIds(3);
  assert.equal(ids(0, 0, 0), 0);
  assert.equal(ids(-0, 0, Math.round(-0.4)), 0);
  assert.equal(ids.size(), 1);
});

test('the table holds as many as come, and none is lost as it grows', () => {
  const ids = createIds(3), n = 200000;
  for (let i = 0; i < n; i++) assert.equal(ids(i % 100, Math.floor(i / 100) % 100, Math.floor(i / 10000)), i);
  assert.equal(ids.size(), n);
  for (let i = 0; i < n; i += 37) assert.equal(ids(i % 100, Math.floor(i / 100) % 100, Math.floor(i / 10000)), i);
});

/** Triangles whose corners fall on the edges the kit's keys are rounded at (to a hundredth, a 500th and a 60th), to either side of nought, some far out: faces that all but meet. */
function awkward() {
  const rng = createRng(8), at = (k) => { const step = [0.01, 1 / 500, 1 / 60][k % 3]; return (Math.round(rng.range(-6, 6)) + [0, 0.5, 0.4999999, 0.5000001][Math.floor(rng.range(0, 4))]) * step + (rng.range(0, 1) < 0.15 ? 3000 : 0); };
  return Array.from({ length: 1500 }, () => [0, 1, 2].map((c) => [at(c), at(c + 1), at(c + 2)]));
}
const finished = (faces) => { const k = createKit(); k.other(new THREE.BufferGeometry().setAttribute('position', new THREE.Float32BufferAttribute(faces.flat(2), 3)), 'body'); return k.finish().attributes; };

test('faces that meet are smoothed to the last bit as three.js smooths them, at the edges of its keys too', () => {
  const { position, normal } = finished([...awkward(), ...crumpled()]), theirs = toCreasedNormals(new THREE.BufferGeometry().setAttribute('position', position.clone()), 0.5).attributes.normal;
  assert.ok(position.count > 3000);
  assert.deepEqual(normal.array, theirs.array);
});

/** A crumpled sheet, each face's own copy of a corner a hair to one side or the other of where a key is rounded, or bang on it: some of its faces meet and some miss. */
function crumpled() {
  const rng = createRng(12), n = 16, high = Array.from({ length: (n + 1) ** 2 }, () => rng.range(-0.6, 0.6)), hair = () => [0, 0, 0, 1e-7, -1e-7, 4e-4][Math.floor(rng.range(0, 6))];
  const at = (x, z) => [(x - n / 2 + 0.5) / 500 + (x - n / 2) * 0.4 + hair(), Math.round(high[z * (n + 1) + x] * 50) / 50 + hair(), (z - n / 2) * 0.4 + hair()];
  return Array.from({ length: n * n }, (_, i) => [i % n, Math.floor(i / n)]).flatMap(([x, z]) => [[at(x, z), at(x, z + 1), at(x + 1, z)], [at(x + 1, z), at(x, z + 1), at(x + 1, z + 1)]]);
}

/** Worn edges, as text keys find them: how far each corner is from each edge that two faces share, standing out. */
function wornByText(p) {
  const n = p.length / 9, V = (i) => new THREE.Vector3().fromArray(p, i), key = (i) => [0, 1, 2].map((c) => `${Math.round(p[i + c] * 500)}`).join(), at = new Map(), out = new Float32Array(p.length).fill(9);
  const way = (t) => { const a = V(9 * t), u = V(9 * t + 3).sub(a), v = V(9 * t + 6).sub(a).toArray(), [x, y, z] = u.toArray(), c = [y * v[2] - z * v[1], z * v[0] - x * v[2], x * v[1] - y * v[0]], l = Math.hypot(...c) || 1; return c.map((d) => d / l); };
  for (let t = 0; t < n; t++) for (let e = 0; e < 3; e++) { const id = [key(9 * t + 3 * ((e + 1) % 3)), key(9 * t + 3 * ((e + 2) % 3))].sort().join('|'); at.set(id, [...(at.get(id) ?? []), [t, e]]); }
  for (const list of at.values()) {
    if (list.length !== 2) continue;
    const [[t, e], [u, f]] = list, A = way(t), B = way(u), far = V(9 * u + 3 * f).sub(V(9 * t + 3 * ((e + 1) % 3))).toArray();
    if (A[0] * B[0] + A[1] * B[1] + A[2] * B[2] > 0.9 || far[0] * A[0] + far[1] * A[1] + far[2] * A[2] > 1e-4) continue;
    for (const [T, E] of list) {
      const [q, r, s] = [0, 1, 2].map((c) => V(9 * T + 3 * ((E + c) % 3)).toArray()), g = s.map((v, c) => v - r[c]), w = q.map((v, c) => v - r[c]);
      const high = Math.hypot(g[1] * w[2] - g[2] * w[1], g[2] * w[0] - g[0] * w[2], g[0] * w[1] - g[1] * w[0]) / Math.hypot(...g);
      for (let v = 0; v < 3; v++) out[9 * T + 3 * v + E] = v === E ? high : 0;
    }
  }
  return out;
}

test('edges are worn where text keys find two faces meeting, to the last bit', () => {
  const { position, edge } = finished(crumpled()), theirs = wornByText(position.array), worn = theirs.filter((v) => v === 0).length / 4;
  assert.deepEqual(edge.array, theirs);
  assert.ok(worn > 100 && worn < 1400, `${worn} of its faces' sides`); // (some, and not all of the 1,440 two of them share)
});

/** The shades of the test's two shapes as the kit gave them with text keys (at ca0020061). */
const PINNED = [0.617521, 0.68273, 0.685228, 0.689459, 0.730769, 0.749572, 0.756552, 0.801282, 0.876251, 0.902941, 0.903343, 0.921487, 1], SHEET = 1233.2403;

test('corners that lie and face alike are shaded alike, one in a nook darker than one in the open, each as dark as it was with text keys', () => {
  const { position, normal, lit } = (() => { const k = createKit(); k.box([20, 1, 20], [0, 0, 0], { both: false, cut: 0 }); k.box([2, 12, 20], [-0.0001, 6.4, 0], { both: false, cut: 0 }); return k.finish().attributes; })();
  const seen = new Map();
  for (let i = 0; i < position.count; i++) {
    const key = [...[0, 1, 2].map((c) => `${Math.round(position.array[3 * i + c] * 60)}`), ...[0, 1, 2].map((c) => `${Math.round(normal.array[3 * i + c] * 3)}`)].join();
    if (!seen.has(key)) seen.set(key, lit.array[i]);
    assert.equal(lit.array[i], seen.get(key));
  }
  assert.ok(Math.min(...lit.array) < 0.8 && Math.max(...lit.array) > 0.95, `${Math.min(...lit.array)} to ${Math.max(...lit.array)}`);
  assert.deepEqual([...new Set(lit.array)].map((v) => Math.round(v * 1e6) / 1e6).sort(), PINNED);
  const sheet = finished(crumpled()).lit.array;
  assert.equal(Math.round(sheet.reduce((sum, v) => sum + v, 0) * 1e4) / 1e4, SHEET);
});
