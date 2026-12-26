// How much room the finishers and the bays have in the final shapes: node docs/mockups/capital-look/final/clear.mjs [name …]
// The nearest plate to each point of a way, in the world's units, from the drawings themselves (as ../clear.mjs), and how big each is.
import * as THREE from 'three';
import { createKit } from '../../../../src/gen/shipkit/kit.js';
import { COLUMN, COLUMNS } from '../../../../src/sim/finisher.js';
import { createRig } from '../../../../src/gen/warships/fittings.js';
import { PLATFORM_POSTS } from '../../../../src/sim/capitalguard.js';
import { DESIGNS } from './designs.js';

const T = new THREE.Triangle(), at = new THREE.Vector3(), near = new THREE.Vector3(), only = process.argv.slice(2);
function plates(design) { const k = createKit(); for (const _ of design.draw(k, createRig(k, design.fittings.map((f) => f.name)))); const p = k.finish({ shade: false }).attributes.position.array.map((v) => 10 * v), out = []; for (let i = 0; i < p.length; i += 9) out.push([0, 3, 6].map((j) => new THREE.Vector3(p[i + j], p[i + j + 1], p[i + j + 2]))); return out; }
const room = (list, q) => { let best = 1e9, where; at.set(...q); for (const [a, b, c] of list) { const reach = Math.min(a.distanceTo(at), b.distanceTo(at), c.distanceTo(at)); if (reach > best + 260) continue; T.set(a, b, c).closestPointToPoint(at, near); const d = near.distanceTo(at); if (d < best) { best = d; where = near.toArray(); } } return [best, where]; };
/** The least room along `way` (points), and where. */
const least = (list, way) => way.map((q) => [...room(list, q), q]).sort((a, b) => a[0] - b[0])[0];
const say = (what, [d, where, q]) => console.log(what.padEnd(52), `${d.toFixed(1)} at ${q.map(Math.round)}, by ${where.map(Math.round)}`);
const PLATFORM = 34; // a gun platform's radius (src/gen/shipkit/guards.js)
/** The run past the Talon's three shells, down a flank between their lips. */
const RUN = Array.from({ length: 226 }, (_, i) => [170, -4, -450 + 4 * i]);

for (const [name, design] of Object.entries(DESIGNS)) {
  if (only.length && !only.includes(name)) continue;
  const list = plates(design), box = new THREE.Box3().setFromPoints(list.flat()), size = box.getSize(new THREE.Vector3());
  console.log(`${name}: ${size.x.toFixed(0)} across, ${size.y.toFixed(0)} high (${box.min.y.toFixed(0)} to ${box.max.y.toFixed(0)}), ${size.z.toFixed(0)} long, ${list.length} triangles`);
  if (design.side === 'compact') say('  the run down its flank (needs 16)', least(list, RUN));
  else for (const [i, [x, z]] of COLUMNS.entries()) say(`  column ${i + 1} (needs ${COLUMN.radius})`, least(list, Array.from({ length: 63 }, (_, i) => 34 + 3 * i).map((y) => [x, y, z])));
  const bays = design.parts.filter((p) => p.kind === 'bay' && p.pos[0] > 0);
  say(`  round its gun platforms (needs 16)`, least(list, PLATFORM_POSTS).map((v, i) => (i ? v : v - PLATFORM)));
  for (const p of bays) say(`  out of the bay at ${10 * p.pos[2]}, straight out to 400`, least(list, Array.from({ length: 31 }, (_, i) => [100 + 10 * i, 10 * p.pos[1], 10 * p.pos[2]])));
  say('  into its bays, from 200 off to 16 inside', least(list, bays.flatMap(({ pos: [x, y, z] }) => Array.from({ length: 23 }, (_, i) => [10 * x + 16 + 10 * i, 10 * y, 10 * z]))));
}
