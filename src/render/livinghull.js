// The light in the living hull (the story design, "The wound, in 2"): the hull itself is drawn as any ship is, its plates
// shut by its tell (raidertells.js); this is what glows in its seams and in its hold. It breathes out from the wound while
// that is open, and once it shuts, light runs out along every seam. One draw.
import * as THREE from 'three';
import { SEAMS, SEAM_STEP, drawHullSeams } from '../gen/shipkit/livinghull.js';
import { createKit } from '../gen/shipkit/kit.js';
import { woundClosed } from '../sim/wound.js';

const RUNS = 32; // units a second the light runs out at
const GLOW = new THREE.Color(1, 0.66, 0.34), HEART = new THREE.Color(1, 0.93, 0.8);

let shape = null; // the seams', once made
/** They are made once a visit to the page, in a sector that has a living hull: a generator, in steps as buildView, and at once where nobody stepped through it. */
export function* hullShapes(sim) {
  if (shape || sim.mission?.kind !== 'wound') return;
  const kit = createKit();
  drawHullSeams(kit);
  yield;
  shape = kit.finish();
}

/** The seams of `sim`'s living hull, in `root`; null in any other sector. */
export function createHullLight(sim, root) {
  if (sim.mission?.kind !== 'wound') return null;
  for (const _ of hullShapes(sim));
  const material = new THREE.ShaderMaterial({
    uniforms: { uTime: { value: 0 }, uClosed: { value: 0 }, uWhole: { value: -1 }, uGlow: { value: GLOW }, uHeart: { value: HEART } },
    vertexShader: `attribute float round; varying float vOut;
      void main() { vOut = round; gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0); }`,
    fragmentShader: `uniform float uTime, uClosed, uWhole; uniform vec3 uGlow, uHeart; varying float vOut;
      void main() {
        float hold = step(${SEAMS}.5, vOut), breath = 0.5 + 0.5 * sin(uTime * 1.5 - vOut * 0.55);
        float low = 0.10 + 0.34 * breath * breath * exp(-vOut * 0.11);
        vec3 c = uGlow * low * (1.0 - hold) + mix(uGlow, uHeart, 0.25) * hold * (0.5 + 0.35 * breath) * (1.0 - 0.8 * uClosed);
        if (uWhole >= 0.0 && hold < 0.5) {
          float past = uWhole * ${(RUNS / SEAM_STEP).toFixed(2)} - vOut, lit = smoothstep(0.0, 0.8, past);
          c += mix(uGlow * 1.15, uHeart * 3.4, exp(-max(0.0, past) * 0.34)) * lit;
        }
        gl_FragColor = vec4(c, 1.0);
        #include <tonemapping_fragment>
        #include <colorspace_fragment>
      }`,
    toneMapped: false,
  });
  const mesh = new THREE.Mesh(shape, material), { flight } = sim.station;
  mesh.name = 'living hull light';
  mesh.position.copy(flight.position);
  mesh.quaternion.copy(flight.quaternion);
  root.add(mesh);
  let from = null; // when it shut, by the view's clock: the sim's stops as the gate opens
  return {
    update(time) {
      const m = sim.mission, u = material.uniforms;
      if (m.whole !== null) from ??= time - m.whole;
      mesh.visible = sim.station.alive;
      u.uTime.value = time;
      u.uClosed.value = woundClosed(m);
      u.uWhole.value = from === null ? -1 : time - from;
    },
    dispose() {
      mesh.removeFromParent();
      material.dispose();
    },
  };
}
