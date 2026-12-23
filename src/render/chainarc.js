// The arc a penetration missile's breach runs along as it chains (the weapons and Nightjar design, §1): a jagged
// bolt of amber light from each link to the next, one after another, gone in under a second (drawn by jagarcs.js).
import * as THREE from 'three';
import { createJagArcs } from './jagarcs.js';

const COLOR = new THREE.Color(0xffb24a).multiplyScalar(3); // the breach mark's, brighter
export const MAX_ARCS = 16;   // two level-5 chains and more at once; past it the oldest is taken
export const STEP = 0.08;     // each link's arc starts this long after the one before it…
export const GROW = 0.08;     // …and takes this long to reach its ship…
export const HOLD = 0.45;     // …then fades over this
const JITTER = 0.06;          // a piece's corner strays this share of the arc's length, the strands apart

export function createChainArcs(scene) {
  const arcs = createJagArcs(scene, {
    name: 'chainArcs', max: MAX_ARCS, strands: 3, pieces: 12, sway: JITTER, grow: GROW, hold: HOLD, step: STEP, noise: () => Math.random() * 2 - 1,
  });
  return {
    /** An arc for link `link` (1 up) from ship `fromId` at `from` to ship `toId` at `to`. */
    add(fromId, from, toId, to, link) { arcs.add(from, to, COLOR, { link, fromId, toId }); },
    update: arcs.update,
    dispose: arcs.dispose,
  };
}
