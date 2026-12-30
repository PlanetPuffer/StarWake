// E, the split: shut, one long narrow hull. It runs you down and parts lengthwise into two whole prows on one spine, one going by on each
// side of you. Each has its own nose, bridge and little engine; the guns stand in the raw faces where the two were joined.
import { RED, STEEL, armoured, box, cutBox, engine, lights, louvres, panel, pipes } from './parts.js';
import { stolen, turnTo } from './hot.js';

export const PART = 18; // how far each goes out from the middle
const FLOOR = 3.2; // how deep the gun deck lies in the face
/** Its guns, for each side (1 right, -1 left): what kind, how far along. They look ahead and across, so what misses you goes out past the other nose. */
export const GUNS = [[1, 'hegemony', -33], [1, 'compact', -17], [1, 'bloom', -4], [-1, 'bloom', -26], [-1, 'hegemony', -14], [-1, 'compact', 0]].map(([side, kind, z]) => ({ side, kind, z, s: 2.15, y: side * 2 - 2.4 }));
export const AIM = 0.62; // how far round they look (radians from straight ahead)

/** One prow. `s` the side it goes to, its raw face at x = 0 looking back across; `z0` its nose, `tail` how far aft its cheek runs. */
function prow(k, s, z0, tail) {
  const y0 = s * 2, o = (w, top, foot, { deep = FLOOR, lip = 1.7 } = {}) => { // the outer flank bulges; the inner face is a trough between two lips
    const p = [[0, top], [w * 0.62, top], [w, top * 0.42], [w, foot * 0.36], [w * 0.55, foot], [0, foot], [0, foot + lip], [deep, foot + lip], [deep, top - lip], [0, top - lip]].map(([x, y]) => [x * s, y + y0]); return s > 0 ? p : p.toReversed(); };
  const face = (j) => (s > 0 ? j : [8, 7, 6, 5, 4, 3, 2, 1, 0, 9][j]);
  const of = s > 0 ? RED : STEEL, faces = [0, 1, 2, 3, 4].map(face); // one half red, one bare: shut, the join shows
  const nose = armoured(k, [[z0, o(0.7, -1.6, -4.4, { deep: 0.3, lip: 0.4 })], [z0 + 9, o(4.2, 3.2, -6.6, { deep: 0.8, lip: 0.8 })], [z0 + 19, o(7, 7, -7.6, { deep: 1.4, lip: 1 })], [z0 + 20.5, o(7.3, 7.2, -7.7)]], { faces, across: 2, long: 5.4, salt: 5 + s, of, small: 0.12, rise: 0.14, gone: 0.02, ends: ['metal', 'dark'] });
  const mid = armoured(k, [[z0 + 20.5, o(7.3, 7.2, -7.7)], [-14, o(8.4, 8, -8)], [6, o(8.4, 8, -8)]], { faces, across: 2, long: 4.8, salt: 15 + s, of, small: 0.3 });
  for (const j of [1, 2, 3]) panel(k, nose, face(j), [z0 + 0.4, z0 + 5], [0.02, 0.98], { rise: 0.3, paint: 'patch' }); // its stem, ground bare
  for (const j of [0, 1, 2, 3]) panel(k, mid, face(j), [-9, -7], [0, 1], { rise: 0.45, paint: 'mark' });
  for (const z of [-3, 1.4]) louvres(k, mid, face(2), [z, z + 3.6], [0.15, 0.85], 5, 0.4);
  lights(k, mid, face(3), 0.5, [z0 + 22, -10], { gap: 1.4, wide: 0.6, tall: 0.3, off: 0.26, on: 0.6, salt: s + 4 });
  // Its bridge: a slit on its shoulder.
  const house = armoured(k, [[z0 + 20, cutBox(1.4, 0.8, 0.3, s * 3.4, y0 + 7.6)], [z0 + 22.5, cutBox(2, 1.5, 0.5, s * 3.4, y0 + 8.4)], [z0 + 30, cutBox(2, 1.5, 0.5, s * 3.4, y0 + 8.6)]], { faces: [0, 1, 2, 6, 7], across: 1, long: 2.8, salt: 3, of: STEEL, small: 0.3 });
  for (const j of [2, 6]) panel(k, house, j, [z0 + 22.6, z0 + 29], [0.25, 0.85], { rise: 0.18, paint: 'heat' }); box(k, [2.6, 0.7, 0.4], [s * 3.4, y0 + 8.7, z0 + 21.2], 'heat', { cut: 0 });
  // The cheek that wraps the engine when it is shut, and an engine of its own.
  const cheek = (x, h) => { const p = [[9.4, h], [x, h * 0.6], [x, -h * 0.6], [9.4, -h]].map(([a, b]) => [a * s, b + y0 * 0.6]); return s > 0 ? p : p.toReversed(); };
  armoured(k, [[5.6, cheek(9.8, 6)], [11, cheek(12.4, 7)], [tail - 6, cheek(12.4, 6)], [tail, cheek(11, 4)]], { across: 2, long: 4.4, salt: 33 + s, of, small: 0.4 });
  box(k, [5, 12, 3], [s * 7.4, y0 * 0.8, 5.6], 'dark', { cut: 0.8 });
  engine(k, [s * 14.6, y0 * 0.6], [tail - 26, tail + 4], 3.9, { throat: 'fibre', spokes: 5, salt: 41 + s, core: 'vein', flue: ['mark', 'fibre', 'metal'], bare: 0.2, hood: STEEL, trim: 'metal' });
  // The raw face: ribs, a lit deck, pipes, and hazard paint along the edge that shuts on the other.
  for (let z = z0 + 22, i = 0; z < 5; z += 4.2, i++) box(k, [1.5, 12.6, 0.8], [s * (FLOOR - 0.5), y0, z], i % 4 === 1 ? 'mark' : 'metal', { cut: 0.15 });
  for (const [y, paint] of [[y0 + 5.2, 'vein'], [y0 - 5.6, 'lamp']]) k.rod([s * 2.2, y, z0 + 21.5], [s * 2.2, y, 5], 0.55, { seg: 8, paint }); // what cools the engine runs through here
  for (const y of [y0 + 6.2, y0 - 6.7]) for (const [a, b] of [[z0 + 21, -16], [-15, 4]]) box(k, [0.5, 0.7, b - a], [s * 0.15, y, (a + b) / 2], 'metal', { cut: 0.1 });
  pipes(k, [[s * 2.1, y0 + 3.2, z0 + 21.5], [s * 2.1, y0 + 3.2, 4]], 0.24, 2, { side: [0, 1, 0] });
}

export function split(k) {
  // The spine: what they part from, with the great engine behind it.
  armoured(k, [[-5, cutBox(0.5, 1.6, 0.3)], [5, cutBox(2.4, 5, 1)], [10, cutBox(8.4, 7.4, 2.2)], [22, cutBox(8.4, 7.4, 2.2)], [26, cutBox(6, 6, 2)]], { across: 2, long: 4, salt: 2, of: [['dark', 0.6], ['body', 0.4]], small: 0.5 });
  engine(k, [0, 0], [22, 60], 8.8, { salt: 31, core: 'lamp', flue: ['mark', 'vein', 'fibre'], bare: 0.3, hood: STEEL, trim: 'metal' });
  for (const s of [1, -1]) {
    k.move([0, 0, 0], (q) => ({ slide: [s * PART * (q.act ?? 0), 0, 0] }), () => {
      prow(k, s, s > 0 ? -58 : -47, s > 0 ? 34 : 46);
      for (const [z, y] of s > 0 ? [[12, 3.6], [19, -3.6]] : [[12, -3.6], [19, 3.6]]) { box(k, [20, 4.6, 5], [s * 1, y, z], 'metal', { cut: 0.5 }); for (const x of [-2, 3]) box(k, [1.2, 4.9, 5.3], [s * x, y, z], 'mark', { cut: 0.4 }); } // the rams it goes out on
      GUNS.filter((g) => g.side === s).forEach(({ kind, z, y, s: size }, i) => stolen(k, kind, [s * (FLOOR - 0.4), y, z], { s: size, up: [0, 1, 0], name: `gun ${s > 0 ? 'right' : 'left'} ${i + 1}`, pose: (q) => ({ turn: turnTo([[0, 0, -1], [0, 1, 0]], [[-s * Math.sin(AIM), 0, -Math.cos(AIM)], [0, 1, 0]], q.aim ?? 0) }) }));
      for (const g of GUNS.filter((v) => v.side === s)) box(k, [5.4, 1.4, 6], [s * (FLOOR - 1), g.y - 1.9, g.z], 'dark', { cut: 0.4 });
    }, { far: true, name: s > 0 ? 'right prow' : 'left prow' });
  }
}
