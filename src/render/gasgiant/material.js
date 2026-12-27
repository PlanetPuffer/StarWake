// What a gas giant's works, their lighters and all that floats round them are painted in.
import { createMoves, restState } from '../../gen/shipkit/motion.js';
import { paintsOf, shipMaterial } from '../kitship.js';

const PAINT = { body: 0x7d776e, accent: 0x8a4a40, patch: 0xc2b494, dark: 0x3a3a3c, engine: 0xffb464, glow: 0xffd9a0 }; // iron grey, brick, sand

/** Its material, one for them all: `{ material, moves }`, nothing on them moving by itself. */
export function worksMaterial() {
  const moves = createMoves([]);
  moves.set(restState());
  const material = shipMaterial(paintsOf(PAINT), { moves, rim: 0x9a8f84 }), { u } = material.userData;
  u.uFill.value = 0.2;
  u.uLamp.value = 1.6;
  u.uFire.value = 1.6;
  u.uRim.value.multiplyScalar(0.5);
  return { material, moves };
}
