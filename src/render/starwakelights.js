// What stands in the last duel besides the two ships (sim/starwakegreat.js, sim/starwakeending.js): the Starwake's lights, ships
// of near-white light, never the wake's gold; and at the end the beacons that light down the road. Two draws, each only while there is one.
import * as THREE from 'three';
import { END } from '../sim/starwakeending.js';
import { get, kitScale, specOf, use } from './kitbuild.js';

const PALE = new THREE.Color(0.95, 1.0, 1.12), GOLD = new THREE.Color(2.2, 1.45, 0.6), NONE = new THREE.Matrix4().makeScale(0, 0, 0);
const additive = { transparent: true, depthWrite: false, blending: THREE.AdditiveBlending, fog: false, toneMapped: false };
const TALL = 260, WIDE = 2.2; // a beacon's pillar of light

const shipLight = () => new THREE.ShaderMaterial({
  ...additive,
  vertexShader: `varying vec3 vN, vE; varying vec3 vC;
void main() { vec4 p = modelViewMatrix * instanceMatrix * vec4(position, 1.0); vN = normalize(mat3(modelViewMatrix) * mat3(instanceMatrix) * normal); vE = normalize(-p.xyz); vC = instanceColor; gl_Position = projectionMatrix * p; }`,
  fragmentShader: `varying vec3 vN, vE; varying vec3 vC;
void main() { float rim = 1.0 - abs(dot(normalize(vN), normalize(vE))); gl_FragColor = vec4(vC * (0.10 + 0.95 * rim * rim), 1.0); }`,
});

/** Drawn in `group` for the duel in `sim`: `update(dt)` each frame, `dispose()`. */
export function createStarwakeLights(sim, group) {
  const built = get(specOf(sim.starwake.foe.plan), false), at = new THREE.Matrix4(), one = new THREE.Vector3().setScalar(kitScale(sim.starwake.foe.plan)), tint = new THREE.Color(), up = new THREE.Vector3();
  use(built);
  const ships = new THREE.InstancedMesh(built.geometry, shipLight(), 3);
  const pillar = new THREE.CylinderGeometry(0.35, 1, 1, 10, 1, true).translate(0, 0.5, 0), roads = new THREE.InstancedMesh(pillar, new THREE.MeshBasicMaterial({ ...additive, side: THREE.DoubleSide }), END.beacons);
  for (const mesh of [ships, roads]) {
    for (let i = 0; i < mesh.count; i++) { mesh.setMatrixAt(i, NONE); mesh.setColorAt(i, tint.setScalar(0)); }
    mesh.frustumCulled = mesh.visible = false;
    group.add(mesh);
  }
  const shown = new Float32Array(3), burns = new Float32Array(END.beacons);
  return {
    ships, roads,
    update(dt) {
      const { great, ending } = sim.starwake;
      let any = false;
      great.lights.forEach((l, i) => {
        shown[i] += (l.on - shown[i]) * (1 - Math.exp(-dt / 0.12));
        if (l.on === 0 && shown[i] < 0.02) shown[i] = 0;
        any ||= shown[i] > 0;
        if (l.on > 0) at.compose(l.position, l.quaternion, one);
        else ships.getMatrixAt(i, at); // it fades where it was
        ships.setMatrixAt(i, shown[i] > 0 ? at : NONE);
        ships.setColorAt(i, tint.copy(PALE).multiplyScalar(shown[i]));
      });
      ships.visible = any;
      if (any) ships.instanceMatrix.needsUpdate = ships.instanceColor.needsUpdate = true;
      roads.visible = ending.lit > 0;
      if (!roads.visible) return;
      ending.beacons.forEach((p, i) => {
        burns[i] += ((i < ending.lit ? 1 : 0) - burns[i]) * (1 - Math.exp(-dt / 0.25));
        roads.setMatrixAt(i, at.makeScale(WIDE, TALL * Math.max(burns[i], 1e-3), WIDE).setPosition(up.copy(p).setY(p.y - 20)));
        roads.setColorAt(i, tint.copy(GOLD).multiplyScalar(burns[i]));
      });
      roads.instanceMatrix.needsUpdate = roads.instanceColor.needsUpdate = true;
    },
    dispose() {
      for (const mesh of [ships, roads]) { group.remove(mesh); mesh.material.dispose(); mesh.dispose(); }
      pillar.dispose();
      use(built, -1);
    },
  };
}
