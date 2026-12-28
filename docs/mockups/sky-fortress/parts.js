// What the three sky fortresses of this round share, drawn into the ship kit. Lengths are the drawing's, UNIT of the
// world's to one; forward is -z, up +y. What works or can be shot off is a fitting, by its name (warships/fittings.js).
import { TAU, beam, block, loft, ngon, oct, pipe, solid, stack, stand } from '../../../src/gen/shipkit/groundparts.js';
import { hash } from '../../../src/gen/warships/fittings.js';
import { SIDES, UNIT, burns, core, joint, plate, world } from '../../../src/gen/walkers/shared.js';

/** The point `r` out from the upright axis at angle `a` (0 forward, round to the right), `y` up. */
export const polar = (a, r, y = 0, [cx, cy, cz] = [0, 0, 0]) => [cx + Math.sin(a) * r, cy + y, cz - Math.cos(a) * r];
/** Both halves of a section: `right` ([x, y], from the keel up) and its mirror image. */
export const both = (right) => [...right, ...right.map(([x, y]) => [-x, y]).reverse()];

/** Armour laid over face `q` in `nu` by `nv` plates, staggered, their paint and rise their own. */
export function dress(k, q, nu, nv, { gap = 0.03, rise = 0.07, salt = 0, paints = ['body', 'body', 'patch', 'body', 'dark'], accent = null, edge = 0.02 } = {}) {
  for (let v = 0; v < nv; v++) {
    const off = v % 2 && nu > 1 ? 0.5 / nu : 0;
    for (let u = -Math.sign(off); u < nu; u++) {
      const a = Math.max(edge, u / nu + off + gap / 2), b = Math.min(1 - edge, (u + 1) / nu + off - gap / 2);
      if (b - a < 0.03) continue;
      const h = hash(salt + u * 3.1, v * 7.7 + salt), lit = accent?.(u, v);
      plate(k, q, [a, b], [v / nv + gap * 0.7, (v + 1) / nv - gap * 0.7], { rise: rise * (0.6 + 0.8 * h), paint: lit ? 'accent' : paints[Math.floor(h * paints.length)] });
    }
  }
}

/** Part of a ring about `at`, from angle `a0` to `a1` in `n` straight pieces, `profile` ([out, up], convex) its section. */
export const arc = (k, at, a0, a1, n, profile, o) => solid(k, Array.from({ length: n + 1 }, (_, i) => profile.map(([r, y]) => polar(a0 + ((a1 - a0) * i) / n, r, y, at))), o);

/** A plan's gun, as the walkers' turret takes one: `size` 1 has barrels 26 long. */
export const gunAt = (name, at, rest, size = 1, arcs = 1.6) => ({ name, at: world(at), mouths: [[-2.7 * size, 4.6 * size, -26 * size], [2.7 * size, 4.6 * size, -26 * size]], rest, arc: arcs, dip: 0.2, lift: 1.2 });
export const gunFitting = (g) => ({ name: g.name, kind: 'turret', at: g.at, normal: [0, 1, 0], size: [18, 18], yaw: g.rest, wound: burns(g.at.map((v) => v / UNIT), [0, 1, 0], 11, 13) });

/** The pin a plate hangs on: along `axis` through `at`, `half` each way. */
export const hingePin = (k, at, axis, half, r = 0.17) => pipe(k, at.map((v, i) => v - axis[i] * half), at.map((v, i) => v + axis[i] * half), r, { n: 6, paint: 'metal', ends: [true, true] });

/** The core hung from `y`, `r` round and `h` deep, the beam's lens under it, and `n` plates shut round both that fall open. */
export function belly(k, rig, [x, y, z], { r = 1.1, h = 1.7, n = 6, wide = r * 1.9, deep = h * 1.35, mouth = 0.42 } = {}) {
  stand(k, [x, y, z], [0, 0, Math.PI], () => core(k, rig, 'core', r, h));
  const at = [x, y, z];
  stack(k, [[y - 0.04, ngon(n * 2, wide * 1.04)], [y + 0.5, ngon(n * 2, wide * 1.12)]].map(([v, l]) => [v, l.map(([a, b]) => [a + x, b + z])]), { paint: 'dark', ends: ['soot', null] });
  rig.act('beam', {}, () => { // its lens, in the mouth the plates leave
    stack(k, [[y - deep - 0.34, ngon(8, mouth * 0.5)], [y - deep - 0.12, ngon(8, mouth * 0.9)], [y - deep + 0.35, ngon(8, mouth * 0.9)]].map(([v, l]) => [v, l.map(([a, b]) => [a + x, b + z])]), { paint: 'lamp', ends: ['lamp', 'dark'] });
  });
  rig.act('core', {}, () => pipe(k, [x, y - deep + 0.2, z], [x, y - h * 0.9, z], mouth * 0.55, { n: 8, paint: 'metal' }));
  for (let i = 0; i < n; i++) {
    const a = ((i + 0.5) / n) * TAU, half = (Math.PI / n) * 0.94, hinge = polar(a, wide, 0, at), axis = [Math.cos(a), 0, Math.sin(a)];
    hingePin(k, hinge, axis, wide * half * 0.95, 0.24);
    rig.act('house', { how: 'turn', hinge, axis, turn: 1.7 }, () => {
      const leaf = (r0, yy, t) => [polar(a - half, r0, yy, at), polar(a + half, r0, yy, at), polar(a + half, r0 - t, yy + 0.04, at), polar(a - half, r0 - t, yy + 0.04, at)];
      const s = solid(k, [leaf(wide, 0, 0.2), leaf(wide * 0.94, -deep * 0.42, 0.2), leaf(mouth * 1.9, -deep, 0.16)], { ends: ['dark', 'dark'], paint: (b, j) => (j === 2 ? 'soot' : b ? 'patch' : 'body') });
      plate(k, s.face(0, 0), [0.1, 0.9], [0.1, 0.9], { paint: i % 2 ? 'body' : 'accent', rise: 0.08 });
      plate(k, s.face(1, 0), [0.14, 0.86], [0.08, 0.86], { paint: i % 2 ? 'accent' : 'body', rise: 0.08 });
    });
  }
}

/** A box of rockets on `at` (its middle, foot at y), `cols` by 2, facing up and out along `yaw`; its two lids lift. */
export function rack(k, rig, name, [x, y, z], yaw, cols = 4) {
  const c = Math.cos(yaw), s = Math.sin(yaw), put = ([a, b, d]) => [x + a * c + d * s, y + b, z - a * s + d * c], L = cols * 0.5;
  k.turned(put, () => {
    solid(k, [[[-L, 0, -0.62], [L, 0, -0.62], [L, 0, 0.62], [-L, 0, 0.62]], [[-L, 0.62, -0.62], [L, 0.62, -0.62], [L, 0.62, 0.62], [-L, 0.62, 0.62]]], { paint: 'patch', ends: [null, 'soot'] });
    for (const e of SIDES) block(k, [0.16, 0.86, 1.4], [e * (L + 0.08), 0, 0], { paint: 'accent', top: [1, 0.8] });
    for (let i = 0; i < cols; i++) for (const d of [-0.3, 0.3]) rig.act(name, { how: 'round', way: [0, 0.2, 0], delay: ((i * 5 + (d > 0 ? 2 : 0)) % (cols * 2)) / (cols * 2) }, () => stack(k, [[0.36, ngon(6, 0.17)], [0.78, ngon(6, 0.17)], [0.98, ngon(6, 0.03)]].map(([v, l]) => [v, l.map(([a, b]) => [a - L + 0.25 + i * 0.5, b + d])]), { paint: (b) => (b ? 'lamp' : 'flesh'), ends: [null, 'lamp'] }));
  });
  for (const d of SIDES) rig.act(name, { how: 'turn', hinge: put([0, 0.66, d * 0.62]), axis: [d * c, 0, -d * s], turn: 1.75 }, () => k.turned(put, () => {
    const lid = solid(k, [[[-L, 0.66, 0], [L, 0.66, 0], [L, 0.66, d * 0.62], [-L, 0.66, d * 0.62]], [[-L + 0.05, 0.82, 0], [L - 0.05, 0.82, 0], [L - 0.05, 0.78, d * 0.56], [-L + 0.05, 0.78, d * 0.56]]], { paint: 'body', ends: ['dark', 'body'] });
    return lid;
  }));
}

/** The flak battery: four long barrels abreast on one low drum, its yoke turning on the fitting `flak`. */
export function flak(k, rig, at, u = 1) {
  const TURN = { turn: [0, 0, 0] }, LAY = { turn: [0, 0, 0] };
  stack(k, [[at[1] - 0.3, ngon(12, 1.35 * u)], [at[1] + 0.12, ngon(12, 1.25 * u)]].map(([v, l]) => [v, l.map(([a, b]) => [a + at[0], b + at[2]])]), { paint: 'dark', ends: [null, 'metal'] });
  rig.act('flak', {}, () => joint(k, at, ({ fittings }) => { TURN.turn[1] = fittings.flak.yaw; return TURN; }, () => k.turned((p) => p.map((v, i) => at[i] + v * u), () => {
    const h = solid(k, [[[-1.0, 0.1, 1.2], [1.0, 0.1, 1.2], [0.8, 0.8, 1.1], [-0.8, 0.8, 1.1]], [[-1.05, 0.1, -0.1], [1.05, 0.1, -0.1], [0.75, 1.15, 0.1], [-0.75, 1.15, 0.1]], [[-0.6, 0.1, -0.9], [0.6, 0.1, -0.9], [0.5, 0.5, -0.8], [-0.5, 0.5, -0.8]]], { ends: ['dark', 'dark'], paint: 'body' });
    for (const [b, j, p] of [[0, 2, 'accent'], [1, 2, 'patch'], [0, 1, 'body'], [0, 3, 'body']]) plate(k, h.face(b, j), [0.1, 0.9], [0.1, 0.9], { paint: p, rise: 0.06 });
    joint(k, [0, 0.62, 0], ({ fittings }) => { LAY.turn[0] = 0.5 + Math.max(-0.4, Math.min(0.6, fittings.flak.pitch)); return LAY; }, () => {
      for (const s of SIDES) block(k, [0.52, 0.62, 1.5], [s * 1.35, 0.32, 0], { paint: 'accent', top: [0.8, 0.7] });
      pipe(k, [-1.5, 0.62, 0], [1.5, 0.62, 0], 0.2, { n: 8, paint: 'metal', ends: [true, true] });
      for (const s of SIDES) for (const q of [1.18, 1.52]) {
        pipe(k, [s * q, 0.62, -0.6], [s * q, 0.62, -3.4], 0.1, { n: 7, paint: 'metal' });
        loft(k, [[-3.5, oct(s * q, 0.62, 0.15, 7)], [-2.9, oct(s * q, 0.62, 0.17, 7)]], { paint: 'dark', ends: ['lamp', 'dark'] });
        loft(k, [[-1.7, oct(s * q, 0.62, 0.16, 7)], [-0.6, oct(s * q, 0.62, 0.18, 7)]], { paint: 'dark', ends: ['dark', 'dark'] });
      }
    });
  })));
}

/** Torn metal along `pts`: burst plate and pipe ends, where something came off; there once `name` is gone. */
export const stubs = (k, rig, name, pts, out, u = 0.5) => rig.act(name, { when: 'gone' }, () => pts.forEach((p, i) => {
  const h = 0.6 + 0.8 * hash(i, 3), way = [out[0] + (hash(i, 1) - 0.5) * 0.9, out[1] + (hash(i, 2) - 0.5) * 0.9, out[2] + (hash(i, 5) - 0.5) * 0.9];
  beam(k, [p, p.map((v, j) => v + way[j] * u * h), p.map((v, j) => v + way[j] * u * h * 1.7 + (j === 1 ? -0.2 * u : 0))], [[u * 1.1, u * 0.22], [u * 0.8, u * 0.14], [u * 0.2, u * 0.08]], { paint: i % 3 ? 'dark' : 'soot', side: [hash(i, 8), 0.2, 1] });
}));

/** The fittings every one of them has. */
export const COMMON = ({ coreAt, coreR = 11, racks, flakAt }) => [
  { name: 'core', kind: 'core', at: world(coreAt), normal: [0, -1, 0], size: [coreR * 2, coreR * 2], wound: burns(coreAt, [0, -1, 0], coreR * 1.2, 30, 180) },
  { name: 'house', kind: 'house', at: world(coreAt), normal: [0, -1, 0], size: [40, 40], wound: null },
  { name: 'beam', kind: 'lamps', at: world(coreAt), normal: [0, -1, 0], size: [10, 10], wound: null },
  { name: 'mouth', kind: 'lamps', at: [0, 0, 0], normal: [0, 0, -1], size: [40, 20], wound: null },
  ...racks.map((at, i) => ({ name: `rack-${i + 1}`, kind: 'rockets', at: world(at), normal: [0, 1, 0], size: [20, 14], wound: null })),
  { name: 'flak', kind: 'flak', at: world(flakAt), normal: [0, 1, 0], size: [30, 30], wound: burns(flakAt, [0, 1, 0], 13, 16) },
];
