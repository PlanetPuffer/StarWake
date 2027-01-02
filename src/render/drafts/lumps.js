// Drafts only (see index.js): what the belt and the lava country share. Noise in three directions, and grids rolled into solid shapes.
import * as THREE from 'three';

const hash3 = (i, j, k) => { const s = Math.sin(i * 127.1 + j * 311.7 + k * 74.7) * 43758.5453; return s - Math.floor(s); };
/** Smooth noise of a place in space, 0 to 1. */
export function noise3(x, y, z) {
  const i = Math.floor(x), j = Math.floor(y), k = Math.floor(z), s = (t) => t * t * (3 - 2 * t), u = s(x - i), v = s(y - j), w = s(z - k), row = (b, c) => hash3(i, b, c) * (1 - u) + hash3(i + 1, b, c) * u;
  return (row(j, k) * (1 - v) + row(j + 1, k) * v) * (1 - w) + (row(j, k + 1) * (1 - v) + row(j + 1, k + 1) * v) * w;
}
export const folds3 = (x, y, z) => noise3(x, y, z) * 0.55 + noise3(x * 2.1 + 7, y * 2.1, z * 2.1 + 3) * 0.27 + noise3(x * 4.3, z * 4.3 + 5, y * 4.3) * 0.13 + noise3(x * 9.1, y * 9.1, z * 9.1) * 0.05;

/** A sheet of `rows` by `columns` rolled round its first column: `at(row, turn, out)` (row 0 to 1, turn 0 to a full circle) sets the place and answers four numbers for `aOn`. `keep(out)` false: that corner is not there, and a triangle with none kept is left out. */
export function rolled(rows, columns, at, keep = null) {
  const wide = columns + 1, position = new Float32Array((rows + 1) * wide * 3), on = new Float32Array((rows + 1) * wide * 4), index = [], v = new THREE.Vector3(), kept = [];
  for (let i = 0; i <= rows; i++) for (let j = 0; j <= columns; j++) { const k = i * wide + j; on.set(at(i / rows, (j / columns) * Math.PI * 2, v), k * 4); v.toArray(position, k * 3); kept.push(!keep || keep(v)); }
  const face = (a, b, c) => { if (kept[a] || kept[b] || kept[c]) index.push(a, b, c); };
  for (let i = 0; i < rows; i++) for (let j = 0; j < columns; j++) { const a = i * wide + j, b = a + wide; face(a, b, a + 1); face(b, b + 1, a + 1); }
  const g = new THREE.BufferGeometry();
  g.setAttribute('position', new THREE.BufferAttribute(position, 3));
  g.setAttribute('aOn', new THREE.BufferAttribute(on, 4));
  g.setIndex(index);
  g.computeVertexNormals();
  const n = g.attributes.normal, w = new THREE.Vector3();
  for (let i = 0; i <= rows; i++) { const a = i * wide, b = a + columns; v.fromBufferAttribute(n, a).add(w.fromBufferAttribute(n, b)).normalize(); n.setXYZ(a, ...v); n.setXYZ(b, ...v); }
  return g;
}
