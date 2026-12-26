// The room along each shape's finishing run, and the ship's size, in the world's units: node docs/mockups/capital-look/talons/clear.mjs
import * as THREE from 'three';
import { createKit } from '../../../../src/gen/shipkit/kit.js';
import { createRig } from '../../../../src/gen/warships/fittings.js';
import { TALONS } from './designs.js';

/** Each run in the kit's units, bow to stern, past one coupling a section: through the points given. */
const RUNS = {
  decks: [[15, 0, -45], [15, 0, 45]], // down the flank in the slot between upper and lower decks, past the three webs
  mantles: [[17, -0.4, -45], [17, -0.4, 45]], // down the flank between the upper shells' lips and the lower ones'
  gundeck: [[0, 8.6, -30], [0, 8.6, 45]], // straight under the gun deck, through the three gates
  outriggers: [[12.6, -2.6, -45], [12.6, -2.6, 45]], // between hull and boom, over the three arms
};
const T = new THREE.Triangle(), near = new THREE.Vector3(), at = new THREE.Vector3();
for (const [id, design] of Object.entries(TALONS)) {
  const k = createKit(); for (const _ of design.draw(k, createRig(k, design.fittings.map((f) => f.name))));
  const p = k.finish({ shade: false }).attributes.position.array, box = new THREE.Box3().setFromArray(p), size = box.getSize(new THREE.Vector3()), [a, b] = RUNS[id];
  let best = [1e9];
  for (let i = 0; i <= 90; i++) {
    at.fromArray(a).lerp(near.fromArray(b), i / 90); const c = at.toArray();
    for (let t = 0; t < p.length; t += 9) { if (Math.abs(p[t + 2] - c[2]) > 8) continue; T.a.fromArray(p, t); T.b.fromArray(p, t + 3); T.c.fromArray(p, t + 6); T.closestPointToPoint(at, near); const d = near.distanceTo(at); if (d < best[0]) best = [d, c, near.toArray()]; }
  }
  console.log(`${id}: ${(size.x * 10).toFixed(0)} across, ${(size.y * 10).toFixed(0)} high, ${(size.z * 10).toFixed(0)} long, ${p.length / 9} triangles; its run keeps ${(best[0] * 10).toFixed(0)} clear, least at z ${(best[1][2] * 10).toFixed(0)} by ${best[2].map((v) => Math.round(v * 10))}`);
}
