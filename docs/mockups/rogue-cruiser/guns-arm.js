// K, the long arm: a red blade as long as half the ship lies shut along its right flank, the ship itself whole beside it. It swings out from its heel, ahead of the engines, and
// stands abeam with its inner face to you: the stolen guns rise out of that. On the other side three heat fins open to hold it straight.
import { RED, STEEL, armoured, box, cutBox, engine, lights, louvres, panel, pipes, warn } from './parts.js';
import { stolen, turnTo } from './hot.js';
import { ease, fin } from './guns-fins.js';

const HEEL = [9, 0, 11], WIDE = 1.5; // what it swings on, and how far (radians)
const FLOOR = 8.4; // how far out the gun deck lies; the face itself is at 4
/** Its guns, one of each navy's: what kind, how far along, which way it lies when it is shut in (1 aft). */
export const GUNS = [['hegemony', -5.5, -1], ['bloom', -19, 1], ['compact', -32, 1]].map(([kind, z, lying]) => ({ kind, z, lying, s: 3.6, at: [FLOOR - 3.4, 0, z] }));
export const swung = (s) => WIDE * ease(s.act ?? 0, 0, 0.7);
/** A place on the arm (as it lies shut) once it has swung. */
export const out = ([x, y, z], a = WIDE) => { const c = Math.cos(a), n = Math.sin(a), [dx, dz] = [x - HEEL[0], z - HEEL[2]]; return [HEEL[0] + dx * c - dz * n, y, HEEL[2] + dx * n + dz * c]; };
export const FINS = [[0.62, 27, 6.4], [0, 32, 7], [-0.62, 27, 6.4, true]].map(([a, long, wide, spent], i) => ({ long, wide, spent, way: [-Math.cos(a), Math.sin(a), 0.3], at: [-9.4, (1 - i) * 5.6, 1] }));

export function arm(k) {
  // The hull: narrow, whole in itself, set over to the left, and raw down the side the arm lies on.
  const body = (w, h, x = -3.4) => cutBox(w, h, Math.min(w, h) * 0.3, x, 0);
  const hull = armoured(k, [[-58, body(0.5, 1.2, 0.8)], [-49, body(3.4, 3.8, -0.4)], [-34, body(5.2, 6.2, -2.8)], [-16, body(5.8, 7.2)], [28, body(6, 7.6)]], { faces: [0, 1, 3, 4, 5, 6, 7], across: 2, long: 4.6, salt: 12, of: STEEL, small: 0.3 });
  for (const j of [5, 6, 7]) panel(k, hull, j, [-22, -19.6], [0, 1], { rise: 0.4, paint: 'mark' });
  lights(k, hull, 7, 0.5, [-32, -3], { gap: 1.8, wide: 0.7, tall: 0.35, off: 0.26, on: 0.7, salt: 4 });
  panel(k, hull, 6, [-15, -7], [0.1, 0.7], { rise: 0.36, paint: 'iron', cut: 0.08 }); panel(k, hull, 6, [-12.4, -10.6], [0.1, 0.7], { rise: 0.46, paint: 'keen' });
  // Its bare side: ribs, and the heat of the works between them.
  for (let z = -31, i = 0; z < 4; z += 5, i++) box(k, [1.4, 9.6, 1.1], [2.6, 0, z], i % 3 === 1 ? 'mark' : 'metal', { cut: 0.2 });
  for (const [y, paint] of [[2.6, 'lamp'], [-2.6, 'vein']]) k.rod([2.4, y, -32], [2.4, y, 5], 0.95, { seg: 8, paint });
  pipes(k, [[2.6, 0.5, -32], [2.6, 0.5, 5]], 0.35, 3, { side: [0, -1, 0] });
  const house = armoured(k, [[-25, cutBox(1.4, 0.8, 0.3, -4.6, 6.6)], [-21, cutBox(2.8, 2, 0.6, -4.6, 8)], [-11, cutBox(3, 2.2, 0.6, -4.6, 8.4)]], { faces: [0, 1, 2, 6, 7], across: 1, long: 3, salt: 3, of: STEEL, small: 0.3 });
  for (const j of [2, 6]) panel(k, house, j, [-20.6, -12], [0.3, 0.8], { rise: 0.2, paint: 'heat' }); box(k, [3.6, 0.8, 0.5], [-4.6, 8.9, -21.6], 'heat', { cut: 0 });
  louvres(k, hull, 0, [8, 20], [0.2, 0.8], 6, 0.4);
  const lit = { core: 'lamp', flue: ['mark', 'vein', 'fibre'], hood: STEEL, trim: 'metal' };
  engine(k, [-1, 3.6], [24, 58], 10, { ...lit, salt: 31, bare: 0.28 });
  engine(k, [-13.6, -7.6], [28, 54], 6.6, { ...lit, salt: 47, bare: 0.24 });
  engine(k, [13.4, -5.6], [25, 55], 7.2, { ...lit, salt: 71, bare: 0.24, of: [['bar', 0.65], ['dark', 0.2], ['patch', 0.15]] }); // one off a Hegemony ship

  // The heel: two great cheeks and a pin.
  for (const y of [9.4, -9.4]) { box(k, [15, 2.6, 13], [5, y, 13], 'dark', { cut: 0.9 }); box(k, [3, 3, 13.4], [1, y, 13], 'mark', { cut: 0.5 }); }
  k.drum([HEEL[0], -HEEL[2]], [[-11.6, 0.01, 0.01, 'metal'], [-11.6, 3, 3, 'metal'], [11.6, 3, 3, 'metal'], [11.6, 0.01, 0.01, 'metal']], { stand: [0, 0], seg: 18, both: false });

  k.move(HEEL, (s) => ({ turn: [0, -swung(s), 0] }), () => {
    // Its section: red armour outside, and a deep trough to the inside, where the guns lie.
    const o = (x1, top, foot, lip = 1.9, deep = FLOOR) => [[4, top], [x1 - 2.4, top], [x1, top * 0.5], [x1, foot * 0.5], [x1 - 2.4, foot], [4, foot], [4, foot + lip], [deep, foot + lip], [deep, top - lip], [4, top - lip]];
    const faces = [0, 1, 2, 3, 4], nose = armoured(k, [[-52, o(6.6, -2.6, -4.6, 0.5, 4.3)], [-44, o(9.6, 3, -7, 1.2, 5.2)], [-39, o(11.6, 6.4, -7.8, 1.9, 7)]], { faces, across: 2, long: 5, salt: 5, of: RED, small: 0, rise: 0.16, gone: 0, ends: ['dark', 'dark'] });
    const mid = armoured(k, [[-39, o(11.6, 6.4, -7.8, 1.9, 7)], [-31, o(13, 7.8, -8)], [4, o(13.6, 8, -8)]], { faces, across: 2, long: 6.4, salt: 15, of: RED, small: 0.1 });
    for (const j of [1, 2, 3]) panel(k, nose, j, [-51.8, -46.4], [0.02, 0.98], { rise: 0.3, paint: 'body' }); // its ground point
    for (const j of [5, 6, 7, 8, 9]) panel(k, nose, j, [-43.6, -39.2], [0.02, 0.98], { rise: 0.12, paint: 'accent' }); panel(k, mid, 7, [-38.6, 3.6], [0.02, 0.98], { rise: 0.15, paint: 'accent' }); // the deck
    armoured(k, [[4, cutBox(4.6, 7.8, 1.2, 9, 0)], [16, cutBox(4.2, 7.8, 1.6, 9, 0)]], { across: 2, long: 4, salt: 3, of: STEEL, small: 0.3 }); // round the pin
    for (const j of [0, 1, 2, 3, 4]) panel(k, mid, j, [1, 3.6], [0, 1], { rise: 0.5, paint: 'mark' });
    for (const j of [5, 9]) { panel(k, mid, j, [-38.6, -4], [0.03, 0.97], { rise: 0.2, paint: 'accent' }); warn(k, mid, j, [-3.6, 0.6], [0.05, 0.95]); } // the lips that shut on the hull
    panel(k, mid, 2, [-24, -13], [0.1, 0.8], { rise: 0.42, paint: 'bar', cut: 0.08 });
    for (const y of [4.7, -4.9]) k.rod([FLOOR - 1.4, y, -38], [FLOOR - 1.4, y, 3], 0.8, { seg: 8, paint: 'vein' });
    GUNS.forEach(({ kind, z, s, at, lying }, i) => {
      box(k, [3.6, 9, 10], [FLOOR - 1.8, 0, z], 'metal', { cut: 0.6 });
      const up = [-1, 0, 0], c = Math.cos(WIDE), n = Math.sin(WIDE), ahead = [-n, 0, -c]; // straight ahead, as the arm has it when it is out
      const rise = (q) => ease(q.act ?? 0, 0.62 + i * 0.06, 0.8 + i * 0.06);
      stolen(k, kind, at, { up, ahead: [0, 0, lying], s, name: `gun ${i + 1}`, pose: (q) => ({ slide: [2.3 * (1 - rise(q)), 0, 0], turn: turnTo([[0, 0, lying], up], [ahead, [c, 0, -n]], rise(q)) }) });
    });
  }, { far: true, name: 'arm' });
  FINS.forEach(({ long, wide, spent, way, at }, i) => fin(k, { at, shut: [[0, 0, 1], [-1, 0, 0]], open: [way, [0, 0, -1]], when: (s) => ease(s.act ?? 0, 0.15, 0.75), long, wide, spent, salt: i, name: `fin ${i + 1}` }));
}
