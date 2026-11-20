// The warp gate: a bright cyan ring with a faint shimmering disc inside, hidden until the sector's last wave is
// cleared. The ring lies in its local XY plane, so its local +Z is the gate's normal.
import * as THREE from 'three';

const COLOR = new THREE.Color(0x6ff3ff);
const RING = 30;       // the drawn ring at scale 1; show() scales it to the gate's radius
const TUBE = 1.6;
const SPOKES = 6;      // short struts around the ring, so its turning reads from any angle
const Z = new THREE.Vector3(0, 0, 1);

export function createGate() {
  const object = new THREE.Group();
  const ring = new THREE.Mesh(
    new THREE.TorusGeometry(RING, TUBE, 16, 96),
    new THREE.MeshBasicMaterial({ color: COLOR.clone().multiplyScalar(2.5), toneMapped: false, fog: false }),
  );
  const disc = new THREE.Mesh(
    new THREE.CircleGeometry(RING - TUBE, 64),
    new THREE.MeshBasicMaterial({
      color: COLOR.clone().multiplyScalar(0.6), transparent: true, opacity: 0.16, blending: THREE.AdditiveBlending,
      depthWrite: false, side: THREE.DoubleSide, fog: false, // fog tints additive glows into haze
    }),
  );
  const spokes = new THREE.Group();
  const spoke = new THREE.BoxGeometry(TUBE * 1.4, 6, TUBE * 2.2);
  const spokeMaterial = new THREE.MeshBasicMaterial({ color: COLOR.clone().multiplyScalar(1.4), toneMapped: false, fog: false });
  for (let i = 0; i < SPOKES; i++) {
    const a = (i / SPOKES) * Math.PI * 2;
    const m = new THREE.Mesh(spoke, spokeMaterial);
    m.position.set(Math.cos(a) * (RING + TUBE), Math.sin(a) * (RING + TUBE), 0);
    m.rotation.z = a - Math.PI / 2;
    spokes.add(m);
  }
  object.add(ring, disc, spokes);
  object.visible = false;

  return {
    object,
    /** Open the gate: `gate` is the sim's `{ pos, normal, radius }`. */
    show(gate) {
      object.position.copy(gate.pos);
      object.quaternion.setFromUnitVectors(Z, gate.normal);
      object.scale.setScalar(gate.radius / RING);
      object.visible = true;
    },
    update(time) {
      if (!object.visible) return;
      spokes.rotation.z = time * 0.4;
      disc.material.opacity = 0.12 + 0.06 * Math.sin(time * 2.2);
    },
  };
}
