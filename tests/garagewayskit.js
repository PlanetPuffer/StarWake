// What the tests of the Garage's driving ways (garageways.test.js) and their tool measure with: a vehicle as it is drawn, folded to drive, as columns
// over its own floor, and the base as it is drawn, as points, so that "does it pass through anything" is asked of the pictures and not of a plan.
import * as THREE from 'three';
import { createRng } from '../src/core/rng.js';
import { BASE_PLAN, bare, gateYaw, topAt } from '../src/gen/baseplan.js';
import { GARAGE_GATE, HALL, liftAt } from '../src/gen/garageplan.js';
import { VEHICLE_PAINTS } from '../src/gen/palettes.js';
import { planVehicle } from '../src/gen/shipplan.js';
import { drawPiece, piecesOf } from '../src/render/base/build.js';
import { createPlants } from '../src/render/base/plants.js';
import { BASE_STATES } from '../src/render/base/showing.js';
import { buildShipMesh } from '../src/render/ships.js';
import { LEAF } from '../src/sim/garageways.js';
import { SMALLER } from '../src/sim/smallforce.js';
import { createTerrain } from '../src/gen/terrain.js';

const _q = new THREE.Vector3(), _c = new THREE.Vector3();
const turned = (v, q) => { _q.set(q.x, q.y, q.z); _c.crossVectors(_q, v).addScaledVector(v, q.w); return v.add(_c.crossVectors(_q, _c.clone()).multiplyScalar(2)); };
/** Every drawn triangle of `ship` (buildShipMesh's) as its moving parts stand now (kitmoves.js MOVES, worked out here), in its own frame: a flat list of corners. */
export function drawnOf(ship) {
  const out = [], p = new THREE.Vector3();
  ship.updateMatrixWorld(true);
  const back = ship.matrixWorld.clone().invert(), m = new THREE.Matrix4();
  ship.traverse((mesh) => {
    const { geometry, material } = mesh, at = geometry?.attributes.position, part = geometry?.attributes.part, u = material?.userData?.u;
    if (!mesh.isMesh || !at || !u?.uAt) return;
    m.multiplyMatrices(back, mesh.matrixWorld);
    const n = geometry.index ? geometry.index.count : at.count;
    for (let i = 0; i < n; i++) {
      const k0 = geometry.index ? geometry.index.getX(i) : i;
      p.fromBufferAttribute(at, k0);
      let k = part ? Math.round(part.getX(k0)) : -1;
      for (let d = 0; d < 4 && k >= 0; d++) {
        const a = u.uAt.value[k], s = u.uSlide.value[k];
        p.sub(a).multiply(u.uSize.value[k]);
        const flare = 1 + s.w * Math.max(0, p.z); p.x *= flare; p.y *= flare;
        turned(p.add(s), u.uTurn.value[k]).add(a);
        k = Math.round(a.w);
      }
      p.applyMatrix4(m);
      out.push(p.x, p.y, p.z);
    }
  });
  return out;
}

export const CELL = 0.4;
/** The triangles `tris` as points no further apart than `step`, told `each(x, y, z)`. */
export function scatter(tris, step, each) {
  for (let t = 0; t < tris.length; t += 9) {
    const ux = tris[t + 3] - tris[t], uy = tris[t + 4] - tris[t + 1], uz = tris[t + 5] - tris[t + 2], vx = tris[t + 6] - tris[t], vy = tris[t + 7] - tris[t + 1], vz = tris[t + 8] - tris[t + 2];
    const a = Math.ceil(Math.hypot(ux, uy, uz) / step) + 1, b = Math.ceil(Math.hypot(vx, vy, vz) / step) + 1;
    for (let i = 0; i <= a; i++) for (let j = 0; j <= b && i / a + j / b <= 1 + 1e-9; j++) { const u = i / a, v = j / b; each(tris[t] + ux * u + vx * v, tris[t + 1] + uy * u + vy * v, tris[t + 2] + uz * u + vz * v); }
  }
}
const kept = new Map();
/** Vehicle `id` of `make` at the size it has at Cairn, folded to drive, its nose along +z and its foot at 0: `{ foot, x0, z0, nx, nz, low, high (by column of CELL; Infinity and -Infinity where there is none of it), half, front, back, tall }`. */
export function vehicleShape(make, id) {
  const key = `${make} ${id}`;
  if (kept.has(key)) return kept.get(key);
  const plan = planVehicle(createRng(3), make, id, SMALLER), ship = buildShipMesh(plan, { ...VEHICLE_PAINTS[make] }, { ground: true });
  ship.userData.setAct(0);
  ship.userData.setPivot(0, 0, 0, 0);
  ship.userData.setEngines?.(0);
  const tris = drawnOf(ship).map((v, i) => (i % 3 === 1 ? v + plan.foot : -v)), most = [0, 0, 0], least = [0, 0, 0];
  for (let i = 0; i < tris.length; i++) { most[i % 3] = Math.max(most[i % 3], tris[i]); least[i % 3] = Math.min(least[i % 3], tris[i]); }
  const x0 = least[0] - CELL, z0 = least[2] - CELL, nx = Math.ceil((most[0] - x0) / CELL) + 2, nz = Math.ceil((most[2] - z0) / CELL) + 2, low = new Float32Array(nx * nz).fill(Infinity), high = new Float32Array(nx * nz).fill(-Infinity);
  scatter(tris, CELL * 0.7, (x, y, z) => { const k = Math.floor((z - z0) / CELL) * nx + Math.floor((x - x0) / CELL); low[k] = Math.min(low[k], y); high[k] = Math.max(high[k], y); });
  const shape = { key, foot: plan.foot, x0, z0, nx, nz, low, high, half: Math.max(most[0], -least[0]), front: most[2], back: -least[2], tall: most[1], bottom: least[1] };
  kept.set(key, shape);
  return shape;
}

const HASH = 2, at = (x, z) => `${Math.floor(x / HASH)} ${Math.floor(z / HASH)}`;
/** The base in `state` (render/base/build.js) as points of what is drawn, but for what `skip` names, within `near(x, z)`: `{ add(tris, name, move), strike(shape, pose) }`. */
export function drawnBase(pieces, near) {
  const cells = new Map();
  const add = (tris, name, [mx, my, mz] = [0, 0, 0]) => {
    const kept = [];
    for (let t = 0; t < tris.length; t += 9) { const x = (tris[t] + tris[t + 3] + tris[t + 6]) / 3 + mx, z = (tris[t + 2] + tris[t + 5] + tris[t + 8]) / 3 + mz, r = Math.max(...[0, 3, 6].map((i) => Math.hypot(tris[t + i] + mx - x, tris[t + 2 + i] + mz - z))); if (near(x, z, r)) for (let i = 0; i < 9; i++) kept.push(tris[t + i]); }
    scatter(kept, 0.75, (x, y, z) => { const k = at(x + mx, z + mz); (cells.get(k) ?? cells.set(k, []).get(k)).push([x + mx, y + my, z + mz, name]); });
  };
  for (const [name, { tris, move }] of Object.entries(pieces)) add(tris, name, move);
  const q = new THREE.Quaternion(), e = new THREE.Euler(0, 0, 0, 'YXZ'), p = new THREE.Vector3();
  /** What of it is in `shape` (vehicleShape's) at `pose`, the deepest: `{ deep, name, at (in the vehicle's own frame) }`, deep 0 for nothing; and `rest`, how far under its lowest the highest floor beneath it is (null: no floor of a piece there). */
  function strike(shape, pose, slack = 0.3) {
    const r = Math.hypot(Math.max(shape.front, shape.back), shape.half) + 1, worst = { deep: 0, name: null, at: null, rest: null };
    q.setFromEuler(e.set(-pose.pitch, pose.yaw, pose.roll)).invert();
    for (let i = Math.floor((pose.x - r) / HASH); i <= Math.floor((pose.x + r) / HASH); i++) for (let j = Math.floor((pose.z - r) / HASH); j <= Math.floor((pose.z + r) / HASH); j++) {
      for (const [x, y, z, name] of cells.get(`${i} ${j}`) ?? []) {
        if (y > pose.y + shape.tall + r || y < pose.y - r) continue;
        p.set(x - pose.x, y - pose.y, z - pose.z).applyQuaternion(q);
        const u = Math.floor((p.x - shape.x0) / CELL), v = Math.floor((p.z - shape.z0) / CELL);
        if (u < 0 || v < 0 || u >= shape.nx || v >= shape.nz) continue;
        const low = shape.low[v * shape.nx + u], high = shape.high[v * shape.nx + u];
        if (low < 0.7 && p.y < slack && !(worst.rest !== null && worst.rest > p.y)) worst.rest = p.y;
        const deep = Math.min(p.y - low - slack, high - p.y);
        if (deep > worst.deep) Object.assign(worst, { deep, name, at: [p.x, p.y, p.z] });
      }
    }
    return worst;
  }
  /** How far under `shape` at `pose` the ground or a floor comes nearest it: 0 where it stands on one, less than nothing where it hangs. */
  function under(shape, pose, slack) {
    let least = strike(shape, pose, slack).rest ?? -Infinity;
    q.setFromEuler(e.set(-pose.pitch, pose.yaw, pose.roll));
    for (const along of [-shape.back, -shape.back / 2, 0, shape.front / 2, shape.front]) for (const beside of [-0.9, 0, 0.9]) { p.set(beside * shape.half, 0, along * 0.9).applyQuaternion(q); least = Math.max(least, topAt(pose.x + p.x, pose.z + p.z) - pose.y - p.y); }
    return least;
  }
  return { add, strike, under };
}

const gx = Math.cos(gateYaw(GARAGE_GATE.side)) * LEAF.open, gz = -Math.sin(gateYaw(GARAGE_GATE.side)) * LEAF.open;
const MOVED = { garagelift: [0, liftAt(1).down - HALL.floor - liftAt(1).up, 0], gateleft: [-gx, 0, -gz], gateright: [gx, 0, gz] };
/** The near trees of the plateau as they stand with a Garage there: a list of corners. */
function trees() {
  const plants = createPlants(createTerrain(BASE_PLAN)), [full] = plants.group.children, m = new THREE.Matrix4(), p = new THREE.Vector3(), out = [];
  plants.round({}, true);
  const { index, attributes: { position } } = full.geometry;
  for (let i = 0; i < full.count; i++) { full.getMatrixAt(i, m); for (let k = 0; k < (index ?? position).count; k++) { p.fromBufferAttribute(position, index ? index.getX(k) : k).applyMatrix4(m); out.push(p.x, p.y, p.z); } }
  return out;
}
/** All that is drawn of a base with everything and a Garage at `level` near where they drive, its trees and boulders too, its lift down and its gate open. */
export function drawn(level, near) {
  const state = BASE_STATES[`garage${level}`];
  const parts = piecesOf(state), pieces = {};
  for (const [name, part] of Object.entries(parts)) if (part && !/^(post|port|cranes|cliff)/.test(name)) { const { s, glow } = drawPiece(name, part, bare); pieces[name] = { tris: [...s.pos, ...glow.pos], move: MOVED[name] }; }
  pieces.trees = { tris: trees() };
  return drawnBase(pieces, near);
}
const SLACK = 0.4, HANGS = 0.7; // units a skirt or a tread rides over: a lamp in the paving, the lift's ring; and how far off all ground one may be, tipping over an edge
/** Drives `way` as `shape` through `base`, looking every `step` s, and says what it strikes first, or null. */
export function struck(base, way, shape, lifted, step, near) {
  const o = {};
  for (let t = 0; t <= way.lasts; t += step) {
    way.at(t, o);
    if (!near(o.x, o.z, 0) || (lifted && o.lift > 0.02 && o.y > 201.4)) continue; // (on the lift as it goes up or down, it stands as it was parked)
    const hit = base.strike(shape, o, SLACK);
    if (hit.deep > 0.12) return `${hit.name} ${hit.deep.toFixed(2)} deep at ${t.toFixed(1)} s, (${o.x.toFixed(1)}, ${o.z.toFixed(1)})`;
    const under = base.under(shape, o, SLACK);
    if (under < -HANGS) return `it hangs ${(-under).toFixed(2)} over the floor at ${t.toFixed(1)} s, (${o.x.toFixed(1)}, ${o.z.toFixed(1)})`;
  }
  return null;
}
/** Whether (x, z) is by the Garage, or within `r` of it: inside the wall and before the gate. */
export const yard = (x, z, r) => Math.hypot(x + 262, z + 30) < 100 + r;
