// The rogues' cruiser as it flies (src/sim/roguecruiserflight.js) in a scene of the game's own: the finished model (src/render/roguecruiser.js) stood by the flight's
// state, its fins heated and their jets lit by it, and a fin that has come off going its way. For its clip: scripts/film/scenes/rogue-cruiser.mjs.
import * as THREE from 'three';
import { FINS, GUNS, MUZZLE, UNIT, aimOf, boreOf, finFrame, finTurn, folded, muzzleAt, peakAt } from '../../../src/gen/roguecruiserplan.js';
import { PAINTS, PALETTE, rogueCruiser } from '../../../src/gen/shipkit/roguecruiser.js';
import { createKit, pieceOf } from '../../../src/gen/shipkit/kit.js';
import { assembleKitShip, paintsOf } from '../../../src/render/kitship.js';
import { createRogueCruiser } from '../../../src/render/roguecruiser.js';
import { FX } from '../starwake-boss/fx.js';

export { GUNS };
/** One in `parent`. */
export function createFlown(parent) {
  const ship = createRogueCruiser(), root = ship.object, effects = FX.pieces.all.object(), { state } = ship, loose = [], _t = new THREE.Vector3();
  root.traverse((o) => { if (o.isMesh && !o.material.transparent) o.castShadow = o.receiveShadow = true; });
  parent.add(root, effects);
  const world = (p) => p.multiplyScalar(UNIT).applyQuaternion(root.quaternion).add(root.position);
  let last = 0;
  return {
    root, state, world,
    /** Everything of `flight` (createFlight's) at `time`, its guns on `target` (in the world) if there is one, with what `fx` holds beside. */
    show(flight, fx, time, target = null) {
      root.position.copy(flight.pos); root.quaternion.copy(flight.q);
      Object.assign(state, { act: flight.act, lean: flight.lean, engine: flight.engine * (flight.state === 'run' ? 1 : 0.62) });
      flight.fins.forEach((f, i) => { state.heat[i] = Math.min(1, 0.08 + 0.3 * f.lit + 0.62 * f.fire * f.lit); state.jets[i] = f.fire; });
      if (target) { root.updateMatrixWorld(); root.worldToLocal(_t.copy(target)); GUNS.forEach((_, i) => aimOf(i, _t, flight.act, state.guns[i])); }
      ship.update(Math.max(0, time - last), { distanceTo: () => 0 });
      last = time;
      for (const l of loose) { // each fin that is off, turning about its own middle as it goes
        const age = time - l.at;
        l.turn.setFromAxisAngle(l.spin, age * 2.2);
        l.object.position.copy(l.mid).multiplyScalar(-1).applyQuaternion(l.turn).add(l.mid).addScaledVector(l.vel, age / UNIT);
        l.object.quaternion.copy(l.turn);
      }
      effects.userData.set({ ...fx, time });
    },
    /** Where gun `i`'s muzzles are, as it is aimed, and how wide each is, in the world. */
    muzzles: (i) => MUZZLE[GUNS[i].kind].at.map((_, m) => ({ at: world(muzzleAt(i, m, state.act, state.guns[i])), wide: boreOf(i) * UNIT })),
    peak: (i) => world(peakAt(i, state.act)),
    fin(i) { const { hinge, way } = finFrame(i, state.act, state.lean); return { mid: world(hinge.clone().addScaledVector(way, FINS[i].long * 0.45)), hinge: world(hinge) }; },
    /** Fin `i` comes away, going out and round. */
    drop(i, time) {
      const { hinge, way } = finFrame(i, state.act, state.lean), k = createKit();
      rogueCruiser(k);
      const parts = k.parts, piece = assembleKitShip({ geometry: pieceOf(k.finish(), parts, parts.findIndex((p) => p.name === FINS[i].name)), flames: null, parts }, { palette: PALETTE, paints: { ...paintsOf(PALETTE), ...PAINTS }, radius: 36, flame: 1 });
      piece.hull.position.copy(hinge); // (a piece is about its own hinge, and shut)
      piece.hull.quaternion.setFromAxisAngle(_t.set(...finTurn(i, state.act, state.lean)).normalize(), folded(state.act, state.lean));
      root.add(piece.object);
      ship.lose(FINS[i].name);
      loose.push({ at: time, object: piece.object, mid: hinge.clone().addScaledVector(way, FINS[i].long * 0.5), vel: way.clone().multiplyScalar(34).add(new THREE.Vector3(0, 0, 26)), spin: new THREE.Vector3(0.5, 0.3, 0.8).normalize(), turn: new THREE.Quaternion() });
    },
    remove() { ship.dispose(); effects.removeFromParent(); },
  };
}
