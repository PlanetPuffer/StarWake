// The big ships a fleet battle leaves burning where they fell (the fleet war design, §3): the last MAX_FALLEN gunboats,
// frigates and larger, each the two largest chunks of its own cut hull (see wreckage.js), torn a little apart, its rents
// glowing, licked by flame and trailing smoke, drifting to rest and turning slowly. Scenery: nothing meets them, and the
// sim keeps nothing of them. One draw each; the oldest shrinks away as a new one falls, as does one a capital flies into.
import * as THREE from 'three';
import { mergeGeometries } from 'three/addons/utils/BufferGeometryUtils.js';
import { hullGap } from '../sim/boss.js';
import { HULK_DRAG, HULK_FADE, HULK_MOMENTUM } from '../sim/wreck.js';
import { burntMaterial } from './burnt.js';

export const MAX_FALLEN = 12;
const PIECES = 2;                  // the largest chunks of each that stay…
const GAP = 0.25;                  // …this share further apart than they were
const SPIN = [0.02, 0.08];         // it turns this slowly (rad/s)
const RENT = 3.5;                  // its plate's glowing rents, one to a few cells this wide (units)
const SPOTS = 6;                   // it burns at this many places on its hull…
const FLAMES = 14;                 // …this many licks a second, small and close, so they read as fire and not as lamps…
const FIRE = new THREE.Color(1.7, 0.42, 0.06);
const SMOKE = 1.5;                 // …and gives this many puffs a second
const SMOKE_LIFE = 3.2;

const _p = new THREE.Vector3(), _turn = new THREE.Quaternion();

/**
 * The fallen under `group`, burning through `effects`: `add(id, pieces, wreck, pos, size)` leaves ship `id`'s, `size`
 * across, of its `pieces` (`{ geometry, center, reach }`, in its frame) in an `explode` event's `wreck` at `pos`, and
 * returns those it did not keep; `raise(id)` takes one away at once; `update(dt, capitals)`;
 * `count`; `dispose()`.
 */
export function createFallen(group, effects) {
  const material = burntMaterial(RENT);
  // Shown to the view's compile from the start (hidden), so the first to fall compiles nothing mid-fight.
  const swatch = new THREE.Mesh(new THREE.BoxGeometry(1, 1, 1), material);
  swatch.geometry.setAttribute('color', new THREE.BufferAttribute(new Float32Array(swatch.geometry.attributes.position.count * 3).fill(1), 3));
  swatch.visible = false;
  group.add(swatch);
  const all = []; // oldest first
  let looked = 0;

  function drop(i) {
    const [f] = all.splice(i, 1);
    group.remove(f.mesh);
    f.mesh.geometry.dispose();
  }

  /** One of the places `f` burns at, into `_p`. */
  const spot = ({ mesh, spots }) => _p.copy(spots[Math.floor(Math.random() * SPOTS)]).multiplyScalar(mesh.scale.x).applyQuaternion(mesh.quaternion).add(mesh.position);

  return {
    get count() { return all.length; },
    add(id, pieces, wreck, pos, size) {
      const kept = [...pieces].sort((a, b) => b.reach - a.reach).slice(0, PIECES);
      if (!kept.length) return pieces; // nothing of it was drawn
      for (const { geometry: g, center } of kept) g.translate(...center.toArray().map((v) => v * (1 + GAP)));
      const geometry = mergeGeometries(kept.map((p) => p.geometry)), at = geometry.attributes.position;
      for (const { geometry: g } of kept) g.dispose();
      const mesh = new THREE.Mesh(geometry, material);
      mesh.name = 'fallen';
      mesh.position.copy(pos);
      mesh.quaternion.copy(wreck.quaternion);
      group.add(mesh);
      const spots = Array.from({ length: SPOTS }, () => new THREE.Vector3().fromBufferAttribute(at, Math.floor(Math.random() * at.count)));
      all.push({
        id, mesh, spots, size, vel: wreck.velocity.clone().multiplyScalar(HULK_MOMENTUM), axis: new THREE.Vector3().randomDirection(),
        spin: SPIN[0] + Math.random() * (SPIN[1] - SPIN[0]), left: Infinity, flames: 0, smoke: 0,
      });
      const over = all.length - MAX_FALLEN;
      for (let i = 0; i < over; i++) all[i].left = Math.min(all[i].left, HULK_FADE);
      return pieces.filter((p) => !kept.includes(p));
    },
    raise(id) {
      const i = all.findIndex((f) => f.id === id);
      if (i >= 0) drop(i);
    },
    update(dt, capitals) {
      if (!all.length) return;
      material.userData.time.value = (material.userData.time.value + dt) % 1000;
      const next = all[looked++ % all.length]; // one a frame looked at
      if (next.left === Infinity) for (const c of capitals) if (c.alive && hullGap(c, next.mesh.position) < 0) next.left = HULK_FADE;
      for (let i = all.length - 1; i >= 0; i--) {
        const f = all[i], { mesh } = f;
        f.left -= dt;
        if (f.left <= 0) {
          drop(i);
          continue;
        }
        mesh.position.addScaledVector(f.vel.multiplyScalar(Math.exp(-HULK_DRAG * dt)), dt);
        mesh.quaternion.premultiply(_turn.setFromAxisAngle(f.axis, f.spin * dt));
        const scale = Math.min(1, f.left / HULK_FADE);
        mesh.scale.setScalar(scale);
        if (!effects.room()) continue;
        f.flames += FLAMES * dt;
        for (; f.flames >= 1; f.flames--) effects.flame(spot(f), FIRE, f.size * (0.1 + 0.22 * Math.random()) * scale, 0.5);
        f.smoke += SMOKE * dt;
        for (; f.smoke >= 1; f.smoke--) effects.damageSmoke(spot(f), f.size * 0.4 * scale, SMOKE_LIFE, 'black');
      }
    },
    dispose() {
      while (all.length) drop(0);
      group.remove(swatch);
      swatch.geometry.dispose();
      material.dispose();
    },
  };
}
