// The three great wrecks, rough: A the Arrowhead, B the Citadel, C the Gate. Drawn in the kit's lengths, 10 world units to
// one, bow -z. Each is pieces hung on its living hull, so that it can move: which dial does what is said at each `pose`.
import { PAINTS, TAU, engine, gun, laid, living, seam, ship } from './blocks.js';

const SIDES = [[-1, 'compact'], [1, 'hegemony']];
const of = (side, draw, more = {}) => ({ draw, paints: PAINTS[side], ...more });

// ---------- A. The Arrowhead: six capital hulls laid side by side, every bow to the front, one blade with engines all along its back ----------

/** The hulls of one half from the middle out: [size, how far out, how far back, height, splay]; the ship by the half's side. */
const BLADES = [[0.84, 11.5, -6, 1, 0.05], [0.74, 27, 3, -0.6, 0.36], [0.64, 41, 15, -2, 0.68]];
const NOSE = -46; // both halves turn about it
const hullOf = (side) => (side === 'compact' ? 'talon' : 'bastion');
const halves = Object.fromEntries(SIDES.flatMap(([s, side]) => {
  const n = s < 0 ? 'L' : 'R';
  return [
    [`half${n}`, of('skin', (k) => { // the living hull: webs between one ship and the next, lit where they are knit
      for (const [a, b] of [[0, 1], [1, 2]]) for (let i = 0; i < 5; i++) {
        const t = -0.24 + i * 0.16, end = (q, side_) => { const [size, x, z, y, yaw] = BLADES[q], l = t * 90 * size, w = side_ * 6 * size; return [s * (x + Math.sin(yaw) * l + Math.cos(yaw) * w), y - 1, z - NOSE + Math.cos(yaw) * l - Math.sin(yaw) * w]; };
        const p = end(a, 1), q = end(b, -1), m = p.map((v, c) => (v + q[c]) / 2);
        living(k, [p, [m[0], m[1] + 0.8, m[2]], q], [[4.6, 3.2], [3.4, 2.4], [4.6, 3.2]], { n: 4, sides: 8 });
      }
      for (const [size, x, z, y, yaw] of BLADES) for (const e of size > 0.8 ? [-7, 7] : [-5, 5]) { const l = 45 * size + 2; laid(k, [s * (x + Math.sin(yaw) * l) + Math.cos(yaw) * e, y, z - NOSE + Math.cos(yaw) * l - s * Math.sin(yaw) * e], [0, s * yaw, 0], 1, () => engine(k, [0, 0, 3], [], 5.4 * (size / 0.8), 9)); }
    }, { at: [0, 0, NOSE] })],
    ...BLADES.map(([size, x, z, y, yaw], i) => [`blade${n}${i}`, of(side, (k) => {
      ship(k, hullOf(side), [0, 0, 0], [0, 0, -s * 0.1 * i], size, i < 2);
      const high = side === 'compact' ? [8.6, 9.6] : [10.2, 11.4];
      for (const [q, zz] of [-22, -6].entries()) gun(k, [0, high[q] * size, zz * size], [0, 0, 0], 1.75 * size, { n: 3, long: 10, up: 0.08 });
    }, { on: `half${n}`, at: [s * x, y, z - NOSE], stood: [0, s * yaw, 0] })]),
    [`tail${n}`, of(side, (k) => {
      ship(k, side === 'compact' ? 'vigil' : 'dreadnought', [0, 13, 2], [0.95, 0, side === 'compact' ? Math.PI / 2 : 0], side === 'compact' ? 1.05 : 0.95);
      k.box([3.4, 8, 16], [0, 0, 0], { both: false, paint: 'patch', nose: [0.6, 0.6] });
    }, { on: `half${n}`, at: [s * 20, 8, 22 - NOSE], stood: [0, 0, -s * 0.32] })],
  ];
}));
export const WING = {
  name: 'wing', origin: true, unit: 10, radius: 60, paints: PAINTS.skin,
  pieces: {
    body: of('skin', (k) => {
      living(k, [[0, 0, -30], [0, -1, -12], [0, -1, 8], [0, 0, 26]], [[2.4, 3], [5, 6], [6.5, 7], [4, 5]], { n: 10, sides: 12 });
      seam(k, [[0, 3.4, -28], [0, 6, -12], [0, 7, 6], [0, 5.6, 24]], 0.6);
    }),
    ...halves,
  },
  /** `spread`: its two halves swung apart about the nose, their sterns out and the heart bare between them; `out`, the hulls that have left. */
  pose({ spread = 0, out = [] }, p) {
    for (const [s, n] of [[-1, 'L'], [1, 'R']]) {
      p[`half${n}`].rotation.y = s * spread * 0.42;
      for (let i = 0; i < 3; i++) p[`blade${n}${i}`].visible = !out.includes(`${n}${i}`);
    }
  },
};

// ---------- B. The Citadel: ships stood on their sterns round one keep, a fortress that comes on end over end ----------

/** The ships of its crown: [ship, side, size, bearing, out, foot, how far it leans out when open]. */
const TOWERS = [
  ['bastion', 'hegemony', 0.72, 0.62, 23, 40, 0.5], ['vigil', 'compact', 2.2, 1.72, 22, 36, 0.62], ['dreadnought', 'hegemony', 1.6, 2.7, 22, 38, 0.6],
  ['talon', 'compact', 0.76, 3.75, 23, 42, 0.5], ['bombard', 'hegemony', 2.3, 4.72, 21, 34, 0.66], ['vigil', 'compact', 2.5, 5.72, 21, 41, 0.6],
];
const round = (a, r, y = 0) => [Math.sin(a) * r, y, -Math.cos(a) * r];
export const CITADEL = {
  name: 'citadel', origin: true, unit: 10, radius: 60, paints: PAINTS.skin,
  pieces: {
    body: of('skin', (k) => {
      laid(k, [0, -34, 0], [Math.PI / 2, 0, 0], 1, () => { for (let i = 0; i < 6; i++) { const a = (i / 6) * TAU + 0.3; engine(k, [Math.cos(a) * 17, Math.sin(a) * 17, 8], [], 7.4, 14); } engine(k, [0, 0, 12], [], 9, 18); });
      living(k, [[0, -38, 0], [0, -26, 0], [0, -14, 0], [0, -2, 0], [0, 12, 0]], [[13, 13], [21, 21], [19, 19], [15, 15], [11, 11]], { n: 12, sides: 18 });
      for (let i = 0; i < 6; i++) { const a = TOWERS[i][3] + 0.52; seam(k, [round(a, 20, -30), round(a, 21.4, -22), round(a, 18.6, -8), round(a, 14, 6)], 0.55); }
    }),
    // Each stern has an engine block of its own navy's plates under it: the skirt's teeth.
    ...Object.fromEntries(['compact', 'hegemony'].map((side) => [`feet${side}`, of(side, (k) => TOWERS.forEach(([, own, , a], i) => { if (own === side) laid(k, round(a, 22, -27), [0, -a, 0], 1, () => { k.box([13, 15, 12], [0, 0, 0], { both: false, nose: [0.8, 0.86], tail: [0.9, 1] }); k.box([14, 3, 13], [0, -5, 0], { both: false, paint: 'accent' }); for (const x of [-3.6, 0, 3.6]) k.box([1.6, 9, 1.4], [x, 1.5, -6.2], { both: false, paint: i % 2 ? 'patch' : 'dark' }); }); }), { on: 'body' })])),
    keep: of('compact', (k) => ship(k, 'talon', [0, 22, 0], [Math.PI / 2, 0, 0], 0.9, true), { on: 'body' }),
    guns: of('hegemony', (k) => {
      for (let i = 0; i < 6; i++) { const a = TOWERS[i][3] + 0.52; laid(k, [0, -14, 0], [0, -a, 0], 1, () => { k.box([13, 3, 17], [0, 0, -26], { both: false, nose: [0.7, 0.6], paint: 'patch' }); k.box([9, 1.2, 12], [0, 1.8, -27], { both: false }); gun(k, [0, 3.2, -28], [], 1.7, { n: i % 2 ? 2 : 3, long: 11, up: 0.05 }); }); }
    }, { on: 'body' }),
    ...Object.fromEntries(TOWERS.map(([name, side, size, a, r, up], i) => [`tower${i}`, of(side, (k) => ship(k, name, [0, up - 20, 0], [Math.PI / 2, 0, Math.PI - a, 0], size), { on: 'body', at: round(a, r, -18) })])),
  },
  /** `open`: its crown laid out, bows apart; `tip`: how far it has gone over, end over end; `out`: the towers that are not there. */
  pose({ open = 0, tip = 0, out = [] }, p) {
    p.body.rotation.x = tip;
    TOWERS.forEach(([, , , a, , , lean], i) => { p[`tower${i}`].visible = !out.includes(i); p[`tower${i}`].quaternion.setFromAxisAngle(p.body.position.clone().set(-Math.cos(a), 0, -Math.sin(a)).normalize(), open * lean * 1.5 + 0.07); });
  },
};

// ---------- C. The Gate: warships of both navies chasing each other's sterns round a ring, and the road through it ----------

const RIM = 37, N = 6;
export const GATE = {
  name: 'gate', origin: true, unit: 10, radius: 60, paints: PAINTS.skin,
  pieces: {
    body: of('skin', (k) => {
      for (let i = 0; i < N; i++) { // the living rim, thin under a ship and swollen where two are knit
        const a = (i / N) * TAU, arc = [0, 0.25, 0.5, 0.75, 1].map((t) => { const q = a + (t * TAU) / N; return [Math.cos(q) * RIM, Math.sin(q) * RIM, 2]; });
        living(k, arc, [[8.5, 9], [6, 6], [5, 5], [6, 6], [8.5, 9]], { n: 7, sides: 12 });
        const b = a + 0.02; engine(k, [Math.cos(b) * RIM, Math.sin(b) * RIM, 20], [], 6.6, 18);
      }
      const inner = Array.from({ length: 13 }, (_, i) => { const q = (i / 12) * TAU; return [Math.cos(q) * (RIM - 7.4), Math.sin(q) * (RIM - 7.4), 0]; });
      seam(k, inner, 0.9);
    }),
    ...Object.fromEntries(Array.from({ length: N }, (_, i) => {
      const a = ((i + 0.5) / N) * TAU, side = i % 2 ? 'hegemony' : 'compact';
      return [`ship${i}`, of(side, (k) => {
        // Its bow along the rim, turned out of it, so the ring has teeth.
        laid(k, [0, 0, 0], [0, 0, a], 1, () => {
          k.turned(([x, y, z]) => { const c = Math.cos(0.34), s = Math.sin(0.34), u = -z, w = y; return [w * c + u * s, u * c - w * s, -x]; }, () => laid(k, [side === 'compact' ? 3 : -1, 3, -8], [0, 0, -0.95], 1, () => {
            ship(k, side === 'compact' ? 'talon' : 'bastion', [0, 0, 0], [], 0.72);
            for (const [y, z, u] of side === 'compact' ? [[7.4, -11, 1.35], [8.2, 1, 1.35], [9.2, 14, 1.2]] : [[8.6, -17.5, 1.5], [9.6, -8, 1.4]]) gun(k, [0, y, z], [0, 0.35, 0], u, { n: 3, long: 9, up: 0.1 });
          }));
        });
        gun(k, [Math.cos(a) * -3.5, Math.sin(a) * -3.5, -10], [0, 0, a + Math.PI / 2], 1.5, { n: 3, long: 12, up: 0 });
      }, { on: 'body', at: [Math.cos(a) * RIM, Math.sin(a) * RIM, 0] })];
    })),
    // The door: twelve plates of living hull that grow in from the rim and shut on the middle.
    ...Object.fromEntries(Array.from({ length: 12 }, (_, i) => {
      const a = (i / 12) * TAU;
      return [`leaf${i}`, of('skin', (k) => {
        const at = (r, q, z) => [Math.cos(a + q) * r, Math.sin(a + q) * r, z], z = i % 2 ? 0.9 : -0.9, R = RIM - 6;
        k.drape([[at(R, -0.3, z), at(R, 0.3, z)], [at(R * 0.62, -0.3, z), at(R * 0.62, 0.3, z)], [at(R * 0.2, -0.32, z), at(R * 0.2, 0.32, z)]].map(([p, q]) => [p, q, [q[0], q[1], q[2] + 1], [p[0], p[1], p[2] + 1], p]), { paint: (r) => (r === 0 ? (i % 2 ? 'patch' : 'skin') : 'accent'), ends: ['flesh', 'flesh'] });
        for (const [r, w] of [[0.86, 0.2], [0.7, 0.17], [0.5, 0.13]]) k.rod(at(R * r, -w, z - 0.7), at(R * r, w, z - 0.7), 0.8, { seg: 4, paint: 'dark' });
        k.rod(at(R, -0.02, z - 0.8), at(R * 0.3, -0.02, z - 0.8), 0.9, { seg: 4, paint: 'body' });
        if (i % 3 === 0) seam(k, [at(R, -0.27, z - 0.4), at(R * 0.6, -0.27, z - 0.4), at(R * 0.22, -0.27, z - 0.4)], 0.32);
      }, { on: 'body' })];
    })),
  },
  /** `spin`: how far it has rolled; `shut` (0 to 1): its door; `out`: the ships that have left it. */
  pose({ spin = 0, shut = 0, out = [] }, p) {
    p.body.rotation.z = spin;
    for (let i = 0; i < 12; i++) { const a = (i / 12) * TAU, leaf = p[`leaf${i}`], u = Math.min(1, Math.max(0, shut * 1.25 - (i % 3) * 0.08)); leaf.visible = u > 0.02; leaf.position.set(Math.cos(a) * (1 - u) * RIM * 0.72, Math.sin(a) * (1 - u) * RIM * 0.72, 1); }
    for (let i = 0; i < N; i++) p[`ship${i}`].visible = !out.includes(i);
  },
};
export { BLADES, NOSE, RIM, N as RIM_SHIPS, TOWERS };
