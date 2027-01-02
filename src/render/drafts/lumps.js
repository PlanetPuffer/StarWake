// Drafts only (see index.js): grids rolled into solid shapes.
import * as THREE from 'three';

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
