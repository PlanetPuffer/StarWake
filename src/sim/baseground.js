// The ground your base stands on, as a fight there has it: the grass on the plateau's top, where the land's own shape
// (gen/baseplan.js BASE_PLAN) has the rock 26 under it. Looked up from a grid, as the ground's noise is too dear to ask for
// at every step of every ship.
import { BASE_PLAN, brink, topAt } from '../gen/baseplan.js';
import { createTerrain } from '../gen/terrain.js';

const HALF = 570, CELL = 6; // the grid's half side round the tower, and the units between the heights kept
const M = (2 * HALF) / CELL + 1, EPS = 4;

/** The height of the ground over `terrain` (BASE_PLAN's), `floor(x, z)`, made in steps (a generator that yields between them). */
export function* layFloor(terrain) {
  const heights = new Float32Array(M * M), onTop = (x, z) => Math.hypot(x, z) < brink(Math.atan2(z, x));
  for (let j = 0; j < M; j++) {
    for (let i = 0; i < M; i++) { const x = i * CELL - HALF, z = j * CELL - HALF; heights[j * M + i] = onTop(x, z) ? topAt(x, z) : terrain.surfaceAt(x, z); }
    if (j % 12 === 11) yield;
  }
  return function floor(x, z) {
    const u = (x + HALF) / CELL, v = (z + HALF) / CELL, i = Math.floor(u), j = Math.floor(v);
    if (i < 0 || j < 0 || i >= M - 1 || j >= M - 1) return terrain.surfaceAt(x, z);
    const s = u - i, t = v - j, k = j * M + i;
    return (heights[k] * (1 - s) + heights[k + 1] * s) * (1 - t) + (heights[k + M] * (1 - s) + heights[k + M + 1] * s) * t;
  };
}

/** The base's surface for a sim: createTerrain's, with its grass for its ground. */
export function createBaseTerrain() {
  const land = createTerrain(BASE_PLAN), laying = layFloor(land);
  let laid = laying.next();
  while (!laid.done) laid = laying.next();
  const floor = laid.value;
  return {
    ...land, heightAt: floor, surfaceAt: floor, liquidAt: (x, z) => (Math.abs(x) < HALF && Math.abs(z) < HALF ? null : land.liquidAt(x, z)),
    normalAt: (x, z, out) => out.set(floor(x - EPS, z) - floor(x + EPS, z), 2 * EPS, floor(x, z - EPS) - floor(x, z + EPS)).normalize(),
  };
}
