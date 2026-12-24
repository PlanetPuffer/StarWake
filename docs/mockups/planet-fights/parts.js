// What every machine of the planet fights is made of: the ships' kit (../ship-looks), an enemy's weathered field paint,
// and the few details that tell how big a thing is: rows of small windows, ladders, rails, vents.
import * as THREE from 'three';
import { createKit } from '../ship-looks/kit.js';
import { createMoves, restState } from '../ship-looks/motion.js';
import { paintsOf, shipMaterial } from '../ship-looks/paint.js';

/** What holds the ground, by builder: muted war paint over grey steel ("it can't be too colorful"), a worn trim, warm lamps. */
export const FIELD = {
  hegemony: { body: 0x6f6b66, accent: 0x8a4a44, patch: 0x9a907e, dark: 0x34363a, engine: 0xffb464, lamp: 0xffd9a0, fire: 0xff7a30 }, // iron grey, brick, sand
  compact: { body: 0xaeb0ac, accent: 0x4a6690, patch: 0xd0ccbe, dark: 0x3d4450, engine: 0x9fd8ff, lamp: 0xffe6c0, fire: 0xffa050 }, // pale stone, slate blue, off-white
  rogue: { body: 0x55564f, accent: 0xb9943c, patch: 0x8d8878, dark: 0x2a2b2c, engine: 0xff9a50, lamp: 0xffd090, fire: 0xff6a28 }, // soot olive, hazard yellow worn down
};
export function fieldPaint(side = 'hegemony') {
  const f = FIELD[side], p = paintsOf({ body: f.body, accent: f.accent, patch: f.patch, dark: f.dark, engine: f.engine, glow: f.lamp });
  p.lamp = new THREE.Color(f.lamp);
  p.fire = new THREE.Color(f.fire);
  p.vein = new THREE.Color(f.fire).multiplyScalar(2.2);
  return p;
}
export function machinePaint(side, { fill = 0.24, fire = 1, lamp = 1.4, rim = 0x8a8f98, moves = createMoves([]) } = {}) {
  moves.set(restState());
  const m = shipMaterial(fieldPaint(side), { moves, rim });
  m.userData.u.uFill.value = fill;
  m.userData.u.uFire.value = fire;
  m.userData.u.uLamp.value = lamp;
  m.userData.u.uRim.value.multiplyScalar(0.5);
  return m;
}
export const count = { tris: 0 };
/** `draw(kit)` as a mesh in `material`; `fine` false its far version. */
export function made(draw, material, { fine = true } = {}) {
  const k = createKit({ fine }), { hull } = k;
  k.hull = (keys, o) => hull(keys.map((q) => [...q, 0, 0].slice(0, 6)), o); // a key may leave out its middle's x and y
  draw(k);
  const g = k.finish(), mesh = new THREE.Mesh(g, material);
  if (g.attributes.position.array.some(Number.isNaN)) throw new Error(`a shape with no numbers: ${draw}`.slice(0, 900));
  mesh.userData.tris = g.attributes.position.count / 3;
  count.tris += mesh.userData.tris;
  mesh.frustumCulled = false;
  return mesh;
}
/** A row of `n` lit slits from `a` to `b`, each `w` long and `h` high, `out` deep, along that line. */
export function slits(k, a, b, n, { w = 0.1, h = 0.05, paint = 'lamp', both = false, skip = () => false } = {}) {
  const d = [0, 1, 2].map((i) => b[i] - a[i]), l = Math.hypot(...d), yaw = Math.atan2(d[0], d[2]);
  for (let i = 0; i < n; i++) {
    if (skip(i)) continue;
    const t = n === 1 ? 0.5 : i / (n - 1), p = a.map((v, j) => v + d[j] * t);
    k.box([0.05, h, w], p, { paint, cut: 0, both, rot: [0, yaw, 0] });
  }
  return l;
}
/** A guard rail along `pts`, posts and two bars. */
export function rail(k, pts, { h = 0.13, r = 0.008, both = false } = {}) {
  for (let i = 0; i < pts.length - 1; i++) {
    const [a, b] = [pts[i], pts[i + 1]], l = Math.hypot(...a.map((v, j) => b[j] - v)), n = Math.max(1, Math.round(l / 0.35));
    for (const y of [h, h * 0.55]) k.rod([a[0], a[1] + y, a[2]], [b[0], b[1] + y, b[2]], r, { seg: 4, paint: 'metal', both });
    for (let j = 0; j <= n; j++) { const p = a.map((v, q) => v + ((b[q] - v) * j) / n); k.rod(p, [p[0], p[1] + h, p[2]], r, { seg: 4, paint: 'metal', both }); }
  }
}
export const X_ROD = (k, x0, x1, y, z, r, o = {}) => k.rod([x0, y, z], [x1, y, z], r, { seg: 18, ...o });
