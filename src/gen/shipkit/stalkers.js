// The stalkers (the attack on your base; vehicleparts.js has their state's dials): they walk to the wall of your base and leap
// it on jets (stalkerleap.js). The Hegemony's: a body slung low between four great legs that bend over it, claws that grip, two
// great guns and its missiles carried high, a jet pack at either flank. The Compact's: a flat blade of a body between four knees
// that stand over it, its shins long sickles, the split gun along its spine, a round jet in a pod at each flank. Beside what the
// others' state holds, theirs has `stride`, `low` and `tuck` (legs.js), and `jet` (0 to 1) swings their jets down to burn;
// `act` lifts the Hegemony's missiles. The Compact's is drawn in units of its own, SIZE of the world's each.
import { TAU } from './groundparts.js';
import { drawLeg, four } from './legs.js';
import { bench, lifts, posed, tracker, trackerAt, yaws } from './vehicleparts.js';

const one = { both: false };

// ---------- the Hegemony's ----------

const TOE = 0.55; // how high its feet are hinged
/**
 * How it walks (legs.js): its bones; a turn of its legs is `step` long, each foot `down` for that share of it, falling at its `beat`; `lift` how high a foot
 * goes; `dip` how far its body sinks at each step. `crouch`, `push`: units it sinks before a leap and rises on its legs as it goes.
 */
const BREAKER = Object.freeze({
  size: 1, bones: [Math.hypot(3.5, 1.75), Math.hypot(Math.hypot(4.55, 3.3) - 3.5, 5.7)], step: 6.13, down: 0.62, beat: [0, 0.5, 0.5, 0], lift: 1.5, dip: 0.16, crouch: 1.7, push: 1.3,
  legs: four({ hip: [2.0, 4.5, -2.1], foot: [6.55, TOE, -5.4], fold: [4.2, TOE + 0.7, -3.3] }, { hip: [2.0, 4.5, 2.1], foot: [6.55, TOE, 5.4], fold: [4.2, TOE + 0.7, 3.3] }),
});

function clawed(b, n) {
  const { bl, box, rod, hull, leaning, along, claw } = b, [l1] = BREAKER.bones;
  drawLeg(b, BREAKER, n, {
    thigh: (_, knee, a) => {
      rod([0, 0, -0.95], [0, 0, 0.95], 0.72, { ...one, seg: 8, paint: 'dark' }); rod([0, 0, -1.05], [0, 0, 1.05], 0.36, { ...one, seg: 8, paint: 'accent' });
      const mid = [knee[0] / 2, knee[1] / 2, 0];
      box([l1 * 0.92, 1.05, 1.05], mid, { ...one, rot: [0, 0, a], cut: 0.2, paint: 'patch' });
      leaning(mid, a, () => {
        box([l1 * 0.62, 0.42, 1.3], [0.1, 0.62, 0], { ...one, cut: 0.14 }); bl([l1 * 0.2, 0.2, 1.36], [-0.75, 0.74, 0], { ...one, paint: 'accent' });
        rod([-l1 * 0.38, -0.72, 0], [l1 * 0.1, -0.72, 0], 0.24, { ...one, seg: 6, paint: 'dark' }); rod([l1 * 0.08, -0.72, 0], [l1 * 0.44, -0.55, 0], 0.14, { ...one, seg: 6, paint: 'metal' });
      });
    },
    // The shin, a blade that narrows to the claw.
    shin: (knee, toe, a) => {
      rod([...knee, -0.8], [...knee, 0.8], 0.78, { ...one, seg: 10, paint: 'metal' }); rod([...knee, -0.88], [...knee, 0.88], 0.42, { ...one, seg: 8, paint: 'lamp' });
      const down = (u) => knee.map((v, i) => v + (toe[i] - v) * u), L = 0.93 * BREAKER.bones[1];
      leaning([...down(0.5), 0], a, () => {
        along(() => hull([[-L / 2 - 0.3, 0.55, 0.9, 0.3, 0, 0], [-L * 0.12, 0.62, 0.95, 0.65, 0, 0], [L * 0.02, 0.5, 0.6, 0.5, 0, 0], [L / 2, 0.36, 0.36, 0.36, 0, 0]], { section: 'block', steps: 1, paint: (z) => (z > L * 0.14 ? 'dark' : 'body'), cuts: [L * 0.14], ends: ['dark', 'dark'] }));
        bl([L * 0.34, 0.24, 0.62], [-L * 0.2, 0.98, 0], { ...one, paint: 'accent', cut: 0.06 }); bl([L * 0.2, 0.3, 0.16], [-L * 0.16, 0.12, 0.64], { ...one, paint: 'lamp' });
        rod([-L * 0.3, -0.75, 0], [L * 0.36, -0.42, 0], 0.13, { ...one, seg: 5, paint: 'metal' });
      });
    },
    foot: ([x, y]) => {
      rod([x, y, -0.45], [x, y, 0.45], 0.46, { ...one, seg: 8, paint: 'metal' });
      for (let i = 0; i < 4; i++) { const w = (i / 4) * TAU + 0.78, d = [Math.cos(w), Math.sin(w)]; claw([x + d[0] * 0.2, y + 0.12, d[1] * 0.2], [x + d[0] * 1.35, y - 0.12, d[1] * 1.35], [x + d[0] * 1.75, y - TOE + 0.02, d[1] * 1.75], 'patch'); }
    },
  });
}

/** Its body, slung between its legs: a face with a lit slit, a furnace under it. */
function breakerBody(b) {
  const { bl, box, vent, hull, plate, drum, hose } = b;
  const h = hull([[-5.4, 0.9, 0.4, 0.6, 0, 4.1], [-3.8, 1.7, 0.9, 1.0, 0, 4.4], [2.8, 1.95, 1.15, 1.1, 0, 4.5], [4.8, 1.3, 0.8, 0.6, 0, 4.8]], { section: 'block', steps: 2, ends: ['dark', 'dark'] });
  plate(h, [-3.6, -1.9], [0, 2.4], { rise: 0.1, lift: 0.2, both: true }); plate(h, [-5.1, -3.8], [0, 1.9], { rise: 0.08, both: true, paint: 'patch' });
  bl([1.5, 0.2, 0.2], [0, 3.95, -5.42], { both: false, paint: 'lamp' });
  box([0.42, 0.55, 2.0], [0.8, 3.6, -5.5], { cut: 0.1, nose: [0.4, 0.4], paint: 'accent', rot: [-0.25, 0.2, 0] }); // jaws
  drum([0, 0], [[3.1, 1.4, 1.4, 'dark'], [2.35, 0.85, 0.85, 'fire', 0.5], [2.35, 0.001, 0.001, 'fire', 0.7]], { seg: 12, both: false, stand: [0, 0.2] });
  drum([0, 0], [[2.25, 0.95, 0.95, 'metal'], [2.35, 1.2, 1.2, 'metal'], [3.6, 1.45, 1.45, 'dark'], [3.6, 0.5, 0.5, 'dark']], { seg: 12, both: false, stand: [0, 0.2] });
  for (const z of [-2.1, 2.1]) box([1.7, 1.2, 1.5], [1.5, 4.5, z], { cut: 0.24, paint: 'dark' }); // what each leg is hung on
  hose([[1.1, 3.8, -3.4], [1.5, 3.1, -2.4], [1.2, 3.1, -1.2], [0.9, 3.4, -0.6]], 0.13, { paint: 'metal' });
  vent([1.1, 0.5], [0, 5.0, 4.86], { rot: [0, Math.PI, 0], slats: 2 });
}

const PACK = { at: [1.75, 5.2, 4.8], throats: [-0.42, 0.42], long: 2.4, down: 1.2 }; // its hinge, its throats over and under it and how far aft their mouths are, and radians it swings down
/** A jet pack at its stern, one each side of the furnace's vent: two square throats in a raked housing, swung down to burn by `jet`. */
function packs(b) {
  const { box, bl, rod, move, drum, vent } = b, [x, y] = PACK.at, z = PACK.at[2] + 0.5;
  rod([0.9, y, z - 0.5], [x, y, z - 0.5], 0.42, { both: true, seg: 8, paint: 'metal' });
  move(PACK.at, posed((turn, _, s) => { turn[0] = PACK.down * s.jet; }), () => {
    box([1.5, 1.7, 2.0], [x, y, z + 0.2], { nose: [0.8, 0.75], cut: 0.24 }); box([1.6, 0.34, 1.0], [x, y + 0.72, z + 0.2], { paint: 'accent', cut: 0.1 });
    vent([0.8, 0.6], [x + 0.77, y, z + 0.1], { rot: [0, -Math.PI / 2, 0], slats: 3 });
    for (const q of PACK.throats) drum([x, y + q], [[z + 1.1, 0.34, 0.34, 'dark'], [z + 1.9, 0.44, 0.38, 'metal'], [z + 1.9, 0.34, 0.3, 'soot'], [z + 1.3, 0.28, 0.24, 'fire', 0.5], [z + 1.3, 0.001, 0.001, 'fire', 0.9]], { ring: 'square', seg: 8, both: true });
    bl([0.2, 0.9, 0.3], [x + 0.72, y, z + 1.0], { paint: 'patch' });
  }, { far: true, name: 'jet' });
}

const TURRET = { foot: [0, 6, 0.5], gun: [0, 8.6, 0.3], out: 2.75, tip: -8.6, light: [0, 9.9, -0.5], lightSize: 1.05 }; // high enough for its guns to go round over its knees
function breaker(k) {
  const b = bench(k), { bl, box, move, plate, drum, barrel, rod, vent, hull } = b, y = 8.5, X = TURRET.out;
  breakerBody(b); packs(b);
  BREAKER.legs.forEach((_, n) => clawed(b, n));
  drum([0, 0], [[5.3, 1.9, 1.9, 'dark'], [5.9, 1.7, 1.7, 'metal'], [6.7, 1.6, 1.6, 'lamp'], [6.95, 1.6, 1.6, 'metal'], [8.0, 1.5, 1.5, 'soot'], [8.0, 0.001, 0.001, 'soot']], { seg: 16, both: false, stand: [0, 0.5] });
  move(TURRET.foot, yaws(0), () => {
    const h = hull([[-3.4, 1.1, 0.3, 0.6, 0, y - 0.1], [-1.8, 1.8, 1.0, 0.9, 0, y], [2.6, 1.9, 1.3, 0.95, 0, y], [4.4, 1.4, 0.9, 0.5, 0, y + 0.15]], { section: 'block', steps: 2, ends: ['dark', 'dark'] });
    plate(h, [-1.6, 0.4], [0, 1.6], { rise: 0.1, both: true, paint: 'patch' }); plate(h, [2.0, 3.0], [-2, 2], { rise: 0.1, paint: 'accent' });
    bl([1.6, 0.18, 0.2], [0, y + 0.18, -3.15], { both: false, paint: 'lamp' });
    // A gun on each shoulder, one kicking after the other (`jab`).
    move(TURRET.gun, lifts(0), () => {
      rod([1.4, y + 0.1, 0.3], [2.4, y + 0.1, 0.3], 0.7, { both: true, seg: 10, paint: 'metal' });
      box([1.7, 1.9, 4.0], [X, y + 0.1, 0.7], { cut: 0.3, nose: [0.85, 0.8], tail: [0.8, 0.7] }); box([1.2, 0.34, 2.2], [X, y + 0.96, 0.8], { cut: 0.1, paint: 'accent' }); vent([1.7, 0.7], [X + 0.87, y + 0.1, 0.9], { rot: [0, -Math.PI / 2, 0], slats: 3 });
      [1, -1].forEach((s1, i) => move([s1 * X, y + 0.1, -1], posed((_, slide, s) => { slide[2] = 1.3 * (s.jab[i] ?? 0); }), () => {
        barrel([s1 * X, y + 0.1], TURRET.tip, -0.8, [[0, 0.62, 'accent'], [0.05, 0.72, 'accent'], [0.13, 0.72, 'dark'], [0.14, 0.46, 'heat'], [0.2, 0.46, 'heat'], [0.21, 0.44, 'metal'], [0.5, 0.48, 'metal'], [0.52, 0.68, 'body'], [0.66, 0.74, 'body'], [0.67, 0.55, 'vein'], [0.75, 0.55, 'vein'], [0.76, 0.76, 'dark'], [0.83, 0.76, 'dark'], [0.84, 0.55, 'vein'], [0.92, 0.55, 'vein'], [0.93, 0.76, 'dark'], [1, 0.76, 'dark']], 0.36, { ring: 'square', seg: 12, deep: 0.9, glow: 'vein', both: false });
      }));
    });
    // A rack of missiles on its back that lifts, and the gun that follows ships.
    move([0, y + 1.0, 4.2], posed((turn, _, s) => { turn[0] = 0.6 * s.act; }), () => {
      box([3.0, 1.0, 2.6], [0, y + 1.45, 3.1], { both: false, cut: 0.16, paint: 'patch' }); bl([3.06, 0.24, 0.7], [0, y + 1.88, 3.4], { both: false, paint: 'accent' });
      for (const x of [0.36, 1.08]) for (const q of [0.24, 0.68]) { bl([0.56, 0.36, 0.12], [x, y + 1.0 + q, 1.78], { paint: 'soot' }); bl([0.24, 0.2, 0.2], [x, y + 1.0 + q, 1.74], { paint: 'lamp' }); }
    });
    bl([1.4, 0.8, 0.7], [0, y + 0.75, 4.2], { both: false });
    tracker(b, TURRET.light, TURRET.lightSize);
    rod([1.3, y + 0.8, 3.7], [1.8, y + 3.6, 4.4], 0.05, { both: true, seg: 4, paint: 'metal' });
  });
}

// ---------- the Compact's ----------

const SIZE = 0.72;
/** How it walks, as BREAKER. */
const STRIDER = Object.freeze({
  size: SIZE, bones: [9.5, 14], step: 13, down: 0.78, beat: [0, 0.5, 0.75, 0.25], lift: 3.4, dip: 0.22, crouch: 2.4, push: 5,
  legs: four({ hip: [2.5, 6.4, -3.4], foot: [12, 0, -9], fold: [3.35, 0.9, -3.9] }, { hip: [2.5, 6.4, 3.8], foot: [11.8, 0, 10], fold: [3.35, 0.9, 4.4] }),
});
const LANCE = { foot: [0, 7.8, 2.4], gun: [0, 9.6, 2.9], tip: -19.6, coils: 4, light: [0, 11.9, 2.8], lightSize: 1.5, draws: 1.3 };
const POD = { at: [5, 7.0, -0.1], r: 1.75, mouth: 3.1, stowed: 1.3 }; // where a jet is hung, how wide, how far down its mouth is, and radians it lies back when it does not burn

/** A blade of a bone from `p` to `q` in its leg's plane: `keys` [share of its length, half thick, over, under, bowed out by], blue from `blue` on, which makes it smooth; `on(L)` draws more on it, x along it. */
function blade({ fine, leaning, along, hull }, p, q, a, keys, blue, on) {
  const L = Math.hypot(q[0] - p[0], q[1] - p[1]), at = (t) => (t - 0.5) * L;
  leaning([(p[0] + q[0]) / 2, (p[1] + q[1]) / 2, 0], a, () => {
    along(() => hull((fine ? keys : keys.filter((_, i) => i !== 1 && i !== 3 && i !== 5)).map(([t, w, u, d, bow]) => [at(t), w, u, d, 0, bow]), { section: 'fold', smooth: blue < 1, steps: 2, cuts: blue < 1 ? [at(blue)] : [], paint: (z) => (z > at(blue) ? 'accent' : 'body'), ends: ['dark', 'dark'] }));
    on(L);
  });
}
/** A joint: a drum across the leg, a lit ring in its face. */
const joint = ({ rod, detail }, [x, y], r, w) => { rod([x, y, -w], [x, y, w], r, { ...one, seg: 10, paint: 'dark' }); detail(() => { rod([x, y, -w - 0.1], [x, y, w + 0.1], r * 0.62, { ...one, seg: 8, paint: 'lamp' }); rod([x, y, -w - 0.16], [x, y, w + 0.16], r * 0.36, { ...one, seg: 6, paint: 'accent' }); }); };

const sickle = (b, n) => drawLeg(b, STRIDER, n, {
  thigh: (p, q, a) => {
    joint(b, p, 0.86, 1.0);
    blade(b, p, q, a, [[0.03, 0.42, 0.55, 0.55, 0], [0.3, 0.64, 0.95, 0.8, -0.2], [0.75, 0.56, 0.85, 0.65, -0.1], [0.98, 0.38, 0.55, 0.5, 0]], 2, (L) => { b.bl([L * 0.42, 0.2, 0.84], [0.4, 0.74, 0], { ...one, paint: 'accent' }); b.rod([-L * 0.36, -1.02, 0], [L * 0.32, -0.76, 0], 0.19, { ...one, seg: 6, paint: 'metal' }); });
  },
  // One long sickle, its heel swept up and back over the knee.
  shin: (p, q, a) => {
    joint(b, p, 0.9, 0.76);
    blade(b, p, q, a, [[-0.28, 0.05, 0.08, 0.08, -1.5], [-0.11, 0.32, 0.66, 0.55, -0.5], [0.02, 0.6, 1.15, 0.85, 0.15], [0.2, 0.68, 1.35, 0.8, 0.8], [0.5, 0.56, 1.05, 0.65, 1.2], [0.78, 0.38, 0.66, 0.46, 0.85], [0.92, 0.22, 0.38, 0.3, 0.35], [1, 0.04, 0.06, 0.06, 0]], 0.66, (L) => { for (const s of [1, -1]) b.bl([L * 0.34, 0.32, 0.16], [-L * 0.14, 1.0, s * 0.62], { ...one, paint: 'lamp', rot: [0, 0, 0.06] }); });
  },
});

/** Its hull: a blade, its jaws two more ahead of its eyes, fins swept back past its stern, two high and two low. */
function striderBody(b) {
  const { hull, plate, bl, box, drum, rod, fin, wing, vent, row, detail, hose } = b;
  const h = hull([[-9.8, 0.06, 0.1, 0.14, 0, 5.7], [-7.4, 1.1, 0.5, 0.5, 0, 6.0], [-3.2, 2.5, 0.95, 0.9, 0, 6.4], [2.0, 2.8, 1.1, 1.0, 0, 6.5], [6.6, 1.8, 0.85, 0.7, 0, 6.7], [9.0, 0.7, 0.4, 0.35, 0, 7.0]], { section: 'fold', smooth: true, steps: 3, ends: ['dark', 'dark'], cuts: [-8.6], paint: (z, s) => (z < -8.6 ? 'accent' : s > 3.4 ? 'dark' : 'body') });
  for (const [z, paint] of [[[-7.0, -4.6], 'body'], [[-4.3, -2.2], 'patch'], [[3.6, 6.2], 'body']]) plate(h, z, [0, 2.5], { rise: 0.1, lift: 0.16, both: true, slant: 0.6, paint });
  hull([[-14.0, 0.05, 0.1, 0.14, 1.5, 5.2], [-11.6, 0.34, 0.4, 0.36, 2.0, 5.5], [-7.6, 0.46, 0.55, 0.45, 2.3, 5.9], [-4.6, 0.3, 0.4, 0.3, 2.0, 6.1]], { section: 'fold', smooth: true, steps: 2, both: true, cuts: [-11.6], paint: (z) => (z < -11.6 ? 'accent' : 'body'), ends: ['dark', 'dark'] });
  bl([0.9, 0.24, 0.2], [0.72, 6.3, -7.72], { paint: 'lamp', rot: [0, -0.7, -0.2] });
  fin([[0, -2.4], [2.6, 1.0], [6.0, 6.2], [5.6, 7.4], [2.0, 4.2], [0, 2.6]], 0.36, [1.5, 7.0, 4.6], 0.62, { paint: 'body', edge: 'accent' });
  wing([[1.4, 6.7, 3.4, 7.6, 0.9], [4.8, 6.5, 6.8, 9.4, 0.55], [7.4, 6.0, 11.2, 12.0, 0.12]], { paint: (i) => (i > 0 ? 'accent' : 'body') });
  vent([2.0, 0.5], [0, 6.9, 8.35], { rot: [0, Math.PI, 0], slats: 0, frame: 'metal' });
  for (const z of [-3.4, 3.8]) box([1.8, 1.5, 2.2], [2.1, 6.4, z], { cut: 0.3, paint: 'dark' }); // what its legs are hung on
  drum([0, 0], [[7.0, 1.9, 1.9, 'dark'], [7.75, 1.7, 1.7, 'metal'], [7.8, 1.55, 1.55, 'lamp'], [7.95, 1.55, 1.55, 'lamp'], [7.95, 0.001, 0.001, 'soot']], { seg: 18, ...one, stand: [0, 2.4] });
  wing([[1.8, 6.9, -1.5, 1.5, 0.9], [3.4, 7.0, -0.9, 0.7, 0.8]], { paint: 'patch' }); rod([3.0, POD.at[1], POD.at[2]], [3.5, POD.at[1], POD.at[2]], 0.8, { both: true, seg: 10, paint: 'dark' }); // the arm of each jet
  detail(() => { row([1.3, 7.36, -1.4], [1.7, 7.3, 1.0], 4, [0.32, 0.1, 0.3], 'lamp'); hose([[1.4, 7.3, 4.6], [1.9, 8.0, 5.0], [0.9, 8.4, 5.6]], 0.12, { paint: 'metal' }); });
}

/** A jet at each flank, between its legs: a bell in a round pod that lies back along it, and stands up to burn. */
function pods(b) {
  const { move, drum, rod, box } = b, [x, y, z] = POD.at, r = POD.r, m = y - POD.mouth;
  move(POD.at, posed((turn, _, s) => { turn[0] = -POD.stowed * (1 - s.jet); }), () => {
    drum([x, 0], [[m + 0.95 * r, 0.001, 0.001, 'fire', 0.9], [m + 0.95 * r, 0.6 * r, 0.6 * r, 'fire', 0.5], [m, 0.9 * r, 0.9 * r, 'soot'], [m, 1.04 * r, 1.04 * r, 'accent'], [m + 0.24 * r, 1.04 * r, 1.04 * r, 'metal'], [m + r, 0.84 * r, 0.84 * r, 'dark'], [m + 1.2 * r, 0.9 * r, 0.9 * r, 'lamp'], [m + 1.32 * r, 0.96 * r, 0.96 * r, 'body'], [m + 2.4 * r, 0.8 * r, 0.8 * r, 'body'], [m + 2.4 * r, 0.62 * r, 0.62 * r, 'soot'], [m + 2.35 * r, 0.001, 0.001, 'soot']], { seg: 14, both: true, stand: [0, z] });
    rod([x, m + 2.3 * r, z], [x, m + 2.6 * r, z], 0.45, { both: true, seg: 8, paint: 'accent' }); box([0.3, 1.5, 0.8], [x + 0.93 * r, m + 1.9 * r, z], { cut: 0.08, paint: 'patch' });
  }, { far: true, name: 'jet' });
}

function strider(k) {
  const b = bench(k), { hull, plate, bl, box, drum, rod, fin, move } = b, [, y, z] = LANCE.gun;
  k.place([0, 0, 0], SIZE, () => { // (in it what is drawn on both sides is one part: kit.js `place`)
    striderBody(b); pods(b);
    STRIDER.legs.forEach((_, n) => sickle(b, n));
    move(LANCE.foot, yaws(0), () => {
      drum([0, 0], [[7.9, 0.001, 0.001, 'dark'], [7.9, 1.5, 1.5, 'dark'], [8.5, 1.3, 1.3, 'dark'], [8.5, 0.001, 0.001, 'dark']], { seg: 14, ...one, stand: [0, 2.4] });
      box([0.65, 2.9, 2.8], [1.44, 9.45, 2.8], { cut: 0.24, nose: [1, 0.6], tail: [1, 0.7] }); rod([1.0, y, z], [2.0, y, z], 0.66, { both: true, seg: 12, paint: 'accent' });
      box([0.5, 1.6, 1.5], [1.42, 10.8, 3.0], { cut: 0.1, paint: 'dark' }); box([3.4, 0.5, 2.0], [0, 11.5, 2.8], { ...one, cut: 0.12, paint: 'patch' }); tracker(b, LANCE.light, LANCE.lightSize, [0.6, 0.6]); // the light gun rides over the breech, on a bridge
      move(LANCE.gun, lifts(0), () => {
        const g = hull([[-1.2, 0.95, 0.7, 0.6, 0, y], [2.6, 1.05, 0.95, 0.75, 0, y], [6.4, 0.7, 0.6, 0.5, 0, y + 0.1], [8.2, 0.2, 0.2, 0.15, 0, y + 0.3]], { section: 'fold', smooth: true, steps: 2, ends: ['dark', 'dark'] });
        plate(g, [4.2, 6.0], [0, 2.0], { rise: 0.1, both: true, paint: 'accent' });
        fin([[0, 0], [1.3, 2.0], [1.9, 4.0], [0, 2.6]], 0.2, [0.5, y + 0.4, 4.4], 0.6, { paint: 'accent' });
        // What runs back as it fires, and is drawn in as it rides folded: the rod its coils are on, and the two rails, that draw apart as the charge between them grows.
        move([0, y, -1], posed((_, slide, s) => { slide[2] = SIZE * Math.max(1.6 * s.turrets[0].kick, LANCE.draws * s.tuck); }), () => {
          rod([0, y, 0.6], [0, y, -7.2], 0.5, { ...one, seg: 10, paint: 'metal' });
          for (let i = 0; i < LANCE.coils; i++) coil(b, i, y, -1.9 - i * 1.4, 1.02);
          for (const q of [-7.6, -10.6, -13.4]) { bl([2.5, 1.3, 0.75], [0, y, q], { ...one, cut: 0.22 }); bl([0.9, 0.18, 0.46], [0, y + 0.72, q], { ...one, paint: 'accent' }); }
          for (const e of [1, -1]) move([0.72 * e, y, -7.2], posed((turn, _, s) => { turn[1] = -0.03 * e * s.charge; }), () => rail(b, e, y));
          bl([0.79, 0.48, 9.8], [0, y, -12.4], { ...one, paint: 'vein', top: [0.7, 1] });
        });
      });
    });
  });
}
/** The rail of its gun on side `e`, its tip drawn out to a hooked point. */
const rail = ({ hull }, e, y) => { const m = LANCE.tip; hull([[m, 0.05, 0.1, 0.16, 0.97 * e, y], [m + 1.5, 0.21, 0.48, 0.4, 0.82 * e, y], [m + 3, 0.25, 0.48, 0.48, 0.72 * e, y], [-7.2, 0.275, 0.58, 0.53, 0.72 * e, y]], { section: 'fold', cuts: [m + 2.2], paint: (q) => (q < m + 2.2 ? 'accent' : 'body'), ends: ['metal', 'dark'] }); };
/** Coil `i` of its gun at z = `q`, `r` round: dark, with a ring that lights as it is charged. */
function coil({ drum, load }, i, y, q, r) {
  const ring = (z0, z1, inside, out, paint) => drum([0, y], [[z0, inside, inside, paint], [z0, out, out, paint], [z1, out, out, paint], [z1, inside, inside, paint]], { ...one, seg: 12 });
  ring(q - 0.46, q + 0.46, r - 0.56, r, 'dark');
  load(0, i, () => ring(q - 0.17, q + 0.17, r - 0.04, r + 0.2, 'vein'));
}

// ---------- as the others ask of them (vehicles.js) ----------

const sized = (p) => p.map((v) => v * SIZE), light = trackerAt(LANCE.light, LANCE.lightSize), sides = ([x, y, z]) => [1, -1].map((s) => [s * x, y, z]);
/** Where a pack's throats are as it is swung down, and which way they burn. */
const [sin, cos] = [Math.sin(PACK.down), Math.cos(PACK.down)], throats = PACK.throats.flatMap((q) => sides([PACK.at[0], PACK.at[1] + q * cos - PACK.long * sin, PACK.at[2] + q * sin + PACK.long * cos]));
/**
 * Each navy's: its drawing, where its guns hinge and fire from, how high its middle stands (`foot`), the radius its size goes by (`reach`), and what the others have not: its `rig` (legs.js) and
 * its `jets`, the mouths they burn from once swung down, each `r` round, their fire going out along `way`.
 */
export const STALKERS = Object.freeze({
  hegemony: { draw: breaker, turns: TURRET.foot[2], gun: TURRET.gun, muzzles: sides([TURRET.out, TURRET.gun[1], TURRET.tip]), light: trackerAt(TURRET.light, TURRET.lightSize), foot: 4.6, reach: 8.6, rig: BREAKER, jets: { at: throats, r: 0.34, way: [0, -sin, cos] } },
  compact: {
    draw: strider, plates: LANCE.coils, turns: LANCE.foot[2] * SIZE, gun: sized(LANCE.gun), muzzles: [sized([0, LANCE.gun[1], LANCE.tip])],
    light: { at: sized(light.at), hinge: light.hinge * SIZE, muzzles: light.muzzles.map(sized) }, foot: 4.8, reach: 8.6, rig: STRIDER, jets: { at: sides(sized([POD.at[0], POD.at[1] - POD.mouth, POD.at[2]])), r: 0.9 * POD.r * SIZE, way: [0, -1, 0] },
  },
});
