// The great rockets the rogues' cruiser throws from its Hegemony guns (sim/roguecruiserguns.js ROCKETS), as they are seen: the ground war's own
// (heavyfire.js), but as thick as the barrel they leave, on a small steady flame and a thin thread of smoke. One draw; nothing is made a frame.
import * as THREE from 'three';
import { GUNS, UNIT, boreOf } from '../gen/roguecruiserplan.js';
import { emitAlong } from './effects.js';
import { rocketGeometry, rocketMaterial } from './heavyfire.js';
import { NAVY } from './warshots.js';

const MOST = 8;                              // drawn at once
const GUN = GUNS.findIndex((g) => g.kind === 'hegemony');
const WIDE = 0.88 * boreOf(GUN) * UNIT;      // half as wide as it is: it leaves its barrel with a little room round it
const SHAPE = new THREE.Box3().setFromBufferAttribute(rocketGeometry().attributes.position).getSize(new THREE.Vector3());
const SIZE = (2 * WIDE) / SHAPE.x;
/** `long`: its flame, and how wide it is of the rocket at its tail; its heart the like. */
export const JET = Object.freeze({ long: 11, wide: 0.55, heart: 0.3, glow: new THREE.Color(0.85, 0.3, 0.05), core: new THREE.Color(1.2, 0.85, 0.45) });
const BURST = 1.3, NEAR = 30;                // the size of its burst (effects.explosion), and nobody's own cockpit is filled with it
const SMOKE = Object.freeze({ apart: 2, wide: 1.7 });
const Z = new THREE.Vector3(0, 0, -1), _tail = new THREE.Vector3(), _to = new THREE.Vector3(), _d = new THREE.Vector3(), _q = new THREE.Quaternion(), _m = new THREE.Matrix4(), _s = new THREE.Vector3(SIZE, SIZE, SIZE);

/** `sim`'s, under `root`: `sync(lines)` each frame, their flames into that pool of lines (lines.js), their smoke and the burst each ends in by `effects`. */
export function createRogueRockets(sim, root, effects) {
  const mesh = new THREE.InstancedMesh(rocketGeometry(), rocketMaterial(), MOST);
  const flown = Array.from({ length: MOST }, () => ({ slot: null, serial: -1, at: new THREE.Vector3(), carry: 0 }));
  mesh.name = "the rogues' great rockets";
  mesh.frustumCulled = false;
  mesh.count = 0;
  for (let i = 0; i < MOST; i++) mesh.setColorAt(i, NAVY.hegemony);
  root.add(mesh);
  let lines = null;
  const flying = (f) => f.slot?.active && f.slot.serial === f.serial, smoke = (p) => effects.smoke(p, SMOKE.wide);
  function fly(o) {
    if (o.kind !== 'missile' || !o.clearOf?.rogue || mesh.count >= MOST) return;
    _d.copy(o.vel).normalize();
    _tail.copy(o.pos).addScaledVector(_d, -SHAPE.z * SIZE / 2);
    mesh.setMatrixAt(mesh.count++, _m.compose(o.pos, _q.setFromUnitVectors(Z, _d), _s));
    lines.add(_tail, _to.copy(_tail).addScaledVector(_d, -JET.long), JET.glow, JET.wide * WIDE, 0, 0.1);
    lines.add(_tail, _to.copy(_tail).addScaledVector(_d, -0.6 * JET.long), JET.core, JET.heart * WIDE, 0, 0.1);
    let f = null;
    for (let i = 0; i < MOST; i++) if (flown[i].slot === o && flown[i].serial === o.serial) f = flown[i];
    if (!f) {
      for (let i = 0; i < MOST && !f; i++) if (!flown[i].slot) f = flown[i];
      if (!f) return;
      f.slot = o;
      f.serial = o.serial;
      f.carry = -SHAPE.z * SIZE; // (no puff in the barrel: its smoke begins a length behind)
      f.at.copy(_tail);
    }
    f.carry = emitAlong(f.at, _tail, SMOKE.apart, f.carry, smoke);
    f.at.copy(_tail);
  }
  return {
    mesh,
    sync(into) {
      lines = into;
      for (let i = 0; i < MOST; i++) {
        const f = flown[i];
        if (!f.slot || flying(f)) continue;
        f.slot = null;
        if (f.at.distanceTo(sim.player.flight.position) > NEAR) effects.explosion(f.at, BURST); // (by you it is as any missile that strikes you)
      }
      mesh.count = 0;
      sim.ordnance.forEachActive(fly);
      mesh.visible = mesh.count > 0;
      if (mesh.visible) mesh.instanceMatrix.needsUpdate = true;
    },
    dispose() {
      root.remove(mesh);
      mesh.geometry.dispose();
      mesh.material.dispose();
      mesh.dispose();
    },
  };
}
