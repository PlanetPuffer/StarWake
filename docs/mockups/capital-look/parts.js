// What stands on the capital ships of this mockup, each a place the plan knows (gen/capitalplan.js) drawn the way that navy's
// cruiser draws its own: guns, bays with a room behind them, emitters, fire control, and the small things that give a
// hull its size. In the ship kit's units, ten of the world's to one.
import * as THREE from 'three';
import { SIDES, TAU, hash, mix, soup } from './shapes.js';

const V = (p) => new THREE.Vector3(...p);
/** `draw()` stood at `at`: its up along `up`, its forward (-z) along `aim`, its unit `u` long. */
export function stand(k, at, up, aim, u, draw) {
  const Y = V(up).normalize(), Z = V(aim).negate(); Z.addScaledVector(Y, -Z.dot(Y)).normalize();
  const X = new THREE.Vector3().crossVectors(Y, Z);
  k.turned(([x, y, z]) => [0, 1, 2].map((c) => at[c] + u * (x * X.getComponent(c) + y * Y.getComponent(c) + z * Z.getComponent(c))), draw);
}
/** The way `yaw` round from the bow, about `up`. */
export const bearing = (up, yaw) => V([0, 0, -1]).applyAxisAngle(V(up).normalize(), yaw).toArray();

/** A plain brick, open underneath: ten triangles. */
export function brick(k, [w, h, l], [x, y, z], paint, both = false) {
  const p = Array.from(new THREE.BoxGeometry(w, h, l).toNonIndexed().attributes.position.array);
  p.splice(3 * 18, 18);
  for (const s of both ? SIDES : [1]) k.other(new THREE.BufferGeometry().setAttribute('position', new THREE.Float32BufferAttribute(p, 3)).translate(s * x, y, z), paint);
}
/** A point of hull `h` at `z`, station `s`, `off` it, on `side`: of a hull drawn as a pair (`twin`), the same point of the other one. */
const point = (h, twin, side, z, s, off = 0) => { if (!twin) return h.at(z, side * s, off); const q = h.at(z, s, off); return [side * q[0], q[1], q[2]]; };
/** Rows of armour on hull `h`: `n` from `z0` to `z1` over stations `s0` to `s1` of both flanks, now and then one left off (`gone`) or of other plate. */
export function armour(k, h, [z0, z1], n, stations, { gap = 0.12, paint = 'body', rise = 0.09, gone = 0, other = 0.16, salt = 0, both = true, ...o } = {}) {
  const long = (z1 - z0) / n;
  for (let i = 0; i < n; i++) {
    if (hash(i + salt, 31 + stations[0]) < gone) continue;
    const p = typeof paint === 'function' ? paint(i) : hash(i + salt, 7 + stations[0]) < other ? 'patch' : paint;
    k.plate(h, [z0 + i * long + gap / 2, z0 + (i + 1) * long - gap / 2], stations, { rise: rise * (0.75 + 0.6 * hash(i + salt, 3)), both, paint: p, ...o });
  }
}
/** A row of lit windows on both flanks of `h` along station `s`: short runs of them, dark hull between. */
export function windows(k, h, z0, z1, s, { tall = 0.06, gap = 0.36, on = 0.3, run = 7, salt = 0, wide = 0.5, twin = false } = {}) {
  const q = soup();
  for (const side of SIDES) for (let z = z0, i = 0; z < z1; z += gap, i++) {
    if (hash(Math.floor(i / run), salt + side) > on || hash(i, salt + side * 0.3) > 0.8) continue;
    const [a, b, c, d] = [[z, s], [z + gap * wide, s], [z + gap * wide, s + tall], [z, s + tall]].map(([e, f]) => point(h, twin, side, e, f, 0.05));
    const mid = point(h, twin, side, z, s, 1), from = point(h, twin, side, z, s);
    q.facing(mid.map((v, c) => v - from[c]), a, b, c, d, 'vein');
  }
  q.into(k);
}
/** Hatches, lockers, vents and housings scattered over `spot(a, b)` (a, b in [0, 1): a point of a deck), `n` of them, up `tall`. */
export function clutter(k, spot, n, salt, { tall = 0.3, big = 0.7, both = true, paints = ['body', 'patch', 'dark', 'metal', 'patch'] } = {}) {
  for (let i = 0; i < n; i++) {
    const w = 0.2 + big * hash(i, salt + 2) ** 2, h = 0.08 + tall * hash(i, salt + 3), p = spot(hash(i, salt), (i + hash(i, salt + 1)) / n);
    brick(k, [w, h, w * (0.5 + 1.8 * hash(i, salt + 4))], [p[0], p[1] + h * 0.4, p[2]], paints[i % paints.length], both);
  }
}
/** Pipes along `h` from z0 to z1 at `stations`, held down by collars. */
export function pipes(k, h, z0, z1, stations, { r = 0.13, off = 0.1, paint = 'metal', every = 2.4, n = 5, twin = false } = {}) {
  for (const s of stations) for (const side of SIDES) {
    for (let i = 0; i < n; i++) k.rod(point(h, twin, side, mix(z0, z1, i / n), s, off), point(h, twin, side, mix(z0, z1, (i + 1) / n), s, off), r, { seg: 5, paint });
    for (let z = z0 + 0.6; z < z1; z += every) { const p = point(h, twin, side, z, s, off); k.rod([p[0], p[1], z - 0.16], [p[0], p[1], z + 0.16], r * 1.6, { seg: 6, paint: 'dark' }); }
  }
}
/**
 * An open band in a hull: what `keys` was drawn with a hole in, its floor `deep` in, ribs across it, and machinery on the
 * floor. `inner` a hull drawn smaller; stations `s0` to `s1`.
 */
export function gallery(k, outer, inner, [z0, z1], [s0, s1], { every = 1.7, salt = 0, rib = 'body', lights = 0.18, wide = 0.26, machines = true } = {}) {
  const q = soup();
  for (const side of SIDES) {
    // its lips: the hull's thickness, over and under and at each end
    const lip = (a, b) => { const A = point(outer, true, side, a[0], a[1]), B = point(outer, true, side, b[0], b[1]), C = point(inner, true, side, b[0], b[1]), D = point(inner, true, side, a[0], a[1]); const mid = point(outer, true, side, (z0 + z1) / 2, (s0 + s1) / 2), e = [0, 1, 2].map((c) => mid[c] - (A[c] + B[c]) / 2); q.facing(e, A, B, C, D, 'dark'); };
    const cut = 8; for (let i = 0; i < cut; i++) { const a = mix(z0, z1, i / cut), b = mix(z0, z1, (i + 1) / cut); lip([a, s0], [b, s0]); lip([a, s1], [b, s1]); }
    lip([z0, s0], [z0, s1]); lip([z1, s0], [z1, s1]);
    for (let z = z0 + every, i = 0; z < z1 - 0.3; z += every, i++) {
      const a = point(outer, true, side, z, s0, -0.03), b = point(outer, true, side, z, s1, -0.03), c = point(outer, true, side, z + wide, s1, -0.03), d = point(outer, true, side, z + wide, s0, -0.03), A = point(inner, true, side, z, s0), B = point(inner, true, side, z, s1), C = point(inner, true, side, z + wide, s1), D = point(inner, true, side, z + wide, s0);
      const out = [0, 1, 2].map((n) => a[n] - A[n]);
      q.facing(out, a, b, c, d, rib); q.facing([0, 0, -1], a, b, B, A, 'patch'); q.facing([0, 0, 1], d, c, C, D, 'patch');
    }
    if (machines) for (let z = z0 + 0.3, i = 0; z < z1 - 0.8; z += 0.62, i++) {
      const s = mix(s0, s1, 0.12 + 0.76 * hash(i, salt + side)), p = point(inner, true, side, z, s, 0.12), w = 0.3 + 0.55 * hash(i, salt + 3);
      brick(k, [0.5 + 0.5 * hash(i, salt + 4), w, 0.3 + 0.5 * hash(i, salt + 5)], p, ['metal', 'dark', 'patch', 'dark'][i % 4]);
      if (hash(i, salt + 9) < lights) { const m = point(inner, true, side, z + 0.3, mix(s0, s1, hash(i, 2)), 0.5); brick(k, [0.12, 0.12, 0.4], m, 'lamp'); }
    }
  }
  q.into(k);
}

/**
 * A bay: a room let into the flank on `side`, its mouth at `x`, `[y, z]` its middle, `h` tall, `l` long, `deep`. Lit from within along
 * its ceiling and down its far corners, a deck with lines on it, crates, a gantry, craft parked at its back wall. `door` 0 open to 1
 * shut: its two halves. `heavy`: the Hegemony's frame.
 */
export function bay(k, side, { x, y, z, h = 3.6, l = 4, deep = 3.2 }, { door = null, heavy = false, craft = true, salt = 0 } = {}) {
  const q = soup(), X = (d) => side * (x - d), b = X(deep), [y0, y1, z0, z1] = [y - h / 2, y + h / 2, z - l / 2, z + l / 2], m = X(-0.02);
  q.facing([0, 1, 0], [m, y0, z0], [m, y0, z1], [b, y0, z1], [b, y0, z0], 'patch');
  q.facing([0, -1, 0], [m, y1, z0], [m, y1, z1], [b, y1, z1], [b, y1, z0], 'dark');
  q.facing([side, 0, 0], [b, y0, z0], [b, y0, z1], [b, y1, z1], [b, y1, z0], 'dark');
  q.facing([0, 0, 1], [m, y0, z0], [m, y1, z0], [b, y1, z0], [b, y0, z0], 'dark');
  q.facing([0, 0, -1], [m, y0, z1], [m, y1, z1], [b, y1, z1], [b, y0, z1], 'dark');
  // light: a strip each side of its ceiling, a dim one down each far corner, the edge of its deck
  for (const e of [z0 + 0.35, z1 - 0.35]) { q.facing([0, -1, 0], [X(0.3), y1 - 0.03, e - 0.09], [X(0.3), y1 - 0.03, e + 0.09], [X(deep - 0.4), y1 - 0.03, e + 0.09], [X(deep - 0.4), y1 - 0.03, e - 0.09], 'vein'); }
  for (const e of [z0 + 0.12, z1 - 0.12]) q.facing([side, 0, 0], [X(deep - 0.03), y0 + 0.3, e - 0.06], [X(deep - 0.03), y0 + 0.3, e + 0.06], [X(deep - 0.03), y1 - 0.5, e + 0.06], [X(deep - 0.03), y1 - 0.5, e - 0.06], 'lamp');
  for (const e of [-1, 1]) q.facing([0, 1, 0], [X(0.1), y0 + 0.02, z + e * l * 0.3 - 0.06], [X(0.1), y0 + 0.02, z + e * l * 0.3 + 0.06], [X(deep - 0.6), y0 + 0.02, z + e * l * 0.3 + 0.06], [X(deep - 0.6), y0 + 0.02, z + e * l * 0.3 - 0.06], 'accent');
  // the control room's window, over the inner door
  q.facing([side, 0, 0], [X(deep - 0.05), y + h * 0.2, z - 0.8], [X(deep - 0.05), y + h * 0.2, z + 0.8], [X(deep - 0.05), y + h * 0.31, z + 0.8], [X(deep - 0.05), y + h * 0.31, z - 0.8], 'vein');
  q.into(k);
  const at = (d, e, f, size, paint) => brick(k, size, [X(d), e, f], paint);
  at(deep - 0.15, y0 + 0.9, z, [0.3, 1.8, 1.7], 'metal'); at(deep - 0.32, y0 + 0.8, z, [0.1, 1.5, 0.1], 'dark');
  for (let i = 1; i < 4; i++) for (const [e, f] of [[z0 + 0.1, 0.2], [z1 - 0.1, 0.2]]) at(deep * (i / 4), y, e, [0.18, h - 0.1, f], 'metal'); // frames up its walls
  at(deep * 0.45, y1 - 0.25, z, [0.3, 0.22, l - 0.3], 'accent'); at(deep * 0.45, y1 - 0.62, z + l * 0.2, [0.12, 0.6, 0.12], 'metal'); // its gantry
  for (let i = 0; i < 5; i++) at(deep - 0.6 - 0.7 * hash(i, salt), y0 + 0.2, (hash(i, salt + 1) < 0.5 ? z0 + 0.5 : z1 - 0.5) + 0.3 * hash(i, 3), [0.35, 0.3 + 0.3 * hash(i, 5), 0.4], ['metal', 'patch', 'accent'][i % 3]);
  if (craft) k.turned(([a, c, d]) => [X(1.55) - side * d, y0 + 0.62 + c, z + a], () => {
    k.hull([[-1.05, 0.05, 0.04, 0.05], [-0.4, 0.2, 0.18, 0.12], [0.5, 0.24, 0.2, 0.14], [0.8, 0.18, 0.12, 0.1]], { section: 'facet', paint: 'body' });
    k.wing([[0.15, 0, -0.3, 0.6, 0.12], [1.15, -0.12, 0.25, 0.7, 0.04]], { paint: (i, c) => (c > 0.7 ? 'accent' : 'body'), tip: 'accent' });
    for (const s of SIDES) brick(k, [0.14, 0.1, 0.05], [s * 0.12, 0, 0.82], 'lamp');
  });
  // its mouth: a frame that stands proud, thick jambs, a hood over it, its sill
  const F = heavy ? 0.62 : 0.42, out = heavy ? 0.5 : 0.36;
  for (const e of [-1, 1]) k.box([out + 0.7, h + 2 * F, F], [X(0.35 - out / 2), y, z + e * (l / 2 + F / 2)], { paint: heavy ? 'patch' : 'body', both: false, cut: 0.1 });
  k.box([out + 0.9, F, l + 2 * F], [X(0.35 - out / 2), y1 + F / 2, z], { paint: heavy ? 'patch' : 'body', both: false, cut: 0.1 });
  k.box([out + 1.1, F * 0.8, l + 2 * F], [X(0.25 - out / 2), y0 - F * 0.4, z], { paint: 'patch', both: false, cut: 0.1 });
  brick(k, [0.1, 0.14, l - 0.2], [X(-out - 0.05), y1 + F * 0.5, z], 'accent');
  for (const e of [-1, 1]) brick(k, [0.12, 0.2, 0.2], [X(-out - 0.12), y0 - F * 0.3, z + e * (l / 2)], 'lamp');
  if (door !== null) for (const s of SIDES) { // two halves, one into the deck over it, one under
    const half = h / 2, shut = s * (half / 2) + s * (1 - door) * half, seen = half * door;
    if (seen < 0.1) continue;
    const mid = y + s * (h / 2 - 0) - s * 0 + 0 * shut, c = y + s * (h / 2 - seen / 2);
    void mid;
    k.box([0.34, seen, l - 0.04], [X(0.24), c, z], { paint: 'body', both: false, cut: 0.05 });
    for (const e of [-1, 0, 1]) brick(k, [0.16, seen - 0.3, 0.7], [X(0.05), c, z + e * 1.25], e ? 'patch' : 'accent');
    brick(k, [0.2, 0.18, l - 0.2], [X(0.05), c - s * (seen / 2 - 0.16), z], 'accent');
  }
}

/** A point-defence twin gun at `at` (its ring `r` across its half): a rim in the side's colour, the house in the well inside it. */
export function smallGun(k, at, up, { r = 0.7, yaw = 0, pitch = 0.12, square = false } = {}) {
  stand(k, at, up, bearing(up, yaw), r, () => {
    k.drum([0, 0], [[-0.9, 1.75, 1.75, 'patch'], [0.05, 1.52, 1.52, 'body'], [0.22, 1.36, 1.36, 'accent'], [0.28, 1.28, 1.28, 'dark'], [0.02, 1.1, 1.1, 'soot'], [0.02, 0.01, 0.01, 'soot']], { stand: [0, 0], seg: 14, both: false });
    const house = square ? k.hull([[-1.06, 0.66, 0.2, 0.3], [-0.6, 0.98, 0.72, 0.3], [0.62, 1.0, 0.82, 0.3], [0.98, 0.74, 0.56, 0.3]], { section: 'block' }) : k.hull([[-1.12, 0.5, 0.14, 0.3], [-0.62, 0.9, 0.58, 0.3], [0.4, 0.98, 0.72, 0.3], [1.0, 0.56, 0.4, 0.3]], { section: 'belt' });
    k.plate(house, [-0.05, 0.3], [-1.9, 1.9], { rise: 0.04, paint: 'accent' });
    const t = square ? 0.19 : 0.15;
    for (const x of [-0.38, 0.38]) {
      const p = (d) => [x, 0.24 + pitch * (d - 0.7), -d];
      k.rod(p(0.6), p(1.5), t * 1.4, { seg: 6, paint: square ? 'accent' : 'dark' });
      k.rod(p(1.45), p(3.0), t, { r1: t * 0.8, seg: 6, paint: 'metal' });
      k.rod(p(2.8), p(3.15), t * 1.35, { seg: 6, paint: 'dark' });
    }
  });
}
/** A main battery at `at`: its barbette, a house with sloped cheeks, three long sleeved barrels, its rangefinder's arms. */
export function mainGun(k, at, up, { r = 1.8, yaw = 0, pitch = 0.05, square = false, foot = 0.8 } = {}) {
  stand(k, at, up, bearing(up, yaw), r, () => {
    k.drum([0, 0], [[-foot, 1.5, 1.5, 'patch'], [-0.04, 1.28, 1.28, 'body'], [0.06, 1.2, 1.2, 'accent'], [0.13, 1.16, 1.16, 'dark'], [0.13, 0.01, 0.01, 'dark']], { stand: [0, 0], seg: 24, both: false });
    const h = square ? k.hull([[-1.12, 0.9, 0.12, -0.12], [-0.72, 1.0, 0.56, -0.12], [0.72, 1.02, 0.66, -0.12], [1.12, 0.84, 0.5, -0.12]], { section: 'block' })
      : k.hull([[-1.2, 0.7, 0.06, -0.12], [-0.72, 0.94, 0.5, -0.12], [0.3, 1.02, 0.62, -0.12], [1.15, 0.66, 0.34, -0.12]], { section: 'belt' });
    k.plate(h, [-0.6, -0.12], [-1.6, 1.6], { rise: 0.05, paint: 'patch' });
    k.plate(h, [0.0, 0.18], [-2.6, 2.6], { rise: 0.05, paint: 'accent' });
    k.plate(h, [0.3, 0.95], [-0.7, 0.7], { rise: 0.05, paint: 'patch' });
    k.box([2.36, 0.16, 0.26], [0, 0.52, 0.55], { paint: 'dark', both: false });
    brick(k, [0.18, 0.26, 0.3], [1.16, 0.42, 0.55], 'metal', true);
    brick(k, [0.3, 0.12, 0.4], [-0.4, 0.72, 0.3], 'dark'); 
    for (const x of [-0.52, 0, 0.52]) {
      const p = (d) => [x, 0.3 + pitch * (d - 1), -d], t = square ? 0.15 : 0.12;
      brick(k, [0.4, 0.42, 0.3], [x, 0.3, -1.0], 'soot');
      k.rod(p(0.9), p(1.9), t * 1.5, { r1: t * 1.3, seg: 8, paint: 'dark' });
      k.rod(p(1.85), p(3.5), t, { r1: t * 0.85, seg: 8, paint: 'metal' });
      if (square) k.rod(p(2.4), p(2.62), t * 1.4, { seg: 8, paint: 'accent' });
      k.rod(p(3.4), p(3.75), t * 1.35, { seg: 8, paint: 'dark' });
    }
  });
}
/** A terrace battery: four short heavy barrels in a slab of a house on a wide armoured ring. */
export function terraceGun(k, at, up, { r = 1.6, yaw = 0 } = {}) {
  stand(k, at, up, bearing(up, yaw), r, () => {
    k.drum([0, 0], [[-0.5, 1.35, 1.35, 'patch'], [0.02, 1.2, 1.2, 'accent'], [0.1, 1.12, 1.12, 'dark'], [0.1, 0.01, 0.01, 'dark']], { stand: [0, 0], ring: 'square', both: false });
    const h = k.hull([[-0.95, 0.8, 0.2, -0.05], [-0.6, 0.98, 0.62, -0.05], [0.5, 1.0, 0.74, -0.05], [0.9, 0.8, 0.5, -0.05]], { section: 'block' });
    k.plate(h, [-0.45, 0.4], [-0.8, 0.8], { rise: 0.05, paint: 'patch' });
    for (const s of SIDES) k.box([0.14, 0.5, 1.1], [s * 1.06, 0.3, 0], { paint: 'accent', both: false });
    for (const x of [-0.6, -0.22, 0.22, 0.6]) { k.rod([x, 0.32, -0.7], [x, 0.34, -1.3], 0.17, { seg: 7, paint: 'dark' }); k.rod([x, 0.34, -1.25], [x, 0.38, -2.1], 0.11, { seg: 7, paint: 'metal' }); k.rod([x, 0.38, -2.0], [x, 0.39, -2.25], 0.16, { seg: 7, paint: 'accent' }); }
  });
}
/** A ring section's shield emitter: an eye of cold light in a stepped collar, four vanes round it. */
export function emitter(k, at, out, { r = 0.8 } = {}) {
  stand(k, at, out, [0, 0, -1], r, () => {
    k.drum([0, 0], [[-1.6, 3.0, 3.0, 'patch'], [-0.3, 2.5, 2.5, 'body'], [0.1, 2.2, 2.2, 'accent'], [0.28, 2.0, 2.0, 'dark'], [0.0, 1.5, 1.5, 'lamp'], [-0.1, 1.36, 1.36, 'dark'], [0.1, 1.0, 1.0, 'metal'], [0.6, 0.8, 0.8, 'lamp'], [0.86, 0.4, 0.4, 'lamp'], [0.92, 0.01, 0.01, 'lamp']], { stand: [0, 0], seg: 20, both: false });
    for (let i = 0; i < 4; i++) { const a = TAU / 8 + (i * TAU) / 4, p = (d, y) => [Math.cos(a) * d, y, Math.sin(a) * d]; k.rod(p(2.5, -0.3), p(2.0, 1.5), 0.3, { r1: 0.12, seg: 5, paint: 'body' }); }
  });
}
/** A section's fire control: a six-sided house, lit slots round it, a turning array on it. */
export function fireNode(k, at, up, { r = 1.15, heavy = false } = {}) {
  stand(k, at, up, Math.abs(up[2]) > 0.8 ? [0, 1, 0] : [0, 0, -1], r, () => {
    k.drum([0, 0], [[-0.7, 1.7, 1.7, 'patch'], [0, 1.5, 1.5, 'patch'], [0.14, 1.3, 1.3, 'accent'], [0.26, 1.12, 1.12, 'body'], [0.7, 1.0, 1.0, 'lamp'], [0.86, 1.0, 1.0, 'body'], [1.15, 0.7, 0.7, 'dark'], [1.15, 0.01, 0.01, 'dark']], { stand: [0, 0], seg: heavy ? 6 : 12, both: false });
    k.rod([0, 1.1, 0], [0, 1.7, 0], 0.16, { seg: 6, paint: 'metal' });
    if (heavy) k.box([1.9, 0.7, 0.16], [0, 1.85, 0], { paint: 'dark', both: false, rot: [0.2, 0.5, 0], cut: 0.03 });
    else k.drum([0, 0], [[1.6, 0.1, 0.1, 'metal'], [1.95, 1.0, 1.0, 'body'], [2.02, 1.0, 1.0, 'dark'], [1.7, 0.1, 0.1, 'lamp']], { stand: [0, 0], seg: 14, both: false });
    for (const a of [0.4, 2.2, 4.1]) k.rod([Math.cos(a), 0.9, Math.sin(a)], [Math.cos(a) * 1.1, 2.6, Math.sin(a) * 1.1], 0.05, { seg: 4, paint: 'metal' });
  });
}
/** A thin mast with two spars. */
export function mast(k, [x, y, z], h, lean = 0.12) {
  k.rod([x, y, z], [x, y + h, z + h * lean], 0.13, { r1: 0.04, seg: 5, paint: 'metal' });
  for (const [t, w] of [[0.55, 0.32], [0.78, 0.2]]) brick(k, [h * w, 0.07, 0.09], [x, y + h * t, z + h * lean * t], 'metal');
}
