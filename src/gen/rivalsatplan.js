// Their satellites over planets you attack (docs/superpowers/specs/2026-12-28-satellite-design.md §7): the Hegemony's iron star, the Compact's lens station and the Bloom's seed crown, each small,
// middling and great. A plan is a cruiser's (cruiserplan.js): what the sim and the picture both read, in the satellite's own frame, its front -Z and +Y away from the planet, in the
// world's units; they are drawn (shipkit/theirsatellites.js, bloomsatellites.js) and come apart as a cruiser is and does. Flown in sim/rivalsat.js.
import { Euler, Matrix4, Quaternion, Vector3 } from 'three';

const UNIT = 10, TAU = Math.PI * 2;
const UPRIGHT = new Quaternion().setFromAxisAngle(new Vector3(1, 0, 0), Math.PI / 2);
/** Its guns stand `size` wide in their rings, and are as tough as a cruiser's. */
const GUN_HULL = 45;
/** How far a gun of the iron star's stands over its wedge, on a drum of its own. */
export const GUN_FOOT = 0.25;
/** The point `r` out at angle `a` (0 ahead, round to the right), `y` up. */
const polar = (a, r, y = 0) => [Math.sin(a) * r, y, -Math.cos(a) * r];
const world = (p) => p.map((v) => v * UNIT);
/** An upright post from y0 to y1, `r` round. */
const post = (part, y0, y1, r) => ({ type: 'cylinder', part, center: world([0, (y0 + y1) / 2, 0]), radius: r * UNIT, half: ((y1 - y0) / 2) * UNIT, turn: UPRIGHT });
/** A spar of a wedge or a horn: a box from `a` to `b`, `w` across and `h` thick, its thickness along `up`. */
function spar(part, a, b, w, h, up = [0, 1, 0]) {
  const A = new Vector3(...a), z = new Vector3(...b).sub(A), half = z.length() / 2, mid = A.clone().addScaledVector(z, 0.5);
  const x = new Vector3().crossVectors(new Vector3(...up), z.normalize()).normalize();
  return { type: 'box', part, center: world(mid.toArray()), half: [(w / 2) * UNIT, (h / 2) * UNIT, half * UNIT], turn: new Quaternion().setFromRotationMatrix(new Matrix4().makeBasis(x, new Vector3().crossVectors(z, x), z)) };
}
const around = (n, off, draw) => Array.from({ length: n }, (_, i) => draw(((i + off) / n) * TAU, i));

/** A crescent (theirsatellites.js draws it): `r` round the middle, its horns stopping `open` radians short either side of its front, `w` wide and `h` thick at its waist, turned by `turn`. */
export const crescentAt = (r, open, turn, a) => new Vector3(...polar(a, r)).applyQuaternion(turned(turn));
const turned = ([pitch, yaw, roll]) => new Quaternion().setFromEuler(new Euler(pitch, yaw, roll, 'YXZ')); // (as groundparts.js `stand` turns)
/** How thick a crescent is `t` of the way along from horn to horn. */
export const swell = (t) => 0.16 + 0.84 * Math.sin(Math.PI * Math.min(1, Math.max(0, t))) ** 0.7;
function crescentSolids(part, { r, open, w, h, turn }, n = 10) {
  const up = new Vector3(0, 1, 0).applyQuaternion(turned(turn)).toArray(), at = (t) => crescentAt(r, open, turn, open + (TAU - 2 * open) * t).toArray();
  return Array.from({ length: n }, (_, i) => { const q = swell((i + 0.5) / n); return spar(part, at(i / n), at((i + 1) / n), w * q * 0.9, h * q * 0.9, up); });
}

/** The measures the drawings and the solids share, in the drawings' own units. `berths`: [angle, how far out its arm starts, its height, the arm's length, its size]. */
export const STAR = Object.freeze([
  { n: 3, off: 0, r0: 1.6, r1: 5.0, w: 1.5, up: 0.95, down: 1.1, gun: 0.72, core: [[-2.4, 2.4, 2.1]], ear: { at: [0, 3.1, 0.2], w: 4.2, h: 2.5 }, berths: [[Math.PI, 0.9, -1.75, 2.5, 0.95]] },
  { n: 4, off: 0.5, r0: 2.4, r1: 8.0, w: 2.1, up: 1.3, down: 1.6, gun: 1.05, core: [[-4.4, 1.8, 3.2], [1.8, 4.3, 2.1]], ear: { at: [0, 5.0, 0.2], w: 5.0, h: 3.0 }, berths: [[Math.PI / 2, 1.5, -2.7, 3.4, 1.15], [-Math.PI / 2, 1.5, -2.7, 3.4, 1.15]] },
  {
    n: 6, off: 0.5, r0: 3.8, r1: 12.6, w: 2.7, up: 1.8, down: 2.4, gun: 1.45, core: [[-3.4, 2.4, 5.0], [2.4, 5.7, 3.6], [5.7, 8.4, 2.0]], ear: { at: [0, 9.1, 0.2], w: 6.0, h: 3.6 },
    berths: [[Math.PI, 2.2, -4.3, 5.4, 1.5], [Math.PI / 3, 2.2, -4.3, 5.4, 1.5], [-Math.PI / 3, 2.2, -4.3, 5.4, 1.5]],
    shaft: { y0: -3.2, y1: -14, r: 2.3 }, stores: [[(TAU * 1) / 3, 6.1], [(-TAU * 1) / 3, 6.1]],
  },
]);
export const LENS = Object.freeze([
  { s: 1.05, up: 3.2, down: 2.2, vanes: [3, 3.0, 4.6], horns: [{ name: null, r: 3.9, open: 0.55, w: 1.5, h: 0.9, turn: [0, 0, 0] }], spokes: 3, dish: [4.0, 1.7], guns: [1.9, -1.9], gun: [3.95, 0.45, 0.72], berths: [[0, 1.3, -0.8, 2.3, 0.9]] },
  {
    s: 1.6, up: 3.2, down: 2.2, vanes: [3, 4.4, 7.0], horns: [{ name: null, r: 6.0, open: 0.45, w: 2.0, h: 1.2, turn: [0, 0, 0] }, { name: null, r: 7.72, open: 0.75, w: 1.5, h: 1.0, turn: [0, 0, Math.PI / 2 - 0.35] }], spokes: 3, dish: [6.0, 2.0], guns: [1.0, 2.2, -1.0, -2.2], gun: [6.0, 0.6, 0.95],
    berths: [[Math.PI / 2, 1.7, -2.3, 3.2, 1.15], [-Math.PI / 2, 1.7, -2.3, 3.2, 1.15]],
  },
  {
    s: 2.3, up: 3.6, down: 2.6, vanes: [5, 6.6, 11.5], horns: [{ name: null, r: 9.6, open: 0.4, w: 2.7, h: 1.6, turn: [0, 0, 0] }, { name: 'horn', r: 12.0, open: 0.7, w: 2.1, h: 1.4, turn: [0.5, 0, Math.PI / 2 - 0.25] }, { name: 'bow', r: 13.6, open: 1.0, w: 1.9, h: 1.3, turn: [0.5, 0, -Math.PI / 2 + 0.25] }], spokes: 5,
    dish: [9.6, 2.6], guns: [0.8, 1.6, 2.4, -0.8, -1.6, -2.4], gun: [9.6, 0.8, 1.25], berths: [[0, 3.2, -1.6, 4.6, 1.5], [2.0, 10.7, 0, 1.6, 1.4], [-2.0, 10.7, 0, 1.6, 1.4]], lens: { y0: -7.4, y1: -10.4, r: 3.1 },
  },
]);
/** The Bloom's (bloomsatellites.js). `body` rows of [y, radius] from its foot up; `petals` rings of them, rows of [out, y, half its width in radians]; `eye` [y, size]; `guns` where its pods stand, `gun` [out, y, size], `stalk` where their stalks leave it; `crown` a rib of it, `sac` the shelled pod it seeds from. */
export const BUD = Object.freeze([
  {
    body: [[-3.0, 0.7], [-2.2, 1.5], [-0.9, 2.0], [0.5, 2.0], [1.5, 1.4]], eye: [2.0, 1.2], guns: [1.35, -1.35], gun: [3.6, -1.7, 0.62], stalk: [1.2, -2.0], berths: [[Math.PI, 0.8, -2.0, 2.5, 0.95]],
    petals: [{ n: 5, off: 0, rows: [[1.6, -1.9, 0.42], [2.5, -0.6, 0.55], [2.75, 0.9, 0.44], [2.3, 2.5, 0.05]], t: 0.3, c: 0.4 }], roots: { n: 4, from: [0.7, -2.5], out: 1.7, long: 3.6, wide: 0.72 },
  },
  {
    body: [[-3.6, 1.0], [-2.6, 2.0], [-1.0, 2.8], [0.6, 2.7], [1.7, 2.0]], eye: [2.6, 1.65], guns: [0.45, 2.3, -0.45, -2.3], gun: [7.4, -1.7, 0.95], stalk: [2.0, -1.9], berths: [[Math.PI / 2, 1.3, -2.9, 3.6, 1.15], [-Math.PI / 2, 1.3, -2.9, 3.6, 1.15]],
    petals: [{ n: 7, off: 0, rows: [[2.2, -0.8, 0.3], [4.2, -0.2, 0.4], [6.0, 1.0, 0.33], [6.9, 2.9, 0.03]], t: 0.36, c: 9 }, { n: 6, off: 0.5, rows: [[2.0, 0.5, 0.34], [3.2, 1.3, 0.44], [3.8, 2.6, 0.32], [3.5, 4.0, 0.04]], t: 0.32, c: 3.4 }], roots: { n: 6, from: [1.1, -3.0], out: 2.6, long: 5.6, wide: 1.05 },
  },
  {
    body: [[-5.2, 1.6], [-4.0, 3.0], [-1.6, 4.3], [0.8, 4.2], [2.4, 3.0]], eye: [3.8, 2.5], guns: [0.5, 1.45, 2.4, -0.5, -1.45, -2.4], gun: [11.6, -3.4, 1.35], stalk: [3.4, -3.0], berths: [[Math.PI, 2.2, -4.6, 5.6, 1.5], [Math.PI / 3, 2.2, -4.6, 5.6, 1.5], [-Math.PI / 3, 2.2, -4.6, 5.6, 1.5]],
    petals: [{ n: 9, off: 0, rows: [[3.6, -1.6, 0.24], [7.0, -1.2, 0.33], [10.0, 0.3, 0.28], [12.0, 3.0, 0.02]], t: 0.5, c: 14 }, { n: 7, off: 0.5, rows: [[3.2, 0.5, 0.3], [5.2, 1.4, 0.4], [6.3, 3.4, 0.3], [6.1, 5.8, 0.03]], t: 0.42, c: 6 }], roots: { n: 6, from: [2.6, -4.6], out: 5.2, long: 8.5, wide: 1.5 },
    crown: [[3.7, 0.9], [6.9, 4.2], [7.3, 8.2], [5.0, 11.4]], sac: { rows: [[-11.2, 0.8], [-10.4, 1.7], [-8.4, 2.9], [-6.2, 2.7], [-4.4, 1.9]], shell: [[2.0, -4.9, 0.44], [3.2, -6.4, 0.42], [3.1, -8.6, 0.36], [1.9, -10.6, 0.2]] },
  },
]);

/** Each size: the hull of all of it before the sector's scale, its dish's, how many ships it mends at once. */
export const SAT_SIZES = Object.freeze({ small: Object.freeze({ hull: 700, dish: 200 }), middling: Object.freeze({ hull: 1300, dish: 240 }), great: Object.freeze({ hull: 2300, dish: 240 }) });
const SIZES = Object.keys(SAT_SIZES);

/** The place of a ship held in berth `b` (its jaws round it), and the way out of it. */
const heldAt = ([a, from, y, long, s]) => ({ pos: world(polar(a, from + long + 1.45 * s, y)), out: polar(a, 1) });
const gunAt = (name, pos, rest, size) => ({ name, kind: 'twin', pos: world(pos), up: [0, 1, 0], rest, size: size * 11.5 });
const partOf = (m) => ({ name: m.name, kind: m.kind, mount: m.name, pos: m.pos, normal: m.up, hull: GUN_HULL, vital: false, wound: m.size * 1.3 });
const dishAt = (y, r, hull) => ({ name: 'dish', kind: 'dish', mount: null, pos: world([0, y, 0]), normal: [0, 1, 0], hull, vital: false, wound: r * 6 });
/** What it is broken by: the middle of it, or the three parts of a great one, a third of its hull each. */
const heart = (name, pos, normal, wound, hull = SAT_SIZES.great.hull / 3) => ({ name, kind: 'heart', mount: null, pos: world(pos), normal, hull, vital: true, wound });

/** Where its hull burns once it has no more than `left` of it, `out` the way the fire stands. */
const scars = (list) => list.map(([left, at, out]) => ({ left, at: world(at), out }));
/** The pieces it comes apart in, `reach` how wide it is: three, along its front. */
const apart = (reach) => ({
  breaks: [-reach * 0.3, reach * 0.26],
  drift: [{ at: [0, 0, -reach * 0.6], way: [3.4, 2.2, -8], spin: [0.06, 0.03, 0.05] }, { at: [0, 0, 0], way: [-1.2, -3.2, 0.6], spin: [-0.03, 0.02, -0.05] }, { at: [0, 0, reach * 0.6], way: [-3.6, 2.8, 8], spin: [0.05, -0.05, 0.04] }],
});
const freeze = (o) => {
  if (o && typeof o === 'object' && !(o instanceof Quaternion)) { Object.values(o).forEach(freeze); Object.freeze(o); }
  return o;
};

function starPlan(m, i) {
  const size = SIZES[i], { hull, dish } = SAT_SIZES[size], mid = m.r0 + (m.r1 - m.r0) * 0.5, reach = m.r1 * UNIT;
  const mounts = around(m.n, m.off, (a, j) => gunAt(`gun-${j + 1}`, polar(a, mid, m.up + GUN_FOOT), -a, m.gun));
  return freeze({
    design: `ironstar${i + 1}`, known: 'ironstar', side: 'hegemony', size, name: 'Iron star', fires: m.shaft ? 'gun' : 'keep', length: 2 * reach, hull, fireEvery: { pdturret: 1 },
    solids: [
      ...m.core.map(([y0, y1, r]) => post('core', y0, y1, r)),
      ...around(m.n, m.off, (a) => spar('wedge', polar(a, m.r0 * 0.7, (m.up - m.down) / 2), polar(a, m.r1 * 0.96, (m.up - m.down) / 2), m.w * 1.6, m.up + m.down)),
      ...(m.shaft ? [post('gun', m.shaft.y1, m.shaft.y0, m.shaft.r * 0.95)] : []),
    ],
    mounts,
    parts: [
      dishAt(m.ear.at[1] + m.ear.h * 0.55 + 0.45, m.ear.w * 0.5, dish), ...mounts.map(partOf),
      ...(!m.shaft ? [heart('keep', [0, m.up, 0], [0, 1, 0], 24, hull)] : [heart('gun', [0, m.shaft.y1 + 3, 0], [0, -1, 0], 34), ...m.stores.map(([a, r], j) => heart(j ? 'store-2' : 'store-1', polar(a, r, m.up + 2.2), [0, 1, 0], 30))]),
    ],
    berths: m.berths.map(heldAt), scars: scars([[0.66, polar(m.off ? 0.8 : 0.3, m.r0 + 0.6, m.up * 0.7), [0.4, 1, -0.6]], [0.33, polar(-2.4, m.r0 + 0.8, m.up * 0.6), [-0.5, 1, 0.5]]]), ...apart(reach),
  });
}

function lensPlan(m, i) {
  const size = SIZES[i], { hull, dish } = SAT_SIZES[size], reach = (m.horns[0].r + 1.6) * UNIT, [r, y, s] = m.gun;
  const mounts = m.guns.map((a, j) => gunAt(`gun-${j + 1}`, polar(a, r, y), -a, s));
  const waist = (h) => crescentAt(h.r, h.open, h.turn, Math.PI * 0.62).toArray(), out = (h) => new Vector3(...waist(h)).normalize().toArray();
  return freeze({
    design: `lensstation${i + 1}`, known: 'lensstation', side: 'compact', size, name: 'Lens station', fires: m.lens ? 'lens' : 'hull', length: 2 * reach, hull, fireEvery: { pdturret: 1 },
    solids: [
      post('vessel', -m.down * m.s, 0.9 * m.s, 1.5 * m.s), post('vessel', 0.9 * m.s, m.up * m.s, 0.95 * m.s),
      ...m.horns.flatMap((h) => crescentSolids(h.name ?? 'crescent', h)),
      ...around(m.vanes[0], 0, (a) => spar('vane', polar(a, m.vanes[1] * 0.72, m.vanes[2] * 0.3), polar(a, m.vanes[1], m.vanes[2] * 0.66), 0.4 * m.s, 1.1 * m.s, polar(a + Math.PI / 2, 1))),
      ...(m.lens ? [post('lens', m.lens.y1, m.lens.y0, m.lens.r)] : []),
    ],
    mounts,
    parts: [
      dishAt(m.dish[0] + m.dish[1] * 0.2, m.dish[1], dish), ...mounts.map(partOf),
      ...(!m.lens ? [heart('hull', [0, 0.3 * m.s, 0], [0, 1, 0], 24, hull)] : [heart('lens', [0, (m.lens.y0 + m.lens.y1) / 2, 0], [0, -1, 0], 34), ...m.horns.slice(1).map((h) => heart(h.name, waist(h), out(h), 26))]),
    ],
    berths: m.berths.map(heldAt), scars: scars([[0.66, polar(0.5, 1.5 * m.s, 0.4 * m.s), [0.4, 0.6, -0.9]], [0.33, polar(-2.2, 1.4 * m.s, 0.8 * m.s), [-0.8, 0.6, 0.6]]]), ...apart(reach),
  });
}

function bloomPlan(m, i) {
  const size = SIZES[i], { hull, dish } = SAT_SIZES[size], reach = Math.max(m.gun[0] + 1.2 * m.gun[2], m.petals[0].rows.at(-1)[0]) * UNIT, [r, y, s] = m.gun, out = m.petals[0].rows, foot = m.body[0][0], waist = m.body[2][1];
  const mounts = m.guns.map((a, j) => gunAt(`gun-${j + 1}`, polar(a, r, y + 0.75 * s), -a, s));
  return freeze({
    design: `seedcrown${i + 1}`, known: 'seedcrown', side: 'bloom', size, name: 'Seed crown', fires: m.sac ? 'sac' : 'body', length: 2 * reach, hull, fireEvery: { pdturret: 1 },
    solids: [
      post('body', foot, 0.6, waist), post('body', 0.6, m.eye[0], m.body[4][1]),
      ...around(m.petals[0].n, m.petals[0].off, (a) => spar('petal', polar(a, out[0][0] * 0.9, out[0][1]), polar(a, out[2][0], out[2][1]), out[1][0] * out[1][2] * 1.5, m.petals[0].t * 1.6)),
      ...(m.sac ? [post('sac', m.sac.rows[0][0], m.sac.rows.at(-1)[0], 2.9)] : []),
      ...(m.crown ? [1, 2].flatMap((e) => [0, 1, 2].flatMap((j) => { const a = (e === 1 ? 1 : -1) * ((j + 0.5) / 3) * Math.PI; return [0, 1, 2].map((q) => spar(`ribs-${e}`, polar(a, ...m.crown[q]), polar(a, ...m.crown[q + 1]), 1.0, 1.0, polar(a, 0.6, 0.8))); })) : []),
    ],
    mounts,
    parts: [
      dishAt(m.eye[0] + m.eye[1] * 0.4, m.eye[1], dish), ...mounts.map(partOf),
      ...(!m.sac ? [heart('body', [0, 0, 0], [0, 1, 0], 24, hull)] : [heart('sac', [0, -8, 0], [0, -1, 0], 34), ...[1, 2].map((e) => heart(`ribs-${e}`, polar(e === 1 ? Math.PI / 2 : -Math.PI / 2, 6.9, 5), polar(e === 1 ? 1 : -1, 1), 26))]),
    ],
    berths: m.berths.map(heldAt), scars: scars([[0.66, polar(0.5, waist, -0.5), [0.4, 0.6, -0.9]], [0.33, polar(-2.2, waist * 0.9, 0.6), [-0.8, 0.6, 0.6]]]), ...apart(reach),
  });
}

/** Every one by its design (`known`: what the encounters call all three sizes), and a side's three, small first. */
export const RIVAL_SATS = Object.freeze({ hegemony: Object.freeze(STAR.map(starPlan)), compact: Object.freeze(LENS.map(lensPlan)), bloom: Object.freeze(BUD.map(bloomPlan)) });
export const RIVAL_SAT_PLANS = Object.freeze(Object.fromEntries(Object.values(RIVAL_SATS).flat().map((p) => [p.design, p])));
