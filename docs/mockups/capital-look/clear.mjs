// How much room the finishers and the bays have in each shape: node docs/mockups/capital-look/clear.mjs
// The nearest plate to each point of a way, in the world's units, from the drawings themselves.
import * as THREE from 'three';
import { createKit } from '../../../src/gen/shipkit/kit.js';
import { COLUMN, COLUMNS, lanePoint } from '../../../src/sim/finisher.js';
import { PLACES } from './ships.js';

const T = new THREE.Triangle(), at = new THREE.Vector3(), near = new THREE.Vector3();
/** The triangles of design `name`, ten world units to one of the kit's. */
function plates(name) { const k = createKit(); PLACES[name].draw(k); const p = k.finish({ shade: false }).attributes.position.array.map((v) => 10 * v), out = []; for (let i = 0; i < p.length; i += 9) out.push([0, 3, 6].map((j) => new THREE.Vector3(p[i + j], p[i + j + 1], p[i + j + 2]))); return out; }
const room = (list, q) => { let best = 1e9; at.set(...q); for (const [a, b, c] of list) { const reach = Math.min(a.distanceTo(at), b.distanceTo(at), c.distanceTo(at)); if (reach > best + 260) continue; T.set(a, b, c).closestPointToPoint(at, near); best = Math.min(best, near.distanceTo(at)); } return best; };
/** The least room along `way` (points), and where. */
const least = (list, way) => way.map((q) => [room(list, q), q]).sort((a, b) => a[0] - b[0])[0];
const say = (what, [d, q]) => console.log(what.padEnd(52), `${Math.round(d)} at ${q.map(Math.round)}`);

const today = Array.from({ length: 85 }, (_, i) => lanePoint(-420 + 10 * i, new THREE.Vector3()).toArray());
/** The Talon's: a turn round the hull inside its three scythes, from the bow, `r` from the axis at `z0`. */
const round = (r, z0, z1, y = 0) => Array.from({ length: 60 }, (_, i) => { const t = i / 59, a = 2.36 - t * 4.8; return [Math.cos(a) * r, Math.sin(a) * r + y, z0 + (z1 - z0) * t]; });
/** The Lyre's: in under the bar, down the gap beside the heart, out under the neck. */
const slot = new THREE.CatmullRomCurve3([[0, 30, -470], [0, 24, -330], [-30, 5, -220], [-48, 0, -120], [-50, -10, -60], [-46, -60, -10], [-60, -130, 60], [-90, -200, 160]].map((p) => new THREE.Vector3(...p))).getPoints(60).map((p) => p.toArray());
for (const name of Object.keys(PLACES)) {
  const list = plates(name);
  if (name === 'talon' || name === 'lyre') say(`${name}: today's lane`, least(list, today));
  if (name === 'talon') for (const [r, a, b] of [[120, -300, -180], [130, -280, -200]]) say(`talon: round the hull at ${r}, z ${a} to ${b}`, least(list, round(r, a, b)));
  if (name === 'lyre') say('lyre: down the gap', least(list, slot));
  if (PLACES[name].plan === 'bastion') for (const [i, [x, z]] of COLUMNS.entries()) say(`${name}: column ${i + 1} (needs ${COLUMN.radius})`, least(list, Array.from({ length: 63 }, (_, i) => 34 + 3 * i).map((y) => [x, y, z])));
  const bays = PLACES[name].parts.filter((p) => p.kind === 'bay' && p.pos[0] > 0);
  say(`${name}: into its bays, from 200 off to 16 inside`, least(list, bays.flatMap(({ pos: [x, y, z] }) => Array.from({ length: 23 }, (_, i) => [10 * x + 16 + 10 * i, 10 * y, 10 * z]))));
}
