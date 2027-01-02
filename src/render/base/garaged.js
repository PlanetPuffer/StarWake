// The Garage's vehicles as they stand there in peace (gen/garageplan.js garageStands): each the one that will drive out, in its own navy's
// paint, hurt or burnt as the save has it.
import { createRng } from '../../core/rng.js';
import { GARAGE, garageStands } from '../../gen/garageplan.js';
import { VEHICLE_PAINTS } from '../../gen/palettes.js';
import { planVehicle } from '../../gen/shipplan.js';
import { SMALLER } from '../../sim/smallforce.js';
import { HEAVY } from '../../sim/base.js';
import { parkedAt } from '../../sim/garageways.js';
import { hurtOf } from '../damagelook.js';
import { buildShipMesh } from '../ships.js';

/** Who of a base's state (render/base.js) stands at its Garage, and where: `[{ i (its place in their line), id, make, level, hurt (0 whole to 1 a wreck), at: [x, y, z], yaw, pitch, roll, on }]`, none while it is broken. */
export function garaged({ lots, vehicles = [] }) {
  const garage = lots[GARAGE.id];
  if (!garage || garage.broken) return [];
  const hurt = ({ broken, hull = 1 }) => (broken ? 1 : 1 - hull);
  const stands = garageStands(garage.level, vehicles.map((v) => ({ heavy: HEAVY.includes(v.id), hurt: hurt(v) > 0, ready: v.ready })));
  return stands.flatMap((s, i) => {
    if (!s) return [];
    const { id, make, level } = vehicles[i], { x, y, z, ...lies } = parkedAt(garage.level, s, id);
    return [{ i, id, make, level, hurt: hurt(vehicles[i]), at: [x, y, z], ...lies, on: s.on }];
  });
}

/** How far a wreck has sunk, units. */
export const DOWN = 0.5 * SMALLER;
/** `ship`, the `i`th of them, a wreck where it stands: down on its belly, its power gone. */
export function wreck(ship, i) {
  ship.position.y -= DOWN;
  ship.rotation.z += i % 2 ? 0.07 : -0.07;
  ship.traverse(({ material }) => { const u = material?.userData.u; if (u) { u.uLamp.value = u.uVein.value = u.uFire.value = 0; u.uShare.value = u.uShare.value.map(() => 0); u.uMark?.value.multiplyScalar(0.12); } });
}
/** One of them as it stands: `{ ship, foot, aside }`: the game's own vehicle, its engines cold; how far its middle is over its foot; and how far guns that turn look aside, no two alike (null for those that do not). */
export function parkedVehicle({ i, id, make, hurt, at: [x, y, z], yaw, pitch, roll }) {
  const plan = planVehicle(createRng(3), make, id, SMALLER), ship = buildShipMesh(plan, { ...VEHICLE_PAINTS[make] }, { ground: true }), { userData } = ship;
  ship.position.set(x, y + plan.foot, z);
  ship.rotation.set(pitch, yaw + Math.PI, -roll, 'YXZ');
  if (hurt > 0) userData.setHurt(hurtOf(1 - hurt), 0);
  if (hurt >= 1) wreck(ship, i);
  const aside = plan.pivots[0].yaw === null ? 0.13 * (((i * 5) % 7) - 3) : null;
  if (aside !== null) userData.setPivot(0, aside, 0.06, 0);
  ship.traverse((m) => { if (m.isMesh && m.material.userData.u?.uAt) m.castShadow = m.receiveShadow = true; });
  return { ship, foot: plan.foot, aside };
}
