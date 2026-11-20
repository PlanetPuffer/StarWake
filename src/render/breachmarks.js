// A breach's mark: a pulsing ring of jagged light around a breached target, in the hull colour so it reads apart
// from the blue shield bubble, facing the camera so it reads at any angle and range. A timed breach's mark fades
// over its last second.
import * as THREE from 'three';

const COLOR = new THREE.Color(0xffb24a).multiplyScalar(2.2);
const POINTS = 24;       // the ring's corners, alternately out and in…
const INNER = 0.82;      // …the inner ones at this share of the radius
const SPREAD = 1.6;      // the ring's radius, in target radii
const PULSE_HZ = 3;

/** How strongly a breach's mark shows: none unbreached, full while it holds (for good, or past its last second), fading over that second. */
export function markOpacity(b) {
  if (b.left <= 0) return 0;
  return Math.min(1, b.left);
}

function ringGeometry() {
  const pts = [];
  for (let k = 0; k < POINTS; k++) {
    const a = (k / POINTS) * Math.PI * 2, r = k % 2 ? INNER : 1;
    pts.push(new THREE.Vector3(Math.cos(a) * r, Math.sin(a) * r, 0));
  }
  return new THREE.BufferGeometry().setFromPoints(pts);
}

export function createBreachMarks(scene, max = 24) {
  const geometry = ringGeometry();
  const rings = Array.from({ length: max }, () => {
    const ring = new THREE.LineLoop(geometry, new THREE.LineBasicMaterial({
      color: COLOR, transparent: true, blending: THREE.AdditiveBlending, depthWrite: false, toneMapped: false, fog: false,
    }));
    ring.visible = false;
    ring.frustumCulled = false;
    scene.add(ring);
    return ring;
  });
  let shown = 0;

  return {
    /** How many marks are drawn. */
    get shown() { return shown; },
    /** Mark each of `targets` (`{ pos, radius, breach }`, the first `max`), facing `camera`. */
    sync(targets, time, camera) {
      shown = Math.min(targets.length, max);
      const pulse = 0.5 + 0.5 * Math.sin(time * PULSE_HZ * Math.PI * 2);
      rings.forEach((ring, i) => {
        ring.visible = i < shown;
        if (!ring.visible) return;
        const { pos, radius, breach } = targets[i];
        ring.position.copy(pos);
        ring.quaternion.copy(camera.quaternion);
        ring.scale.setScalar(radius * SPREAD * (1 + 0.08 * pulse));
        ring.material.opacity = markOpacity(breach) * (0.65 + 0.35 * pulse);
      });
    },
    dispose() {
      for (const r of rings) {
        scene.remove(r);
        r.material.dispose();
      }
      geometry.dispose();
    },
  };
}
