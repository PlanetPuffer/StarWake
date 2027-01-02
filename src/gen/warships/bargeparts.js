// What a hull the rogues took over is built of (docs/superpowers/specs/2026-12-29-prison-barge-design.md): plated blocks and beams, lattice
// girders, cabins, hazard paint, lamps. Lengths are the kit's; forward is -z, up +y. The prison barge (barge.js) is made of them.
import { brick, stand, tinyGun } from '../capitals/works.js';
import { CELLS } from './bargelayout.js';
import { hash } from './fittings.js';
import { cable, lerp, lights, litter, loft, louvres, panel, quads, stood } from './ringwork.js';

export { cable, hash, lights, loft, louvres, stood, tinyGun };
export const TAU = Math.PI * 2;
export const clamp = (v, a = 0, b = 1) => Math.max(a, Math.min(b, v)), mix = lerp;

const sub = (a, b) => a.map((v, i) => v - b[i]), len = (a) => Math.hypot(...a);
/** `draw` put at `p`, turned `a` about z. */
export const rolled = (k, p, a, draw) => { const c = Math.cos(a), s = Math.sin(a); k.turned(([x, y, z]) => [p[0] + x * c - y * s, p[1] + x * s + y * c, p[2] + z], draw); };

/** An outline with cut corners: faces 0 top, 2 right, 4 under, 6 left, the odd ones the cuts. */
export const cutBox = (w, h, c = Math.min(w, h) * 0.22, x = 0, y = 0) => [[-w + c, h], [w - c, h], [w, h - c], [w, -h + c], [w - c, -h], [-w + c, -h], [-w, -h + c], [-w, h - c]].map(([a, b]) => [a + x, b + y]);
const choose = (v, of) => { for (const [name, share] of of) { if (v < share) return name; v -= share; } return of[0][0]; };
/** Armour on face `j` of `h` in staggered strakes, each plate's paint drawn from `of` ([[paint, share], ...]); some missing, some doubled. */
export function plates(k, h, j, [z0, z1], { across = 2, long = 3, gap = 0.07, salt = 0, rise = 0.16, edge = 0.03, of = [['body', 0.8], ['patch', 0.2]], gone = 0.04, cut = 0.06 } = {}) {
  for (let s = 0; s < across; s++) {
    const [u0, u1] = [edge + ((1 - 2 * edge) * s) / across, edge + ((1 - 2 * edge) * (s + 1)) / across];
    for (let z = z0, i = 0, to; z < z1 - 0.2; z = to, i++) {
      to = z + long * (0.6 + 0.8 * hash(i, salt + s * 7 + j));
      if (to > z1 - long * 0.35) to = z1;
      if (hash(i * 5 + s, salt + j * 3 + 1) < gone) continue;
      const up = rise * (0.75 + 0.6 * hash(i, salt + s + 3)), paint = choose(hash(i * 3 + s, salt + j * 5), of), seam = 0.012;
      panel(k, h, j, [z + gap, to - gap], [u0 + seam, u1 - seam], { rise: up, paint, cut });
      if (hash(i, salt + s * 3 + j) > 0.72 && to - z > 1.4) panel(k, h, j, [z + (to - z) * 0.2, z + (to - z) * 0.65], [mix(u0, u1, 0.2), mix(u0, u1, 0.75)], { rise: up + 0.13, paint: hash(i, j) > 0.5 ? 'dark' : paint, cut: 0.04 });
    }
  }
}
/** A plated solid: `secs` as `loft` has them, `faces` those armoured, with small things on them. */
export function armoured(k, secs, { faces = null, across = 2, long = 3, salt = 0, of, rise, small = 0.5, paint = 'dark', ends, gone, big = 1.6 } = {}) {
  const h = loft(k, secs, { paint: () => paint, ends, step: 99 }), n = secs[0][1].length;
  for (let i = 0; i < secs.length - 1; i++) for (let j = 0; j < n; j++) {
    if (faces && !faces.includes(j)) continue;
    const [z0, z1] = [secs[i][0], secs[i + 1][0]], wide = len(sub(h.at(j, 1, z0), h.at(j, 0, z0)));
    if (z1 - z0 < 0.6 || wide < 0.5) continue;
    plates(k, h, j, [z0 + 0.05, z1 - 0.05], { across: Math.max(1, Math.min(across, Math.round(wide / 1.4))), long, salt: salt + i * 11, of, rise, gone });
    if (small && wide > 1.5) litter(k, h, j, [z0 + 0.3, z1 - 0.3], [0.12, 0.88], Math.round((z1 - z0) * small), salt + j + i * 5, big);
  }
  return h;
}
/** Hazard paint: slanted black bars over yellow on face `j`. */
export function hazard(k, h, j, [z0, z1], [u0, u1], { bar = 0.8, rise = 0.24, lean = 0.7 } = {}) {
  panel(k, h, j, [z0, z1], [u0, u1], { rise, paint: 'accent', cut: 0.05 });
  const list = [], up = rise + 0.02, n = Math.floor((z1 - z0) / (bar * 2));
  for (let i = 0; i < n; i++) { const a = z0 + 0.1 + i * bar * 2, put = (u, z) => h.at(j, u, Math.min(z1 - 0.05, z), up), U = [u0 + 0.02, u1 - 0.02], q = [put(U[0], a), put(U[1], a + bar * lean), put(U[1], a + bar * (1 + lean)), put(U[0], a + bar)]; list.push(h.turn > 0 ? q : q.toReversed()); }
  quads(k, list, 'soot');
}
/** A plated beam from `a` to `b`, half `w` by `h` thick (`w1`, `h1` at `b`), its upper face toward `up`; `then(h, long)` dresses it. */
export function beam(k, a, b, w, h, { w1 = w, h1 = h, up = [0, 1, 0], of = [['accent', 0.75], ['patch', 0.15], ['dark', 0.1]], across = 1, long = 3.2, salt = 0, small = 0.3, rise = 0.1, then = null } = {}) {
  const d = sub(b, a), l = len(d), ref = Math.abs(d[1] / l) > 0.96 && !up[0] && !up[2] ? [0, 0, 1] : up, dot = ref.reduce((s, v, i) => s + (v * d[i]) / l, 0), n = ref.map((v, i) => v - (dot * d[i]) / l);
  stood(k, a, n, d.map((v) => -v), 1, () => { const body = armoured(k, [[0, cutBox(w, h)], [l, cutBox(w1, h1)]], { faces: [0, 2, 4, 6], across, long, salt, of, rise, small }); then?.(body, l); });
}
/** An open box girder from `a` to `b`, `w` by `hi` across (`w1`, `h1` at `b`) in `n` bays: four heavy chords, posts and one brace a bay on each side. */
export function truss(k, a, b, w, hi, n, { w1 = w, h1 = hi, up = [0, 1, 0], r = 0.34, paint = 'accent', brace = 'metal', skip = null } = {}) {
  const d = sub(b, a), l = len(d);
  stood(k, a, up, d, 1, () => {
    const p = (i, x, y) => { const t = i / n; return [(x * mix(w, w1, t)) / 2, (y * mix(hi, h1, t)) / 2, -l * t]; }, C = [[-1, -1], [1, -1], [1, 1], [-1, 1]];
    for (const [x, y] of C) k.rod(p(0, x, y), p(n, x, y), r, { seg: 4, paint });
    for (let i = 0; i <= n; i++) for (let c = 0; c < 4; c++) {
      const [q, s] = [C[c], C[(c + 1) % 4]];
      k.rod(p(i, ...q), p(i, ...s), r * 0.72, { seg: 4, paint: hash(i, c) > 0.8 ? 'patch' : paint, ends: false });
      if (i < n && !skip?.(i, c)) k.rod(p(i, ...(i % 2 ? q : s)), p(i + 1, ...(i % 2 ? s : q)), r * 0.52, { seg: 4, paint: brace, ends: false });
      if (i < n) k.box([r * 3, r * 3, r * 3.4], p(i, ...q), { paint: 'dark', both: false, cut: r * 0.4 }); // the gusset where they meet
    }
  });
}
/** A crew block [w, h, l] about `p`: a plated box with lit windows along its sides, a door, and what stands on its roof. */
export function cabin(k, [w, h, l], p, { salt = 0, paint = 'body', on = 0.55, rows = 1, turn = 0 } = {}) {
  const c = Math.cos(turn), s = Math.sin(turn);
  k.turned(([x, y, z]) => [p[0] + x * c + z * s, p[1] + y, p[2] + z * c - x * s], () => {
    const b = armoured(k, [[-l / 2, cutBox(w / 2, h / 2, 0.16)], [l / 2, cutBox(w / 2, h / 2, 0.16)]], { faces: [0, 2, 6], across: 1, long: 2.4, salt, of: [[paint, 0.86], ['patch', 0.14]], rise: 0.07, small: 0.7, gone: 0, big: 1.1 });
    for (const j of [2, 6]) for (let r = 0; r < rows; r++) lights(k, b, j, (r + 0.42) / rows, [-l / 2 + 0.4, l / 2 - 0.6], { gap: 0.62, wide: 0.36, tall: Math.min(0.42, h * 0.24), off: 0.1, on, salt: salt + j + r });
    for (const e of [-1, 1]) for (let i = 0; i < Math.round(w / 0.9); i++) if (hash(i, salt + e) < on) k.box([0.42, 0.34, 0.06], [-w / 2 + 0.55 + i * 0.9, h * 0.1, e * (l / 2 + 0.02)], { paint: 'vein', both: false, cut: 0 });
    k.rod([w * 0.3, h / 2, -l * 0.3], [w * 0.3, h / 2 + 1.6 + hash(salt) * 2, -l * 0.3], 0.06, { r1: 0.02, seg: 4, paint: 'metal' });
  });
}
/** A lamp in a cowl at `p`, looking along `way`. */
export const flood = (k, p, way, s = 0.5) => stood(k, p, way, [0.1, 0.2, 1], s, () => { k.drum([0, 0], [[-1, 0.5, 0.5, 'dark'], [0, 1, 1, 'dark'], [0.5, 1.1, 1.1, 'metal'], [0.5, 0.9, 0.9, 'vein'], [0.45, 0.01, 0.01, 'vein']], { stand: [0, 0], seg: 10, both: false }); });
/** A bundle of pipes through `way`, each `r` thick, with a clamp at every bend. */
export function pipes(k, way, r, n = 3, { paint = 'metal', side = [1, 0, 0] } = {}) {
  for (let i = 0; i < way.length - 1; i++) for (let j = 0; j < n; j++) { const o = (j - (n - 1) / 2) * r * 2.5, p = (q) => q.map((v, c) => v + side[c] * o); k.rod(p(way[i]), p(way[i + 1]), r, { seg: 6, paint: j % 3 === 2 ? 'accent' : paint }); k.box([r * 3, r * 3, r * 3], p(way[i]), { paint: 'dark', both: false, cut: r * 0.5 }); }
}

// ---------- what a prison ship is fitted with ----------

export const GREY = [['body', 0.95], ['dark', 0.05]], BLACK = [['patch', 0.84], ['dark', 0.16]], WHITE = [['iron', 0.9], ['dark', 0.1]];
export const box = (k, size, at, paint, o = {}) => k.box(size, at, { paint, both: false, ...o });
/** `draw` set down at `p`, turned `yaw` about the upright. */
export const placed = (k, [x, y, z], yaw, draw) => { const c = Math.cos(yaw), n = Math.sin(yaw); k.turned(([a, b, d]) => [x + a * c + d * n, y + b, z - a * n + d * c], draw); };
/** A wall of barred cells looking along +x, its face at x = 0: `decks` rows of `n` windows, the lowest floor at y = 0. Their light is a fitting's of its own, for it to sink as her ports heat. */
export function bars(k, rig, decks, n, salt = 0) {
  const long = n * CELLS.pitch; for (let f = 0; f <= decks; f++) { box(k, [3.4, 0.9, long + 0.8], [-0.8, f * 6, 0], f % 2 ? 'patch' : 'body', { cut: 0.2 }); box(k, [0.7, 0.42, long + 0.4], [1.1, f * 6 + 0.3, 0], 'metal', { cut: 0.1 }); }
  for (let d = 0; d < decks; d++) for (let i = 0; i < n; i++) {
    const y = d * 6 + 3.1, z = (i - (n - 1) / 2) * CELLS.pitch, v = hash(i + d * 13, salt);
    brick(k, [3.4, 5.2, CELLS.pitch - 0.08], [-2.1, y, z], v > 0.93 ? 'patch' : 'body');
    brick(k, [0.8, 3.5, 2.35], [-0.5, y, z], 'dark');
    rig.act('cell-lights', { when: 'always' }, () => brick(k, [0.24, 2.6, 1.6], [-0.2, y, z], v < 0.12 ? 'soot' : v > 0.7 ? 'fibre' : 'lamp'));
    for (const w of [-0.52, 0, 0.52]) k.rod([0.22, y - 1.5, z + w], [0.22, y + 1.5, z + w], 0.13, { seg: 4, paint: 'metal', ends: false });
    brick(k, [0.7, 0.34, 2.2], [0.1, y - 1.9, z], 'metal');
  }
}
/** A small old turret, two barrels in a house: the gang's, bolted on and never fired. */
export function smallGun(k, at, up, { r = 0.7, yaw = 0, pitch = 0.12, square = false } = {}) {
  stand(k, at, up, yaw, r, () => {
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
/** A battleship's old turret, three barrels, bolted on and never fired. */
export function mainGun(k, at, up, { r = 1.8, yaw = 0, pitch = 0.05, square = false, foot = 0.8 } = {}) {
  stand(k, at, up, yaw, r, () => {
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
