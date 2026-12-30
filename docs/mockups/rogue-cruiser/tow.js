// F, engines first: three great engines out ahead on heavy arms, and between their fires the long lean hull they drag, with its guns
// round its tail. Shut, the engines lie back round it, cold, its waist hid between them; to run they shoot out ahead on their arms and bare it.
import { IVORY, RED, STEEL, armoured, beam, box, cutBox, engine, lights, panel, pipes } from './parts.js';
import { heated, stolen, turnTo } from './hot.js';

/** The engines: which way out, how far, how large, nose and tail. */
export const PULL = [{ a: 0, out: 20, r: 10, z: [-56, -14] }, { a: 2.15, out: 21, r: 8.2, z: [-50, -14] }, { a: -2.15, out: 21, r: 8.2, z: [-53, -14] }];
const HINGE = 2, TAIL = 44, BACK = 25, IN = 4.4; // where the arms hold; how far aft and how far in the engines lie shut
/** The guns round its tail, between the fires: which way out. */
export const GUNS = [['hegemony', Math.PI], ['compact', 1.05], ['bloom', -1.05]].map(([kind, a]) => ({ kind, a, up: [Math.sin(a), Math.cos(a), 0], at: [Math.sin(a) * 9.6, Math.cos(a) * 9.6, TAIL - 1], s: 2.7 }));

export function tow(k) {
  // The hull: lean, ribbed, its three flanks that face the fires laid with shields that take their heat.
  const tri = (r, c = 0.62) => Array.from({ length: 6 }, (_, i) => { const j = Math.floor(i / 2), a = -(j * 2.0944 + (i % 2 ? c : -c)); return [Math.sin(a) * r, Math.cos(a) * r]; });
  armoured(k, [[-20, tri(1.2)], [-10, tri(4)], [0, tri(6)], [10, tri(6)]], { across: 2, long: 4, salt: 3, of: STEEL, small: 0.3, ends: ['metal', 'dark'] });
  const shaft = armoured(k, [[10, tri(5.4)], [34, tri(4.4)]], { across: 1, long: 4, salt: 9, of: STEEL, small: 0.4, gone: 0.05 });
  for (const j of [0, 2, 4]) for (let i = 0; i < 6; i++) panel(k, shaft, j, [10.4 + i * 3.9, 13.6 + i * 3.9], [0.02, 0.98], { rise: 0.7 + 0.2 * (i % 2), paint: heated(0.1 + i * 0.13) });
  for (const j of [1, 3, 5]) lights(k, shaft, j, 0.5, [11, 33], { gap: 1.3, wide: 0.7, tall: 0.4, off: 0.24, on: 0.8, salt: j });
  // The bridge, tucked up behind the shoulder the top arm swings from.
  const house = armoured(k, [[-15, cutBox(1, 0.7, 0.3, 0, -3.4)], [-12, cutBox(2.2, 1.6, 0.5, 0, -5)], [-3, cutBox(2.4, 1.8, 0.5, 0, -6.4)]], { faces: [2, 3, 4, 5, 6], across: 1, long: 3, salt: 7, of: STEEL, small: 0.2 });
  for (const j of [2, 6]) panel(k, house, j, [-11.6, -3.8], [0.2, 0.8], { rise: 0.18, paint: 'heat' }); box(k, [3, 0.9, 0.5], [0, -4.6, -13.6], 'heat', { cut: 0 });

  // The tail: a red block, heavier than the hull before it, that swings wide in a turn; a gun on each of its three flats.
  const hex = (r) => Array.from({ length: 6 }, (_, i) => { const a = -(i + 0.5) / 6 * Math.PI * 2; return [Math.sin(a) * r, Math.cos(a) * r]; });
  const block = armoured(k, [[31, hex(5)], [36, hex(9.4)], [52, hex(9.8)], [57, hex(7)]], { across: 2, long: 4.4, salt: 21, of: RED, small: 0.2, ends: ['dark', 'dark'] });
  for (let j = 0; j < 6; j++) panel(k, block, j, [50, 51.6], [0, 1], { rise: 0.34, paint: 'metal' });
  for (const j of [0, 2, 4]) for (const x of [-1, 1]) { const a = -((j + 1) / 6) * Math.PI * 2, o = [Math.sin(a), Math.cos(a)]; k.bell([o[0] * 5 - o[1] * x * 2, o[1] * 5 + o[0] * x * 2, 59], 1.5, 1.5, { both: false, still: true, long: 1, seg: 12 }); }

  PULL.forEach(({ a, out, r, z }, i) => {
    const o = [Math.sin(a), Math.cos(a), 0], hinge = [o[0] * 4, o[1] * 4, HINGE];
    k.move(hinge, (s) => { const t = 1 - (s.act ?? 0); return { slide: [-o[0] * IN * t, -o[1] * IN * t, BACK * t] }; }, () => {
      const c = [o[0] * out, o[1] * out];
      engine(k, c, z, r, { salt: 31 + i * 16, core: 'lamp', flue: ['mark', 'vein', 'fibre'], bare: 0.26, of: i === 1 ? IVORY : STEEL, hood: i === 1 ? IVORY : STEEL, trim: i === 1 ? 'keen' : 'metal', spokes: 3, throat: 'fibre' });
      for (const [z0, z1, w] of [[-20, HINGE, 4.6], [-35, HINGE - 8, 2.8]]) beam(k, [o[0] * (out - r * 0.9), o[1] * (out - r * 0.9), z0], [o[0] * (z1 < 0 ? 5 : 3.4), o[1] * (z1 < 0 ? 5 : 3.4), z1], w, w > 3 ? 2.7 : 1.7, { w1: w * 0.8, up: o, of: [['metal', 0.7], ['body', 0.3]], small: 0.3, salt: i * 9 + w, across: 2 });
      pipes(k, [[o[0] * (out - r), o[1] * (out - r), z[0] + 12], [o[0] * (out - r - 1.4), o[1] * (out - r - 1.4), -30], [o[0] * 9, o[1] * 9, -6]], 0.4, 3, { side: [o[1], -o[0], 0] });
      k.rod([o[0] * 4 - o[1] * 3.6, o[1] * 4 + o[0] * 3.6, HINGE], [o[0] * 4 + o[1] * 3.6, o[1] * 4 - o[0] * 3.6, HINGE], 2.1, { seg: 14, paint: 'mark' });
    }, { far: true, name: `engine ${i + 1}` });
  });
  GUNS.forEach(({ kind, at, up, s }, i) => stolen(k, kind, at, { up, s, name: `gun ${i + 1}`, pose: (q) => aimed(q, up) }));
}
/** Its guns look ahead at rest; `aim` 1 swings all to its right, -1 to its left, each about its own foot. */
function aimed(q, up) {
  const t = q.aim ?? 0, way = [Math.sign(t) || 1, 0, -0.35], lean = way.reduce((s, v, c) => s + v * up[c], 0), flat = way.map((v, c) => v - up[c] * lean * 0.8);
  return { turn: turnTo([[0, 0, -1], up], [flat, up], Math.abs(t)) };
}
