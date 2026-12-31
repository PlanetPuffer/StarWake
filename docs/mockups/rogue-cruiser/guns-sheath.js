// H, the sheath: shut, a clean red blade with a steel point. Its whole armoured skin slides back along the hull in one move until it slams against
// the engines, and its rear edge, driven against them, folds outward into three heat fins. What is left bare in front is a thin neck with the stolen guns round it.
import { RED, STEEL, armoured, box, cutBox, engine, lights, loft, panel, pipes, warn } from './parts.js';
import { stolen } from './hot.js';
import { ease, fin } from './guns-fins.js';

const BACK = 36, MOUTH = -39, TAIL = -3; // how far the skin goes, and where its two ends lie when it is shut
const at = (a, w, h) => [Math.sin(a) * w, Math.cos(a) * h, 0];
/** Its guns: what kind, how far round from the top, how far along. */
export const GUNS = [['compact', 0.72, -24], ['hegemony', 2.35, -24], ['compact', -2.35, -24], ['hegemony', -0.72, -24], ['bloom', 1.62, -10], ['bloom', -1.5, -10]].map(([kind, a, z]) => ({ kind, z, a, s: 2.35, up: at(a, 1, 1), at: at(a, 5.8, 5.8).map((v, c) => v + (c === 2 ? z : 0)) }));
/** Its fins, in the gaps between the engines: how far round, how long, how wide; `spent`, dark. `way` each points when it is out. */
const LEAN = 0.16;
export const FINS = [[1.02, 35, 7.6], [-1.08, 38, 8], [3.1, 29, 7, true]].map(([a, long, wide, spent]) => ({ a, long, wide, spent, way: [Math.sin(a), Math.cos(a), LEAN], at: at(a, 8.4, 8).map((v, c) => v + (c === 2 ? TAIL : 0)) }));
export const slid = (s) => BACK * ease(s.act ?? 0, 0, 0.85) ** 1.2;
/** How far a fin has folded out: its end stays where it met the engines while its hinge comes on. `lean` (flight.js): on past that, ahead, to brake (radians). */
const OUT = Math.atan2(1, LEAN);
export const folded = (s) => Math.acos(1 - (slid(s) / BACK) * (1 - Math.cos(OUT))) / OUT + (s.lean ?? 0) / OUT;

/** Fin `i` in the skin's own drawing, folding as the ship opens; `hot`: drawn with its heat though it be the dark one. */
export function sheathFin(k, i, { hot = false } = {}) {
  const { a, long, wide, spent, way, at: foot } = FINS[i], o = at(a, 1, 1);
  fin(k, { at: foot, shut: [[-o[0] * 0.03, -o[1] * 0.03, 1], o], open: [way, [0, 0, -1]], when: folded, coat: 'accent', long, wide, spent: spent && !hot, salt: i, name: `fin ${i + 1}` });
}

/** `fins` false: without them, for one whose fins heat, lean and come off one by one (flown.js). */
export function sheath(k, { fins = true } = {}) {
  // The point: ground bare on one side, tall and thin, no wider than the neck's guns stand out.
  const tip = armoured(k, [[-55, cutBox(0.4, 1.4, 0.2, 0, -2.2)], [-46, cutBox(2.3, 3.8, 0.7, 0, -1)], [MOUTH, cutBox(3.5, 5.6, 1.1)], [MOUTH + 1.4, cutBox(3, 4.4, 1)], [MOUTH + 6, cutBox(2.6, 2.8, 0.8)]], { across: 2, long: 5, salt: 4, of: [['body', 1]], small: 0, rise: 0.12, gone: 0 });
  for (const j of [2, 6]) panel(k, tip, j, [-45.4, -42.8], [0.02, 0.98], { rise: 0.3, paint: 'accent' });
  // The bare neck: a dark core, bright rails for the skin to ride on, and all that should not be seen.
  armoured(k, [[MOUTH + 5, cutBox(2.6, 2.8, 0.8)], [0, cutBox(2.9, 3.1, 0.9)]], { across: 1, long: 3, salt: 9, of: [['dark', 0.8], ['body', 0.2]], small: 0.6 });
  for (const a of [0, Math.PI / 2, Math.PI, -Math.PI / 2]) { const p = at(a, 2.95, 4.1); // (inside the mouth of the skin)
    k.rod([p[0], p[1], MOUTH + 3], [p[0], p[1], 33], 0.55, { seg: 8, paint: 'metal' }); }
  for (let z = MOUTH + 9; z < 0; z += 7) k.drum([0, 0], [[z, 3.5, 4.7, 'mark'], [z + 1.1, 3.5, 4.7, 'mark']], { seg: 8, both: false });
  pipes(k, [[2.6, 2.6, MOUTH + 6], [2.9, 2.9, 0]], 0.4, 2, { paint: 'vein', side: [0.4, -0.4, 0] }); pipes(k, [[-2.6, -2.6, MOUTH + 6], [-2.9, -2.9, 0]], 0.4, 2, { paint: 'vein', side: [0.4, -0.4, 0] });
  armoured(k, [[0, cutBox(2.9, 3.1, 0.9)], [5, cutBox(5, 5)], [32, cutBox(5.4, 5.4)]], { across: 2, long: 4, salt: 21, of: [['dark', 0.6], ['body', 0.4]], small: 0.4 });
  // What it slams against: a heavy buffer, and three engines, each bigger than the hull.
  armoured(k, [[31.5, cutBox(10, 9.4, 3)], [36, cutBox(10.6, 10, 3)]], { across: 2, long: 4, salt: 8, of: [['mark', 0.5], ['dark', 0.5]], small: 0 });
  const lit = { core: 'lamp', flue: ['mark', 'vein', 'fibre'], hood: STEEL, trim: 'metal' };
  engine(k, [-0.8, 10.6], [34, 62], 8.2, { ...lit, salt: 31, bare: 0.28 });
  engine(k, [10.8, -6.6], [36, 60], 7.4, { ...lit, salt: 47, bare: 0.24, of: [['iron', 0.7], ['keen', 0.12], ['patch', 0.18]] }); // one off a Compact ship
  engine(k, [-11, -6.4], [36, 65], 7.8, { ...lit, salt: 71, bare: 0.3 });

  k.move([0, 0, 0], (s) => ({ slide: [0, 0, slid(s)] }), () => {
    const skin = armoured(k, [[MOUTH + 0.1, cutBox(3.9, 6, 1.3)], [-24, cutBox(8.6, 8.4, 2.5)], [TAIL, cutBox(9.6, 9, 2.7)]], { across: 2, long: 6.4, salt: 15, of: RED, small: 0.08, rise: 0.16, gone: 0.01, ends: [null, null] });
    // It is hollow: a lip at its mouth, its dark inside, and a ring at its rear edge.
    loft(k, [[MOUTH - 0.05, cutBox(3.45, 5.5, 1.1)], [MOUTH + 0.1, cutBox(3.9, 6, 1.3)]], { paint: () => 'metal', ends: [null, null] });
    k.turned(([x, y, z]) => [-x, y, z], () => loft(k, [[MOUTH, cutBox(3.45, 5.5, 1.1)], [MOUTH + 5, cutBox(5.2, 6.2, 1.6)], [MOUTH + 15, cutBox(8, 7.8, 2.3)], [TAIL, cutBox(9, 8.4, 2.5)]], { paint: () => 'soot', ends: [null, null] })); // (turned inside out)
    loft(k, [[TAIL, cutBox(9.6, 9, 2.7)], [TAIL + 0.1, cutBox(5.8, 5.8, 1.4)]], { paint: () => 'dark', ends: [null, null] });
    for (let j = 0; j < 8; j++) { panel(k, skin, j, [MOUTH + 0.2, MOUTH + 2.2], [0, 1], { rise: 0.42, paint: 'metal' }); panel(k, skin, j, [TAIL - 2.6, TAIL - 0.2], [0, 1], { rise: 0.5, paint: 'dark' }); } // its lips
    warn(k, skin, 2, [-9.4, -7], [0.05, 0.95]); warn(k, skin, 6, [-9.4, -7], [0.05, 0.95]);
    panel(k, skin, 2, [-23, -14], [0.12, 0.62], { rise: 0.4, paint: 'iron', cut: 0.08 }); panel(k, skin, 2, [-20, -18], [0.12, 0.62], { rise: 0.5, paint: 'keen' }); // a plate off somebody's navy
    panel(k, skin, 0, [-31, -24], [0.3, 0.95], { rise: 0.4, paint: 'bar', cut: 0.08 });
    // Its bridge rides on it, low.
    const house = armoured(k, [[-20, cutBox(1.6, 0.6, 0.2, -1.5, 9)], [-16.5, cutBox(3.2, 1.9, 0.6, -1.5, 10)], [-8, cutBox(3.4, 2.1, 0.6, -1.5, 10.2)]], { faces: [0, 1, 2, 6, 7], across: 1, long: 3, salt: 3, of: STEEL, small: 0.3 });
    for (const j of [2, 6]) panel(k, house, j, [-16.2, -9], [0.3, 0.8], { rise: 0.2, paint: 'heat' }); box(k, [4.2, 0.8, 0.5], [-1.5, 10.7, -17], 'heat', { cut: 0 });
    for (const j of [1, 7]) lights(k, skin, j, 0.5, [-30, -11], { gap: 2, wide: 0.7, tall: 0.35, off: 0.3, on: 0.7, salt: j });
    if (fins) FINS.forEach((_, i) => sheathFin(k, i));
  }, { far: true, name: 'skin' });

  GUNS.forEach(({ kind, at: foot, up, s, z }, i) => {
    k.rod([0, 0, z], up.map((v, c) => v * 3.6 + (c === 2 ? z : 0)), 2.1, { seg: 8, paint: 'dark' });
    const clear = 0.5 + 0.22 * (z + 24) / 14 + 0.02 * i; // each rises once the skin is past it
    stolen(k, kind, foot, { up, s, name: `gun ${i + 1}`, pose: (q) => ({ slide: up.map((v) => v * -5.6 * (1 - ease(q.act ?? 0, clear, clear + 0.16))) }) });
  });
}
