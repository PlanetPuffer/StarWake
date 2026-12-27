// The arms of the second round's two (D and E): how one is drawn, thick at its root, in lapped plates over sinew, with rams that
// follow its elbow; and how one is stood: by where its wrist is to be (`solve`), never by angles, so that it can take hold of a
// thing that moves. An arm is drawn from its shoulder along +z, its armoured side +y; it bends toward -y.
import * as THREE from 'three';
import { beam, clamp, curve, ease, knuckle, lay, lerp } from './shapes.js';

// ---------- standing one ----------
const V = (a) => new THREE.Vector3(...a), basis = (z, y) => {
  const Z = z.clone().normalize(), Y = y.clone().addScaledVector(Z, -y.dot(Z));
  if (Y.lengthSq() < 1e-6) Y.set(0, 1, 0).addScaledVector(Z, -Z.y);
  if (Y.lengthSq() < 1e-6) Y.set(0, 0, 1);
  Y.normalize();
  return new THREE.Quaternion().setFromRotationMatrix(new THREE.Matrix4().makeBasis(new THREE.Vector3().crossVectors(Y, Z), Y, Z));
};
/**
 * How an arm hung at `from`, its lengths [upper, fore], stands to have its wrist at `at`, its elbow out toward `pole`, its hand
 * pointing `aim` (along the forearm if not said) with its back to `back`: `{ upper, bend, hand }`, all places the carrier's.
 */
export function solve(from, [a, b], { at, pole, aim = null, back = null }) {
  const way = V(at).sub(V(from)), d = clamp(way.length(), Math.abs(a - b) + 0.35 * Math.min(a, b), (a + b) * 0.995), out = V(pole);
  way.normalize(); out.addScaledVector(way, -out.dot(way)).normalize();
  const c = clamp((a * a + d * d - b * b) / (2 * a * d), -1, 1), upperWay = way.clone().multiplyScalar(c).addScaledVector(out, Math.sqrt(1 - c * c));
  const upper = basis(upperWay, out.clone().multiplyScalar(c).addScaledVector(way, -Math.sqrt(1 - c * c)));
  const bend = Math.PI - Math.acos(clamp((a * a + b * b - d * d) / (2 * a * b), -1, 1));
  const fore = upper.clone().multiply(new THREE.Quaternion().setFromAxisAngle(new THREE.Vector3(1, 0, 0), bend));
  const hand = aim ? fore.clone().invert().multiply(basis(V(aim), back ? V(back) : new THREE.Vector3(0, 1, 0).applyQuaternion(fore))) : new THREE.Quaternion();
  return { upper, bend, hand };
}
/** One stance on the way to another. */
export const between = (a, b, t) => Object.fromEntries(Object.keys(a).map((k) => [k, Array.isArray(a[k]) ? a[k].map((v, i) => lerp(v, (b[k] ?? a[k])[i], t)) : typeof a[k] === 'number' ? lerp(a[k], b[k] ?? a[k], t) : a[k]]));

/** One state on the way to another: numbers, lists of them and stances moved, all else as the first has it; what one lacks is `base`'s. */
export const mixState = (a, b, t, base = {}) => Object.fromEntries([...new Set([...Object.keys(a), ...Object.keys(b)])].map((k) => { const [x, y] = [a[k] ?? base[k] ?? 0, b[k] ?? base[k] ?? 0]; return [k, typeof x === 'number' ? lerp(x, y, t) : Array.isArray(x) ? x.map((v, i) => (typeof v === 'number' ? lerp(v, y[i], t) : v)) : between(x, y, t)]; }));
/** The state at `t` of `keys` ([t, state]), eased from each to the next. */
export const flow = (keys, t, base) => { let i = 0; while (i < keys.length - 2 && t > keys[i + 1][0]) i++; return mixState(keys[i][1], keys[i + 1][1], ease(t, keys[i][0], keys[i + 1][0]), base); };

// ---------- drawing one ----------
const soft = (v) => Math.sign(v) * Math.abs(v) ** 0.62, WRAP = 2.3; // how far round (radians, from its back) the armour goes
/** The face of a limb `keys` ([z, half wide, half high]): a point `v` (-1 to 1) of the way round it. */
const barrel = (keys) => {
  const size = (z) => { let i = 0; while (i < keys.length - 2 && z > keys[i + 1][0]) i++; const [p, q] = [keys[i], keys[i + 1]], t = clamp((z - p[0]) / (q[0] - p[0])); return [lerp(p[1], q[1], t), lerp(p[2], q[2], t)]; };
  return (grow = () => 1) => (z, v, off) => { const a = v * WRAP, [w, h] = size(z), g = grow(z); return [soft(Math.sin(a)) * w * g + Math.sin(a) * off, soft(Math.cos(a)) * h * g + Math.cos(a) * off, z]; };
};
/** Plates round a ball at `c`, `r` out: from `u0` to `u1` back over it (0: +y, positive toward +z), `wide` to each side; `n` of them, each over the next. */
export function dome(k, c, r, [u0, u1], wide, n, { paint = 'body', step = 0.1, rise = 0.14, edge = 'patch' } = {}) {
  for (let i = 0; i < n; i++) {
    const a = lerp(u0, u1, i / n), b = lerp(u0, u1, (i + 1.12) / n), R = r * (1 + step * (n - 1 - i));
    const at = (u, v, off) => { const q = R * (1 + 0.07 * ((u - a) / (b - a))) + off; return [c[0] + q * Math.sin(v), c[1] + q * Math.cos(v) * Math.cos(u), c[2] + q * Math.cos(v) * Math.sin(u)]; };
    const w = wide * (1 - 0.1 * i);
    lay(k, at, [[a, -w], [b, -w * 0.92], [b, w * 0.92], [a, w]], { nu: 3, nv: 6, rise, sink: 0.2, paint: typeof paint === 'function' ? paint(i) : paint, edge });
  }
}
/**
 * One length of an arm: sinew and girder under, `cuts` (shares of its length) lapped plates over it, light in the seams between.
 * `spur` a horn at the end of each plate, `ram` its elbow's rams: `{ side: 'upper' | 'fore', long (the other length), x, high (how far out and under they lie), head (how far past the elbow), bend(st) }`.
 */
export function limb(k, long, root, end, { cuts = [0.4, 0.33, 0.27], spur = 0.5, ram = null, paint = 'body', lid = 'patch', flare = 0.13 } = {}) {
  const [w0, h0] = root, [w1, h1] = end, face = barrel([[0, w0, h0], [long * 0.22, w0 * 1.06, h0 * 1.06], [long * 0.8, w1 * 1.06, h1 * 1.06], [long, w1 * 0.92, h1 * 0.92]]);
  k.hull([[-0.1, w0 * 0.6, h0 * 0.55, h0 * 0.6], [long * 0.14, w0 * 0.86, h0 * 0.84, h0 * 0.86], [long * 0.8, w1 * 0.86, h1 * 0.84, h1 * 0.86], [long + 0.05, w1 * 0.62, h1 * 0.6, h1 * 0.6]], { section: 'fold', paint: (_, s) => (Math.abs(s) > 4 ? 'flesh' : 'dark') });
  let z = long * 0.1;
  const room = long * 0.84;
  cuts.forEach((share, i) => {
    const z0 = z, z1 = z + share * room, lap = 0.16, at = face((q) => 1 + flare * clamp((q - z0) / (z1 - z0)) ** 1.5), o = { nu: 3, sink: 0.12, cut: 0.03 };
    for (const [a, b, p, nv] of [[-0.37, 0.37, paint, 4], [0.4, 0.98, i % 2 ? lid : paint, 3], [-0.98, -0.4, i % 2 ? lid : paint, 3]]) lay(k, at, [[z0, a], [z1 + lap, a], [z1 + lap, b], [z0, b]], { ...o, nv, paint: p, rise: 0.13 });
    if (i < cuts.length - 1) lay(k, face(() => 1), [[z1 + lap * 0.4, -0.94], [z1 + lap + 0.26, -0.94], [z1 + lap + 0.26, 0.94], [z1 + lap * 0.4, 0.94]], { nu: 1, nv: 10, rise: 0.03, sink: 0.05, paint: 'heat', edge: 'dark' });
    // On its back a slot, on its flanks a hatch, at its end a spur.
    if (z1 - z0 > 1) {
      lay(k, at, [[z0 + 0.35, -0.13], [z1 - 0.5, -0.13], [z1 - 0.5, 0.13], [z0 + 0.35, 0.13]], { nu: 2, nv: 1, rise: 0.17, sink: -0.05, paint: 'dark', edge: 'dark' });
      const l = z1 - z0, flank = (a, b, c, d, o) => { for (const m of [1, -1]) lay(k, at, [[z0 + l * a, c * m], [z0 + l * b, c * m], [z0 + l * b, d * m], [z0 + l * a, d * m]], { nu: 1, nv: 1, rise: 0.2, sink: -0.05, ...o }); };
      if (i % 2) for (const c of [0.52, 0.63, 0.74]) flank(0.2, 0.62, c, c + 0.05, { paint: 'dark', edge: 'dark' }); // three slits
      else { flank(0.14, 0.7, 0.5, 0.72, { paint: 'patch', edge: 'dark', nu: 2 }); flank(0.24, 0.34, 0.78, 0.88, { paint: 'dark', edge: 'metal' }); } // a plate bolted on, a port
    }
    if (spur) { const p = at(z1 - 0.1, 0, 0), s = spur * (1 - 0.14 * i); beam(k, [[0, p[1] - 0.1, z1 - 0.6 * s], [0, p[1] + 0.55 * s, z1 + 0.1], [0, p[1] + 0.8 * s, z1 + 1.1 * s]], [[0.5 * s, 0.9 * s], [0.34 * s, 0.6 * s], [0.05, 0.06]], { n: 6, side: [1, 0, 0], paint: 'accent' }); }
    z = z1;
  });
  // Cables down its open side.
  for (const m of [0.42, 0, -0.42]) beam(k, curve([[w0 * m, -h0 * 0.8, long * 0.12], [w0 * m * 1.1, -h0 * 0.98, long * 0.4], [w1 * m * 1.1, -h1 * 1.0, long * 0.7], [w1 * m, -h1 * 0.7, long * 0.95]], 3), [[0.2, 0.2]], { n: 6, paint: m ? 'dark' : 'metal' });
  if (ram) for (const m of [1, -1]) {
    const x = ram.x * m, { bend, side, long: other } = ram; // its foot on the upper arm, its head on the fore, [y, z] each
    const spun = ([y, q], t) => [y * Math.cos(t) - q * Math.sin(t), y * Math.sin(t) + q * Math.cos(t)];
    if (side === 'upper') {
      const foot = [-ram.high * 0.95, long * 0.4], head = [-ram.high * 0.85, ram.head];
      k.move([x, foot[0], foot[1]], (st) => { const [y, q] = spun(head, bend(st)), dy = y - foot[0], dz = long + q - foot[1]; return { turn: [Math.atan2(-dy, dz), 0, 0] }; }, () => {
        k.rod([x, foot[0], foot[1]], [x, foot[0], foot[1] + long * 0.34], 0.33 * w1, { seg: 10, paint: 'metal' });
        k.rod([x, foot[0], foot[1] + long * 0.31], [x, foot[0], foot[1] + long * 0.36], 0.4 * w1, { seg: 10, paint: 'patch' });
      });
      k.rod([x - 0.3 * m, foot[0], foot[1]], [x + 0.3 * m, foot[0], foot[1]], 0.42 * w1, { seg: 10, paint: 'dark' });
    } else {
      const head = [-ram.high * 0.85, ram.head], foot = [-ram.high * 0.95, -other * 0.6];
      k.move([x, head[0], head[1]], (st) => { const [y, q] = spun(foot, -bend(st)), dy = y - head[0], dz = q - head[1]; return { turn: [Math.atan2(dy, -dz), 0, 0] }; }, () => k.rod([x, head[0], head[1]], [x, head[0], head[1] - other * 0.42], 0.17 * w0, { seg: 8, paint: 'metal' }));
      k.rod([x - 0.3 * m, head[0], head[1]], [x + 0.3 * m, head[0], head[1]], 0.36 * w0, { seg: 10, paint: 'dark' });
    }
  }
}
/** An elbow or a wrist at `z`: a drum between two cheeks, and (`cop`) lapped armour round its outside. */
export function joint(k, z, w, r, cop = 0) {
  knuckle(k, [-w, 0, z], [w, 0, z], r, { cap: 'patch' });
  for (const m of [1, -1]) k.rod([m * (w + 0.12), 0, z], [m * (w + 0.26), 0, z], r * 0.42, { seg: 10, paint: 'dark' });
  if (cop) dome(k, [0, 0, z], r * 1.12, [-1.5, 0.85], 0.62, 2, { paint: 'body', step: 0.1 });
}
/** The ball of a shoulder and the great lapped plates over it. */
export function shoulder(k, r, { wide = 1.05, n = 3, back = -1.0, front = 1.35 } = {}) {
  k.drum([0, 0], [[-r, 0.01, 0.01, 'dark'], [-r * 0.8, r * 0.6, r * 0.6, 'dark'], [-r * 0.3, r * 0.95, r * 0.95, 'dark'], [r * 0.3, r * 0.95, r * 0.95, 'dark'], [r * 0.8, r * 0.6, r * 0.6, 'dark'], [r, 0.01, 0.01, 'dark']], { seg: 14, both: false });
  dome(k, [0, 0, 0], r * 1.08, [back, front], wide, n, { step: 0.09, paint: (i) => (i === 1 ? 'patch' : 'body'), rise: 0.18 });
  for (const m of [1, -1]) k.rod([m * r * 0.6, 0, 0], [m * r * 1.08, 0, 0], r * 0.55, { seg: 12, paint: 'metal' });
}

/** A crushing claw, `s` its size: a palm, and two toothed jaws that open by `grip(st)` (0 shut, 1 wide). */
export function crusher(k, s, grip) {
  k.place([0, 0, 0], s, () => {
    k.hull([[-0.2, 0.62, 0.6, 0.6], [0.7, 1.15, 1.0, 1.0], [2.2, 1.35, 1.3, 1.3], [3.0, 1.05, 0.95, 0.95]], { section: 'belt', paint: 'dark', ends: ['dark', 'soot'] });
    const face = barrel([[0.3, 0.95, 0.95], [1.4, 1.4, 1.35], [2.9, 1.3, 1.3]])();
    for (const [a, b] of [[-0.4, 0.4], [0.46, 1.0], [-1.0, -0.46]]) lay(k, face, [[0.4, a], [2.7, a], [2.7, b], [0.4, b]], { nu: 4, nv: 3, rise: 0.16, paint: Math.abs(a) < 0.45 && a < 0.1 ? 'body' : 'patch' });
    lay(k, face, [[1.0, -0.14], [2.1, -0.14], [2.1, 0.14], [1.0, 0.14]], { nu: 1, nv: 1, rise: 0.24, sink: -0.1, paint: 'dark', edge: 'metal' });
    k.rod([-1.45, 0, 2.5], [1.45, 0, 2.5], 0.62, { seg: 12, paint: 'metal' });
    k.box([1.5, 0.5, 0.2], [0, 0, 3.05], { paint: 'soot', both: false });
    k.box([1.1, 0.1, 0.12], [0, 0, 3.14], { paint: 'heat', both: false });
    for (const u of [1, -1]) k.move([0, 0.35 * u, 2.5], (st) => ({ turn: [-0.72 * u * grip(st) , 0, 0] }), () => {
      const big = u > 0 ? 1 : 0.86, way = curve([[0, 0.7 * u, 2.3], [0, 1.75 * u * big, 3.9], [0, 1.75 * u * big, 5.8], [0, 0.95 * u, 7.4 * big + 0.5], [0, 0.12 * u, 8.3 * big + 0.55]], 3);
      beam(k, way, [[1.75, 1.3], [1.7, 1.45], [1.3, 1.15], [0.8, 0.8], [0.12, 0.2]], { n: 8, side: [1, 0, 0], paint: 'accent', ends: ['dark', 'accent'] });
      // Armour over its back in three laps, and its teeth.
      for (const [a, b, w, d] of [[0, 6, 2.05, 0.85], [4, 9, 1.72, 0.75], [7, 11, 1.2, 0.6]]) beam(k, way.slice(a, b).map(([x, y, z]) => [x, y + 0.42 * u, z + 0.12]), [[w, d], [w * 1.04, d], [w * 0.8, d * 0.6]], { n: 6, side: [1, 0, 0], paint: a === 4 ? 'patch' : 'body', ends: ['patch', 'patch'] });
      for (const i of [3, 5, 7, 9]) { const [, y, z] = way[i]; for (const m of [1, -1]) beam(k, [[0.42 * m * (1 - i * 0.05), y - 0.42 * u, z], [0.4 * m * (1 - i * 0.05), y - 1.02 * u, z + 0.1]], [[0.42, 0.5], [0.05, 0.08]], { n: 4, side: [1, 0, 0], paint: 'metal' }); }
      for (const m of [1, -1]) k.rod([1.12 * m, 0.55 * u, 2.6], [0.98 * m, 1.5 * u, 4.3], 0.2, { seg: 8, paint: 'metal' });
    });
  });
}
/** A gun for a hand, `s` its size: a breech in armour and its barrels ([x, y] each), as long as `long`. */
export function battery(k, s, barrels, long, { r = 0.34, shield = false } = {}) {
  k.place([0, 0, 0], s, () => {
    k.hull([[-0.3, 0.7, 0.65, 0.65], [0.5, 1.2, 1.0, 1.0], [2.7, 1.25, 1.05, 1.0], [3.4, 0.95, 0.8, 0.8]], { section: 'block', paint: 'dark', ends: ['dark', 'soot'] });
    const face = barrel([[0.2, 1.1, 0.95], [1.2, 1.35, 1.2], [3.1, 1.25, 1.1]])();
    for (const [a, b] of [[-0.36, 0.36], [0.42, 1.02], [-1.02, -0.42]]) lay(k, face, [[0.35, a], [3.0, a], [3.0, b], [0.35, b]], { nu: 3, nv: 3, rise: 0.16, paint: a < 0 && b > 0 ? 'patch' : 'body' });
    for (const z of [0.9, 1.5, 2.1]) lay(k, face, [[z, -0.22], [z + 0.3, -0.22], [z + 0.3, 0.22], [z, 0.22]], { nu: 1, nv: 2, rise: 0.27, sink: -0.1, paint: 'soot', edge: 'dark' });
    // Its drum of rounds, slung under.
    k.rod([-0.95, -1.25, 1.5], [0.95, -1.25, 1.5], 0.72, { seg: 14, paint: 'metal' });
    for (const m of [1, -1]) k.rod([0.9 * m, -1.25, 1.5], [1.1 * m, -1.25, 1.5], 0.84, { seg: 14, paint: 'patch' });
    for (const [x, y] of barrels) {
      k.rod([x, y, 2.9], [x, y, long - 0.6], r, { r1: r * 0.86, seg: 12, paint: 'metal' });
      for (let z = 3.6; z < long * 0.66; z += 0.55) k.rod([x, y, z], [x, y, z + 0.27], r * 1.3, { seg: 12, paint: 'dark' });
      k.rod([x, y, long - 0.9], [x, y, long], r * 1.36, { seg: 12, paint: 'dark' });
      k.rod([x, y, long - 0.02], [x, y, long + 0.03], r * 0.95, { seg: 12, paint: 'soot' });
    }
    const wide = Math.max(...barrels.map(([x]) => Math.abs(x))) + r * 1.3, tall = Math.max(...barrels.map(([, y]) => Math.abs(y))) + r * 1.3;
    for (const z of [long * 0.7]) k.box([wide * 2, tall * 2, 0.5], [0, 0, z], { paint: 'patch', both: false });
    if (shield) for (const m of [1, -1]) beam(k, [[0.2 * m, 1.35, 3.0], [1.5 * m, 1.1, 3.3], [2.0 * m, -0.1, 3.4], [1.5 * m, -1.2, 3.3]], [[1.1, 0.3], [1.5, 0.34], [1.4, 0.34], [0.8, 0.3]], { n: 4, side: [0, 0, 1], paint: 'body', ends: ['patch', 'patch'] });
  });
}
/** What is left of an arm at its shoulder: torn plates, bent rods, a burning end. */
export function stump(k, r) {
  shoulder(k, r, { n: 2, wide: 0.85, back: -0.6, front: 0.7 });
  k.hull([[0, r * 0.75, r * 0.7, r * 0.7], [r * 1.1, r * 0.85, r * 0.8, r * 0.8], [r * 1.7, r * 0.6, r * 0.5, r * 0.55]], { section: 'fold', paint: 'dark', ends: ['dark', 'heat'] });
  for (const [x, y, l] of [[0.5, 0.4, 1.0], [-0.55, 0.25, 0.6], [0.1, -0.45, 1.3], [-0.3, 0.55, 0.9]]) k.rod([x * r, y * r, r * 1.3], [x * r * 1.4, y * r * 1.4, r * (1.7 + l)], 0.13 * r, { r1: 0.04, seg: 6, paint: 'soot' });
}
/** Old wounds healed over, on face `at`: three gouges side by side from [u, v], `du`, `dv` long. */
export function claws(k, at, [u, v], [du, dv], gap, rise, wide = 0.05) {
  for (let i = -1; i <= 1; i++) { const t = Math.abs(i) * 0.12, p = (s, o) => [u + du * s + gap[0] * i + o * gap[0], v + dv * s + gap[1] * i + o * gap[1]]; lay(k, at, [p(t, -wide * 4), p(1 - t, -wide), p(1 - t, wide), p(t, wide * 4)], { nu: 4, nv: 1, rise, sink: 0.05, paint: 'soot', edge: 'metal', cut: 0.02 }); }
}
