// A thrown decoy: a small spinning beacon in the ally colour, its core strobing twice a second inside a soft halo, a
// thin ring turning round it. It fades out over its last DECOY_FADE seconds. A Shed's husk (the creature expansion,
// PR 4c) is a decoy too, drawn in the beacon's place as your old skin: a hollow shell of the Bloom's flesh, a lattice of
// violet over a faint green glow, tumbling slowly as it drifts, fading out the same way.
import * as THREE from 'three';
import { ALLY_COLOR } from '../gen/palettes.js';

export const DECOY_FADE = 0.5; // seconds: the beacon fades out over its last this many
const STROBE_HZ = 2;           // flashes a second
const SIZE = 0.9;
const HUSK_SIZE = 3.2;         // the husk, about your ship's size
const HUSK_SKIN = 0x8a6a9c;    // its lattice: the Bloom's mauve, lightened to read against space
const HUSK_GLOW = 0x3f7a64;    // and the glow inside it: its teal green

/** The beacon's opacity with `left` seconds to run: whole, then fading out over the last DECOY_FADE. */
export const decoyAlpha = (left) => Math.max(0, Math.min(1, left / DECOY_FADE));

/** The core's brightness at `time`: a sharp flash STROBE_HZ times a second over a steady 0.35 glow. */
export function decoyStrobe(time) {
  const phase = (time * STROBE_HZ) % 1;
  return 0.35 + 0.65 * Math.exp(-phase * 9);
}

/** The beacon (or a husk), hidden while no decoy is out. */
export function createDecoy() {
  const object = new THREE.Group();
  object.name = 'decoy';
  object.visible = false;
  const color = new THREE.Color(ALLY_COLOR);
  const unfogged = { transparent: true, toneMapped: false, fog: false }; // fog would tint additive light into haze
  const beacon = new THREE.Group();
  beacon.name = 'beacon';
  const core = new THREE.Mesh(new THREE.OctahedronGeometry(SIZE), new THREE.MeshBasicMaterial(unfogged));
  const halo = new THREE.Mesh(new THREE.SphereGeometry(SIZE * 3, 12, 8), new THREE.MeshBasicMaterial({
    ...unfogged, blending: THREE.AdditiveBlending, depthWrite: false,
  }));
  const ring = new THREE.Mesh(new THREE.TorusGeometry(SIZE * 2.2, 0.08, 6, 32), new THREE.MeshBasicMaterial({
    ...unfogged, blending: THREE.AdditiveBlending, depthWrite: false,
  }));
  beacon.add(core, halo, ring);
  const husk = new THREE.Group();
  husk.name = 'husk';
  const skin = new THREE.Mesh(new THREE.IcosahedronGeometry(HUSK_SIZE, 1), new THREE.MeshBasicMaterial({ ...unfogged, color: HUSK_SKIN, wireframe: true }));
  const glow = new THREE.Mesh(new THREE.IcosahedronGeometry(HUSK_SIZE * 0.85, 1), new THREE.MeshBasicMaterial({
    ...unfogged, color: HUSK_GLOW, blending: THREE.AdditiveBlending, depthWrite: false,
  }));
  husk.add(skin, glow);
  object.add(beacon, husk);

  return {
    object,
    /** `decoy` is `sim.decoy` (null while none is out): a husk (`decoy.husk`) or the beacon. */
    sync(decoy, time) {
      object.visible = decoy !== null;
      if (!decoy) return;
      const a = decoyAlpha(decoy.left);
      object.position.copy(decoy.flight.position);
      beacon.visible = !decoy.husk;
      husk.visible = decoy.husk === true;
      if (decoy.husk) {
        husk.rotation.set(time * 0.3, time * 0.5, time * 0.2);
        skin.material.opacity = 0.8 * a;
        glow.material.opacity = 0.25 * a;
        return;
      }
      const flash = decoyStrobe(time);
      core.rotation.set(time * 0.8, time * 2.1, 0);
      ring.rotation.set(Math.PI / 2 + Math.sin(time * 0.9) * 0.4, time * 1.3, 0);
      core.material.color.copy(color).multiplyScalar(1 + 2.5 * flash);
      core.material.opacity = a;
      halo.material.color.copy(color).multiplyScalar(0.6 * flash);
      halo.material.opacity = 0.5 * a;
      ring.material.color.copy(color).multiplyScalar(1.4);
      ring.material.opacity = 0.7 * a;
    },
  };
}
