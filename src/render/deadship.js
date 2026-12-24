// The dead ship drawn plainly (see src/sim/deadship.js): its own solids (gen/deadshipplan.js), each a painted box, in one
// mesh, so what looks open is open.
import { Group, Mesh, Vector3 } from 'three';
import { createKit, glowMaterial } from './meshkit.js';

/** Cold grey, by the part a box is. */
const PAINT = Object.freeze({
  floor: 0x5c636c, roof: 0x7d858e, side: 0x7d858e, corner: 0x6d747d, decks: 0x5c636c, rib: 0x6d747d, keel: 0x3e434b, girder: 0x3e434b,
  tower: 0x7d858e, prow: 0x6d747d, pod: 0x6d747d, reactor: 0x9ba3ab,
});
/** The least light any face has, so its halls are never black. */
const FILL = 0.35;

/** Dead ship `ship` (the sim's) as an object to put in the scene. */
export function createDeadShipView(ship) {
  const kit = createKit(ship.plan.seed), object = new Group();
  for (const s of ship.plan.solids) kit.box(new Vector3(...s.center), s.half, PAINT[s.part], s.turn);
  object.name = 'dead ship';
  object.add(new Mesh(kit.geometry(), glowMaterial([0, 0, 0], FILL)));
  object.position.copy(ship.flight.position);
  object.quaternion.copy(ship.flight.quaternion);
  return object;
}
