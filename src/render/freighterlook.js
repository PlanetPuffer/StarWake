// What a freighter loses as its hull goes (gen/shipkit/freighters.js): a tanker's middle globe bursts its shell, a train is shot out of
// its holds one by one. Only a look: the sim's ship is as hard to hit and to kill without them.
import * as THREE from 'three';
import { DRAWN_RADIUS } from '../gen/shipkit/freighters.js';

/** By look, each part it loses: its name, where its middle is as drawn, and the hull share it goes at. */
export const LOSES = Object.freeze({
  tanker: [{ name: 'shell', at: [0, 2, 0], under: 0.4 }],
  train: [{ name: 'hold1', at: [0, 1.45, 2.45], under: 0.6 }, { name: 'hold2', at: [-1.45, 0, 2.45], under: 0.4 }, { name: 'hold3', at: [1.45, 0, 6.25], under: 0.2 }],
});

/**
 * `update(entry)`, a frame on: what the freighter of actor `entry` has lost by its hull is no more drawn on it, and each thing lost
 * while it was seen flies off it (`wreckage`) in a burst (`effects`).
 */
export function createFreighterLook(effects, wreckage) {
  const _at = new THREE.Vector3();
  return {
    update({ ship, mesh, own }) {
      const loses = LOSES[ship.plan.design];
      if (!loses || !ship.dmg) return;
      const share = ship.dmg.hull / ship.dmg.hullMax, first = own.lost === undefined;
      own.lost ??= 0;
      while (own.lost < loses.length && share <= loses[own.lost].under) {
        const { name, at } = loses[own.lost++], { userData } = mesh;
        if (!first && userData.version) {
          _at.fromArray(at).multiplyScalar(ship.radius / DRAWN_RADIUS);
          wreckage.shed({ ship, mesh }, userData.piece([name]), _at);
          _at.applyQuaternion(mesh.quaternion).add(mesh.position);
          effects.pop(_at, ship.radius * 0.35);
          effects.sparks(_at, false, 'strong');
          effects.debris(_at, ship.radius * 0.3);
        }
        userData.lose([name]);
      }
    },
  };
}
