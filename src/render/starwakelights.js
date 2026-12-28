// What stands in the last duel besides the two ships (sim/starwakegreat.js, sim/starwakeending.js): the Starwake's lights, ships
// of near-white light, never the wake's gold; and at the end the road's beacons, dark towers that light one after another, each with
// its column of light over it. One draw for the lights and three for the road, each only while there is one.
import * as THREE from 'three';
import { END } from '../sim/starwakeending.js';
import { tenderPalette } from '../gen/palettes.js';
import { createMoves } from '../gen/shipkit/motion.js';
import { beaconShapesNow } from './firstbeacon.js';
import { get, kitScale, specOf, use } from './kitbuild.js';
import { paintsOf, shipMaterial } from './kitship.js';

const PALE = new THREE.Color(0.95, 1.0, 1.12), GOLD = new THREE.Color(1.25, 0.9, 0.48), NONE = new THREE.Matrix4().makeScale(0, 0, 0);
const additive = { transparent: true, depthWrite: false, blending: THREE.AdditiveBlending, fog: false, toneMapped: false };
const TALL = 520, WIDE = 0.9, CROWN = 50; // a beacon's column of light, from the lens in its crown
const DROPPED = 14; // how far below your road a beacon's middle stands
const TOWER = Object.freeze({ fill: 0.4, rim: 0x9c8a6a }); // …and its tower, seen in the dark

/** A ship made of light, by its instances' colours. */
export const shipLight = () => new THREE.ShaderMaterial({
  ...additive,
  vertexShader: `varying vec3 vN, vE; varying vec3 vC;
void main() { vec4 p = modelViewMatrix * instanceMatrix * vec4(position, 1.0); vN = normalize(mat3(modelViewMatrix) * mat3(instanceMatrix) * normal); vE = normalize(-p.xyz); vC = instanceColor; gl_Position = projectionMatrix * p; }`,
  fragmentShader: `varying vec3 vN, vE; varying vec3 vC;
void main() { float rim = 1.0 - clamp(abs(dot(normalize(vN), normalize(vE))), 0.0, 1.0); gl_FragColor = vec4(vC * (0.13 + 0.8 * rim * rim), 1.0); }`,
});

/** Drawn in `group` for the duel in `sim`: `update(dt)` each frame, `dispose()`. */
export function createStarwakeLights(sim, group) {
  const built = get(specOf(sim.starwake.foe.plan), false), at = new THREE.Matrix4(), one = new THREE.Vector3().setScalar(kitScale(sim.starwake.foe.plan)), tint = new THREE.Color(), up = new THREE.Vector3();
  use(built);
  const ships = new THREE.InstancedMesh(built.geometry, shipLight(), 3);
  const shapes = beaconShapesNow(), pillar = new THREE.CylinderGeometry(0.6, 1, 1, 10, 1, true).translate(0, 0.5, 0);
  const towers = new THREE.InstancedMesh(shapes.tower.geometry, shipMaterial(paintsOf(tenderPalette()), { ...TOWER, moves: createMoves(shapes.tower.parts) }), END.beacons);
  const rings = new THREE.InstancedMesh(shapes.lights, new THREE.MeshBasicMaterial({ toneMapped: false }), END.beacons);
  const roads = new THREE.InstancedMesh(pillar, new THREE.MeshBasicMaterial({ ...additive, side: THREE.DoubleSide }), END.beacons), road = [towers, rings, roads];
  for (const mesh of [ships, ...road]) {
    for (let i = 0; i < mesh.count; i++) { mesh.setMatrixAt(i, NONE); if (mesh !== towers) mesh.setColorAt(i, tint.setScalar(0)); }
    mesh.frustumCulled = mesh.visible = false;
    group.add(mesh);
  }
  const shown = new Float32Array(3), burns = new Float32Array(END.beacons);
  let stood = false;
  return {
    ships, towers, roads,
    update(dt) {
      const { great, ending } = sim.starwake;
      let any = false;
      for (let i = 0; i < great.lights.length; i++) {
        const l = great.lights[i];
        shown[i] += (l.on - shown[i]) * (1 - Math.exp(-dt / 0.12));
        if (l.on === 0 && shown[i] < 0.02) shown[i] = 0;
        any ||= shown[i] > 0;
        if (l.on > 0) at.compose(l.position, l.quaternion, one);
        else ships.getMatrixAt(i, at); // it fades where it was
        ships.setMatrixAt(i, shown[i] > 0 ? at : NONE);
        ships.setColorAt(i, tint.copy(PALE).multiplyScalar(shown[i]));
      }
      ships.visible = any;
      if (any) ships.instanceMatrix.needsUpdate = ships.instanceColor.needsUpdate = true;
      for (let k = 0; k < road.length; k++) road[k].visible = ending.beacons.length > 0;
      if (ending.beacons.length === 0) return;
      for (let i = 0; i < ending.beacons.length; i++) {
        const p = ending.beacons[i];
        burns[i] += ((i < ending.lit ? 1 : 0) - burns[i]) * (1 - Math.exp(-dt / 0.25));
        up.copy(p).setY(p.y - DROPPED);
        if (!stood) {
          towers.setMatrixAt(i, at.makeTranslation(up));
          rings.setMatrixAt(i, at);
        }
        rings.setColorAt(i, tint.copy(GOLD).multiplyScalar(0.02 + burns[i]));
        roads.setMatrixAt(i, at.makeScale(WIDE, TALL * Math.max(burns[i], 1e-3), WIDE).setPosition(up.setY(up.y + CROWN)));
        roads.setColorAt(i, tint.copy(GOLD).multiplyScalar(burns[i]));
      }
      if (!stood) towers.instanceMatrix.needsUpdate = rings.instanceMatrix.needsUpdate = stood = true;
      rings.instanceColor.needsUpdate = roads.instanceMatrix.needsUpdate = roads.instanceColor.needsUpdate = true;
    },
    dispose() {
      for (const mesh of [ships, ...road]) { group.remove(mesh); mesh.material.dispose(); mesh.dispose(); }
      pillar.dispose();
      use(built, -1);
    },
  };
}
