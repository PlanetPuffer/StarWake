// What the three new Leviathans are drawn with, over the ship kit: armour laid on any curved face, a beam that tapers, a
// knuckle, a piece drawn from its own hinge; and `rig`, where a point of a posed one is, for a film or a picture.
import * as THREE from 'three';
import { faces, mean, sub, cross, unit } from '../../../src/gen/shipkit/groundparts.js';
import { beam, curve } from '../../../src/gen/shipkit/growparts.js';

export { beam, curve };
export const lerp = (a, b, t) => a + (b - a) * t, clamp = (v, a = 0, b = 1) => Math.min(b, Math.max(a, v));
/** `v`'s share of the way from a to b, eased at both ends. */
export const ease = (v, a = 0, b = 1) => { const t = clamp((v - a) / (b - a)); return t * t * (3 - 2 * t); };
const dot = (a, b) => a.reduce((s, v, i) => s + v * b[i], 0);

/**
 * A plate of armour on a face: `at(u, v, off)` a point of it `off` proud, `corners` [[u, v] x 4] round the plate, `rise` how
 * proud, `sink` how deep its rim goes, `cut` how far its top is drawn in from its rim.
 */
export function lay(k, at, corners, { rise = 0.12, sink = 0.15, nu = 3, nv = 3, paint = 'body', edge = 'patch', cut = 0.06 } = {}) {
  const [A, B, C, D] = corners, uv = (s, t) => [0, 1].map((i) => lerp(lerp(A[i], B[i], s), lerp(D[i], C[i], s), t)), pull = (s) => lerp(cut, 1 - cut, s);
  const grid = (off, f) => Array.from({ length: nv + 1 }, (_, j) => Array.from({ length: nu + 1 }, (_, i) => at(...uv(f(i / nu), f(j / nv)), off)));
  const top = grid(rise, pull), foot = grid(-sink, (s) => s), high = [], rim = [], rise1 = grid(rise + 1, pull);
  const put = (list, q, out) => { const n = cross(sub(q[2], q[0]), sub(q[3], q[1])); list.push(dot(n, out) >= 0 ? q : [q[3], q[2], q[1], q[0]]); };
  for (let j = 0; j < nv; j++) for (let i = 0; i < nu; i++) { const q = [top[j][i], top[j][i + 1], top[j + 1][i + 1], top[j + 1][i]]; put(high, q, sub(mean([rise1[j][i], rise1[j + 1][i + 1]]), mean([top[j][i], top[j + 1][i + 1]]))); }
  const side = (a, b, c, d, within) => put(rim, [a, b, d, c], sub(mean([a, b]), mean(within))); // out from the plate's next row in
  for (let i = 0; i < nu; i++) for (const j of [0, nv]) side(top[j][i], top[j][i + 1], foot[j][i], foot[j][i + 1], [top[j ? nv - 1 : 1][i], top[j ? nv - 1 : 1][i + 1]]);
  for (let j = 0; j < nv; j++) for (const i of [0, nu]) side(top[j][i], top[j + 1][i], foot[j][i], foot[j + 1][i], [top[j][i ? nu - 1 : 1], top[j + 1][i ? nu - 1 : 1]]);
  faces(k, high, paint);
  faces(k, rim, edge);
}
/** A grille let into a plate at (u, v) of face `at`: `long` of u, `rise` over the face, `wide` of v. */
export function grille(k, at, u, v, long, rise, wide = 0.45) {
  const n = 4, s = Math.sign(v) || 1, u0 = u - long / 2, g = (a, b, o) => lay(k, at, [[a, v - (wide / 2) * s], [b, v - (wide / 2) * s], [b, v + (wide / 2) * s], [a, v + (wide / 2) * s]], { nu: 1, nv: 1, cut: 0.03, ...o });
  g(u0, u0 + long, { rise, paint: 'soot', edge: 'dark' });
  for (let i = 0; i < n; i++) g(u0 + (long * (i + 0.25)) / n, u0 + (long * (i + 0.75)) / n, { rise: rise + 0.06, sink: 0.02 - rise, paint: 'metal', edge: 'metal' });
}
/** What burns in all three: amber, as the old one's lights were. */
export const EMBER = Object.freeze({ body: 0x999999, accent: 0x666666, patch: 0x777777, dark: 0x2c292b, glow: 0xff9a3c, engine: 0xff9a3c });
/** `draw(k)`, given in the whole beast's places, put down from the hinge `at`. */
export const from = (at, draw) => (k) => k.turned((p) => p.map((v, i) => v - at[i]), () => draw(k));
/** A knuckle: a drum from `a` to `b`, `r` thick, capped in armour. */
export function knuckle(k, a, b, r, { paint = 'metal', cap = 'body', both = false } = {}) {
  const d = unit(sub(b, a)), on = (p, s) => p.map((v, i) => v + d[i] * s);
  k.rod(a, b, r, { seg: 12, paint, both });
  for (const [p, s] of [[a, -1], [b, 1]]) k.rod(on(p, -0.02 * s), on(p, 0.16 * s), r * 1.12, { r1: r * 0.7, seg: 12, paint: cap, both });
}
/** A skin of flesh between points: `rows` of points, seen from both sides, `t` thick. */
export function web(k, rows, t = 0.06, paint = 'flesh') {
  const list = [];
  for (const s of [1, -1]) for (let i = 0; i < rows.length - 1; i++) for (let j = 0; j < rows[i].length - 1; j++) {
    const q = [rows[i][j], rows[i][j + 1], rows[i + 1][j + 1], rows[i + 1][j]].map(([x, y, z]) => [x, y + (s * t) / 2, z]), n = cross(sub(q[2], q[0]), sub(q[3], q[1]));
    list.push(n[1] * s >= 0 ? q : q.reverse());
  }
  faces(k, list, paint);
}

/** Where things are on `model` (pieces) stood `{ at, yaw, pitch, roll, state }`: `where(key, point, thing)`, a place of the world's. */
export function rig(model) {
  const root = new THREE.Group(), parts = {}, inner = new THREE.Group();
  root.add(inner); inner.scale.setScalar(model.unit ?? 1);
  for (const [key, piece] of Object.entries(model.pieces)) {
    const stood = new THREE.Group(); parts[key] = new THREE.Group(); stood.add(parts[key]);
    if (piece.at) stood.position.fromArray(piece.at);
    if (piece.stood) stood.rotation.set(...piece.stood, 'YXZ');
    if (piece.flip) stood.scale.x = -1;
  }
  for (const [key, piece] of Object.entries(model.pieces)) (piece.on ? parts[piece.on] : inner).add(parts[key].parent);
  const rest = Object.values(parts).map((o) => [o, o.position.clone(), o.quaternion.clone(), o.scale.clone()]);
  return (key, point, { at = [0, 0, 0], yaw = 0, pitch = 0, roll = 0, state = {} } = {}) => {
    for (const [o, p, q, s] of rest) { o.position.copy(p); o.quaternion.copy(q); o.scale.copy(s); }
    model.pose({ ...model.base, ...state }, parts);
    root.position.fromArray(at); root.rotation.set(pitch, yaw, roll, 'YXZ'); root.updateMatrixWorld(true);
    return new THREE.Vector3(...point).applyMatrix4(parts[key].matrixWorld).toArray();
  };
}
/** A wing through `keys` with a section of its own: `up` and `low` its two faces, [share of the way back, height]; and where a point of a face is, as `lay` asks (`side` 1 or -1). */
export function foil(k, keys, up, low, paint) {
  k.wing(keys, { both: false, section: [...up, ...low.toReversed(), up[0]], paint });
  const read = (list, c) => { let i = 0; while (i < list.length - 2 && c > list[i + 1][0]) i++; const [a, b] = [list[i], list[i + 1]]; return a.map((v, n) => v + ((b[n] - v) * (c - a[0])) / (b[0] - a[0])); };
  return (side) => (x, c, off) => { const [y, lead, trail, thick] = read(keys, x).slice(1); return [x, y + (read(side > 0 ? up : low, c)[1] * thick) / 2 + side * off, lead + (trail - lead) * c]; };
}
