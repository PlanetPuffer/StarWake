// What stands on the land all round you, one kind in one draw: laid a few squares of it a frame, the nearest first, the same for a seed, and those that stand
// packed together, so that only they are drawn. Each wears `living`'s shader, whose place lines may read uShip (your ship) and fade by the distance.
import * as THREE from 'three';
import { crowd, letGo } from './living.js';

/**
 * `grow(i, j)` gives what stands in the square of `cell` at (i, j): { x, y, z, size, turn, how: four numbers of its own }, at most `most` in sight at once, out to `reach`;
 * `squares`: how many are laid a frame. `uShip`: a uniform kept where your ship is, or null.
 */
export function createStrewn({ name, geometry, material, uShip = null, cell, reach, most, squares, grow }) {
  const side = 2 * Math.ceil(reach / cell) + 1, told = crowd(geometry, most), mesh = new THREE.Mesh(geometry, material);
  mesh.name = name;
  mesh.frustumCulled = false;
  const held = Array.from({ length: side * side }, () => ({ i: 1 << 30, j: 0, all: [] }));
  const order = held.map((_, k) => ({ a: (k % side) - (side - 1) / 2, b: Math.floor(k / side) - (side - 1) / 2 })).sort((p, q) => Math.hypot(p.a, p.b) - Math.hypot(q.a, q.b));
  let whole = false, ci = 1 << 30, cj = 0;
  return {
    object: mesh,
    update(dt, ship) {
      uShip?.value.set(ship.x, ship.y, ship.z);
      const i = Math.floor(ship.x / cell), j = Math.floor(ship.z / cell);
      if (whole && i === ci && j === cj) return;
      ci = i; cj = j;
      let laid = 0, changed = false;
      for (const { a, b } of order) {
        const x = i + a, y = j + b, square = held[(((y % side) + side) % side) * side + (((x % side) + side) % side)];
        if (square.i === x && square.j === y) continue;
        if (laid === squares) { laid++; break; }
        const { length } = square.all;
        Object.assign(square, { i: x, j: y, all: grow(x, y) });
        changed ||= length + square.all.length > 0;
        laid++;
      }
      whole = laid <= squares;
      if (!changed) return;
      let n = 0;
      for (const { all } of held) for (const p of all) if (n < most) told.set(n++, p.x, p.y, p.z, p.size, Math.cos(p.turn), 0, Math.sin(p.turn), 1, ...p.how);
      geometry.instanceCount = n;
      mesh.visible = n > 0;
      told.send();
    },
    dispose() { geometry.dispose(); letGo(material); },
  };
}
