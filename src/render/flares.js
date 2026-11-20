// The flares module's flares: each a hot white-orange core in a soft halo that flickers as it burns, trailing smoke.
// A flare slows almost to a stop, so its smoke is laid by time burnt, not by distance flown (as a missile's is), at
// the same rate at any frame rate.
import * as THREE from 'three';

const CORE = new THREE.Color(0xffd9a0).multiplyScalar(3);
const HALO = new THREE.Color(0xff9a40).multiplyScalar(1.2);
const CORE_RADIUS = 0.5;
const HALO_RADIUS = 1.4;
const PUFF_EVERY = 0.08; // seconds of burning between puffs of its smoke
const PUFF_SIZE = 0.9;

/** An unfogged glow: fog would tint additive light into a coloured haze. */
function glow(radius, color, opacity, scene, max, name) {
  const mesh = new THREE.InstancedMesh(
    new THREE.SphereGeometry(radius, 10, 8),
    new THREE.MeshBasicMaterial({ color, transparent: true, opacity, blending: THREE.AdditiveBlending, depthWrite: false, toneMapped: false, fog: false }),
    max,
  );
  mesh.name = name;
  mesh.frustumCulled = false;
  mesh.count = 0;
  scene.add(mesh);
  return mesh;
}

/** `max` is the sim's flare pool size, so every burning flare has a glow. */
export function createFlaresView(scene, effects, max) {
  const cores = glow(CORE_RADIUS, CORE, 1, scene, max, 'flareCore');
  const halos = glow(HALO_RADIUS, HALO, 0.35, scene, max, 'flareHalo');
  const m = new THREE.Matrix4(), q = new THREE.Quaternion(), s = new THREE.Vector3();
  // Per pool slot: which flare it last drew (a new one starts its own smoke clock) and its time since the last puff.
  const ids = new Float64Array(max);
  const since = new Float32Array(max);
  const meshes = [cores, halos];

  return {
    /** How many flares are drawn. */
    get glowing() { return cores.count; },
    /** Place every burning flare's glow and lay its smoke for `dt` more seconds of burning. */
    sync(flares, dt, time) {
      let n = 0;
      flares.forEachAlive((f) => {
        const i = f.index;
        if (ids[i] !== f.id) {
          ids[i] = f.id;
          since[i] = 0;
        }
        m.compose(f.flight.position, q, s.setScalar(0.8 + 0.2 * Math.sin(time * 37 + i * 1.7)));
        cores.setMatrixAt(n, m);
        halos.setMatrixAt(n++, m);
        since[i] += dt;
        for (; since[i] >= PUFF_EVERY; since[i] -= PUFF_EVERY) effects.smoke(f.flight.position, PUFF_SIZE);
      });
      for (const mesh of meshes) {
        mesh.count = n;
        mesh.instanceMatrix.needsUpdate = true;
      }
    },
    dispose() {
      for (const mesh of meshes) {
        scene.remove(mesh);
        mesh.geometry.dispose();
        mesh.material.dispose();
      }
    },
  };
}
