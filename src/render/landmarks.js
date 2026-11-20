// The landmark on screen: one flat-shaded, vertex-coloured mesh drawn from the sim's own plan (see gen/landmarks.js).
// A bar is an eight-sided bar inside its spheres, each end closed by the dome of its end sphere (which meets the end
// face in the bar's own circle); a ball is a ball; a wreck is the space hulks' own hull. So what is drawn is what the
// sim meets.
import * as THREE from 'three';
import { mergeGeometries } from 'three/addons/utils/BufferGeometryUtils.js';
import { barSpheres } from '../gen/landmarks.js';
import { hulkGeometry } from './wrecks.js';
import { paint } from './sites.js';
import { radialFog } from './surface.js';

const SIDES = 8;
/** Each kind's colours: its body and its trim. */
const PAINT = {
  ribcage: [0xd8ccb0, 0xc8bc9c], obelisks: [0x9a7a58, 0x7a5e44], rig: [0x4a3e36, 0x8a5a2e], platform: [0x7c8288, 0xa8502c],
};
const UP = new THREE.Vector3(0, 1, 0);
const v3 = (p) => new THREE.Vector3(...p);

/** `geo` (built round +y) turned onto `dir` and moved to `at`. */
const onto = (geo, dir, at) => geo.applyQuaternion(new THREE.Quaternion().setFromUnitVectors(UP, dir)).translate(at.x, at.y, at.z);

/** A bar's body and its two end domes, as geometries to paint. */
function barParts(bar) {
  const spheres = barSpheres(bar), a = v3(bar.a), b = v3(bar.b), axis = b.clone().sub(a), length = axis.length();
  if (spheres.length === 1) return [new THREE.IcosahedronGeometry(spheres[0].radius, 1).translate(...spheres[0].pos)];
  axis.divideScalar(length);
  const body = onto(new THREE.CylinderGeometry(bar.r1, bar.r0, length, SIDES, 1, true), axis, a.clone().add(b).multiplyScalar(0.5));
  const dome = (sphere, end, dir) => {
    const c = v3(sphere.pos), open = Math.acos(Math.min(1, c.distanceTo(end) / sphere.radius));
    return onto(new THREE.SphereGeometry(sphere.radius, SIDES, 3, 0, Math.PI * 2, 0, open), dir, c);
  };
  return [body, dome(spheres[0], a, axis.clone().negate()), dome(spheres[spheres.length - 1], b, axis)];
}

/** The landmark (`sim.landmark`) as one geometry with position, normal and colour, in the world. */
export function landmarkGeometry(landmark) {
  if (landmark.wreck) return hulkGeometry(landmark.wreck);
  const colors = PAINT[landmark.kind].map((hex) => new THREE.Color(hex));
  const parts = [
    ...landmark.bars.flatMap((bar) => barParts(bar).map((geo) => paint(geo, colors[bar.trim]))),
    ...landmark.orbs.map((o) => paint(new THREE.IcosahedronGeometry(o.r, 1).translate(...o.c), colors[o.trim])),
  ];
  const merged = mergeGeometries(parts);
  for (const g of parts) g.dispose();
  return merged;
}

/** The landmark of `sim` (on a surface) under `root`: `dispose()` takes it away and frees it. */
export function createLandmark(sim, root) {
  const material = radialFog(new THREE.MeshLambertMaterial({ vertexColors: true, flatShading: true }));
  const mesh = new THREE.Mesh(landmarkGeometry(sim.landmark), material);
  mesh.geometry.computeBoundingSphere();
  root.add(mesh);
  return {
    dispose() {
      root.remove(mesh);
      mesh.geometry.dispose();
      material.dispose();
    },
  };
}
