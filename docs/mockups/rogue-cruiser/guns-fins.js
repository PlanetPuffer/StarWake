// What the fourth round's two share (guns-sheath.js, guns-arm.js): heat fins that throw slugs, the way a part eases open.
import { box, cutBox, hash, loft, panel, stood } from './parts.js';
import { turnTo } from './hot.js';

export const norm = (v) => { const l = Math.hypot(...v); return v.map((x) => x / l); };
/** A thing lying along `d` with its face as near to `n` as that allows, both of length one. */
export const lies = (d, n) => { const f = norm(d), q = f.reduce((s, v, c) => s + v * n[c], 0); return [f, norm(n.map((v, c) => v - q * f[c]))]; };
/** 0 before `a`, 1 after `b`, eased between. */
export const ease = (t, a = 0, b = 1) => { const u = Math.max(0, Math.min(1, (t - a) / (b - a))); return u * u * (3 - 2 * u); };
const SPENT = { lamp: 'dark', vein: 'dark', fibre: 'primer', primer: 'metal' };
/**
 * One fin from the origin along -z, its outer face up: a slab as thick as armour, its plates in three lanes, hottest at the root. `coat`: its paint
 * where it is cold. Its end is a mouth: the slug it has heated leaves by it.
 */
function blade(k, { long, wide, root = wide * 0.7, thick, coat, salt }) {
  const w = (t) => root + (wide - root) * t, T = (t) => thick * (1 - 0.25 * t), out = (t) => cutBox(w(t), T(t), T(t) * 0.6);
  const h = loft(k, [[-long, out(1)], [-long * 0.5, out(0.5)], [0, out(0)]], { paint: () => 'dark', ends: ['dark', 'dark'] });
  const lay = (j, t0, t1, u, paint, rise) => panel(k, h, j, [-long * t1 + 0.12, -long * t0 - 0.12], u, { rise, paint, cut: 0.06 });
  const HEAT = [['lamp', 0.2], ['vein', 0.4], ['fibre', 0.6], [coat, 0.84]];
  for (const j of [0, 4]) for (let n = 0; n < 3; n++) { // the middle lane is hot furthest out
    let t = 0.04; HEAT.forEach(([paint, to], i) => { const end = i === 3 ? to : to + (n === 1 ? 0.07 : 0) + 0.05 * (hash(n + i * 5, salt + j) - 0.5); lay(j, t, end, [n / 3 + 0.02, (n + 1) / 3 - 0.02], paint, 0.3 + 0.2 * (n === 1)); t = end; });
  }
  for (const j of [1, 2, 3, 5, 6, 7]) { let t = 0.04; for (const [paint, to] of HEAT) { lay(j, t, to, [0.03, 0.97], paint, 0.2); t = to; } }
  for (let j = 0; j < 8; j++) lay(j, 0.86, 0.99, [0.02, 0.98], 'metal', 0.5);
  box(k, [wide * 1.2, thick * 0.9, 0.8], [0, 0, -long - 0.1], 'lamp', { cut: 0.1 });
  for (const x of [-1, 1]) box(k, [wide * 0.2, thick * 1.7, 3.4], [x * wide * 0.72, 0, -long - 0.6], 'dark', { cut: 0.5 });
  k.rod([-root * 1.04, 0, 0.4], [root * 1.04, 0, 0.4], thick * 0.9, { seg: 12, paint: 'dark' }); for (const x of [-0.6, 0.6]) box(k, [root * 0.3, thick * 2.1, 3.4], [x * root, 0, 0.2], 'metal', { cut: 0.6 }); // its hinge
}
/**
 * A heat fin hinged at `at`, `shut` and `open` each [the way it points, the way its broad face looks], swung between them as `when(state)` goes
 * from 0 to 1. `spent`: it has thrown its slug and is dark. The rest is blade's.
 */
export function fin(k, { at, shut, open, when, name, long, wide, thick = 2.4, spent = false, coat = 'metal', salt = 0, root }) {
  const a = lies(...shut), b = lies(...open), draw = () => blade(k, { long, wide, root, thick, coat, salt });
  k.move(at, (s) => ({ turn: turnTo(a, b, when(s)) }), () => stood(k, at, a[1], a[0], 1, () => (spent ? k.repainted(SPENT, draw) : draw())), { far: true, name });
}
