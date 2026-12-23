// The burners' flames (see sim/landingforce.js): a tongue of fire from each of a standing burner's nozzles (its plan's
// `sears`), licking out over the living ground. The ground they burn is the ground's own shader (see grounddetail.js).
import * as THREE from 'three';

const NOZZLES = 6;              // a burner's (see gen/shipplan.js)
export const TONGUES = 2;       // from each nozzle, one inside the other
const LENGTH = 15, WIDTH = 3.4; // a tongue's, at its fullest
const DROOP = 0.12;             // it leans down to the ground by this much of its length
const HOT = new THREE.Color(1.5, 0.62, 0.13), EDGE = new THREE.Color(0.9, 0.13, 0.01);

const ROAR_REACH = 420; // a burner's fire is heard from this near it

/** How loud the nearest standing burner's fire is at `position`, 0 to 1. */
export function burnerRoar(sim, position) {
  let loud = 0;
  for (const e of sim.enemies) {
    if (e.alive && e.role === 'burner') loud = Math.max(loud, 1 - e.flight.position.distanceTo(position) / ROAR_REACH);
  }
  return loud * loud;
}

/** A tongue along +Z from the origin, a unit long and a half wide: hot at its root and fading to nothing (it is added to what is behind it). */
export function tongueGeometry() {
  const geo = new THREE.ConeGeometry(0.5, 1, 8, 4, true).rotateX(Math.PI / 2).translate(0, 0, 0.5);
  const at = geo.attributes.position, color = new Float32Array(at.count * 3), c = new THREE.Color();
  for (let i = 0; i < at.count; i++) {
    const z = at.getZ(i), swell = Math.sin(Math.PI * Math.min(1, 0.18 + z * 0.9)); // pinched at the nozzle, full, then a point
    const across = Math.hypot(at.getX(i), at.getY(i)) || 1;
    at.setXY(i, at.getX(i) / across * 0.5 * swell, at.getY(i) / across * 0.5 * swell);
    c.copy(HOT).lerp(EDGE, Math.min(1, z * 1.6)).multiplyScalar((1 - z) ** 1.3).toArray(color, i * 3);
  }
  geo.setAttribute('color', new THREE.BufferAttribute(color, 3));
  return geo;
}

/** The flames of `sim`'s burners (at most `burners` standing at once), in `root`: one draw while any stands, none otherwise. */
export function createBurnerFlames(sim, root, burners) {
  const most = burners * NOZZLES * TONGUES;
  const geometry = tongueGeometry();
  const material = new THREE.MeshBasicMaterial({ vertexColors: true, transparent: true, opacity: 0.6, blending: THREE.AdditiveBlending, depthWrite: false, side: THREE.DoubleSide, toneMapped: false, fog: false });
  const flames = new THREE.InstancedMesh(geometry, material, most);
  flames.frustumCulled = false; // they stand all over the ground
  flames.count = 0;
  root.add(flames);
  const _m = new THREE.Matrix4(), _q = new THREE.Quaternion(), _p = new THREE.Vector3(), _d = new THREE.Vector3(), _s = new THREE.Vector3();
  const FORWARD = new THREE.Vector3(0, 0, 1);
  return {
    update(time) {
      let n = 0;
      for (const e of sim.enemies) {
        if (!e.alive || e.role !== 'burner') continue;
        const { position, quaternion } = e.flight;
        for (let k = 0; k < e.plan.sears.length; k++) {
          const { at, out } = e.plan.sears[k];
          _p.fromArray(at).applyQuaternion(quaternion).add(position);
          _d.fromArray(out).applyQuaternion(quaternion);
          _d.y -= DROOP;
          _q.setFromUnitVectors(FORWARD, _d.normalize());
          for (let j = 0; j < TONGUES; j++) {
            const lick = 0.72 + 0.18 * Math.sin(time * 23 + k * 2.1 + j * 1.3 + e.id) + 0.1 * Math.sin(time * 41 + k * 3.7);
            const size = j ? 0.55 : 1;
            _s.set(WIDTH * size * (0.8 + 0.3 * lick), WIDTH * size * (0.8 + 0.3 * lick), LENGTH * size * lick);
            flames.setMatrixAt(n++, _m.compose(_p, _q, _s));
          }
        }
      }
      flames.count = n;
      flames.visible = n > 0;
      if (n > 0) flames.instanceMatrix.needsUpdate = true;
    },
    dispose() {
      flames.dispose();
      geometry.dispose();
      material.dispose();
    },
  };
}
