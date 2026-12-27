// Pair C, the turning stars: the whole craft is one gun, its barrel straight out of its nose, and what brings up the next shell is a star of
// blades round its waist that turns a step with every shot. The Compact's has three curved blades, the Hegemony's four straight ones.
// The blades stand out for a fight and lie back along the engine when it is over.
import { NONE, ROUND, SECTIONS, blade, blockMuzzle, brick, hoop, line, mix, petals, roundMuzzle, shell, slabs, slid, tile, vent } from './parts.js';

const THROW = 0.42, ROOT = 0.5; // how far the barrel runs back, and how far out the blades begin
/** The star: a collar round the waist and `n` blades on it, `draw(a)` one at angle `a` (0 up), each laid back on its hinge while folded. */
function star(k, n, first, collar, draw) {
  k.move([0, 0, 0.6], (st) => ({ turn: [0, 0, (st.spin * 6) / n] }), () => {
    collar();
    for (let i = 0; i < n; i++) {
      const a = first + (i / n) * 2 * Math.PI, d = [Math.sin(a), Math.cos(a)];
      k.move([d[0] * ROOT, d[1] * ROOT, 0.95], (st) => { const t = 0.84 * (1 - st.act) - 0.1 * st.kick, out = 0.06 * st.act + 0.18 * (1 - st.act); return { turn: [d[1] * t, -d[0] * t, 0], slide: [d[0] * out, d[1] * out, 0] }; }, () => draw(a));
      // The ram that swings it out: from the collar's front to the blade's foot.
      k.rod([d[0] * 0.56, d[1] * 0.56, 0.12], [d[0] * 0.64, d[1] * 0.64, 0.62], 0.055, { paint: 'metal', seg: 6 });
    }
  });
}

export function compactStar(k, s) {
  const body = k.hull([[-1.2, 0.27, 0.27, 0.27, 0, 0], [-0.75, 0.4, 0.42, 0.4, 0, 0], [-0.1, 0.53, 0.55, 0.52, 0, 0], [0.7, 0.54, 0.55, 0.54, 0, 0], [1.42, 0.47, 0.47, 0.47, 0, 0]], { section: ROUND, smooth: true, steps: 2, cuts: [1.22], paint: (z) => (z > 1.22 ? 'patch' : 'body'), ends: ['dark', 'dark'] });
  petals(k, s, [0, 0, 1.4], 0.48);
  // A long hood over its back and two cheeks under it, blue with lit edges, that run on down the barrel.
  for (const a of [0, 1, -1]) {
    const mark = (u, v, off) => body.at(mix(-1.12, 0.06, v), a * 4 + mix(-0.95, 0.95, u) * mix(0.5, 1, v), off);
    tile(k, mark, { nu: 2, nv: 3, rise: 0.045, paint: 'accent' });
    if (a) line(k, mark, [a > 0 ? 0 : 1, 0.02], [a > 0 ? 0 : 1, 0.98], 0.09, { n: 3, rise: 0.065 });
    else for (const u of [0, 1]) line(k, mark, [u, 0.02], [u, 0.98], 0.07, { n: 3, rise: 0.065 });
  }
  for (const side of [1, -1]) vent(k, s, (u, v, off) => body.at(mix(-0.72, -0.02, v), side * mix(1.25, 2.75, u), off), side);
  // The coils, bare between three jaws that carry the hull's lines forward and lift in a fight.
  k.rod([0, 0, -1.1], [0, 0, -2.2], 0.14, { paint: 'lamp', seg: 8 });
  for (let i = 0; i < 4; i++) hoop(k, s, [0, 0], -1.48 - 0.24 * i, 0.13, 0.1, 0.25 - 0.012 * i, i % 2 ? 'dark' : 'metal');
  for (const a of [0, 2.094, -2.094]) k.move([Math.sin(a) * 0.3, Math.cos(a) * 0.3, -1.05], (st) => ({ turn: [Math.cos(a) * 0.05 * st.act, -Math.sin(a) * 0.05 * st.act, 0], slide: [Math.sin(a) * 0.06 * st.act, Math.cos(a) * 0.06 * st.act, 0] }), () =>
    shell(k, 1, [0, 0], [a - 0.62, a + 0.62], [[-2.35, 0.2, 0.17], [-2.1, 0.3, 0.25], [-1.0, 0.37, 0.28]], { n: 3, paint: (i) => (i ? 'body' : 'patch') }));
  k.move([0, 0, -2], slid(THROW), () => {
    k.rod([0, 0, -1.9], [0, 0, -3.3], 0.125, { paint: 'metal', seg: 10 });
    hoop(k, s, [0, 0], -3.0, 0.42, 0.1, 0.18, 'patch', { side: 'dark' });
    roundMuzzle(k, s, [0, 0], -3.85, 0.64, 0.25);
  });
  star(k, 3, 0, () => { hoop(k, s, [0, 0], 0.1, 0.98, 0.5, 0.62, 'patch', { seg: 14, side: 'dark' }); hoop(k, s, [0, 0], 0.72, 0.1, 0.5, 0.645, 'lamp', { seg: 14 }); }, (a) => {
    // A blade that curves the way it turns, swept hard back to its tip.
    const path = (t) => {
      const at = (u) => { const r = mix(ROOT, 2.05, u), b = a + 0.62 * u * u; return [Math.sin(b) * r, Math.cos(b) * r]; }, [p, q] = [at(t - 0.01), at(t + 0.01)], d = [q[0] - p[0], q[1] - p[1]], l = Math.hypot(...d);
      return { at: at(t), out: [-d[1] / l, d[0] / l], lead: mix(-0.12, 1.55, t ** 1.15), trail: mix(1.18, 2.3, t ** 1.4), thick: mix(0.2, 0.05, t) };
    };
    const point = blade(k, 1, path, { ts: [0, 0.2, 0.4, 0.6, 0.8, 1], paint: (t, c) => (c < 0.1 ? 'patch' : 'body') });
    for (const face of [1, -1]) {
      const mark = (u, v, off) => point(mix(0.14, 0.94, u), mix(mix(0.16, 0.5, u), mix(0.7, 0.56, u), v), off, face);
      tile(k, mark, { nu: 4, rise: 0.028, paint: 'accent' });
      line(k, mark, [0.02, 0], [0.98, 0], 0.12, { n: 4, rise: 0.045 });
    }
    line(k, (u, v, off) => point(u, v, off), [0.16, 0.985], [0.96, 0.985], 0.03, { n: 4, rise: 0.012, low: -0.03 }); // its back edge lit, what draws the star from behind
  });
}

export function hegemonyStar(k, s) {
  const body = k.hull([[-1.25, 0.28, 0.28, 0.28, 0, 0], [-0.85, 0.42, 0.42, 0.42, 0, 0], [-0.1, 0.53, 0.53, 0.53, 0, 0], [0.12, 0.45, 0.45, 0.45, 0, 0], [1.12, 0.45, 0.45, 0.45, 0, 0], [1.42, 0.47, 0.47, 0.47, 0, 0]], { section: 'block', cuts: [-1.06], paint: (z) => (z > 1.12 ? 'dark' : z < -0.85 && z > -1.06 ? 'accent' : 'body'), ends: ['dark', 'dark'] });
  slabs(k, s, [0, 0, 1.4], 0.48, 0.46);
  // Armour over its back and its two flanks, orange in a steel frame, a lit slot along each.
  k.box([0.66, 0.12, 0.98], [0, 0.5, -0.46], { ...NONE, paint: 'patch', nose: [0.72, 1], drop: [-0.1, 0], cut: 0.05 });
  brick(k, [0.4, 0.06, 0.62], [0, 0.565, -0.36], 'accent', { nose: 0.9 });
  for (const side of [1, -1]) {
    k.box([0.12, 0.62, 0.98], [side * 0.52, 0, -0.42], { ...NONE, paint: 'patch', nose: [1, 0.7], cut: 0.05 });
    brick(k, [0.06, 0.4, 0.62], [side * 0.585, 0, -0.34], 'accent');
  }
  vent(k, s, (u, v, off) => body.at(mix(-0.95, -0.2, v), 4 + mix(0.2, 0.9, u), off), 1, { paint: 'accent', wide: 1 });
  k.rod([0, 0, -1.15], [0, 0, -2.25], 0.15, { paint: 'lamp', seg: 8 });
  for (let i = 0; i < 4; i++) k.drum([0, 0], [[-1.52 - 0.24 * i, 0.1, 0.1, 'dark'], [-1.52 - 0.24 * i, 0.25, 0.25, i % 2 ? 'dark' : 'metal'], [-1.39 - 0.24 * i, 0.25, 0.25, 'dark'], [-1.39 - 0.24 * i, 0.1, 0.1, 'dark']], { ...NONE, ring: 'square' });
  for (const [x, y] of [[1, 0], [-1, 0], [0, 1], [0, -1]]) k.move([x * 0.3, y * 0.3, -1.1], (st) => ({ slide: [x * 0.09 * st.act, y * 0.09 * st.act, 0] }), () => {
    const w = (n, l) => (n ? 0.055 : l), keys = [[-2.4, 0.12, 0.24], [-2.05, 0.18, 0.3], [-1.0, 0.2, 0.33]];
    k.hull(keys.map(([z, l, r]) => [z, w(x, l), w(y, l), w(y, l), x * r, y * r]), { section: 'block', cuts: [-1.55], paint: (z) => (z > -1.55 ? 'body' : 'patch'), ends: ['dark', 'dark'] });
  });
  k.move([0, 0, -2], slid(THROW), () => {
    k.rod([0, 0, -1.9], [0, 0, -3.3], 0.15, { paint: 'metal', seg: 8 });
    k.drum([0, 0], [[-3.05, 0.1, 0.1, 'dark'], [-3.05, 0.21, 0.21, 'patch'], [-2.6, 0.21, 0.21, 'dark'], [-2.6, 0.1, 0.1, 'dark']], { ...NONE, ring: 'square' });
    blockMuzzle(k, s, [0, 0], -3.9, 0.76, 0.27);
  });
  // Shoulders of armour round the engine, behind the star, a lit joint between each and the hull.
  for (const [x, y] of [[1, 0], [-1, 0], [0, 1], [0, -1]]) k.box([x ? 0.12 : 0.6, y ? 0.12 : 0.6, 0.34], [x * 0.54, y * 0.54, 1.36], { ...NONE, paint: 'accent', tail: [0.86, 0.86], cut: 0.05 });
  star(k, 4, Math.PI / 4, () => k.drum([0, 0], [[0.1, 0.5, 0.5, 'dark'], [0.1, 0.64, 0.64, 'patch'], [0.62, 0.64, 0.64, 'lamp'], [0.7, 0.64, 0.64, 'patch'], [1.08, 0.64, 0.64, 'dark'], [1.08, 0.5, 0.5, 'dark']], { ...NONE, ring: 'square' }), (a) => {
    const d = [Math.sin(a), Math.cos(a)], path = (t) => { const r = mix(ROOT + 0.08, 2.1, t); return { at: [d[0] * r, d[1] * r], out: [-d[1], d[0]], lead: mix(-0.3, 1.5, t), trail: mix(1.12, 2.25, t), thick: mix(0.28, 0.12, t) }; };
    const point = blade(k, 1, path, { ts: [0, 0.5, 0.8, 1], section: SECTIONS.slab, paint: (t, c) => (t > 0.8 ? 'accent' : c < 0.17 ? 'body' : 'patch'), ends: ['dark', 'accent'] });
    for (const face of [1, -1]) {
// A steel plate, and orange laid on it that runs out of the body and narrows with the blade, louvres cut in its root.
      const plate = (u, v, off) => point(mix(0.05, 0.76, u), mix(0.2, 0.87, v), off, face), mark = (u, v, off) => plate(mix(0.02, 0.96, u), mix(mix(0.14, 0.4, u), mix(0.86, 0.8, u), v), off);
      tile(k, plate, { rise: 0.05, paint: 'body', edge: 'metal' });
      tile(k, mark, { low: 0.03, rise: 0.075, paint: 'accent' });
      for (const u of [0.2, 0.32, 0.44]) tile(k, (p, v, off) => mark(u + 0.05 * p, mix(0.2, 0.75, v), off), { low: 0.05, rise: 0.09, paint: 'dark' });
    }
    line(k, (u, v, off) => point(u, v, off), [0.14, 0.99], [0.95, 0.99], 0.03, { rise: 0.012, low: -0.055 }); // its back edge lit
  });
}
