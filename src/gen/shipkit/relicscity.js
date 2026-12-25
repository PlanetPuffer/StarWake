// The city's landmarks, drawn into a kit as relics.js draws the desert's and the ocean's: the arcology, the bowl and the split tower.
// What is lit of them is `lamp`: a line under a deck's or a tier's edge, the cut of the split tower, a few windows, and little else. gen/relicscity.js says where each
// stands and what it is solid with: whatever is drawn here has its solid there.
import { onRing, round } from '../relickit.js';
import { ARC, BLADE, BOWL, FINS, GATES, SPLIT, SPOKES, rimAt, roofAt, tierAt, twist, wallAt } from '../relicscity.js';

const TAU = Math.PI * 2, SEG = 72;
const each = (n, f) => { for (let i = 0; i < n; i++) f(i); };

/** A skin swept round Y through `rows` ([(a) => [height, how far out] at angle `a`, the paint of the band that follows]), outside where they rise, inside where they fall. */
function swept(k, rows) {
  const long = [0], at = rows.map(([f]) => f(0));
  for (let i = 1; i < rows.length; i++) long.push(long[i - 1] + Math.max(0.01, Math.hypot(at[i][0] - at[i - 1][0], at[i][1] - at[i - 1][1])));
  const row = new Map(long.map((l, i) => [l, rows[i][0]]));
  k.turned(([x, y, z]) => { const a = Math.atan2(-y, x), [h, r] = row.get(z)(a); return onRing(a, r, h); },
    () => k.drum([0, 0], rows.map(([, paint], i) => { const r = Math.max(1, at[i][1]); return [long[i], r, r, paint]; }), { both: false, seg: SEG }));
}

/** A drum stood upright on the middle: `rows` [height, how far out, paint of the band that follows]. */
const stood = (k, rows, seg = 32) => k.drum([0, 0], rows.map(([y, r, paint]) => [y, r, r, paint]), { both: false, seg, stand: [0, 0] });
/** A band round it from `y0` to `y1`, proud of a wall `R` out by `proud`. */
const band = (k, y0, y1, R, proud, paint) => stood(k, [[y0, R - 0.05, paint], [y0, R + proud, paint], [y1, R + proud, paint], [y1, R - 0.05, paint]]);

export const CITY_SHAPES = {
  /**
   * The arcology: a podium with shut gates, three tiers of dwellings with a ledge at every floor or two, a deck at the head of
   * each with its plant and tanks, rooms built out from the flanks, four buttresses up its corners, the ring on its spokes,
   * two decks to land on, and a lantern ringed with blades under the mast.
   */
  arcology(k) {
    const [[y0, r0], [y1], [, r2], [y3]] = ARC.podium;
    stood(k, [[y0, r0, 'dark'], [0.3, r0, 'body'], [y1 - 0.35, r0, 'patch'], [y1, r0, 'patch'], [y1, r2, 'glass'], [y3 - 0.6, r2, 'dark'], [y3 - 0.25, r2, 'patch'], [y3, r2, 'patch'], [y3, ARC.tiers[0][2] - 0.1, 'patch']]);
    for (const a of round(4)) { // gates, shut, and the piers beside them
      const c = Math.cos(a), q = Math.sin(a), o = { both: false, cut: 0 };
      k.turned(([x, y, z]) => [c * x - q * z, y, q * x + c * z], () => {
        k.box([0.12, 1.3, 2.2], [r0 - 0.03, 0.55, 0], { paint: 'soot', ...o });
        k.box([0.16, 0.1, 2.2], [r0 - 0.01, 1.22, 0], { paint: 'lamp', ...o });
        for (const z of [-1.3, 1.3]) k.box([0.3, 1.4, 0.35], [r0 - 0.14, 0.7, z], { paint: 'body', ...o });
      });
    }
    each(24, (i) => { const a = ((i + 0.5) / 24) * TAU; k.rod(onRing(a, r2 + 0.02, y1), onRing(a, r2 + 0.02, y3 - 0.25), 0.09, { seg: 4, paint: 'body' }); });
    // The tiers: glass between walls, a ledge standing out at every other floor, ribs up the upper two.
    ARC.tiers.forEach(([from, to, R], t) => {
      const floors = Math.round((to - from) / 1.25), h = (to - from) / floors, rows = [];
      for (let i = 0; i < floors; i++) { const y = from + i * h; rows.push([y, R, t === 1 ? 'patch' : 'body'], [y + h * 0.55, R, 'glass']); }
      rows.push([to - 0.02, R, 'glass']);
      stood(k, rows);
      for (let i = 1; i < floors; i += 2) band(k, from + i * h - 0.1, from + i * h + 0.04, R, 0.2, 'patch');
      each(t ? 16 : 8, (i) => { const a = ((i + 0.5) / (t ? 16 : 8)) * TAU; k.rod(onRing(a, R + 0.03, from), onRing(a, R + 0.03, to), t ? 0.11 : 0.18, { seg: 4, paint: t === 2 ? 'patch' : 'body' }); });
    });
    // A deck at each tier's head: its slab, a line of light under its edge, a parapet, plant and tanks.
    ARC.decks.forEach(([y, r], t) => {
      const inner = ARC.tiers[t][2] - 0.1;
      stood(k, [[y - 0.55, inner, 'dark'], [y - 0.42, r - 0.18, 'lamp'], [y - 0.34, r - 0.1, 'dark'], [y - 0.3, r, 'body'], [y, r, 'patch'], [y, inner, 'patch']]);
      stood(k, [[y - 0.02, r - 0.2, 'body'], [y + 0.28, r - 0.14, 'patch'], [y + 0.28, r - 0.3, 'body'], [y - 0.02, r - 0.34, 'body']]);
      each(t === 2 ? 3 : 5, (i) => {
        const a = ((i + 0.3) / (t === 2 ? 3 : 5)) * TAU + t, at = onRing(a, (r + (ARC.tiers[t + 1]?.[2] ?? 1.4)) / 2, y + 0.2);
        k.box([0.55, 0.4, 0.8], at, { paint: i % 2 ? 'dark' : 'accent', both: false, rot: [0, -a, 0] });
      });
    });
    // Rooms built out from its flanks, a window in each, one in three of them lit.
    ARC.pods.forEach(([a, y, R], i) => {
      const o = { rot: [0, -a, 0], pivot: onRing(a, R + 0.12, y), both: false };
      k.box([0.68, 0.9, 1.36], onRing(a, R + 0.12, y), { paint: i % 4 === 1 ? 'accent' : 'patch', ...o });
      k.box([0.06, 0.24, 0.9], onRing(a, R + 0.47, y + 0.1), { paint: i % 3 === 0 ? 'lamp' : 'soot', cut: 0, rot: [0, -a, 0], pivot: onRing(a, R + 0.47, y + 0.1), both: false });
    });
    // The buttresses: up its corners from the podium, past the first deck, into the second tier.
    for (const a of FINS) {
      const c = Math.cos(a), s = Math.sin(a), outer = ARC.fin, inner = ARC.finIn;
      k.turned(([x, y, z]) => [c * x + s * y, z, s * x - c * y], () => {
        k.sheet([...outer.map(([r, h]) => [r, h]), [inner, outer.at(-1)[1]], [inner, outer[0][1]]], 0, ARC.thick, { paint: 'body', edge: 'patch', cut: 0.08 });
      });
      for (let i = 1; i < outer.length; i++) k.rod(onRing(a, outer[i - 1][0] - 0.02, outer[i - 1][1]), onRing(a, outer[i][0] - 0.02, outer[i][1]), 0.2, { seg: 6, paint: 'dark' });
    }
    // The ring of dwellings on its spokes, a band of windows round it.
    const { y, r, wide, high } = ARC.ring, rin = r - wide, rout = r + wide;
    stood(k, [[y - high, rin, 'dark'], [y - high, rout - 0.1, 'body'], [y - 0.16, rout, 'glass'], [y + 0.2, rout, 'body'], [y + high, rout - 0.1, 'patch'], [y + high, rin, 'accent'], [y - high, rin, 'accent']], 48);
    each(8, (i) => { const a = ((i + 0.5) / 8) * TAU; k.box([0.06, 0.22, 0.7], onRing(a, rout + 0.01, y + 0.02), { paint: 'lamp', both: false, cut: 0, rot: [0, -a, 0] }); });
    each(16, (i) => { const a = (i / 16) * TAU; k.box([0.2, high * 2.1, 0.22], onRing(a, rout - 0.02, y), { paint: 'dark', both: false, cut: 0, rot: [0, -a, 0] }); });
    for (const a of SPOKES) k.rod(onRing(a, 3.1, y), onRing(a, rin + 0.1, y), 0.3, { seg: 8, paint: 'dark' });
    // Two decks to land on.
    for (const [a, h] of ARC.pads) {
      const [x, , z] = onRing(a, ARC.pad.out, 0), R = ARC.pad.r;
      k.drum([x, 0], [[h - 0.5, 0.001, 'dark'], [h - 0.5, R * 0.7, 'dark'], [h - 0.1, R, 'body'], [h + 0.05, R, 'patch'], [h + 0.05, R * 0.6, 'lamp'], [h + 0.05, R * 0.5, 'dark'], [h + 0.05, 0.001, 'dark']].map(([q, w, p]) => [q, w, w, p]), { both: false, seg: 20, stand: [0, z] });
      k.rod(onRing(a, 2.8, h - 0.25), onRing(a, ARC.pad.out, h - 0.25), 0.26, { seg: 8, paint: 'dark' });
    }
    // The crown: a lantern, blades round it standing past its roof, and the mast.
    const { from, to, core, blades, out } = ARC.crown;
    stood(k, [[from, core, 'dark'], [from + 0.5, core, 'glass'], [to - 1.9, core, 'lamp'], [to - 1.6, core, 'body'], [to - 1.2, core, 'patch'], [to - 0.2, 0.3, 'patch'], [to - 0.2, 0.001, 'patch']], 24);
    for (const a of round(blades, TAU / blades / 2)) {
      const c = Math.cos(a), s = Math.sin(a);
      k.turned(([x, y, z]) => [c * x + s * y, z, s * x - c * y], () => k.sheet([[out - 0.55, from], [out, from], [out + 0.15, to - 2], [out - 0.55, to], [out - 0.75, to - 0.3], [out - 0.45, to - 2]], 0, 0.22, { paint: 'patch', edge: 'body', cut: 0.04 }));
    }
    k.rod([0, to - 0.5, 0], [0, ARC.mast[1], 0], 0.22, { r1: 0.08, seg: 6, paint: 'metal' });
    for (const [h, w] of [[36, 0.7], [37.4, 0.45]]) k.box([w, 0.1, 0.1], [0, h, 0], { paint: 'dark', both: false, cut: 0 });
  },

  /** The bowl: a plinth in steps, a wall flaring up between fins to a rim that sweeps from low to high, tiers down inside it each with a line of light, a roof over its high side. */
  bowl(k) {
    const { floor, foot, deep, plinth, tiers, fins } = BOWL, flat = (y, r) => () => [y, r], rows = [[flat(-deep, plinth.at(-1)[1]), 'dark']];
    for (const [i, [y, r]] of [...plinth].reverse().entries()) { rows.push([flat(y, r), 'patch']); if (i < plinth.length - 1) rows.push([flat(y, plinth[plinth.length - 2 - i][1]), 'dark']); }
    for (const [t, paint] of [[0, 'dark'], [0.1, 'dark'], [0.24, 'glass'], [0.42, 'dark'], [0.46, 'glass'], [0.68, 'dark'], [0.72, 'body'], [0.88, 'lamp'], [0.9, 'body'], [1, 'patch']]) rows.push([(a) => wallAt(a, t), paint]);
    const top = (a, inn, up) => { const { high, out } = rimAt(a); return [high + up, out - inn]; };
    rows.push([(a) => top(a, 0.08, 0.16), 'patch'], [(a) => top(a, 0.75, 0.16), 'body']);
    for (let i = tiers - 1; i >= 0; i--) {
      const step = (up, inn, d = 0) => (a) => { const [[y0, r0], [y1, r1]] = [tierAt(a, i), tierAt(a, i + 1)]; return [y0 + (y1 - y0) * up - d, r1 + (r0 - r1) * inn]; };
      rows.push([step(1, 0), 'accent'], [step(1, 0, 0.1), 'lamp'], [step(1, 0, 0.2), 'dark'], [step(0.36, 0), 'body'], [step(0.36, 0.45), 'dark'], [step(0, 0.45), i % 2 ? 'patch' : 'body']);
    }
    rows.push([flat(0.55, floor), 'dark'], [flat(0.05, floor), 'dark'], [flat(0.05, floor - 0.5), 'accent'], [flat(0.05, floor - 0.7), 'body'], [flat(0.05, 2.6), 'accent'], [flat(0.05, 2.4), 'body'], [flat(0.05, 1.7), 'dark'], [flat(0.05, 0.001), 'dark']);
    swept(k, rows);
    // Low walls down between its blocks of seats.
    each(18, (j) => { const a = ((j + 0.5) / 18) * TAU; for (let i = 0; i < tiers; i++) { const [p, q] = [tierAt(a, i), tierAt(a, i + 1)]; k.rod(onRing(a, p[1], p[0] + 0.12), onRing(a, q[1], q[0] + 0.12), 0.13, { seg: 4, paint: 'dark' }); } });
    // The fins: up its wall, past the rim, and on to the roof where it has one.
    each(fins, (j) => {
      const a = ((j + 0.5) / fins) * TAU, { high, out } = rimAt(a), roof = roofAt(a), head = roof ? roof.up + 0.35 : high + 0.5, c = Math.cos(a), s = Math.sin(a), up = [0, 0.06, 0.16, 0.34, 0.6, 1].map((t) => wallAt(a, t));
      k.turned(([x, y, z]) => [c * x + s * y, z, s * x - c * y], () => k.sheet([...up.map(([y, r], i) => [r + 0.4 - (i === 0 ? 0.1 : 0), y]), [out + 0.32, head], [out - 0.05, head], [out - 0.3, high - 0.2], ...up.slice(1, 5).reverse().map(([y, r]) => [r - 0.3, y]), [foot - 0.2, 0]], 0, 0.34, { paint: 'patch', edge: 'body', cut: 0.05 }));
    });
    // The roof: a crescent, `long` its length drawn straight.
    const long = 11, { half } = BOWL.roof, keys = Array.from({ length: 37 }, (_, i) => { const a = Math.PI / 2 + half * 0.985 * ((i / 18) - 1), { up, wide } = roofAt(a), { out } = rimAt(a); return [a * long, wide / 2, 0.13, 0.13, out + 0.35 - wide / 2, up]; });
    k.turned(([x, y, z]) => { const a = z / long, roof = roofAt(a), { out } = rimAt(a); return onRing(a, x, y + roof.rise * ((out + 0.35 - x) / roof.wide)); }, () => k.hull(keys, {
      section: [[0, 1], [0.86, 1], [0.9, 1.7], [1, 1.7], [1, 0.4], [1, -0.4], [1, -1], [0, -1]],
      paint: (z, s) => (s < -4 && s > -5 ? 'lamp' : Math.abs(s) > 6 ? 'dark' : Math.abs(s) > 1 ? 'accent' : 'patch'),
    }));
    // The gates, shut.
    for (const a of GATES) k.turned(([x, y, z]) => [Math.cos(a) * x - Math.sin(a) * z, y, Math.sin(a) * x + Math.cos(a) * z], () => {
      k.box([1.9, 2.5, 3.6], [8.75, 1.15, 0], { paint: 'body', both: false });
      k.box([0.1, 1.7, 2.6], [9.72, 0.95, 0], { paint: 'soot', both: false, cut: 0 });
      k.box([0.14, 0.12, 2.6], [9.72, 1.95, 0], { paint: 'lamp', both: false, cut: 0 });
      for (const z of [-0.65, 0, 0.65]) k.box([0.16, 1.7, 0.1], [9.72, 0.95, z], { paint: 'dark', both: false, cut: 0 });
    });
    k.drum([0, 0], [[0.05, 1.7, 1.7, 'dark'], [0.4, 1.6, 1.6, 'accent'], [0.5, 1.55, 1.55, 'body'], [0.5, 0.001, 0.001, 'body']], { both: false, seg: 32, stand: [0, 0] });
  },

  /** The split tower: two blades that twist as they rise, ribbed outside, glass and long lines of light in the cut, bridges across it. */
  split(k) {
    for (const { side, rows, top } of SPLIT.blades) {
      const heads = [1.6, 4.4, 8.2, 12.4, 16.6, 20.8].filter((y) => y < top - 2), cuts = heads.flatMap((y) => [y, y + 0.4]);
      for (let y = 1; y < top; y += 1.05) cuts.push(y);
      k.turned(([x, y, z]) => twist([-side * x, z, side * y]), () => {
        const h = k.hull(rows.map(([y, w, d, off]) => [y, w, d, 0, 0, off]), {
          section: BLADE, smooth: false, cuts, ends: ['dark', 'patch'],
          paint: (z, st) => {
            const s = Math.abs(st);
            if (heads.some((y) => z > y && z < y + 0.4)) return 'dark'; // a service floor
            if (s > 5) return z < 5.2 ? 'dark' : 'glass';
            return s > 3 ? 'patch' : s > 1 && s < 2 && z > 4.8 ? 'glass' : 'body';
          },
        });
        const high = top - 1.2, ys = Array.from({ length: 13 }, (_, i) => 2.2 + ((high - 2.2) * i) / 12);
        for (const s of [0.02, 1, 2, 3, -0.98, -2, -3]) for (let i = 1; i < ys.length; i++) k.rod(h.at(ys[i - 1], s, 0.02), h.at(ys[i], s, 0.02), Math.abs(s) < 0.5 ? 0.2 : 0.13, { seg: 4, paint: Math.abs(s) < 0.5 ? 'dark' : 'patch' });
        for (const s of [-4, 4]) for (let i = 1; i < ys.length; i++) k.rod(h.at(ys[i - 1], s, 0), h.at(ys[i], s, 0), 0.1, { seg: 4, paint: 'body' });
        // The cut: slabs between its glass, and two lines of light from its foot to its head.
        const cut = (y, u) => { const [x, off] = h.at(y, 5); return [x * u, off, y]; };
        for (let y = 6.2; y < high; y += 2.1) k.box([cut(y, 1)[0] * 1.94, 0.16, 0.18], cut(y, 0), { paint: 'dark', both: false, cut: 0 });
        const lit = Array.from({ length: 9 }, (_, i) => 5.6 + ((high - 5.2) * i) / 8);
        for (const u of [-0.5, 0.5]) for (let i = 1; i < lit.length; i++) k.rod(cut(lit[i - 1], u), cut(lit[i], u), 0.12, { seg: 4, paint: 'lamp' });
      });
    }
    for (const [y, u] of SPLIT.bridges) {
      const a = (SPLIT.turn * y) / SPLIT.top, rot = [0, a, 0], put = (size, [dx, dy], paint) => k.box(size, twist([u + dx, y, 0]).map((v, i) => v + (i === 1 ? dy : 0)), { paint, both: false, rot });
      put([1.15, 0.9, 4.7], [0, 0], 'body');
      put([1.2, 0.3, 4.7], [0, 0.12], 'glass');
      put([0.7, 0.1, 4.4], [0, -0.48], 'lamp');
      put([1.3, 0.14, 4.8], [0, 0.48], 'dark');
    }
    const [, [y1, r1], , [y2, r2]] = SPLIT.podium, step = (rows, seg = 40) => k.drum([0, 0], rows.map(([y, r, paint]) => [y, r, r, paint]), { both: false, seg, stand: [0, 0] });
    step([[-2, r1, 'dark'], [0.2, r1, 'body'], [y1 - 0.24, r1, 'lamp'], [y1 - 0.16, r1, 'accent'], [y1, r1, 'patch'], [y1, r2, 'glass'], [y2 - 0.3, r2, 'dark'], [y2, r2, 'patch'], [y2, 0.001, 'patch']]);
    each(20, (i) => { const a = (i / 20) * TAU; k.rod(onRing(a, r2 + 0.02, y1), onRing(a, r2 + 0.02, y2), 0.08, { seg: 4, paint: 'body' }); });
    k.rod(twist([0.2, 26, 2.3]), twist([0.2, 28.2, 2.3]), 0.12, { r1: 0.05, seg: 6, paint: 'metal' });
  },
};
