// What the two warships of this mockup share: small pieces drawn with the ship kit (src/gen/shipkit/kit.js). A unit here
// is 10 of the world's. Forward is -z, up +y.
import * as THREE from 'three';

export const TAU = Math.PI * 2;
/** A fixed scatter in [0, 1). */
export const hash = (a, b = 0) => { const x = Math.sin(a * 12.9898 + b * 78.233) * 43758.5453; return x - Math.floor(x); };

/** Flat quads (each four points, wound to face out) in one paint. */
export function quads(k, list, paint) {
  if (!list.length) return;
  const g = new THREE.BufferGeometry();
  g.setAttribute('position', new THREE.Float32BufferAttribute(list.flatMap(([a, b, c, d]) => [...a, ...b, ...c, ...a, ...c, ...d]), 3));
  k.other(g, paint);
}

/** Lit windows on hull `h` from `z0` to `z1` along station `s`, both flanks. */
export function windows(k, h, z0, z1, s, { tall = 0.06, gap = 0.26, on = 0.55, salt = 0, off = 0.03, paint = 'vein' } = {}) {
  const list = [];
  for (const side of [1, -1]) for (let z = z0, i = 0; z < z1; z += gap, i++) {
    if (hash(i, salt + side * 0.3 + s) > on) continue;
    const q = [[z, s], [z + gap * 0.55, s], [z + gap * 0.55, s + tall], [z, s + tall]].map(([a, b]) => h.at(a, side * b, off));
    list.push(side > 0 ? q : [q[1], q[0], q[3], q[2]]);
  }
  quads(k, list, paint);
}

/** Rows of armour lying on `h`: from `z0` to `z1`, `n` along it, over stations `s0` to `s1`. */
export function armour(k, h, [z0, z1], n, [s0, s1], { rise = 0.07, gap = 0.1, paint = 'body', slant = 0, lift } = {}) {
  const long = (z1 - z0) / n;
  for (let i = 0; i < n; i++) k.plate(h, [z0 + i * long + gap / 2, z0 + (i + 1) * long - gap / 2], [s0, s1], { rise, lift, both: true, slant, paint: typeof paint === 'function' ? paint(i) : paint });
}

/** Small fittings scattered over [x0, x1] by [z0, z1] on a floor `y` (a number, or of x and z): hatches, lockers, vents. `keep(x, z)`: false where none may stand. */
export function fittings(k, [x0, x1], y, [z0, z1], n, salt, { keep = () => true, both = false, big = 1 } = {}) {
  k.detail(() => {
    for (let i = 0; i < n; i++) {
      const x = x0 + (x1 - x0) * hash(i, salt), z = z0 + (z1 - z0) * ((i + hash(i, salt + 1)) / n), w = (0.1 + 0.26 * hash(i, salt + 2)) * big;
      if (!keep(x, z)) continue;
      k.box([w, 0.05 + 0.16 * hash(i, salt + 3) * big, w * (0.6 + 1.6 * hash(i, salt + 4))], [x, typeof y === 'function' ? y(x, z) : y, z], { paint: ['body', 'patch', 'dark', 'metal'][i % 4], both, cut: 0.015 });
    }
  });
}

/** A run of `n` posts from `a` to `b`, each `[w, h, l]`. */
export function posts(k, a, b, n, size, { paint = 'metal', both = true } = {}) {
  for (let i = 0; i < n; i++) { const t = n > 1 ? i / (n - 1) : 0.5; k.box(size, [0, 1, 2].map((c) => a[c] + (b[c] - a[c]) * t), { paint, both, cut: 0 }); }
}

/** A lamp let into a floor or a wall: `[w, h, l]` at `p`. */
export const lamp = (k, size, p, { both = false, paint = 'lamp' } = {}) => k.box(size, p, { paint, both, cut: 0 });

/** A lattice mast on [x, y, z], `h` tall, with `arms` of crossbar and a tip light. */
export function mast(k, [x, y, z], h, { r = 0.07, arms = [[0.55, 0.9], [0.8, 0.55]], rake = 0.12 } = {}) {
  k.rod([x, y, z], [x, y + h, z + h * rake], r, { r1: r * 0.35, seg: 6, paint: 'metal' });
  k.rod([x, y, z + 0.45], [x, y + h * 0.6, z + h * rake * 0.6], r * 0.7, { r1: r * 0.4, seg: 5, paint: 'dark' });
  for (const [t, w] of arms) k.box([w * 2, 0.05, 0.07], [x, y + h * t, z + h * rake * t], { paint: 'metal', both: false, cut: 0 });
  lamp(k, [0.1, 0.1, 0.1], [x, y + h + 0.03, z + h * rake]);
}

/** A dish on a post, `r` across its half, looking `[yaw, pitch]`. */
export function dish(k, [x, y, z], r, { yaw = 0, pitch = 0.5 } = {}) {
  const e = new THREE.Euler(pitch, yaw, 0, 'YXZ'), at = (p) => { const v = new THREE.Vector3(...p).applyEuler(e); return [x + v.x, y + v.y + r * 0.75, z + v.z]; };
  k.rod([x, y, z], [x, y + r * 0.8, z], r * 0.14, { seg: 6, paint: 'metal' });
  k.rod(at([0, 0, 0]), at([0, 0, -r * 0.4]), r * 0.35, { r1: r, seg: 16, paint: 'body' });
  k.rod(at([0, 0, -r * 0.4]), at([0, 0, -r * 0.42]), r * 0.94, { seg: 16, paint: 'dark' });
  k.rod(at([0, 0, -r * 0.4]), at([0, 0, -r * 1.05]), r * 0.05, { seg: 5, paint: 'metal' });
}

/**
 * A twin gun on its ring, muzzles to -z: a house of sloped armour, its barrels through a mantlet, a sight. The ring is let
 * into what it stands on (its foot goes down past 0). `part`: 'base' only what stays, 'house' only what turns.
 */
export function twinGun(k, r, { part = 'both', long = 2.7, accent = 'accent' } = {}) {
  k.place([0, 0, 0], r, () => {
    if (part !== 'house') {
      k.drum([0, 0], [[-0.9, 1.34, 1.34, 'dark'], [0.1, 1.34, 1.34, 'body'], [0.22, 1.24, 1.24, 'dark'], [0.22, 1.04, 1.04, 'soot'], [0.05, 1.0, 1.0, 'soot'], [0.05, 0.01, 0.01, 'soot']], { stand: [0, 0], seg: 20, both: false });
      for (let i = 0; i < 8; i++) { const a = (i / 8) * TAU; k.box([0.16, 0.12, 0.16], [Math.sin(a) * 1.16, 0.26, Math.cos(a) * 1.16], { paint: 'metal', both: false, cut: 0 }); }
    }
    if (part === 'base') return;
    const H = k.hull([[-1.12, 0.62, 0.2, 0.26, 0, 0.5], [-0.72, 0.92, 0.5, 0.36, 0, 0.5], [0.5, 1.0, 0.62, 0.36, 0, 0.5], [1.05, 0.72, 0.42, 0.34, 0, 0.5]], { section: 'belt', paint: 'body', ends: ['dark', 'dark'] });
    k.plate(H, [-0.62, 0.46], [0.05, 0.98], { rise: 0.07, both: true, paint: accent });
    k.plate(H, [-0.6, 0.55], [2.05, 2.9], { rise: 0.06, both: true, paint: 'patch' });
    k.box([1.2, 0.42, 0.3], [0, 0.52, -1.08], { paint: 'dark', both: false });
    for (const x of [0.36]) {
      k.rod([x, 0.52, -1.1], [x, 0.52, -1.7], 0.23, { r1: 0.2, seg: 10, paint: 'dark', both: true });
      k.rod([x, 0.52, -1.7], [x, 0.52, -long + 0.3], 0.13, { r1: 0.11, seg: 10, paint: 'metal', both: true });
      k.rod([x, 0.52, -long + 0.35], [x, 0.52, -long], 0.18, { seg: 10, paint: 'dark', both: true });
      k.rod([x, 0.52, -long], [x, 0.52, -long - 0.01], 0.1, { seg: 8, paint: 'soot', both: true });
    }
    k.box([0.3, 0.24, 0.5], [0.52, 1.14, 0.1], { paint: 'dark', both: false });
    lamp(k, [0.2, 0.1, 0.05], [0.52, 1.16, -0.17]);
    k.box([0.5, 0.3, 0.3], [0, 0.6, 1.1], { paint: 'metal', both: false });
  });
}

/** A flak gun in a well: one fat short barrel in a ball, for a hull's corner. */
export function flakGun(k, r) {
  k.place([0, 0, 0], r, () => {
    k.drum([0, 0], [[-0.8, 1.2, 1.2, 'dark'], [0.12, 1.2, 1.2, 'body'], [0.2, 1.08, 1.08, 'dark'], [0.2, 0.9, 0.9, 'soot'], [0, 0.9, 0.9, 'soot'], [0, 0.01, 0.01, 'soot']], { stand: [0, 0], seg: 16, both: false });
    k.box([1.3, 0.85, 1.3], [0, 0.5, 0.15], { paint: 'body', both: false, nose: [0.8, 0.8], section: 'belt' });
    k.rod([0, 0.6, -0.4], [0, 1.0, -1.9], 0.3, { r1: 0.26, seg: 12, paint: 'dark' });
    k.rod([0, 0.96, -1.72], [0, 1.03, -2.0], 0.36, { seg: 12, paint: 'accent' });
    k.rod([0, 1.03, -2.0], [0, 1.033, -2.02], 0.22, { seg: 10, paint: 'soot' });
  });
}

/** A small craft as it stands parked, nose to -z, about 1 long: `s` its size. */
export function parked(k, [x, y, z], s, turn = 0) {
  const c = Math.cos(turn), n = Math.sin(turn), R = ([a, b, d]) => [x + (a * c + d * n) * s, y + b * s, z + (-a * n + d * c) * s];
  const at = (p) => R(p);
  k.rod(at([0, 0.14, -0.62]), at([0, 0.17, 0.4]), 0.05 * s, { r1: 0.15 * s, seg: 6, paint: 'dark' });
  k.rod(at([0, 0.17, 0.4]), at([0, 0.17, 0.52]), 0.13 * s, { seg: 6, paint: 'soot' });
  const wing = (m) => [[0.06 * m, -0.12], [0.5 * m, 0.34], [0.5 * m, 0.46], [0.06 * m, 0.4]].map(([a, d]) => at([a, 0.15, d]));
  for (const m of [1, -1]) { const q = wing(m); quads(k, [q, [...q].reverse()], 'accent'); }
  k.rod(at([0, 0.2, -0.3]), at([0, 0.24, 0]), 0.05 * s, { r1: 0.06 * s, seg: 5, paint: 'glass' });
}
