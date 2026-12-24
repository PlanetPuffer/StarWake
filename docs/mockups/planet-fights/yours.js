// Your ship in the pictures: the redrawn Wayfarer the owner approved (../ship-looks), in place of today's.
import * as THREE from 'three';
import { createRng } from '../../../src/core/rng.js';
import { wornPalette } from '../../../src/gen/palettes.js';
import { arm } from '../ship-looks/arsenal.js';
import { createKit } from '../ship-looks/kit.js';
import { createMoves, restState } from '../ship-looks/motion.js';
import { flameMesh, flamesOf, paintsOf, shipMaterial } from '../ship-looks/paint.js';
import { DRAW } from '../ship-looks/ships.js';

export function wayfarer(side = 'compact') {
  const k = createKit(), made = DRAW.wayfarer(k, { turrets: 2 });
  arm(k, made, { primary: 'pulse', secondaries: [{ id: 'seeker', charges: 4 }] });
  const palette = wornPalette(createRng(3), side, false), geometry = k.finish(), moves = createMoves(k.parts);
  const material = shipMaterial(paintsOf(palette), { moves, rim: palette.rim ?? null });
  const object = new THREE.Group(), hull = new THREE.Mesh(geometry, material), flame = flameMesh(flamesOf(k.engines), palette.engine ?? palette.glow, 2.9, made.flame, moves);
  hull.frustumCulled = false;
  object.add(hull, flame);
  object.userData.pose = (length = 2.1, state = {}) => { moves.set({ ...restState(), speed: 0.8, ...state }); material.userData.u.uFire.value = flame.userData.set(length); };
  object.userData.pose();
  return object;
}
