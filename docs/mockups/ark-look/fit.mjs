// How well the ship is hit where it is seen: node docs/mockups/ark-look/fit.mjs [--rays 1500]
// Shots from all round at 500, each aimed at a point of the drawn ship: where it first meets the drawn hull and where the
// solids the sim has. It prints the shots that meet both within 8, the ones the solids stop early or late, the ones
// that fly through what is drawn, and the ones that strike where nothing is drawn; then triangles and solids.
import * as THREE from 'three';
import { mergeGeometries } from 'three/addons/utils/BufferGeometryUtils.js';
import { createRng } from '../../../src/core/rng.js';
import { kit } from './fittings.js';
import { PLAN, draw } from './ark.js';

const args = process.argv.slice(2), rays = Number(args[args.indexOf('--rays') + 1]) || 1500;
const bare = (g) => { const out = g.index ? g.toNonIndexed() : g.clone(); for (const n of Object.keys(out.attributes)) if (n !== 'position') out.deleteAttribute(n); return out; };
const solidGeometry = (s) => {
  const g = s.type === 'box' ? new THREE.BoxGeometry(...s.half.map((h) => h * 2))
    : s.type === 'cylinder' ? new THREE.CylinderGeometry(s.radius, s.radius, s.half * 2, 32).rotateX(Math.PI / 2)
      : new THREE.LatheGeometry([[s.inner, -s.half], [s.outer, -s.half], [s.outer, s.half], [s.inner, s.half], [s.inner, -s.half]].map((p) => new THREE.Vector2(...p)), 32).rotateX(Math.PI / 2);
  if (s.turn) g.applyQuaternion(s.turn);
  return g.translate(...s.center);
};
const mesh = (geometries) => new THREE.Mesh(mergeGeometries(geometries.map(bare)), new THREE.MeshBasicMaterial({ side: THREE.DoubleSide }));
const k = kit();
draw(k, true);
const drawn = mesh([...k.by.old, ...k.by.grown]), solid = mesh(PLAN.solids.map(solidGeometry)), rng = createRng(1).fork('fit'), caster = new THREE.Raycaster();
const p = drawn.geometry.attributes.position, at = new THREE.Vector3(), tally = { near: 0, early: 0, late: 0, through: 0, unseen: 0, missed: 0 }, off = [];
for (let i = 0; i < rays; i++) {
  at.fromBufferAttribute(p, rng.int(0, p.count - 1)).add(new THREE.Vector3(rng.range(-6, 6), rng.range(-6, 6), rng.range(-6, 6)));
  const way = new THREE.Vector3(rng.range(-1, 1), rng.range(-1, 1), rng.range(-1, 1)).normalize();
  caster.set(at.clone().addScaledVector(way, -900), way);
  const a = caster.intersectObject(drawn)[0]?.distance, b = caster.intersectObject(solid)[0]?.distance;
  if (a === undefined && b === undefined) tally.missed++;
  else if (a === undefined) tally.unseen++;
  else if (b === undefined) tally.through++;
  else { off.push(Math.abs(a - b)); tally[Math.abs(a - b) <= 8 ? 'near' : b < a ? 'early' : 'late']++; }
}
off.sort((x, y) => x - y);
const hit = rays - tally.missed, share = (n) => `${((100 * n) / hit).toFixed(1)}%`;
console.log(`within 8: ${share(tally.near)}  early: ${share(tally.early)}  late: ${share(tally.late)}  through: ${share(tally.through)}  unseen: ${share(tally.unseen)}  middle ${off[off.length >> 1].toFixed(1)}, 9 in 10 under ${off[Math.floor(off.length * 0.9)].toFixed(1)}  (${p.count / 3} triangles, ${PLAN.solids.length} solids)`);
