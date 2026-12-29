// The Compact's vehicles (the attack on your base and the ground war; vehicleparts.js has their state's dials): a broad folded shield
// of a hull, low, on four lift fans sunk in square shoulders, and weapons of square rails with light between them, no part of it a point
// longer than it is wide. Its shoulders tilt as it drives and slide in for the ride in a dropship. Game units; its belly is about 1 off the ground.
import { TAU, slab } from './groundparts.js';
import { TUBES, ease, lifts, loaded, openCoils, posed, stoodUp, tracker, trackerAt, yaws } from './vehicleparts.js';
import { LAMPS, RAILS, bothRockets, railLamps, railMuzzles, railsUp } from './rails.js';
import { ARMS, wallArms } from './wallarms.js';

/** Flat armour that folds to a chine low down each flank. */
const FOLD = [[0, 1], [0.5, 0.97], [0.74, 0.78], [1, 0.02], [0.95, -0.42], [0.7, -1], [0, -1]];
const RING = 1.4; // how far along z its ring stands
/** The light hull and the heavy one: half its width and its length, how high its deck is, its ring's half, and how much larger than the light one's all that stands on it is. */
const LIGHT = { W: 5.6, L: 8.5, D: 3.35, r: 1.9, u: 1, ring: RING, at: [-0.52, 0.72], lamps: [-0.05, 0.2] }, HEAVY = { ...LIGHT, W: 7.8, L: 13.4, D: 4.4, r: 3.1, u: 1.42, light: [0, 4.65, -7.8], lightSize: 1.45, house: [0.62, 4.6] };
/** …and as a battle has them, each kind's: shorter, wider, on three fans a side, and the heavy one on four; `deck` ([from, to], shares of L): plates over the length it has more of, `aft` what stands behind its ring. */
const FIELD = {
  flaktank: { ...LIGHT, L: 6.9, at: [-0.46, 0.62], lamps: [] },
  rack: { ...LIGHT, L: 7.7, W: 7.2, at: [-0.48, 0.68] },
  siegegun: { ...LIGHT, L: 11.8, W: 5.4, ring: 4.6, at: [-0.62, 0.05, 0.72], lamps: [-0.285, 0.385], deck: [-0.4, -0.1] },
};
const LONG = { ...HEAVY, L: 17, at: [-0.63, -0.185, 0.26, 0.705], lamps: [], light: [0, 4.65, -10.9], house: [0.68, 6.0] };
/** Its shoulders: a fan's radius, how far out it stands (of W; `at` of a hull: where along it, shares of L), how far they tilt at full speed (radians) and slide in for the ride, and how fast the blades go round (radians a second). */
const SHOULDER = { r: 1.8, out: 0.74, tilt: 0.17, in: 0.85, whirl: 7 };
const ends = ['dark', 'dark'];
/** A folded body through `rows` ([share of L from z0, of W, how full], bow to stern), from `under` to `top`. */
export function folded(b, { W, L, z0 = 0, under, top, rows, o = {} }) {
  const mid = under + (top - under) * 0.42;
  return b.hull(rows.map(([q, w, t]) => [z0 + q * L, W * w, (top - mid) * t, (mid - under) * (0.4 + 0.6 * t), 0, mid]), { section: FOLD, steps: 1, ends, paint: (_, s) => (Math.abs(s) > 3.6 ? 'dark' : 'body'), ...o });
}

/** A shoulder of armour each side at `z` with a lift fan sunk in it, looked down into: blades over light, more light under its foot. */
function shoulder(b, z, { W, D, u }) {
  const { box, bl, drum, move, vent } = b, r = SHOULDER.r * u, x = W * SHOULDER.out, h = D * 0.94;
  move([x, h * 0.5, z], posed((turn, slide, s) => { turn[0] = -SHOULDER.tilt * s.drives; slide[0] = -SHOULDER.in * u * s.tuck; }), () => {
    box([r * 2.3, h - 0.9 * u, r * 2.7], [x, (h + 0.9 * u) / 2, z], { cut: 0.42 * u, nose: [0.8, 0.72], tail: [0.8, 0.78], drop: [-0.12 * u, -0.06 * u] });
    bl([r * 1.7, 0.5 * u, r * 2.0], [x, 0.8 * u, z]); bl([r * 1.3, 0.14 * u, r * 1.6], [x, 0.52 * u, z], { paint: 'vein' });
    box([0.8 * u, h * 0.42, r * 1.5], [x + r * 1.1 - 0.15 * u, h * 0.56, z], { paint: 'patch', cut: 0.16 * u }); bl([0.16 * u, 0.2 * u, r * 0.9], [x + r * 1.1 + 0.24 * u, h * 0.6, z], { paint: 'lamp' });
    drum([x, 0], [[h - 0.3 * u, r * 0.98, r * 0.98, 'dark'], [h + 0.12 * u, r * 0.96, r * 0.96, 'patch'], [h + 0.12 * u, r * 0.8, r * 0.8, 'dark'], [h - 0.02 * u, r * 0.78, r * 0.78, 'vein'], [h - 0.02 * u, 0.001, 0.001, 'vein']], { seg: 22, both: true, stand: [0, z] });
    vent([1.5 * u, 0.4 * u], [x, h * 0.5, z + r * 1.32], { rot: [0, Math.PI, 0], slats: 3 });
    move([x, h, z], posed((turn, _, s) => { turn[1] = (s.time * SHOULDER.whirl) % TAU; }), () => {
      for (let i = 0; i < 4; i++) bl([r * 1.56, 0.1 * u, r * 0.3], [x, h + 0.03 * u, z], { rot: [0, (i * TAU) / 8 + 0.2, 0] });
      drum([x, 0], [[h - 0.05 * u, r * 0.24, r * 0.24, 'patch'], [h + 0.16 * u, r * 0.2, r * 0.2, 'accent'], [h + 0.16 * u, 0.001, 0.001, 'accent']], { seg: 10, both: true, stand: [0, z] });
    }, {});
  });
  box([W * 0.52, D * 0.44, r * 1.7], [W * 0.52, D * 0.56, z], { cut: 0.34 * u }); // what it stands out on
}

/** One of their hulls, which any of the mounts below that it takes stands on. */
const body = (S) => (b) => {
  const { W, L, D, r, u, ring: R } = S, { plate, box, bl, vent, drum, row, detail, hose } = b;
  const rows = [[-1, 0.34, 0.42], [-0.95, 0.44, 0.66], [-0.6, 0.72, 0.94], [-0.18, 0.98, 1], [0.5, 1, 1], [0.86, 0.84, 0.9], [1, 0.66, 0.6]];
  const h = folded(b, { W, L, under: 0.9 * u, top: D, rows });
  plate(h, [-L * 0.93, -L * 0.62], [0, 1.9], { rise: 0.12, lift: 0.12, both: true, slant: 0.4 }); plate(h, [-L * 0.56, -L * 0.42], [0, 2.9], { rise: 0.1, lift: 0.1, both: true, paint: 'accent' });
  plate(h, [-L * 0.36, L * 0.04], [1.2, 2.9], { rise: 0.12, lift: 0.12, both: true, slant: 0.5, paint: 'patch' }); plate(h, [L * 0.62, L * 0.84], [0, 1.9], { rise: 0.12, both: true, paint: 'patch' });
  for (const z of S.at) shoulder(b, z * L, S);
  // Its eyes: a band of glass across the bow, a brow over it. Lamps along its chine.
  box([W * 0.56, 0.46 * u, 0.5 * u], [0, D * 0.62, -L * 0.985], { both: false, paint: 'lamp', cut: 0.1 }); box([W * 0.7, 0.36 * u, 1.3 * u], [0, D * 0.79, -L * 0.93], { both: false, paint: 'accent', cut: 0.12 });
  for (const q of S.lamps) bl([0.3 * u, 0.36 * u, L * 0.2], [W * 0.95, D * 0.45, q * L], { paint: 'lamp' });
  vent([W * 0.8, 0.7 * u], [0, D * 0.56, L + 0.04], { rot: [0, Math.PI, 0], slats: 0, deep: 0.5, frame: 'metal', both: false }); // its engine's slot, across the stern
  // The ring that takes a weapon, its light round it.
  drum([0, 0], [[D - 0.7, r * 1.2, r * 1.2, 'dark'], [D, r * 1.14, r * 1.14, 'metal'], [D + 0.06, r, r, 'lamp'], [D + 0.1, r * 0.9, r * 0.9, 'dark'], [D + 0.02, r * 0.86, r * 0.86, 'soot'], [D + 0.02, r * 0.5, r * 0.5, 'metal'], [D + 0.16, r * 0.42, r * 0.42, 'dark'], [D + 0.16, 0.001, 0.001, 'dark']], { seg: 24, both: false, stand: [0, R] });
  if (S.light) { // the heavy one's own light gun before the ring, and its engine's house behind
    tracker(b, S.light, S.lightSize, [0.7, 0.7]); const [at, long] = S.house; box([W * 0.62, 1.4, long], [0, D + 0.5, L * at], { both: false, cut: 0.4, nose: [0.9, 0.5], tail: [0.8, 0.7] }); vent([W * 0.44, 1.8], [0, D + 1.16, L * at], { rot: [Math.PI / 2, 0, 0], slats: 4, both: false });
  } else box([W * 0.3, 0.5, 1.3], [0, D + 0.05, L * 0.74], { both: false, paint: 'dark', cut: 0.16 });
  detail(() => {
    row([0.9 * u, D + 0.02, -L * 0.36], [2.1 * u, D - 0.02, -L * 0.34], 3, [0.2, 0.12, 0.2]); row([1.3 * u, D * 0.3 + 0.2 * (u - 1), -L * 0.9], [2.0 * u, D * 0.3 + 0.2 * (u - 1), -L * 0.8], 2, [0.3, 0.16, 0.2], 'lamp');
    if (!S.light) { hose([[1.1, D + 0.08, L * 0.7], [2.0, D + 0.05, L * 0.62], [2.3, D - 0.02, L * 0.46]], 0.1, { paint: 'metal' }); bl([0.7, 0.24, 1.1], [1.9, D + 0.02, L * 0.79], { cut: 0.08 }); }
  });
  if (S.deck) { const [q0, q1] = S.deck; plate(h, [q0 * L, q1 * L], [0, 2.4], { rise: 0.12, lift: 0.12, both: true, slant: 0.4 }); plate(h, [q1 * L + 0.25, q1 * L + 1.0], [0, 2.9], { rise: 0.1, lift: 0.1, both: true, paint: 'accent' }); }
  if (S.aft) S.aft(b, S);
};

/** What stands on the longer deck behind the ring: a shield vehicle's six cells, … */
const cells = ({ drum, box }, { D }) => {
  for (const z of [3.4, 5.7, 8.0]) drum([1.55, 0], [[D, 1.15, 1.15, 'metal'], [D + 0.4, 1.15, 1.15, 'dark'], [D + 0.4, 0.9, 0.9, 'vein'], [D + 1.3, 0.9, 0.9, 'vein'], [D + 1.3, 1.15, 1.15, 'body'], [D + 1.8, 1.0, 1.0, 'accent'], [D + 1.8, 0.001, 0.001, 'accent']], { ring: 'square', seg: 12, both: true, stand: [0, z] });
  box([0.7, 0.5, 6.4], [0, D + 0.2, 5.2], { both: false, paint: 'dark', cut: 0.14 });
};
/** …what the great rockets' fire is turned up by, … */
const deflector = ({ box, vent, pair, ...b }, { D }) => {
  pair((s) => slab(b, [[5.9, D - 0.2], [8.2, D + 1.7], [8.7, D + 1.7], [8.7, D - 0.2]], s * 2.7, s * 3.2, { paint: 'body', ends: ['body', 'body'] }));
  box([5.4, 0.4, 3.0], [0, D + 0.75, 7.2], { both: false, paint: 'soot', cut: 0.1, rot: [-0.69, 0, 0] }); box([5.4, 0.3, 0.5], [0, D + 1.72, 8.4], { both: false, paint: 'accent', cut: 0.08 });
};
/** …and an arc gun's dynamo, lying across. */
const dynamo = ({ box, rod, hose }, { D }) => {
  box([5.2, 0.8, 2.6], [0, D + 0.2, 7.2], { both: false, paint: 'patch', cut: 0.24 }); box([3.6, 1.7, 1.9], [0, D + 1.2, 7.2], { both: false, cut: 0.5 });
  for (const x of [0, 0.9]) box([0.4, 1.9, 2.1], [x, D + 1.2, 7.2], { both: x > 0, paint: x ? 'dark' : 'accent', cut: 0.5 }); rod([1.8, D + 1.2, 7.2], [2.3, D + 1.2, 7.2], 0.62, { both: true, seg: 12, paint: 'vein' });
  hose([[1.3, D + 0.6, 6.2], [1.6, D + 0.7, 5.4], [1.3, D - 0.1, 4.9]], 0.18, { paint: 'metal' });
};

const WALL = { y: 7.0 };
/** Coils in a round house on the ring, two broad smooth arms, a square post at the end of each. */
function shield(b) {
  const { box, bl, drum, rod, hose } = b, { y } = WALL, [lo, hi] = ARMS.post, mid = (lo + hi) / 2, tall = hi - lo;
  drum([0, 0], [[4.4, 3.3, 3.3, 'metal'], [4.9, 3.5, 3.5, 'body'], [6.0, 3.4, 3.4, 'body'], [6.6, 2.6, 2.6, 'dark'], [6.7, 1.9, 1.9, 'vein'], [8.9, 1.9, 1.9, 'vein'], [9.0, 2.7, 2.7, 'body'], [9.7, 2.6, 2.6, 'body'], [10.2, 1.7, 1.7, 'patch'], [10.4, 0.8, 0.8, 'lamp'], [10.5, 0.001, 0.001, 'lamp']], { seg: 22, both: false, stand: [0, RING] });
  for (let i = 0; i < 6; i++) { const a = (i / 6) * TAU + 0.5; bl([0.7, 2.7, 0.6], [Math.sin(a) * 2.3, y + 0.8, RING + Math.cos(a) * 2.3], { both: false, rot: [0, a, 0], paint: 'patch' }); }
  box([10.4, 1.1, 2.6], [0, y - 1.7, ARMS.z + 0.3], { both: false, paint: 'dark', cut: 0.3 }); box([3.0, 1.2, 4], [0, y - 1.9, -1.6], { both: false, paint: 'patch', cut: 0.2 });
  hose([[2.6, y - 1.6, -1.2], [3.3, y - 0.9, -2.2], [3.6, y - 1.4, -3.4]], 0.2, { paint: 'metal' });
  wallArms(b, y, {
    arm(x, along) {
      rod([x, y - 1.2, along(0)], [x, y + 1.1, along(0)], 1.5, { both: true, seg: 14, paint: 'accent' });
      box([1.6, 1.6, ARMS.long], [x, y, along(0.5)], { cut: 0.4, both: true }); for (const t of [0.3, 0.66]) box([1.9, 1.9, 1.3], [x, y, along(t)], { paint: 'dark', cut: 0.3, both: true });
      bl([0.5, 0.3, ARMS.long * 0.24], [x, y + 0.86, along(0.49)], { paint: 'accent' }); rod([x - 0.4, y, along(1)], [x + ARMS.off, y, along(1)], 0.8, { both: true, seg: 12, paint: 'accent' });
    },
    post(x, z) {
      box([1.3, tall + 0.4, 2.8], [x + 0.1, mid, z], { cut: 0.36, nose: [0.7, 1], both: true }); box([1.5, 1.5, 3.1], [x + 0.1, lo + 0.5, z], { paint: 'dark', cut: 0.3, both: true }); box([1.5, 1.5, 3.1], [x + 0.1, hi - 0.6, z], { paint: 'accent', cut: 0.3, both: true });
      bl([0.8, tall - 3, 0.3], [x + 0.1, mid, z - 1.42], { paint: 'vein' });
    },
  });
}

/** Two broad square rockets, well apart, each in a trough of smooth armour that stands up over the ring. */
function greatrockets(b) {
  const { box, bl, move, pair, rod, drum } = b, { y, z, over, nose, tail } = RAILS, X = RAILS.aside.compact, up = y + over, long = nose + tail, mid = z - (nose - tail) / 2, D = HEAVY.D;
  drum([0, 0], [[D, 3.3, 3.3, 'metal'], [D + 0.5, 3.5, 3.5, 'body'], [D + 1.0, 2.9, 2.9, 'dark']], { seg: 22, both: false, stand: [0, RING] });
  pair((s) => slab(b, [[z - 2.6, D - 0.8], [z - 1.0, y + 0.8], [z + 1.0, y + 0.8], [z + 2.4, D - 0.8]], s * 4.9, s * 5.8, { paint: 'patch', ends: ['body', 'body'] })); rod([4.4, y, z], [6.1, y, z], 0.85, { both: true, seg: 12, paint: 'accent' });
  move([0, y, z], railsUp(), () => {
    box([10.4, 1.2, 2.2], [0, y, z], { both: false, paint: 'dark', cut: 0.2 });
    box([3.2, 0.8, long - 2.2], [X, y + 0.55, mid - 0.2], { cut: 0.3, both: true });
    box([0.7, 2.6, long - 2.0], [X + 1.7, y + 1.6, mid], { cut: 0.2, both: true }); for (const q of [z - 9.6, z - 4.6, z - 0.4]) box([0.9, 2.6, 1.2], [X + 1.75, y + 1.65, q], { paint: 'dark', cut: 0.26, both: true });
    bothRockets(b, 'compact', (x, h) => {
      const r = 1.32, z0 = z - nose, row = (q, a, paint) => [z0 + q, a, a, paint];
      drum([x, h], [row(0, 0.001, 'accent'), row(0, 0.95, 'accent'), row(0.9, r, 'accent'), row(3.2, r, 'accent'), row(3.4, r - 0.06, 'lamp'), row(3.9, r - 0.06, 'lamp'), row(4.1, r, 'body'), row(11.4, r, 'body'), row(11.6, r + 0.05, 'patch'), row(15.4, r + 0.05, 'patch'), row(16.2, 1.1, 'metal'), row(17.6, 1.2, 'metal'), row(17.6, 0.9, 'soot')], { ring: 'square', seg: 16, both: false });
      drum([x, h], [row(17.6, 0.9, 'soot'), row(16.9, 0.7, 'fire'), row(16.9, 0.001, 'fire')], { ring: 'square', seg: 12, both: false });
      bl([0.4, 0.5, 5.6], [x, h + r + 0.12, z0 + 8.0], { both: false, paint: 'accent' });
    });
    railLamps(b, (q) => bl([0.5, 0.24, 1.2], [X + 1.7, y + 2.96, q], { paint: 'vein' }));
  });
}

const ARC = { y: 7.6, hinge: [0, 7.6, RING - 2], tip: RING - 15.4 };
/** Two broad blunt horns with the charge between them on a low folded house; four square coils stand open on its back. */
function arcgun(b) {
  const { box, bl, move, hull, drum, rod, load, vent } = b, { y } = ARC, D = HEAVY.D;
  move([0, D, RING], yaws(0), () => {
    drum([0, 0], [[D, 3.2, 3.2, 'metal'], [D + 0.5, 3.5, 3.5, 'body'], [y - 1.2, 2.9, 2.9, 'dark']], { seg: 22, both: false, stand: [0, RING] });
    hull([[RING - 2.6, 2.4, 0.9, 0.9, 0, y], [RING - 1.2, 3.3, 1.5, 1.2, 0, y], [RING + 3.0, 3.5, 1.6, 1.2, 0, y], [RING + 4.4, 2.6, 0.9, 0.9, 0, y]], { section: FOLD, steps: 1, ends });
    box([4.0, 0.4, 1.4], [0, y + 1.45, RING - 0.9], { both: false, paint: 'accent', cut: 0.12 }); vent([3.0, 0.9], [0, y, RING + 4.44], { rot: [0, Math.PI, 0], slats: 0, frame: 'metal', both: false });
    openCoils(b, y + 1.3, [RING + 0.9, RING + 3.0], 1.75, { ring: 'square', r: 1.05 });
    move(ARC.hinge, lifts(0), () => {
      box([4.2, 1.6, 2.4], [0, y, RING - 3.4], { both: false, paint: 'dark', cut: 0.4 });
      hull([[RING - 15.8, 0.75, 0.6, 0.6, 1.9, y], [RING - 14.6, 1.0, 0.85, 0.85, 2.3, y], [RING - 11.4, 1.15, 1.05, 1.05, 3.3, y], [RING - 6.8, 1.2, 1.15, 1.15, 3.3, y], [RING - 3.8, 1.1, 1.1, 1.1, 2.2, y]], { section: FOLD, steps: 2, both: true, cuts: [RING - 13.2], paint: (q) => (q < RING - 13.2 ? 'accent' : 'body'), ends: ['dark', 'dark'] });
      for (const [q, x] of [[RING - 10.6, 3.35], [RING - 7.0, 3.35]]) box([2.7, 2.6, 1.3], [x, y, q], { paint: 'dark', cut: 0.4, both: true });
      [[RING - 5.0, 1.55, 0.36], [RING - 6.7, 2.0, 0.06], [RING - 8.8, 2.12, 0], [RING - 11.0, 2.08, -0.1], [RING - 13.0, 1.6, -0.28]].forEach(([q, x, r], i) => load(0, 3 + i, () => bl([0.4, 1.0, 1.5], [x, y, q], { paint: 'vein', rot: [0, r, 0] })));
      drum([0, y], [[RING - 6.8, 0.01, 0.01, 'vein'], [RING - 6.4, 0.9, 0.9, 'vein'], [RING - 5.4, 1.1, 1.1, 'vein'], [RING - 4.6, 0.9, 0.9, 'metal']], { ring: 'square', seg: 14, both: false });
    });
  });
}

const TANK = { foot: [0, 3.4, RING], gun: [0, 4.1, -1.6], tip: -12.85, light: [0, 5.4, 2.2], lightSize: 1.25 };
/** A split gun, two square rails with the charge between them, on a broad low house. */
function tank(b) {
  const { box, bl, move, plate, hull, vent, rod, row, detail } = b, y = 4.0;
  move(TANK.foot, yaws(0), () => {
    rod([0, 3.3, RING], [0, 3.8, RING], 1.8, { both: false, seg: 18, paint: 'metal' });
    const h = hull([[-3.0, 1.9, 0.6, 0.3], [-1.8, 2.7, 1.15, 0.5], [2.8, 3.3, 1.4, 0.5], [4.6, 2.9, 1.15, 0.4], [5.4, 2.2, 0.7, 0.3]].map((q) => [...q, 0, y]), { section: FOLD, steps: 1, ends });
    plate(h, [-1.5, 1.0], [0.9, 2.8], { rise: 0.12, both: true, slant: 0.4, paint: 'patch' }); plate(h, [1.4, 3.4], [0.9, 2.8], { rise: 0.12, both: true, slant: 0.4 }); plate(h, [3.6, 4.4], [-1.9, 1.9], { rise: 0.1, paint: 'accent' });
    box([1.1, 1.0, 3.0], [3.15, y + 0.05, 2.4], { cut: 0.24, nose: [0.8, 0.7], paint: 'patch' }); bl([0.14, 0.3, 1.6], [3.72, y + 0.1, 2.3], { paint: 'lamp' });
    move(TANK.gun, lifts(0, 1.1), () => {
      box([2.6, 1.3, 2.4], [0, y + 0.1, -3.4], { both: false, cut: 0.24, nose: [0.9, 0.8], paint: 'patch' });
      box([0.62, 1.1, 8.0], [0.86, y + 0.1, -8.2], { cut: 0.16, both: true }); box([0.74, 1.3, 1.3], [0.88, y + 0.1, TANK.tip + 0.65], { cut: 0.2, both: true, paint: 'accent' });
      bl([0.9, 0.56, 7.6], [0, y + 0.14, -8.0], { both: false, paint: 'vein' });
      for (const q of [-5.4, -7.6, -9.8]) { box([2.9, 1.36, 0.9], [0, y + 0.1, q], { both: false, paint: 'dark', cut: 0.24 }); bl([1.1, 0.16, 0.5], [0, y + 0.84, q], { both: false, paint: 'accent' }); }
      detail(() => { for (const q of [-6.5, -8.7]) bl([0.16, 0.44, 0.7], [1.2, y + 0.1, q], { paint: 'heat' }); });
    });
    tracker(b, TANK.light, TANK.lightSize, [0.6, 0.6]);
    vent([2.6, 0.5], [0, y + 0.36, 5.42], { rot: [0, Math.PI, 0], slats: 0, frame: 'metal' }); row([0.7, y + 1.3, -0.6], [0.7, y + 1.42, 0.6], 2, [0.3, 0.14, 0.34], 'lamp');
  });
}

const FLAK = { gun: [0, 5.3, RING], tip: RING - 8.2, arm: 3.9, hand: [[-0.62, -0.42], [0.62, -0.42], [0, 0], [-0.62, 0.42], [0.62, 0.42]] }; // (`hand`: its five barrels about its arm's middle, as on a die: from above two pairs well apart, no comb)
/** Two arms well off a narrow house, a hand of five long barrels on each. */
function flaktank(b) {
  const { box, bl, move, rod, barrel, vent, detail } = b, [, y, z] = FLAK.gun;
  move([0, 3.4, z], yaws(0), () => {
    rod([0, 3.3, z], [0, 4.0, z], 1.9, { both: false, seg: 18, paint: 'metal' }); box([2.5, 2.6, 4.4], [0, y - 0.3, z + 0.6], { both: false, cut: 0.4, nose: [0.8, 0.8] }); box([1.5, 0.5, 2.4], [0, y + 1.1, z + 0.9], { both: false, cut: 0.14, paint: 'accent' });
    vent([2.0, 0.9], [0, y - 0.1, z + 2.86], { rot: [0, Math.PI, 0], slats: 3, both: false }); bl([1.6, 0.36, 0.3], [0, y + 0.3, z - 1.55], { both: false, paint: 'lamp' });
    detail(() => rod([0.7, y + 0.8, z + 2.0], [0.8, y + 3.4, z + 2.5], 0.05, { seg: 4, paint: 'metal', both: true }));
    move(FLAK.gun, lifts(0), () => {
      rod([1.0, y, z], [3.2, y, z], 0.7, { both: true, seg: 12, paint: 'dark' });
      box([2.6, 1.7, 3.2], [FLAK.arm, y, z + 0.1], { cut: 0.36, nose: [0.96, 0.8], tail: [0.8, 0.7] }); box([2.74, 1.82, 0.7], [FLAK.arm, y, z - 0.7], { cut: 0.36, paint: 'accent' }); box([2.2, 1.5, 0.7], [FLAK.arm, y, z - 1.7], { cut: 0.3, paint: 'dark' });
      FLAK.hand.forEach(([out, up], i) => {
        const x = FLAK.arm + out;
        move([x, y + up, z - 3], posed((_, slide, s) => { slide[2] = 0.6 * (s.jab[i] ?? 0); }), () => barrel([x, y + up], FLAK.tip, z - 1.9, [[0, 0.38, 'accent'], [0.14, 0.38, 'accent'], [0.16, 0.26, 'metal'], [1, 0.28, 'metal']], 0.2, { seg: 6, deep: 0.4 }), {});
      });
      bl([1.9, 0.3, 0.4], [FLAK.arm, y + 0.8, z + 0.5], { paint: 'lamp' });
    });
  });
}

const SIEGE = { hinge: [0, 5.5, RING + 1.6], rest: 0.12, lift: 0.67, tip: RING - 11.85, coils: 6, kicks: 1.7, ring: RING, legs: [-0.6, 2.3], barrel: [11.4, -7.6, 2.0], collars: [-3.6, -6.4, -9.2, -12.6], lit: [[-4.55, 0.7], [-5.4, 0.7], [-7.35, 0.7], [-8.2, 0.7], [-10.3, 0.9], [-11.45, 0.9]] };
/** …and as a battle has it: a longer barrel with a collar and two coils more, further back on the longer hull. */
const SIEGE_LONG = { ...SIEGE, hinge: [0, 5.8, 6.2], tip: -10.3, coils: 8, ring: 4.6, legs: [4.0, 5.55], barrel: [14.6, -9.2, 2.2], collars: [-3.6, -6.4, -9.2, -12.0, -15.9], lit: [[-4.55, 0.7], [-5.4, 0.7], [-7.35, 0.7], [-8.2, 0.7], [-10.15, 0.7], [-11.0, 0.7], [-13.4, 1.0], [-14.7, 1.0]] };
/** One broad square barrel in collars of light, which lifts as it is made ready, on a low cradle open behind; four legs slide out of its flanks and stand. */
const siegegun = (S) => (b) => {
  const { box, bl, move, pair, rod, drum, vent, load, hose } = b, [, y, z] = S.hinge, foot = y - 0.6, [l0, l1] = S.legs, leg = (l0 + l1) / 2;
  drum([0, 0], [[3.3, 2.2, 2.2, 'metal'], [foot - 0.9, 2.6, 2.6, 'body'], [foot - 0.6, 2.2, 2.2, 'dark']], { seg: 18, both: false, stand: [0, S.ring] });
  pair((s) => slab(b, [[z - 3.4, foot - 0.9], [z - 1.4, foot + 1.7], [z + 1.6, foot + 1.7], [z + 3.0, foot - 0.9]], s * 1.8, s * 2.7, { paint: 'patch', ends: ['body', 'body'] })); rod([1.7, y, z], [2.95, y, z], 0.8, { both: true, seg: 12, paint: 'accent' });
  move([5.2, 1.9, leg], posed((_, slide, s) => { slide[0] = -2.3 * (1 - ease(s.act, 0, 0.45)); }), () => {
    for (const q of S.legs) box([3.4, 0.8, 1.2], [5.9, 1.9, q], { cut: 0.18, paint: 'patch' });
    move([7.1, 1.6, leg], posed((_, slide, s) => { slide[1] = 1.1 * (1 - ease(s.act, 0.35, 0.65)); }), () => {
      for (const q of S.legs) { rod([7.1, 0.9, q], [7.1, 2.5, q], 0.42, { both: true, seg: 8, paint: 'metal' }); box([1.7, 0.5, 2.0], [7.1, 0.7, q], { cut: 0.14, paint: 'accent' }); }
    });
  });
  move(S.hinge, posed((turn, _, s) => { turn[0] = SIEGE.rest + (SIEGE.lift - SIEGE.rest) * ease(s.act, 0.3, 1); }), () => {
    box([3.0, 2.7, 5.4], [0, y, z + 0.4], { both: false, cut: 0.6, tail: [0.8, 0.8] }); vent([1.8, 1.4], [0, y, z + 3.14], { rot: [0, Math.PI, 0], slats: 3, frame: 'metal', both: false }); box([3.3, 0.6, 2.4], [0, y + 1.4, z + 0.6], { both: false, paint: 'accent', cut: 0.2 });
    move([0, y, z - 2], posed((_, slide, s) => { slide[2] = SIEGE.kicks * s.turrets[0].kick; }), () => {
      box([S.barrel[2], S.barrel[2], S.barrel[0]], [0, y, z + S.barrel[1]], { both: false, cut: 0.5 });
      for (const q of S.collars) box([2.9, 2.9, 1.1], [0, y, z + q], { both: false, paint: q === S.collars.at(-1) ? 'accent' : 'dark', cut: 0.6 });
      S.lit.forEach(([q, l], i) => load(0, i, () => bl([2.3, 0.7, l], [0, y, z + q], { paint: 'vein', both: false }))); // its coils, lit one by one
      box([1.4, 1.4, 0.3], [0, y, S.tip + 0.15], { both: false, paint: 'vein', cut: 0.2 });
    });
  });
  hose([[1.6, foot - 0.4, z + 2.6], [2.2, foot - 0.7, z + 3.4], [2.0, foot - 1.3, z + 3.8]], 0.14, { paint: 'metal' });
};

const RACK = { hinge: [0, 5.7, RING + 1.2], low: 6.82, apart: [1.64, 1.18], tip: RING - 4.6 };
/** The middle row stands a little wider than the two beside it, as the case does. */
const tubeAt = ([c, r]) => [c * RACK.apart[0] * (r === 1 ? 1 : 0.92), RACK.low + r * RACK.apart[1]];
/** Twelve small rockets in a smooth case that stands up over the stern, open above: from the air the upper four lie side by side in it, and are gone one by one as they fire. */
function rack(b) {
  const { box, bl, hull, move, pair, rod, drum } = b, [, y, z] = RACK.hinge;
  move([0, 3.4, RING], yaws(0), () => {
    drum([0, 0], [[y - 2.4, 2.0, 2.0, 'metal'], [y - 1.8, 2.3, 2.3, 'body'], [y - 1.4, 1.9, 1.9, 'dark']], { seg: 18, both: false, stand: [0, RING] });
    pair((s) => slab(b, [[RING - 0.9, y - 1.7], [z - 0.7, y + 0.7], [z + 0.7, y + 0.7], [RING + 2.2, y - 1.7]], s * 2.2, s * 2.8, { paint: 'patch', ends: ['body', 'body'] })); rod([2.0, y, z], [2.95, y, z], 0.55, { both: true, seg: 12, paint: 'accent' });
    move(RACK.hinge, stoodUp(), () => {
      box([3.6, 0.7, 5.2], [0, y - 0.1, z - 1.4], { both: false, paint: 'dark', cut: 0.14 });
      hull([[z - 4.0, 3.4, 0.9, 1.75], [z - 3.7, 3.7, 0.9, 2.0], [z + 1.2, 3.7, 0.9, 2.0], [z + 1.5, 3.7, 1.7, 2.0], [z + 2.2, 3.2, 1.6, 1.6], [z + 2.5, 2.4, 1.1, 1.1]].map((q) => [...q, 0, y + 2.3]), { section: FOLD, steps: 1, ends: ['soot', 'dark'] });
      bl([5.8, 0.12, 5.0], [0, y + 3.16, z - 1.3], { both: false, paint: 'soot' }); bl([0.26, 0.6, 5.0], [0, y + 3.44, z - 1.3], { both: false, paint: 'metal' }); bl([0.26, 0.6, 5.0], [1.51, y + 3.44, z - 1.3], { paint: 'metal' }); box([0.6, 1.9, 5.6], [3.2, y + 3.05, z - 1.2], { cut: 0.3 }); box([0.72, 3.4, 0.5], [3.42, y + 2.4, z - 2.6], { paint: 'accent', cut: 0.2 });
      for (const c of [-1.5, -0.5, 0.5, 1.5]) for (const h of [y + 1.8, y + 2.8]) { rod([c * 1.05, h, z + 2.4], [c * 1.05, h, z + 2.8], 0.42, { both: false, seg: 8, paint: 'metal' }); rod([c * 1.05, h, z + 2.7], [c * 1.05, h, z + 2.84], 0.27, { both: false, seg: 8, paint: 'soot' }); }
      bl([0.14, 0.3, 2.6], [3.72, y + 2.3, z - 0.4], { paint: 'lamp' });
      for (const at of TUBES) { const [x, h] = tubeAt(at); if (at[1] < 2) rod([x, h, z - 4.3], [x, h, z - 3.9], 0.5, { both: false, seg: 12, paint: 'metal' }); }
      loaded(b, (c, r) => { const [x, h] = tubeAt([c, r]); rod([x, h, z - 4.1], [x, h, RACK.tip], 0.5, { both: false, r1: 0.12, seg: 10, paint: 'accent' }); if (r === 2) { rod([x, h, z + 1.3], [x, h, z - 2.3], 0.56, { both: false, seg: 10, paint: 'body' }); rod([x, h, z - 2.3], [x, h, z - 4.1], 0.56, { both: false, seg: 10, paint: 'accent' }); } });
    });
  });
}

/** The longer heavy hull with `aft` behind its ring, and what shots meet of it: the hull and the house at its stern. */
const longHull = (aft, ring = RING) => ({ draw: body({ ...LONG, aft, ring }), foot: 4.0, swings: 2.6, light: trackerAt(LONG.light, LONG.lightSize), bands: [12, 2.8, -12.4, 1.2] });
const LONG_BOXES = [[0, 2.8, 0, 9.0, 2.2, 17], [0, 5.2, 11.6, 2.4, 0.8, 3.0]];

/** Their hulls and the mounts on them, as breakers.js has the Hegemony's. Square at its corners, it is met a little farther out than half its length (8.6): the sphere is as full of it as theirs is. */
export const LANCES = Object.freeze({
  hulls: { light: { draw: body(LIGHT), foot: 3.0, reach: 9.2, swings: 2.6, bands: [5.8, 0.95, -6.4, 0.55] }, heavy: { draw: body(HEAVY), foot: 4.0, reach: 14, swings: 2.6, light: trackerAt(HEAVY.light, HEAVY.lightSize), bands: [9, 2.6, -9.6, 1.2] } },
  mounts: {
    shield: { hull: 'heavy', draw: shield, gun: [0, HEAVY.D + 3, RING], muzzles: [] },
    greatrockets: { hull: 'heavy', draw: greatrockets, gun: [0, RAILS.y, RAILS.z], muzzles: railMuzzles('compact'), plates: LAMPS },
    arcgun: { hull: 'heavy', draw: arcgun, turns: RING, gun: ARC.hinge, muzzles: [[0, ARC.y, ARC.tip]], plates: 8 },
    tank: { draw: tank, turns: TANK.foot[2], gun: TANK.gun, muzzles: [[0, TANK.gun[1], TANK.tip]], light: trackerAt(TANK.light, TANK.lightSize) },
    siegegun: { draw: siegegun(SIEGE), gun: SIEGE.hinge, lift: SIEGE.lift, tip: SIEGE.tip, plates: SIEGE.coils },
    rack: { draw: rack, turns: RING, gun: RACK.hinge, plates: TUBES.length, muzzles: TUBES.map((at) => [...tubeAt(at), RACK.tip]) },
    flaktank: { draw: flaktank, abreast: 2, turns: FLAK.gun[2], gun: FLAK.gun, muzzles: FLAK.hand.flatMap(([out, up]) => [1, -1].map((s) => [s * (FLAK.arm + out), FLAK.gun[1] + up, FLAK.tip])) },
  },
  fields: {
    flaktank: { hull: { draw: body({ ...FIELD.flaktank, ring: 1.0 }), foot: 3.0, swings: 2.6, bands: [4.8, 0.8, -5, 0.45] }, size: 0.72, by: [1, 1, 1], to: [-0.94, -0.68], reach: 7.2, long: 5.1, wide: 4.6 },
    rack: { hull: { draw: body(FIELD.rack), foot: 3.0, swings: 2.6, bands: [5.4, 0.9, -5.4, 0.55] }, size: 1.12, by: [1.57, 1.03, 1.12], to: [0.3, 0], reach: 9.8, long: 8.8, wide: 8.5 },
    siegegun: { hull: { draw: body(FIELD.siegegun), foot: 3.0, swings: 2.6, bands: [8.6, 2.3, -8.6, 0.9] }, size: 1.18, by: [1.18, 1.18, 1.18], reach: 14, long: 13.9, wide: 7.6, mount: { draw: siegegun(SIEGE_LONG), gun: SIEGE_LONG.hinge, lift: SIEGE.lift, tip: SIEGE_LONG.tip, plates: SIEGE_LONG.coils },
      boxes: [[0, 2.4, 0, 7.4, 2.0, 13.9], [0, 5.4, 7.3, 2.6, 1.9, 3.4], [0, 6.85, -0.6, 1.75, 1.75, 11.8]], moves: { lifts: [SIEGE.rest, SIEGE.lift, 0.3, 1] } },
    shield: { hull: longHull(cells, RING - 3.7), by: [1, 1, 1], to: [0, -3.7], ahead: 3.7, reach: 17.5, long: 17, wide: 9.0, boxes: [...LONG_BOXES, [0, 7.4, RING - 3.7, 3.5, 3.1, 3.5]] },
    greatrockets: { hull: longHull(deflector), by: [1, 1, 1.2], to: [0, -0.52], rails: 1.2, reach: 17.5, long: 17, wide: 9.0, boxes: [...LONG_BOXES, [0, 8.0, -5.1, 5.1, 2.4, 10.9]], moves: { lifts: [0, RAILS.lift, 0, 1] } },
    arcgun: { hull: longHull(dynamo), by: [1.15, 1.15, 1.15], to: [-0.66, -0.21], reach: 17.5, long: 17, wide: 9.0, boxes: [...LONG_BOXES, [0, 9.2, 2.6, 4.0, 5.0, 3.6], [0, 8.1, -9.5, 5.4, 1.6, 7.3]], moves: { turns: true } },
  },
});
