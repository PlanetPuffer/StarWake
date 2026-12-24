// The Hive-ark's paint, and the places its working parts stand in. A part itself is small (a
// sac 13 across its middle, a gland 8): these are what makes each a place on a ship, told from the others at 350 off.
import * as THREE from 'three';
import { beam, blend, box, cable, collar, drum, grid, hash, mix, painted, shade } from './kit.js';

export const PAINT = {
  hull: 0x8b887f, hullDark: 0x56544f, band: 0x7c4038, frame: 0x6d6860, inside: 0x15131a, gun: 0x4d4b4e,
  root: 0x27242c, plate: 0x48424f, lip: 0x857d8a, bone: 0xb9ad9f, boneDark: 0x5d5358, light: 0x58c8a0, warm: 0xffc890,
};
const V = (p) => new THREE.Vector3(...p);

/** An old plate's colour: weathered, now and then dark, its faded band at `band(u)`. */
export const oldPaint = (band = () => false) => (z, u, seed) => {
  const k = (0.7 + 0.24 * hash(seed, 8)) * (0.86 + 0.2 * Math.sin(z * 0.031 + u * 9)); // each its own, and weathered in long stretches
  if (band(u, z)) return shade(PAINT.band, 0.75 + 0.35 * hash(seed, 9));
  if (hash(seed, 12) < 0.1) return shade(PAINT.hullDark, 0.8 + 0.3 * hash(seed, 13));
  return shade(PAINT.hull, k);
};
export const GROWN = { root: PAINT.root, lip: PAINT.lip };

/** A light of the hull's own, at `share` of its colour (the lights' material burns it up again). */
export const lit = (share, color = PAINT.light) => new THREE.Color(color).multiplyScalar(share);

/** The ship as it is put together: `old` (the warships'), `grown`, `lights`; each piece added is of the hull `piece` names. */
export function kit() {
  const by = { old: [], grown: [], lights: [] };
  const k = { by, piece: null, add: (key, ...pieces) => { for (const g of pieces.flat(3)) { g.userData.piece = k.piece; by[key].push(g); } } };
  return k;
}

/**
 * A sac's bay on a flank whose face stands at `x` on `side`: a deep square mouth in an armoured frame, a hood over it, two
 * plates lapping its sides. The sac hangs in it, its middle at the frame's face.
 */
export function sacBay({ add }, [x, y, z], side, { size = 21, deep = 10 } = {}) {
  const s = size, out = (d) => x + side * d;
  const F = PAINT.gun, H = PAINT.hullDark;
  add('old', box([2, 2 * s, 2 * s], [out(-1.5), y, z], PAINT.inside)); // its dark
  for (const e of [-1, 1]) {
    add('old', box([deep + 6, 6, 2 * s + 14], [out(deep / 2 - 3), y + e * (s + 3), z], e > 0 ? H : F));
    add('old', box([deep + 3, 2 * s + 2, 6], [out(deep / 2 - 3), y, z + e * (s + 3)], F));
  }
  // The hull grown over its edges: a lid over it, a sill under it, a ragged lap down either side.
  add('grown', box([deep + 12, 5, 2 * s + 26], [out(deep / 2 + 1), y + s + 7, z], PAINT.plate, [0, 0, -side * 0.45]), box([deep + 4, 5, 2 * s + 6], [out(deep / 2 - 2), y - s - 6, z - 3], PAINT.lip, [0, 0, side * 0.4]));
  for (const e of [-1, 1]) for (const [dy, tall, lap] of [[0.55, 0.9, 5], [-0.45, 1, 9]]) add('grown', box([4, s * tall, 14], [out(deep - 1), y + s * dy, z + e * (s + 9 - lap / 2)], e * dy > 0 ? PAINT.plate : PAINT.lip, [0, -side * e * 0.3, 0]));
}

/** A spitter's mount: a drum on a step, a cheek of armour either side. */
export function mount({ add }, pos, up) {
  const r = 7;
  const n = V(up).normalize(), at = (d) => V(pos).addScaledVector(n, d).toArray();
  add('old', drum(at(-9), up, r * 2.1, r * 1.75, 8, PAINT.hullDark, 10), drum(at(-2), up, r * 1.62, r * 1.55, 2.5, PAINT.gun, 14));
  // Two cheeks of armour that stand up either side: a gun's house, whichever way the gun looks.
  const fore = new THREE.Vector3(0, 0, 1).addScaledVector(n, -n.z).normalize(), side = new THREE.Vector3().crossVectors(n, fore);
  for (const s of [-1, 1]) {
    const p = (d, h, f) => V(pos).addScaledVector(side, s * d).addScaledVector(n, h).addScaledVector(fore, f).toArray();
    add('old', beam([p(r * 1.75, -6, 0), p(r * 1.8, r * 0.5, 0), p(r * 1.5, r * 1.35, 0)], (t) => r * (3.8 - 1.5 * t), 4, PAINT.hullDark, PAINT.hull, { side: fore.toArray(), n: 4 }));
  }
}

/** A veil gland's seat: a collar and four tall vanes standing round it, their inner edges lit. */
export function veilSeat({ add }, pos, up) {
  const r = 8;
  const n = V(up).normalize(), a = new THREE.Vector3(0, 0, 1), b = new THREE.Vector3().crossVectors(n, a).normalize();
  add('old', collar(V(pos).addScaledVector(n, -3).toArray(), up, r * 1.15, r * 1.9, 6, PAINT.gun, 8, Math.PI / 8));
  for (let k = 0; k < 4; k++) {
    const t = Math.PI / 4 + (k * Math.PI) / 2, w = a.clone().multiplyScalar(Math.cos(t)).addScaledVector(b, Math.sin(t)), side = a.clone().multiplyScalar(-Math.sin(t)).addScaledVector(b, Math.cos(t));
    const p = (d, h) => V(pos).addScaledVector(w, d).addScaledVector(n, h).toArray();
    add('grown', beam([p(r * 1.9, -4), p(r * 2.5, r), p(r * 2.3, r * 2.7), p(r * 1.4, r * 4.3)], (q) => 9 * (1 - 0.72 * q), 5, PAINT.boneDark, PAINT.bone, { side: side.toArray(), n: 6 }));
    add('lights', cable([p(r * 2.05, r * 0.6), p(r * 1.95, r * 1.9), p(r * 1.4, r * 3.6)], 1.3, 0.8, lit(0.55), 5, 3));
  }
}

/** A nerve knot's seat: a drum-walled pit, cables running out of it all round. */
export function knotSeat({ add }, pos, up) {
  const r = 12;
  const n = V(up).normalize();
  add('old', collar(V(pos).addScaledVector(n, -4).toArray(), up, r * 1.2, r * 1.75, 9, PAINT.hull, 6));
  add('lights', painted(new THREE.TorusGeometry(r * 1.32, 0.7, 4, 6).applyQuaternion(new THREE.Quaternion().setFromUnitVectors(new THREE.Vector3(0, 0, 1), n)).translate(...V(pos).addScaledVector(n, 5.4).toArray()), lit(0.5)));
  // Its nerves: cables that leave it all round and go in under the plates.
  const a = new THREE.Vector3(0, 0, 1).addScaledVector(n, -n.z).normalize(), b = new THREE.Vector3().crossVectors(n, a);
  for (let k = 0; k < 7; k++) {
    const t = (k / 7) * Math.PI * 2 + 0.4 * hash(k, pos[2]), w = a.clone().multiplyScalar(Math.cos(t)).addScaledVector(b, Math.sin(t)), at = (d, h) => V(pos).addScaledVector(w, d).addScaledVector(n, h).toArray(), long = 1 + 0.9 * hash(k, 17) * Math.abs(Math.cos(t));
    add('grown', cable([at(r * 1.5, 4), at(r * 2.1, 5), at(r * 2.5 * long, -3), at(r * 3.1 * long, -r * (0.9 + 0.7 * Math.abs(Math.sin(t))))], 3.4, 2, PAINT.boneDark, 5, 5));
  }
}

/** An engine whose mouth is at `[x, y, z]`, `r` across its half: a ribbed housing, a throat burning deep in it. */
export function nozzle({ add }, [x, y, z], r, long = 46) {
  const drumAt = (dz, r0, r1, l, c, open = false) => add('old', drum([x, y, z + dz], [0, 0, 1], r0, r1, l, c, 20, open));
  drumAt(-long, r * 1.25, r * 1.34, long * 0.45, PAINT.hullDark);
  drumAt(-long * 0.55, r * 1.34, r * 1.12, long * 0.55, PAINT.frame);
  for (const d of [-long * 0.85, -long * 0.6, -long * 0.3]) add('old', collar([x, y, z + d], [0, 0, 1], r * 1.2, r * 1.44, 4, PAINT.bone, 20));
  add('old', collar([x, y, z - 5], [0, 0, 1], r * 0.98, r * 1.2, 6, PAINT.bone, 20, 0, 0x1a1a20));
  for (let k = 0; k < 6; k++) { // grown fingers that hold it
    const a = (k / 6) * Math.PI * 2 + 0.3, p = (d, dz) => [x + Math.cos(a) * d, y + Math.sin(a) * d, z + dz];
    add('grown', beam([p(r * 1.3, -long - 12), p(r * 1.62, -long * 0.6), p(r * 1.5, -long * 0.15), p(r * 1.12, 6)], (t) => 9 - 5 * t, 6, PAINT.root, PAINT.lip, { side: [-Math.sin(a), Math.cos(a), 0], n: 7 }));
  }
}

/** The maw: the ring it collides as (inner 40, outer 82, 40 long): the old hangar's mouth, three jaw plates in it, a three-bladed iris before the light in its throat, and six prow plates grown past it, each `claw(angle, i)` long. */
export function maw({ add }, z, claw) {
  const y = -30, claws = 6, turn = Math.PI / 6, lobes = 3, at = (a, r, dz) => [Math.cos(a) * r, y + Math.sin(a) * r, z + dz];
  const ring = (r0, z0, r1, z1, c, sides = 36, outside = false) => {
    const g = new THREE.CylinderGeometry(r1, r0, Math.hypot(z1 - z0, 0.01), sides, 1, true).rotateX(Math.PI / 2).translate(0, y, z + (z0 + z1) / 2);
    if (!outside) {
      const i = g.index.array;
      for (let k = 0; k < i.length; k += 3) [i[k + 1], i[k + 2]] = [i[k + 2], i[k + 1]];
      for (let k = 0; k < g.attributes.normal.array.length; k++) g.attributes.normal.array[k] *= -1;
    }
    add(outside ? 'old' : 'grown', painted(g, c));
  };
  // Its throat: four steps down to the heart, each a dark ring with a thin lit joint.
  const steps = [[62, -8, 50, 6, PAINT.root], [48, 6, 46, 18, shade(PAINT.plate, 0.6)], [43, 18, 41, 30, PAINT.root], [38, 30, 35, 44, shade(PAINT.plate, 0.45)]];
  for (const s of steps) ring(...s);
  for (const [r, dz, k] of [[46.6, 18, 0.26], [40.6, 30, 0.4]]) add('lights', painted(new THREE.TorusGeometry(r, 0.7, 4, 36).translate(0, y, z + dz), lit(k)));
  add('lights', painted(new THREE.RingGeometry(20, 33, 32).rotateY(Math.PI).translate(0, y, z + 34), lit(0.12)), painted(new THREE.CircleGeometry(20, 24).rotateY(Math.PI).translate(0, y, z + 40), lit(0.2)), painted(new THREE.CircleGeometry(6, 16).rotateY(Math.PI).translate(0, y, z + 38), lit(0.6)));
  // The iris before its light: three blades that leave a wedge. The mock keeps it shut; in the game it opens (see the spec).
  for (let k = 0; k < 3; k++) {
    const a = turn + (k / 3) * Math.PI * 2, T = [Math.cos(a) * 9, Math.sin(a) * 9], w = [Math.sin(a), -Math.cos(a)];
    const rows = Array.from({ length: 9 }, (_, i) => {
      const t = i / 8, long = mix(-45, 45, t), dz = 20 + 8 * t + (i ? 0 : 1), p = [T[0] + w[0] * long, y + T[1] + w[1] * long, z + dz], q = at(a + mix(1.42, -1.42, t), 47, 31);
      return [p, [mix(p[0], q[0], 0.1), mix(p[1], q[1], 0.1), p[2] - 0.6], q];
    });
    add('grown', grid(rows, (i, j) => (j === 0 ? shade(PAINT.lip, 0.9) : shade(PAINT.plate, 0.8 - 0.3 * j)), true, 0.3), grid(rows, () => shade(PAINT.root, 0.5), false, 0.3));
  }
  ring(83, -18, 78, 46, shade(PAINT.hull, 0.7), 24, true); // its housing
  // The old hangar's ring it grew in, and the jaw plates hinged on it.
  for (const [r, dz, c] of [[81, -14, PAINT.hullDark], [82, 4, PAINT.frame], [80, 20, PAINT.hullDark]]) add('old', collar([0, y, z + dz], [0, 0, -1], r - 13, r - 2, 7, c, 24));
  for (let k = 0; k < 12; k++) { const a = turn + (k / 12) * Math.PI * 2; add('old', box([7, 5, 34], at(a, 79, 2), k % 3 ? PAINT.frame : PAINT.hull, [0, 0, a - Math.PI / 2])); }
  for (let k = 0; k < lobes; k++) {
    const a = turn + (k / lobes) * Math.PI * 2, span = (Math.PI / lobes) * 1.25;
    // A blade: along its inner edge from a broad heel on the ring round to a point, swept the one way.
    const inner = (t) => at(a + span * mix(-0.9, 1.9, t), mix(66, 40, Math.sin(t * Math.PI * 0.62)), mix(-6, -30, t));
    const outer = (t) => at(a + span * mix(-1, 1.75, t), mix(76, 44, t ** 1.7), mix(2, -27, t));
    const rows = Array.from({ length: 9 }, (_, i) => { const t = i / 8, p = inner(t), q = outer(t), m = [0, 1, 2].map((d) => mix(p[d], q[d], 0.45) - (d === 2 ? 6 * (1 - t) : 0)); return [[p[0], p[1], p[2] + 9 * (1 - t) + 1], p, m, q, [q[0], q[1], q[2] + 12 * (1 - t) + 1], [p[0], p[1], p[2] + 9 * (1 - t) + 1]]; });
    add('grown', grid(rows, (i, j) => (j === 1 ? shade(PAINT.lip, 1.05) : j === 2 ? blend(PAINT.plate, PAINT.lip, 0.15 + 0.05 * i) : j === 3 ? new THREE.Color(PAINT.plate) : shade(PAINT.root, 0.7)), false, 0.35));
    if (k % 2) continue;
    add('lights', cable([0.15, 0.4, 0.65].map((t) => { const p = inner(t); return [p[0], p[1], p[2] + 11]; }), 1.2, 0.6, lit(0.3), 4, 3));
  }
  // The prow plates that grew past the ring, no two as long: what bites, seen from the side.
  for (let k = 0; k < claws; k++) {
    const a = Math.PI / 2 + ((k + 0.5) / claws) * Math.PI * 2, long = claw(a, k) * (0.62 + 0.5 * hash(k, 71));
    const side = [-Math.sin(a), Math.cos(a), 0];
    add('grown', beam([at(a, 84, 58), at(a, 95, 16), at(a, 95, -24), at(a, 84, -24 - 46 * long)], (t) => 62 * (1 - 0.86 * t ** 1.8), (t) => 13 - 8 * t, PAINT.root, PAINT.lip, { side, n: 9, ridge: 0.7 }));
    add('lights', cable([at(a + 0.42, 86, 34), at(a + 0.42, 88, 4), at(a + 0.42, 86, -14)], 1.6, 0.8, lit(0.34), 4, 4));
  }
}

/** The old bridge tower on a base at [x, y, z]: three tiers stepping in, a band of dark glass, a few windows still lit, its mast. */
export function bridge({ add }, [x, y, z], { k = 1, lean = 0 } = {}) {
  const at = (dx, dy, dz) => { const c = Math.cos(lean), s = Math.sin(lean); return [x + (dx * c - dy * s) * k, y + (dx * s + dy * c) * k, z + dz * k]; };
  const b = (size, p, c) => add('old', box(size.map((v) => v * k), at(...p), c, [0, 0, lean]));
  b([36, 20, 62], [0, 10, 0], shade(PAINT.hull, 0.8)); b([40, 2, 66], [0, 20, 0], PAINT.frame);
  b([28, 18, 46], [0, 30, 2], shade(PAINT.hull, 0.95)); b([32, 2, 50], [0, 39, 2], PAINT.frame);
  b([34, 6, 40], [0, 44, 0], PAINT.inside); b([36, 6, 42], [0, 50, 0], PAINT.hull); b([20, 6, 22], [0, 56, 4], PAINT.hullDark);
  for (let i = -3; i <= 3; i++) { b([34.6, 6, 1], [0, 44, i * 5.6], PAINT.frame); }
  for (const s of [-1, 1]) {
    b([5, 14, 20], [s * 18, 27, 8], PAINT.hullDark);
    for (const [i, on] of [[-2, 1], [0, 1], [1, 0], [2, 1]]) if (on) add('lights', box([0.5 * k, 2.2 * k, 3.4 * k], at(s * 17.2, 44, i * 5.6 + 2.8), lit(0.3, PAINT.warm), [0, 0, lean]));
  }
  for (const i of [-1.5, 0.5]) add('lights', box([5 * k, 2.2 * k, 0.5 * k], at(i * 7, 44, -20.2), lit(0.3, PAINT.warm), [0, 0, lean]));
  add('old', cable([at(0, 58, 6), at(0, 74, 7), at(1, 88, 8)], 2.6 * k, 1.2 * k, PAINT.frame, 5, 2), box([18 * k, 1 * k, 1 * k], at(0, 74, 7), PAINT.frame, [0, 0, lean + 0.1]), box([10 * k, 1 * k, 1 * k], at(0, 81, 7), PAINT.frame, [0, 0, lean + 0.1]));
}

/** A dead gun turret of the old ship's on its deck. */
export function deadGun({ add }, [x, y, z], turn, up = 1) {
  const m = new THREE.Matrix4().makeRotationY(turn);
  const put = (size, p) => { const q = V(p).applyMatrix4(m); return box(size, [x + q.x, y + q.y * up, z + q.z], PAINT.gun, [0, turn, 0]); };
  add('old', drum([x, y - 2 * up, z], [0, up, 0], 17, 16, 4, PAINT.frame, 14), put([22, 8, 24], [0, 6, 2]), put([18, 4, 16], [0, 11, 3]));
  for (const s of [-5.5, 5.5]) add('old', put([2.6, 2.6, 34], [s, 6, -26]), put([3.6, 3.6, 5], [s, 6, -42]));
}
