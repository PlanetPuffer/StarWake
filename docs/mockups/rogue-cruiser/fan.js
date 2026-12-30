// D, the blade: shut, a flat hull with the thick slabs of its engines' cowling laid closed. To run it throws them open in a ring
// behind its cleaver of a bow, and the heat of three engines too big for it climbs through them. Guns out of three navies stand before them.
import { RED, STEEL, armoured, box, engine, lights, panel, pipes, sec, warn } from './parts.js';
import { slab, stolen, turnTo } from './hot.js';

const unit = (v) => { const l = Math.hypot(...v); return v.map((x) => x / l); };
/** The slabs, all the way round from under the hull: how long, how wide, what is wrong with one. */
const SLABS = [[43, 11], [38, 7], [41, 7.4], [45, 11.6], [47, 12], null, [39, 7.2, { of: 'iron', cool: 0.1 }], [41, 10.6]];
const ANGLE = (i) => -Math.PI + 0.35 + (2 * Math.PI * i) / SLABS.length, Z = -4;
/** Its guns: what kind, how far round from the top. They swing abeam, left or right, or all look ahead. */
export const GUNS = [['compact', 0.62], ['hegemony', 1.2], ['bloom', 1.82], ['hegemony', -0.62], ['bloom', -1.2], ['compact', -1.82]].map(([kind, a]) => ({ kind, a, at: [Math.sin(a) * 13.6, Math.cos(a) * 8.6, -13 - Math.abs(Math.cos(a)) * 5], up: unit([Math.sin(a), Math.cos(a) * 1.3, 0]), s: 2 }));

export function fan(k) {
  // The knife: broad, thin, ground to a point on one side.
  const bow = armoured(k, [[-58, sec(0.6, 0.7, -0.9, { hi: 0.1, lo: -0.2, x: -9.2 })], [-37, sec(9.2, 2.6, -2.8, { d: 0.6, f: 0.55, hi: 0.2, lo: -0.3, x: -0.4 })], [-26, sec(9.6, 3.4, -3.6, { d: 0.55, f: 0.5, hi: 0.3, lo: -0.4 })]], { faces: [0, 1, 3, 4, 5, 7], across: 3, long: 5, salt: 4, of: RED, small: 0.1, rise: 0.14, gone: 0.02 });
  for (const j of [0, 1, 3, 4, 5, 7]) panel(k, bow, j, [-57.8, -37.2], [0.02, 0.98], { rise: 0.16, paint: 'accent' });
  for (const j of [1, 3]) panel(k, bow, j, [-57, -27], j === 1 ? [0.66, 0.99] : [0.01, 0.34], { rise: 0.3, paint: 'patch' }); // its one ground edge
  const neck = armoured(k, [[-26, sec(9.6, 3.4, -3.6, { d: 0.55, f: 0.5, hi: 0.3, lo: -0.4 })], [-12, sec(12, 5, -4.6, { d: 0.6, f: 0.6, hi: 0.6, lo: -0.6 })], [-3, sec(12.4, 6.4, -5.4, { d: 0.62, f: 0.62, hi: 1, lo: -1 })]], { across: 3, long: 4, salt: 8, of: STEEL, small: 0.4 });
  warn(k, neck, 0, [-24.6, -22.8], [0.03, 0.97]);
  for (const j of [1, 7]) lights(k, neck, j, 0.5, [-24, -13], { gap: 1.2, wide: 0.6, tall: 0.3, off: 0.24, on: 0.75, salt: j });
  // The bridge, a slit low on the knife's deck, off to the left.
  const house = armoured(k, [[-34, sec(1.6, 3.6, 1.5, { x: -3, d: 0.6, f: 1, hi: 2.6, lo: 2 })], [-31, sec(2.6, 5.2, 1.5, { x: -3, d: 0.7, f: 1, hi: 4.2, lo: 2 })], [-23, sec(2.8, 5.4, 1.5, { x: -3, d: 0.7, f: 1, hi: 4.4, lo: 2 })]], { faces: [0, 1, 2, 6, 7], across: 1, long: 2.8, salt: 3, of: STEEL, small: 0.4 });
  for (const j of [1, 7]) panel(k, house, j, [-31, -24], [0.2, 0.8], { rise: 0.18, paint: 'heat' });
  box(k, [2.6, 0.8, 0.5], [-3, 3.9, -32.9], 'heat', { cut: 0 });

  // The collar the slabs swing on, and the frame that holds the engines behind it.
  const oval = (w, h) => Array.from({ length: 12 }, (_, i) => { const a = -(i + 0.5) / 12 * Math.PI * 2; return [Math.sin(a) * w, 0.6 + Math.cos(a) * h]; });
  armoured(k, [[-8, oval(12.4, 6.6)], [-6.4, oval(14, 7.8)], [-1.6, oval(14, 7.8)], [0, oval(12.6, 6.8)]], { across: 1, long: 5, salt: 60, of: [['metal', 0.8], ['mark', 0.2]], small: 0, rise: 0.2, gone: 0.04, ends: ['dark', 'soot'] });
  armoured(k, [[-1, sec(9, 4, -4)], [22, sec(8, 3, -5)], [38, sec(5, 1, -4)]], { across: 2, long: 4, salt: 12, of: STEEL, small: 0.6 });
  const lit = { core: 'lamp', flue: ['mark', 'vein', 'fibre'], hood: STEEL, trim: 'metal' };
  engine(k, [0, 0.6], [3, 57], 7.8, { ...lit, salt: 31, bare: 0.3 });
  for (const s of [1, -1]) {
    engine(k, [s * 14.4, -0.4], [13, 56], 7, { ...lit, salt: s > 0 ? 47 : 71, bare: s > 0 ? 0.22 : 0.3 });
    for (const z of [13, 32]) box(k, [8, 3.4, 5], [s * 8.4, -1.6, z], 'dark', { cut: 0.8 });
    pipes(k, [[s * 4, 6.6, -1], [s * 9.6, 6.6, 4], [s * 12, 5.6, 12]], 0.5, 3, { paint: 'vein', side: [0.4, 0.4, 0] });
  }

  SLABS.forEach((one, i) => {
    const a = ANGLE(i), o = [Math.sin(a), Math.cos(a), 0], t = [Math.cos(a), -Math.sin(a), 0], at = [o[0] * 13.4, 0.6 + o[1] * 7.4, Z];
    if (!one) { const stump = o.map((v, c) => v * 0.93 + (c === 2 ? 0.36 : 0)); k.rod(at, at.map((v, c) => v + stump[c] * 5), 1.5, { r1: 1.1, seg: 6, paint: 'dark' }); k.rod(at.map((v, c) => v + stump[c] * 4), at.map((v, c) => v + stump[c] * 6.4 + t[c] * 0.6), 0.7, { r1: 0.2, seg: 5, paint: 'vein' }); return; }
    const [long, wide, more] = one, lay = i % 2 ? 1.5 : 0;
    const shut = unit([o[0] * 22.6 - at[0] + o[0] * lay, 0.6 + o[1] * 9 - at[1] + o[1] * lay, 27]), lean = 0.95 + 0.08 * Math.sin(i * 2.3), open = unit([o[0], o[1], lean]);
    const n0 = o, pitch = 0.22, n1 = [0, 1, 2].map((c) => (c === 2 ? 1 : 0) * Math.cos(pitch) - o[c] * lean * Math.cos(pitch) + t[c] * Math.sin(pitch));
    const flat = (d, n) => { const q = d.reduce((s, v, c) => s + v * n[c], 0); return unit(n.map((v, c) => v - q * d[c])); };
    const from = [shut, flat(shut, n0)], to = [open, flat(open, n1)];
    k.move(at, (s) => ({ turn: turnTo(from, to, s.act ?? 0) }), () => {
      const R = [from[1][1] * from[0][2] - from[1][2] * from[0][1], from[1][2] * from[0][0] - from[1][0] * from[0][2], from[1][0] * from[0][1] - from[1][1] * from[0][0]];
      k.turned(([x, y, z]) => [0, 1, 2].map((c) => at[c] - R[c] * x + from[1][c] * y - from[0][c] * z), () => slab(k, { long, root: 5.4, wide, salt: i, ...more }));
    }, { far: true, name: `slab ${i + 1}` });
  });

  GUNS.forEach(({ kind, at, up, s, a }, i) => {
    const foot = at.map((v, c) => v - up[c] * 6); k.rod(foot, at.map((v, c) => v - up[c] * 0.8), 2.3, { r1: 1.7, seg: 10, paint: 'dark' });
    // Those on top turn on their feet; those on the flanks lift over to look straight out.
    const side = Math.abs(a) > 1, way = [Math.sign(a), 0, side ? -0.25 : -0.12], lean = way.reduce((q, w, c) => q + w * up[c], 0);
    const aimed = side ? [unit(way), [0, 1, 0]] : [unit(way.map((v, c) => v - up[c] * lean)), up];
    stolen(k, kind, at, { up, s, name: `gun ${i + 1}`, pose: (q) => ({ slide: up.map((v) => v * -3 * (1 - (q.act ?? 0))), turn: turnTo([[0, 0, -1], up], aimed, q.aim ?? 0) }) });
  });
}
