// What each of the Maelstrom's turrets can do, worked out from its drawn shape: the lowest its barrels may go at each
// bearing without passing through the hull, a ring or an arm (in any of the arms' places), and what each can shoot at.
import * as THREE from 'three';
import { createKit } from '../../../src/gen/shipkit/kit.js';
import { TURRETS, TURRET_SIZE, GUN, PITCH, basis, barbette } from './guns.js';
import * as M from './design.js';

const DEG = Math.PI / 180;
export const STEP = 2; // degrees between the bearings of a floor
export const tris = (draw, matrix) => {
  const k = createKit();
  draw(k);
  const p = k.finish().attributes.position.array, out = [];
  for (let i = 0; i < p.length; i += 9) out.push([0, 3, 6].map((d) => new THREE.Vector3(p[i + d], p[i + d + 1], p[i + d + 2]).applyMatrix4(matrix)));
  return out;
};
export const armAt = (a, open, askew) => {
  const hinge = new THREE.Vector3(0, M.HINGE.out, M.HINGE.z);
  return new THREE.Matrix4().makeRotationZ(-a).multiply(new THREE.Matrix4().makeTranslation(hinge)).multiply(new THREE.Matrix4().makeRotationFromEuler(new THREE.Euler(open, 0, askew))).multiply(new THREE.Matrix4().makeTranslation(hinge.clone().negate()));
};
const placed = (t) => new THREE.Matrix4().makeBasis(...basis(t).map((v) => new THREE.Vector3(...v))).setPosition(...t.p);

/** Where turret `t`'s gun at bearing `az` and elevation `el` lies: a point `along` its length, `side` and `up` of its barrel. */
function at(t, az, el, side, up, along) {
  const [R, U, F] = basis(t), c = Math.cos(az), s = Math.sin(az);
  const fwd = [s * Math.cos(el), Math.sin(el), -c * Math.cos(el)], right = [c, 0, s], over = [-s * Math.sin(el), Math.cos(el), c * Math.sin(el)];
  const local = [0, 1, 2].map((i) => [-s * GUN.z, GUN.y, c * GUN.z][i] + right[i] * side + over[i] * up + fwd[i] * along);
  return new THREE.Vector3(...[0, 1, 2].map((i) => t.p[i] + (R[i] * local[0] + U[i] * local[1] + F[i] * local[2]) * TURRET_SIZE));
}
const hit = new THREE.Vector3();
const blocked = (near, from, to) => {
  const d = to.clone().sub(from), far = d.length(), ray = new THREE.Ray(from, d.normalize());
  return near.some(([a, b, c]) => ray.intersectTriangle(a, b, c, false, hit) && hit.distanceTo(from) <= far);
};

export function arcs(open = M.OPEN, loose = M.LOOSE) {
  const solid = [...tris(M.hull, new THREE.Matrix4()), ...M.ARMS.flatMap((a) => [[0, 0], [open / 2, 0], [open, 0], [loose, 0.34]].flatMap(([o, z]) => tris(M.arm, armAt(a, o, z))))];
  return TURRETS.map((t) => {
    const hub = at(t, 0, 0, 0, 0, 0), near = solid.filter((tri) => tri.some((v) => v.distanceTo(hub) < (GUN.long + 1.6) * TURRET_SIZE));
    const floor = [];
    for (let deg = 0; deg < 360; deg += STEP) {
      let low = PITCH[1];
      for (let el = PITCH[1]; el >= PITCH[0] - 1e-6; el -= 1.5 * DEG) {
        const hits = [-GUN.x, GUN.x].some((x) => [[0, 0.2], [0, -0.2], [0.18, 0], [-0.18, 0]].some(([side, up]) => blocked(near, at(t, deg * DEG, el, x + side, up, 0.6), at(t, deg * DEG, el, x + side, up, GUN.long))));
        if (hits) break;
        low = el;
      }
      floor.push(low);
    }
    return { floor, solid };
  });
}

/** Bearing and elevation of the world direction `d` (the ship's frame) from turret `t`. */
export function aim(t, d) {
  const [R, U, F] = basis(t), [x, y, z] = [R, U, F].map((v) => v[0] * d[0] + v[1] * d[1] + v[2] * d[2]);
  return { az: Math.atan2(x, -z), el: Math.atan2(y, Math.hypot(x, z)) };
}
export const floorAt = (floor, az) => { const i = ((((az / DEG) % 360) + 360) % 360) / STEP; return Math.max(floor[Math.floor(i) % floor.length], floor[Math.ceil(i) % floor.length]); };
