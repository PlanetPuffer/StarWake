// What a wild mimic is inside its stone: five petals round the front of it, thick with glass, that burst open over a
// sheaf of glass and thorn. The stone itself is the field's own (render/geodestone.js cuts it along `petalAt`'s lines and
// stands each petal by `petalStand`, as the lining drawn here is turned); this is all that is behind it. Drawn at radius 1,
// its state's `act` how far it is open (0 shut, all of it inside the stone, to 1).
import { BONE, STONE, TAU, each, hash, mix } from './shellparts.js';

export const PETALS = 5;
const BACK = 1.72;            // how far off straight ahead (radians) the petals are hinged
const LINED = 0.7;          // the glass stands on a lining this far out
const CAP = 0.44;             // what lies nearer ahead than about this (radians) is blown to dust as it bursts
const WIDE = 0.85, TUCK = 0.18; // radians a petal leans out, all the way open, and how far its foot slips in under the back's rim…
const LESS = 0.25, BEHIND = 0.15; // …while the whole draws in by this share and back by this much, so that it stays inside what is hit
/** The way `a` round the line ahead and `e` off it. */
const way = (a, e) => [Math.sin(a) * Math.sin(e), Math.cos(a) * Math.sin(e), -Math.cos(e)];
/** Where the cut before petal `i` runs, `e` off the line ahead: not quite straight. */
const cut = (i, e) => ((i % PETALS) / PETALS) * TAU + 0.2 + 0.3 * (hash(i % PETALS, Math.round(e * 6)) - 0.5) * Math.min(1, e * 2) + (i >= PETALS ? TAU : 0);
const middle = (i) => ((i + 0.5) / PETALS) * TAU + 0.2;

/** Where the tip of the petals is broken off, `a` round the line ahead. */
const tip = (a) => CAP * (0.75 + 0.5 * hash(Math.round(a * 3.2), 9));
/** Which petal the stone is part of toward `x, y, z`; PETALS its back, that stays where it is; -1 the cap that goes. */
export function petalAt(x, y, z) {
  const e = Math.acos(Math.max(-1, Math.min(1, -z / (Math.hypot(x, y, z) || 1))));
  if (e > BACK) return PETALS;
  let a = Math.atan2(x, y);
  if (e < tip(((a % TAU) + TAU) % TAU)) return -1;
  while (a < cut(0, e)) a += TAU;
  for (let i = PETALS - 1; i > 0; i--) if (a >= cut(i, e)) return i;
  return 0;
}
/** Petal `i`'s hinge: a place on it (at radius 1) and the axis it turns about. */
export const petalHinge = (i) => ({ at: way(middle(i), BACK).map((v) => v * 0.94), axis: [Math.cos(middle(i)), -Math.sin(middle(i)), 0] });
/** How petal `i` stands `open` of the way: how far it leans out (radians, not all quite together), and its `slide`. */
export const petalStand = (i, open) => ({ turn: WIDE * open * (0.92 + 0.16 * hash(i, 5)), slide: [-Math.sin(middle(i)) * TUCK * open, -Math.cos(middle(i)) * TUCK * open, 0] });
/** How the whole of it draws in as it opens: how large it stands, and how far back. */
export const drawnIn = (open) => ({ size: 1 - LESS * open, back: BEHIND * open });

/** Its inside, into shellwork `s`. */
export function geode(s) {
  const lined = (a, e) => way(a, e).map((v) => v * LINED);
  /** Stone over `P(u, v)`, facing in. */
  const lining = (P, nu, nv) => {
    const list = [];
    for (let i = 0; i < nv; i++) for (let j = 0; j < nu; j++) list.push([P(j / nu, i / nv), P(j / nu, (i + 1) / nv), P((j + 1) / nu, (i + 1) / nv), P((j + 1) / nu, i / nv)]);
    const [a, b, , d] = list[Math.floor(list.length / 2)], n = [0, 1, 2].map((k) => { const x = (k + 1) % 3, y = (k + 2) % 3; return (b[x] - a[x]) * (d[y] - a[y]) - (b[y] - a[y]) * (d[x] - a[x]); });
    s.faces(n[0] * a[0] + n[1] * a[1] + n[2] * a[2] < 0 ? list : list.map((q) => [...q].reverse()), STONE, 0.4);
  };
  s.moving([0, 0, 0], [0, 1, 0], (state) => { const { size, back } = drawnIn(state.act); return { size: [size, size, size], slide: [0, 0, back] }; }, () => {
    lining((u, v) => lined(u * TAU, mix(BACK - 0.02, Math.PI, v)), 15, 4);
    for (let i = 0; i < PETALS; i++) {
      const m = middle(i), { at, axis } = petalHinge(i);
      s.moving(at, axis, (state) => petalStand(i, state.act), () => {
        lining((u, v) => { const e = mix(CAP * 1.15, BACK - 0.03, v); return lined(mix(cut(i, e) + 0.03, cut(i + 1, e) - 0.03, u), e); }, 4, 6);
        for (let q = 0; q < 9; q++) {
          const e = 0.62 + 0.115 * q + 0.05 * hash(q, i), b = m + [0, 0.34, -0.3][q % 3] * (0.6 + 0.4 * e), p = way(b, e).map((v) => v * 0.71), l = 0.28 + 0.22 * hash(i, q);
          s.shard(p, p.map((v, k) => v * (1 - l) + (k === 2 ? -0.09 : 0)), 0.088 + 0.034 * hash(q, i + 2), { n: 5, flow: [0.4, 0.9] });
        }
      });
    }
    // The sheaf in its heart, longest in the middle, that thrusts out as it opens, and the thorns of bone that stand in round it.
    const z = 0.55;
    s.moving([0, 0, z], [0, 0, 1], (state) => ({ slide: [0, 0, -0.16 * state.act], size: [1 + 0.12 * state.act, 1 + 0.12 * state.act, 1 + 0.12 * state.act] }), () => {
      each(9, (a, i) => s.shard([Math.sin(a) * 0.43, Math.cos(a) * 0.43, z], [Math.sin(a) * 0.57, Math.cos(a) * 0.57, 0.45 - 0.52 - 0.22 * hash(i, 4)], 0.147, { n: 5, flow: [0.5, 1] }));
      each(5, (a, i) => s.shard([Math.sin(a) * 0.19, Math.cos(a) * 0.19, z], [Math.sin(a) * 0.26, Math.cos(a) * 0.26, 0.45 - 0.69 - 0.17 * hash(i, 1)], 0.147, { n: 5 }), 0.5);
      s.shard([0, 0, z], [0, 0, -0.62], 0.23, { n: 6, flow: [0.7, 1] });
    });
    each(10, (a) => s.horn([[Math.sin(a) * 0.62, Math.cos(a) * 0.62, 0.3], [Math.sin(a) * 0.58, Math.cos(a) * 0.58, 0.1], [Math.sin(a + 0.2) * 0.45, Math.cos(a + 0.2) * 0.45, -0.12]], [[0.07, 0.07], [0.055, 0.052], [0.004, 0.004]], { side: [0, 0, 1], rows: 3, n: 4, paint: BONE }), 0.5);
  });
}
