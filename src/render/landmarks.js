// The landmark on screen, drawn from the sim's own plan (see gen/landmarks.js): one flat-shaded, vertex-coloured mesh, or a relic (relics.js).
// A bar is an eight-sided bar inside its spheres, each end closed by the dome of its end sphere: the bar's end is
// drawn at that dome's rim, where the sphere crosses the end face, so the two share their corners; a ball is a ball; a wreck is one of space's dead warships (wrecks.js). So what is drawn is what the
// sim meets, but for a helipad: a disc on the deck, too thin for spheres, drawn and not solid.
import * as THREE from 'three';
import { mergeGeometries } from 'three/addons/utils/BufferGeometryUtils.js';
import { barSpheres } from '../gen/landmarks.js';
import { hulkSide } from '../gen/hulks.js';
import { hulkGeometry, hulkPaints, standHulk } from './wrecks.js';
import { paint } from './sites.js';
import { radialFog } from './fog.js';
import { createRelic, fieldMaterial } from './relics.js';

const SIDES = 8;
const PAD_THICK = 1.2; // a helipad's disc is this thick…
const PAD_SIDES = 24;  // …and this many-sided, its ring painted on top…
// …this far over it: more than a 24-bit depth buffer tells apart where the fog closes (SURFACE.fog's end, 1600),
// with the view's near plane of 0.5 (1600²/(0.5 · 2²⁴) ≈ 0.31), so the ring never shows flickering into the disc.
const PAD_PAINT_LIFT = 0.5;
/** Each kind's colours: its body and its trim. */
const PAINT = {
  ribcage: [0xd8ccb0, 0xc8bc9c], obelisks: [0x9a7a58, 0x7a5e44], rig: [0x4a3e36, 0x8a5a2e], platform: [0x7c8288, 0xa8502c],
};
const UP = new THREE.Vector3(0, 1, 0);
const v3 = (p) => new THREE.Vector3(...p);


/** A bar's body and its two end domes, as geometries to paint. */
function barParts(bar) {
  const spheres = barSpheres(bar), a = v3(bar.a), b = v3(bar.b), axis = b.clone().sub(a), length = axis.length();
  if (spheres.length === 1) return [new THREE.IcosahedronGeometry(spheres[0].radius, 1).translate(...spheres[0].pos)];
  axis.divideScalar(length);
  // Everything is built round +y and given the one turn onto the axis, so the domes' corners land on the body's.
  const turn = new THREE.Quaternion().setFromUnitVectors(UP, axis);
  const place = (geo, at) => geo.applyQuaternion(turn).translate(at.x, at.y, at.z);
  // An end sphere's cap past the end face (round +y), and the radius of its rim on that face.
  const dome = (sphere, end) => {
    const open = Math.acos(Math.min(1, v3(sphere.pos).distanceTo(end) / sphere.radius));
    return { geo: new THREE.SphereGeometry(sphere.radius, SIDES, 3, 0, Math.PI * 2, 0, open), rim: sphere.radius * Math.sin(open) };
  };
  const head = dome(spheres[0], a), tail = dome(spheres[spheres.length - 1], b);
  return [
    place(new THREE.CylinderGeometry(tail.rim, head.rim, length, SIDES, 1, true), a.clone().add(b).multiplyScalar(0.5)),
    place(head.geo.rotateX(Math.PI), v3(spheres[0].pos)), // facing back along the axis, its corners where they were
    place(tail.geo, v3(spheres[spheres.length - 1].pos)),
  ];
}

const WRECK_FILL = 0.34; // the share of its paint a crashed warship gives off, as the sea's does (relics.js)

/** The landmark (`sim.landmark`), one built of bars and balls, as one geometry with position, normal and colour, in the world. */
export function landmarkGeometry(landmark) {
  const colors = PAINT[landmark.kind].map((hex) => new THREE.Color(hex));
  const parts = [
    ...landmark.bars.flatMap((bar) => barParts(bar).map((geo) => paint(geo, colors[bar.trim]))),
    ...landmark.orbs.map((o) => paint(new THREE.IcosahedronGeometry(o.r, 1).translate(...o.c), colors[o.trim])),
    ...landmark.pads.flatMap((p) => [
      paint(new THREE.CylinderGeometry(p.r, p.r, PAD_THICK, PAD_SIDES).translate(...p.c), colors[0]),
      paint(new THREE.RingGeometry(p.r * 0.62, p.r * 0.78, PAD_SIDES).rotateX(-Math.PI / 2)
        .translate(p.c[0], p.c[1] + PAD_THICK / 2 + PAD_PAINT_LIFT, p.c[2]), colors[p.trim]),
    ]),
  ];
  const merged = mergeGeometries(parts);
  for (const g of parts) g.dispose();
  return merged;
}

/** The landmark of `sim` (on a surface) under `root`, a city's in `look`: `object` what is drawn of it, `paint(look)` repaints it, `dispose()` takes it away and frees it. */
export function createLandmark(sim, root, look = null) {
  if (sim.landmark.relic) {
    const relic = createRelic(sim.landmark, look ?? undefined);
    root.add(relic.object);
    return { object: relic.object, paint: relic.paint, dispose() { root.remove(relic.object); relic.dispose(); } };
  }
  const { wreck } = sim.landmark, material = wreck ? fieldMaterial(hulkPaints(hulkSide(wreck.seed)), { fill: WRECK_FILL }) : radialFog(new THREE.MeshLambertMaterial({ vertexColors: true, flatShading: true }));
  const mesh = wreck ? standHulk(new THREE.Mesh(hulkGeometry(wreck), material), wreck) : new THREE.Mesh(landmarkGeometry(sim.landmark), material);
  mesh.geometry.computeBoundingSphere();
  root.add(mesh);
  return {
    object: mesh,
    paint() {}, // only a city's are repainted, and they are relics
    dispose() {
      root.remove(mesh);
      mesh.geometry.dispose();
      material.dispose();
    },
  };
}
