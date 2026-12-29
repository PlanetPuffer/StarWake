// The rogues' space: what is left of ships once everything was cut up, adrift, sorted by nobody. Large and middle pieces
// in drifts, thick in places and thin in others, wide room between; no crumbs. `much`: 0 thin, 1 thick.
import * as THREE from 'three';
import { createRng } from '../../../src/core/rng.js';
import { shapes } from './shapes.js';
import { createField, createPlace, scrapMaterial } from './look.js';
import { rogue, torch } from './ships.js';

const LARGE = ['slice', 'bow', 'vigil', 'flank', 'tanker', 'cage', 'bombard', 'slice', 'train', 'flank'], MIDDLE = ['plate', 'engines', 'tank', 'plate', 'cargo', 'girder', 'cable', 'pipes', 'plate', 'tank'], PAINT = [0x8b8274, 0x5d6b78, 0xa06038, 0xa89c84, 0x4e5a63, 0x8a4a30, 0x70786a, 0x9a9184];
/** Where the drifts are, how wide, and their share of the whole; you come in at [0, 0, 620], looking to -z. */
const DRIFTS = [[[-430, 60, -180], 330, 0.3], [[520, -110, -330], 330, 0.3], [[90, 260, -980], 400, 0.2], [[-700, -260, -900], 360, 0.2]];
export function buildSpace(much) {
  const place = createPlace(), r = createRng(much ? 41 : 40), all = shapes(), kept = [], q = () => new THREE.Quaternion().setFromEuler(new THREE.Euler(r.range(0, 6.28), r.range(0, 6.28), r.range(0, 6.28)));
  const wide = (n) => { const g = all[n].geometry; if (!g.boundingSphere) g.computeBoundingSphere(); return g.boundingSphere.radius; };
  const put = (name, size, room, near = null) => {
    for (let i = 0; i < 60; i++) {
      const u = r.next(); let k = 0, s = 0; while (k < 3 && (s += DRIFTS[k][2]) < u) k++;
      const [c, R] = DRIFTS[k], d = R * (0.25 + 1.0 * Math.sqrt(r.next())), a = r.range(0, 6.28), t = near ?? [c[0] + Math.cos(a) * d * 1.3, c[1] + r.range(-1, 1) * R, c[2] + Math.sin(a) * d], at = new THREE.Vector3(...t), rad = wide(name) * size * 0.8;
      if (!near && (kept.some((o) => o.at.distanceTo(at) < o.rad + rad + room) || Math.hypot(at.x, at.y) < 95 + rad && at.z > -420 || at.distanceTo(new THREE.Vector3(0, 0, 640)) < 260 + rad)) continue;
      kept.push({ at, rad }); const quat = q(); place.add(name, t, { quat, size, tint: r.pick(PAINT) }); return { at, quat, rad };
    }
    return null;
  };
  const large = much ? 34 : 13, middle = much ? 72 : 26;
  for (let i = 0; i < large; i++) put(LARGE[i % LARGE.length], r.range(0.85, 1.35), much ? 26 : 60);
  for (let i = 0; i < middle; i++) put(MIDDLE[i % MIDDLE.length], r.range(1.3, 2.4), much ? 14 : 24);
  // One piece close by on each side, set where a pilot sees what it is, and the piece the rogues are cutting.
  place.add('slice', [-215, -30, 40], { turn: [0.25, 0.95, 0.35], size: 1.05, tint: 0x6f7a84 }); place.add('engines', [150, 58, 180], { turn: [0.3, 2.5, 0.5], size: 1.5, tint: 0x9c5a34 }); place.add('plate', [96, -46, 330], { turn: [0.9, 0.5, 0.3], size: 1.4, tint: 0xa89c84 }); place.add('tank', [-88, 62, 300], { turn: [0.5, 0.8, 0.9], size: 1.4, tint: 0x8a4a30 });
  place.add('flank', [170, 10, -170], { turn: [0.15, -0.5, 0.25], size: 1.2, tint: 0x8f8674 });
  const torches = [], ships = [], root = new THREE.Group();
  const work = (at, from, seed) => { const p = new THREE.Vector3(...at), s = rogue('reaver', seed, 2.1); s.position.set(...from); s.quaternion.setFromRotationMatrix(new THREE.Matrix4().lookAt(s.position, p, new THREE.Vector3(0.1, 1, 0))); ships.push(s); torches.push(torch(p, s.position.clone().sub(p).normalize().multiplyScalar(0.6), seed, 1.5)); place.lamp(at, 0x9fd0ff, 3.6, 130); };
  work([232, 6, -100], [196, 26, -58], 3); work([-300, 60, -330], [-262, 78, -290], 5); if (much) work([40, 130, -640], [80, 140, -600], 7);
  const field = createField(place, [-1000, -480, -1450], [1000, 520, 700], 16), built = place.build(scrapMaterial());
  root.add(built.group, ...ships, ...torches.map((t) => t.group));
  return { root, built, field, torches, ships, large: large + 2, middle: middle + 3 };
}
