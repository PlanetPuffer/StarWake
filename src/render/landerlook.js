// The dropship of an attack on your base as it is drawn beside its hull (gen/shipkit/dropships.js): what rides in it, till
// that drives out, and what has been shot off it. sim/lander.js says how far it is open and what is gone.
import * as THREE from 'three';
import { DROPSHIPS, STAGES } from '../gen/shipkit/dropships.js';
import { sunk } from '../gen/shipkit/legs.js';
import { ATTACKERS } from '../gen/shipkit/vehicles.js';
import { ease } from '../gen/shipkit/vehicleparts.js';
import { buildShipMesh } from './ships.js';

const WASH = { from: 32, every: 0.09, wide: 0.7 }; // this near the ground its engines blow dust from under it, a puff of three so often, over this much of its radius
const _at = new THREE.Vector3();
const FAN = [9, 15]; // radians a second its fans turn, flying and as they lift it

/** What `entry`'s dropship shows of itself over `dt` (raidertells.js), into `out`. */
export function landerTell(out, { ship, own }, dt) {
  out.act = ship.lander.act;
  out.spin = own.spun = ((own.spun ?? 0) + (FAN[0] + (FAN[1] - FAN[0]) * ease(out.act, ...STAGES.tilt)) * dt) % (Math.PI * 200);
}

/** Its load, standing in its places: a deck let down brings it down with it, on the deck's own easing. */
function loadUp({ side, cargo }) {
  const { places } = DROPSHIPS[side].hold, group = new THREE.Group(), spots = cargo.all.length === 1 ? places.stalker : places.three, abreast = spots[0][2] === spots[1]?.[2];
  group.userData.meshes = cargo.all.map(({ plan, paint }, i) => {
    const mesh = buildShipMesh(plan, paint, { ground: true });
    const { rig, hovers } = ATTACKERS[plan.design], [x, y, z] = spots[abreast ? [0, 2, 1][i] : i];
    if (rig || hovers) mesh.userData.state.tuck = 1; // it rides folded up, or its shoulders in
    mesh.position.set(x, y + plan.foot - (rig ? sunk(rig, mesh.userData.state) : 0), z);
    group.add(mesh);
    return mesh;
  });
  return group;
}

export const landerLook = {
  /** The moving parts of `lander`'s hull that have been shot off it, by name. */
  gone: ({ side, off }) => [...off].flatMap((name) => DROPSHIPS[side].targets[name].takes),
  /** `entry`'s dropship this frame, `dt` on, over `ground(x, z)`. */
  update(entry, dt, ground, effects) {
    const { ship, ship: { lander }, mesh, own } = entry, { hold } = DROPSHIPS[lander.side];
    const p = ship.flight.position, low = ground ? ground(p.x, p.z) : -Infinity, over = p.y - ship.plan.foot - low;
    if (over > 0.5 && over < WASH.from && (own.wash = (own.wash ?? 0) - dt) <= 0) {
      own.wash = WASH.every;
      effects.downwash(_at.set(p.x, low + 4, p.z), ship.radius * WASH.wide, 1 - over / WASH.from);
    }
    if (lander.cargo && !own.load) mesh.add(own.load = loadUp(lander));
    if (!own.load) return;
    if (!lander.cargo) return this.drop(entry);
    own.load.position.y = (hold.lift ?? 0) * (1 - ease(mesh.userData.state.act, ...STAGES.open));
    for (const m of own.load.userData.meshes) m.userData.fly(dt, null);
  },
  /** Its deck shot off it, or all of it shot down: what still rode in it falls away by itself, each `falls(mesh)`, whose mesh it is then. */
  spill(entry, falls) {
    const { ship, mesh, own } = entry;
    if (ship.lander.freed) return this.drop(entry); // a stalker that got out is drawn as itself
    if (!own.load) return;
    for (const m of own.load.userData.meshes) falls(m);
    mesh.remove(own.load);
    own.load = null;
  },
  /** Its load gone from it: out, or lost with it. */
  drop({ mesh, own }) {
    if (!own.load) return;
    mesh.remove(own.load);
    for (const m of own.load.userData.meshes) m.userData.dispose();
    own.load = null;
  },
};
