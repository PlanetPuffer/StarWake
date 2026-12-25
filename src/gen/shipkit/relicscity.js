// The city's landmarks, drawn into a kit as relics.js draws the desert's and the ocean's: the bowl and the split tower. What is
// lit of them is `lamp`: a line under each tier's edge, the cut of the tower, and little else. gen/relicscity.js says where each
// stands and what it is solid with: whatever is drawn here has its solid there.
import { onRing } from '../relickit.js';
import { BLADE, BOWL, GATES, SPLIT, rimAt, roofAt, tierAt, twist, wallAt } from '../relicscity.js';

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

export const CITY_SHAPES = {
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
