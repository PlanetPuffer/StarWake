// How much room the finishers and the bays have in the final shapes: node docs/mockups/capital-look/final/clear.mjs [name …]
// The nearest plate to each point of a way, in the world's units, from the drawings themselves (as ../clear.mjs), and how big each is.
import * as THREE from 'three';
import { createKit } from '../../../../src/gen/shipkit/kit.js';
import { COLUMN, COLUMNS } from '../../../../src/sim/finisher.js';
import { DESIGNS } from './designs.js';

const T = new THREE.Triangle(), at = new THREE.Vector3(), near = new THREE.Vector3(), only = process.argv.slice(2);
function plates(design) { const k = createKit(); for (const _ of design.draw(k)); const p = k.finish({ shade: false }).attributes.position.array.map((v) => 10 * v), out = []; for (let i = 0; i < p.length; i += 9) out.push([0, 3, 6].map((j) => new THREE.Vector3(p[i + j], p[i + j + 1], p[i + j + 2]))); return out; }
const room = (list, q) => { let best = 1e9, where; at.set(...q); for (const [a, b, c] of list) { const reach = Math.min(a.distanceTo(at), b.distanceTo(at), c.distanceTo(at)); if (reach > best + 260) continue; T.set(a, b, c).closestPointToPoint(at, near); const d = near.distanceTo(at); if (d < best) { best = d; where = near.toArray(); } } return [best, where]; };
/** The least room along `way` (points), and where. */
const least = (list, way) => way.map((q) => [...room(list, q), q]).sort((a, b) => a[0] - b[0])[0];
const say = (what, [d, where, q]) => console.log(what.padEnd(52), `${d.toFixed(1)} at ${q.map(Math.round)}, by ${where.map(Math.round)}`);
/** A turn round the hull inside the Talon's three scythes, from the bow, `r` from the axis. */
const round = (r, z0, z1) => Array.from({ length: 60 }, (_, i) => { const t = i / 59, a = 2.36 - t * 4.8; return [Math.cos(a) * r, Math.sin(a) * r, z0 + (z1 - z0) * t]; });

for (const [name, design] of Object.entries(DESIGNS)) {
  if (only.length && !only.includes(name)) continue;
  const list = plates(design), box = new THREE.Box3().setFromPoints(list.flat()), size = box.getSize(new THREE.Vector3());
  console.log(`${name}: ${size.x.toFixed(0)} across, ${size.y.toFixed(0)} high (${box.min.y.toFixed(0)} to ${box.max.y.toFixed(0)}), ${size.z.toFixed(0)} long, ${list.length} triangles`);
  if (design.side === 'compact') say(`  round the hull at 120, z -300 to -180`, least(list, round(120, -300, -180)));
  else for (const [i, [x, z]] of COLUMNS.entries()) say(`  column ${i + 1} (needs ${COLUMN.radius})`, least(list, Array.from({ length: 63 }, (_, i) => 34 + 3 * i).map((y) => [x, y, z])));
  const bays = design.parts.filter((p) => p.kind === 'bay' && p.pos[0] > 0);
  say('  into its bays, from 200 off to 16 inside', least(list, bays.flatMap(({ pos: [x, y, z] }) => Array.from({ length: 23 }, (_, i) => [10 * x + 16 + 10 * i, 10 * y, 10 * z]))));
}
