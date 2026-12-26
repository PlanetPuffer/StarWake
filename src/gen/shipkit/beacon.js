// The first chapter's two machines (the story design, "The great moment, in 1"), drawn with the ships' kit: the beacon
// tender, which lights the road's beacons, and the gate beacon itself, dead or lit. Both at their size in the world. The
// tender flies nose -z; the beacon stands with +y up, its middle at the origin and its berth to +z. Its lights are a
// drawing of their own (drawBeaconLights), each carrying the number of its ring, so the tower lights from the foot up
// (render/gatebeacon.js).
import { BEACON_RINGS, BERTH, TENDER_REACH } from '../beaconplan.js';
import { TAU, beam, loft, ngon, plate, rect, round, run, solid, stack } from './groundparts.js';
import { engine, hoop, truss } from './raiderparts.js';
import { capacitorBank, foldingArm } from './shelf.js';

const lerp = (a, b, t) => a + (b - a) * t;

// ---------- the tender ----------

/** The strokes of the name a child painted on it, each letter on a grid one wide and two high. */
const LETTERS = {
  P: [[0, 0, 0, 2], [0, 2, 1, 2], [1, 2, 1, 1], [1, 1, 0, 1]], A: [[0, 0, 0.5, 2], [0.5, 2, 1, 0], [0.22, 0.8, 0.78, 0.8]],
  T: [[0.5, 0, 0.5, 2], [0, 2, 1, 2]], I: [[0.5, 0, 0.5, 2]], E: [[0, 0, 0, 2], [0, 2, 1, 2], [0, 1, 0.8, 1], [0, 0, 1, 0]],
  N: [[0, 0, 0, 2], [0, 2, 1, 0], [1, 0, 1, 2]], C: [[1, 2, 0, 2], [0, 2, 0, 0], [0, 0, 1, 0]],
};
/** `word` in strokes on a flank at `x`, from z `from` at the height `y`, `u` a letter's width; read from outside on either side. */
function painted(k, word, x, y, from, u, paint) {
  const out = Math.sign(x);
  [...word].forEach((c, i) => {
    for (const [a, b, d, e] of LETTERS[c]) {
      const wob = 0.12 * Math.sin(i * 2.3), at = (g, h) => [x + out * 0.02, y + (h + wob) * u, from - out * (i * 1.55 + g) * u];
      const [p, q] = [at(a, b), at(d, e)], len = Math.hypot(q[1] - p[1], q[2] - p[2]) + 0.2 * u;
      k.box([0.06, 0.2 * u, len], [x, (p[1] + q[1]) / 2, (p[2] + q[2]) / 2], { paint, both: false, cut: 0, rot: [-Math.atan2(q[1] - p[1], q[2] - p[2]), 0, 0] });
    }
  });
}

/** One hexagonal frame of the cage that holds its core, at `z`: a deep rim, its corners shod. */
function frame(k, z, r, deep, paint = 'body') {
  const line = (q) => ngon(6, q);
  loft(k, [[z - deep, line(r - 1)], [z - deep, line(r)], [z + deep, line(r)], [z + deep, line(r - 1)], [z - deep, line(r - 1)]], { paint: (i) => (i === 1 ? paint : 'dark'), ends: [null, null], bore: [3] });
  for (const [x, y] of line(r)) k.detail(() => k.box([1.1, 1.1, deep * 2 + 0.36], [x * 0.965, y * 0.965, z], { paint: 'metal', both: false, cut: 0.2 }));
}

/**
 * The tender: an old service machine, long in the nose. In front the collar it docks by, in four claws; a high cab with
 * its lamps; then the thing it carries from beacon to beacon, a starter core, alight in an open cage; tanks slung either
 * side of that, its crane folded along the top; a block of engines, and two great radiators. `act`: its claws open.
 */
export function drawTender(k) {
  const lit = 'lamp';
  // The collar, its bore lit, on a jointed neck.
  loft(k, [[-13.6, ngon(8, 2.2)], [-14.1, ngon(8, 3)], [-15.7, ngon(8, 3.05)], [-16, ngon(8, 2.7)], [-16, ngon(8, 1.9)], [-14.6, ngon(8, 1.5)]], { paint: (i) => ['dark', 'accent', 'metal', 'metal', 'dark'][i], ends: ['dark', lit], bore: [4] });
  k.drum([0, 0], [[-13.9, 1.7, 1.7, 'dark'], [-13.2, 1.95, 1.95, 'metal'], [-12.8, 1.95, 1.95, 'dark'], [-12.4, 1.6, 1.6, 'dark'], [-12.0, 2.05, 2.05, 'metal'], [-11.5, 2.05, 2.05, 'dark'], [-11.1, 1.7, 1.7, 'dark'], [-9.8, 2.2, 2.2, 'dark']], { seg: 12, both: false });
  for (let i = 0; i < 4; i++) { // the claws
    const a = (i + 0.5) * (TAU / 4), c = Math.cos(a), s = Math.sin(a), at = (r, z) => [s * r, c * r, z];
    k.move(at(3.1, -13.9), (st) => ({ turn: [-0.62 * st.act * c, 0.62 * st.act * s, 0] }), () => {
      beam(k, [at(3.1, -13.4), at(4.25, -14.7), at(4.05, -16.3), at(2.9, -17)], [[1.15, 0.9], [1.2, 1], [0.9, 0.75], [0.5, 0.4]], { paint: 'body', side: [c, -s, 0], ends: ['dark', 'metal'] });
      k.rod([s * 3.1 - c * 0.75, c * 3.1 + s * 0.75, -13.9], [s * 3.1 + c * 0.75, c * 3.1 - s * 0.75, -13.9], 0.42, { paint: 'metal', seg: 8 });
    }, { far: true });
    k.detail(() => k.rod(at(2.0, -11.6), at(3.45, -14), 0.17, { paint: 'metal', seg: 6 }));
  }
  // The house: a blunt hull, plated, a step in its back where the cab stands.
  const h = k.hull([[-10.6, 2.2, 1.9, 2.2], [-9.4, 3.3, 2.5, 3], [-6.4, 3.9, 2.9, 3.4], [-3.2, 3.9, 2.9, 3.4], [-2.3, 3.2, 2.5, 2.9]], { section: 'belt', cuts: [-5.2, -4.5], paint: (z) => (z > -5.2 && z < -4.5 ? 'accent' : 'body'), ends: ['dark', 'dark'] });
  k.detail(() => {
    for (const [z0, z1, s0, s1, paint] of [[-9.1, -7.3, 1.2, 2.8, 'patch'], [-7.1, -5.4, 0.4, 1.7, 'body'], [-4.3, -3.3, 0.3, 2.8, 'body'], [-8.9, -6.2, 4.2, 5.8, 'dark'], [-5.9, -3.4, 4.2, 5.8, 'patch']]) k.plate(h, [z0, z1], [s0, s1], { rise: 0.12, paint, both: true });
  });
  for (const x of [1, -1]) { // the plate with its name, stood off the flank
    k.box([0.6, 1.75, 5.9], [x * 3.84, -0.55, -6.3], { paint: 'patch', both: false, cut: 0.1 });
    k.detail(() => painted(k, 'PATIENCE', x * 4.17, -1.12, -6.3 + x * 2.72, 0.46, 'glass'));
  }
  // The cab: a raked box with windows on three sides under a brow, a lamp bar on its roof.
  loft(k, [[-8.7, rect(3.1, 0.5, 0, 0, 2.7)], [-8.1, rect(3.7, 2.1, 0.3, 0, 3.5)], [-5.2, rect(3.9, 2.5, 0.35, 0, 3.7)], [-4.3, rect(3.3, 2.0, 0.3, 0, 3.4)]].map(([z, l]) => [z, l.length === 4 ? [[-1.55, 2.45], [-1.5, 2.45], [1.5, 2.45], [1.55, 2.45], [1.55, 2.95], [1.5, 2.95], [-1.5, 2.95], [-1.55, 2.95]] : l]), { paint: 'body', ends: ['dark', 'dark'] });
  k.box([3.1, 0.72, 0.34], [0, 3.72, -8.27], { paint: 'glass', both: false, cut: 0.05, rot: [0.42, 0, 0] });
  k.box([0.16, 0.7, 2.1], [1.95, 3.9, -6.75], { paint: 'glass', cut: 0.04 });
  k.box([4.3, 0.3, 1.5], [0, 4.86, -7.4], { paint: 'dark', both: false, cut: 0.1 });
  k.detail(() => { for (const x of [-1.2, -0.4, 0.4, 1.2]) k.box([0.5, 0.32, 0.3], [x, 5.1, -8.05], { paint: lit, both: false, cut: 0.05 }); k.box([0.1, 0.72, 0.4], [0, 3.72, -8.3], { paint: 'dark', both: false, cut: 0, rot: [0.42, 0, 0] }); });
  // A dish on a leaning mast, and two whips.
  k.rod([-1.3, 4.6, -4.9], [-2.1, 7.4, -4.4], 0.16, { paint: 'metal' });
  k.drum([-2.1, 0], [[7.2, 0.2, 0.2, 'metal'], [7.5, 0.9, 0.9, 'body'], [8.15, 1.65, 1.65, 'metal'], [8.05, 1.45, 1.45, 'dark'], [7.6, 0.2, 0.2, 'dark']], { seg: 14, both: false, stand: [0, -4.4] });
  k.detail(() => { k.rod([-2.1, 7.5, -4.4], [-2.1, 8.8, -4.4], 0.07, { paint: 'metal', seg: 5 }); for (const x of [1.2, 1.6]) k.rod([x, 4.5, -4.7], [x * 1.5, 7.2 + x, -3.6], 0.06, { paint: 'metal', seg: 4 }); });

  // The cage, and the core in it.
  frame(k, -1.6, 5.1, 0.55); frame(k, 3, 5.4, 0.45, 'accent'); frame(k, 7.6, 5.1, 0.55);
  for (const [x, y] of ngon(6, 4.75)) k.rod([x, y, -1.6], [x, y, 7.6], 0.32, { paint: 'metal', seg: 6 });
  k.detail(() => ngon(6, 4.75).forEach(([x, y], i, all) => { const [u, v] = all[(i + 1) % 6]; if (i % 3 !== 2) for (const [a, b] of [[-1.2, 2.7], [7.2, 3.3]]) k.rod([x, y, a], [u, v, b], 0.13, { paint: 'dark', seg: 4 }); }));
  k.drum([0, 0], [[-2.6, 1.5, 1.5, 'dark'], [-1.2, 2.6, 2.6, 'metal'], [-0.5, 2.6, 2.6, 'dark'], [-0.4, 1.8, 1.8, lit], [0.9, 2.25, 2.25, lit], [3, 2.4, 2.4, lit], [5.1, 2.25, 2.25, lit], [6.4, 1.8, 1.8, 'dark'], [6.5, 2.6, 2.6, 'metal'], [7.2, 2.6, 2.6, 'dark'], [8.4, 1.5, 1.5, 'dark']], { seg: 16, both: false });
  for (const z of [0.5, 1.75, 3, 4.25, 5.5]) hoop(k, [0, 0], z - 0.2, z + 0.2, 2.3, 2.95, z === 3 ? 'metal' : 'dark', { seg: 16, both: false });
  k.detail(() => { for (let i = 0; i < 6; i++) { const a = (i / 6) * TAU, p = (r, z) => [Math.sin(a) * r, Math.cos(a) * r, z]; k.rod(p(2.8, 0.3), p(2.8, 5.7), 0.13, { paint: 'metal', seg: 5 }); if (i % 2) k.rod(p(2.7, 3), p(5, 3), 0.17, { paint: 'dark', seg: 5 }); } });
  // Tanks slung in cradles either side, two long and two short.
  const tank = (x, y, z0, z1, r, paint) => {
    k.drum([x, y], [[z0, 0.05, 0.05, paint], [z0 + r * 0.25, r * 0.66, r * 0.66, paint], [z0 + r * 0.8, r, r, paint], [z1 - r * 0.8, r, r, paint], [z1 - r * 0.25, r * 0.66, r * 0.66, paint], [z1, 0.05, 0.05, paint]], { seg: 14 });
    for (const t of [0.26, 0.74]) hoop(k, [x, y], lerp(z0, z1, t) - 0.2, lerp(z0, z1, t) + 0.2, r - 0.05, r + 0.16, 'dark', { seg: 14 });
    k.detail(() => k.rod([x, y, z0 + 0.1], [x, y, z0 - 0.55], 0.22, { both: true, paint: 'metal', seg: 6 }));
  };
  tank(6.85, -1.5, -2.6, 7.4, 1.75, 'body');
  tank(6.2, 2.15, -0.6, 5.2, 1.25, 'patch');
  for (const z of [0, 5]) { k.box([2.4, 0.4, 0.6], [5.0, -2.1, z], { paint: 'dark', both: true, cut: 0.1 }); k.box([2.2, 0.5, 0.5], [4.7, 2.2, z * 0.8 + 0.4], { paint: 'dark', both: true, cut: 0.1 }); }
  k.detail(() => { run(k, [[6.85, -1.5, -3.1], [6.2, -1.6, -3.7], [3.6, -1.5, -3.6]], 0.2, { paint: 'metal' }); run(k, [[-6.85, -1.5, -3.1], [-6.2, -1.6, -3.7], [-3.6, -1.5, -3.6]], 0.2, { paint: 'metal' }); });
  // The stern: a spine through the cage to a block, one great bell and two small, their struts.
  const b = k.hull([[7.6, 2.6, 2.3, 2.3], [8.8, 3.6, 3, 3], [11.6, 3.7, 3.1, 3.1], [12.7, 2.9, 2.5, 2.5]], { section: 'block', cuts: [9.5, 10], paint: (z) => (z > 9.5 && z < 10 ? 'accent' : 'body'), ends: ['dark', 'dark'] });
  k.detail(() => { k.plate(b, [10.3, 11.5], [0.1, 0.9], { rise: 0.12, paint: 'dark', both: true }); k.plate(b, [8.9, 9.4], [0.1, 3], { rise: 0.1, paint: 'patch', both: true }); });
  engine(k, [0, 0, 15.6], 2.1, 2.1, 12, { both: false });
  engine(k, [3.1, -1.1, 14.4], 1.1, 1.1, 11.8);
  k.detail(() => k.turned(([x, y, z]) => [0.6 - y, 2.9 + x, 9.6 + z], () => capacitorBank(k, { x: 0, y: 0, z: 0.2, d: 0.6 })));
  // The radiators: two broad blades swept back and up from the block, ribbed, a warm edge.
  for (const s of [1, -1]) {
    const at = (u, v) => [s * lerp(3.2, 12.6, u), lerp(1.4, 6.4, u), lerp(lerp(8.8, 10.2, u), lerp(12.4, 14.6, u), v)];
    solid(k, [0, 1].map((u) => [[0, 0.16], [1, 0.16], [1, -0.16], [0, -0.16]].map(([v, t]) => { const p = at(u, v); return [p[0] - s * t * 0.47, p[1] + t * 0.88, p[2]]; })), { paint: 'dark', ends: ['dark', 'metal'] });
    for (let i = 0; i < 7; i++) { const u = 0.12 + i * 0.125, [a, c] = [at(u, 0.04), at(u, 0.96)]; beam(k, [a, c], [[0.8, 0.62], [0.8, 0.62]], { paint: i === 3 ? 'accent' : 'patch', side: [s * 0.88, 0.47, 0], ends: ['metal', lit] }); }
    k.rod(at(0.02, 0.5), at(1.0, 0.5), 0.3, { paint: 'metal', seg: 6 });
    k.rod([s * 2.4, -0.6, 10.4], at(0.55, 0.4), 0.2, { paint: 'metal', seg: 6 });
  }
  // The crane, folded along its back over the cage, its hand shut.
  k.box([2.1, 1.7, 1.5], [0, 4.9, 7.4], { paint: 'dark', both: false, cut: 0.2 });
  k.rod([0, 5.5, 7.4], [0, 6.2, 7.4], 0.75, { paint: 'metal', seg: 10 });
  foldingArm(k, [
    { at: [0, 6.5, 7.4], pose: (s) => ({ turn: [0.16 * s.act, 0, 0] }), knuckle: [[1.1, 0.95, 1.1], [0, 6.5, 7.4]], draw: () => { k.box([0.62, 0.72, 6.6], [0, 6.75, 3.9], { paint: 'body', both: false, cut: 0.14 }); k.detail(() => k.box([0.72, 0.3, 1.2], [0, 6.75, 5.4], { paint: 'accent', both: false, cut: 0.05 })); } },
    { at: [0, 6.95, 0.8], pose: (s) => ({ turn: [-0.3 * s.act, 0, 0] }), knuckle: [[0.95, 0.9, 0.95], [0, 6.95, 0.8]], draw: () => k.box([0.5, 0.52, 4.4], [0, 7.45, 2.9], { paint: 'patch', both: false, cut: 0.1 }) },
    { at: [0, 7.5, 5], pose: () => ({}), knuckle: [[0.7, 0.7, 0.7], [0, 7.5, 5]], draw: () => { for (const x of [-0.32, 0.32]) k.box([0.16, 0.36, 1.3], [x, 7.5, 5.85], { paint: 'metal', both: false, cut: 0.03 }); } },
  ]);
  k.box([1, 2.2, 0.6], [0, 5.4, 1.7], { paint: 'dark', both: false, cut: 0.1 }); // what its elbow rests on
  // Under it: a rail either side to set down on, and a crate strapped between them.
  for (const s of [1, -1]) { k.box([0.5, 0.5, 9.5], [s * 2.5, -6.1, 2.6], { paint: 'metal', both: false, cut: 0.12 }); for (const z of [-1.6, 3, 7.4]) k.rod([s * 2.5, -4.1, z], [s * 2.5, -6.1, z], 0.26, { paint: 'dark', seg: 6 }); }
  k.box([3.6, 1.9, 5.4], [0, -5.2, 5.2], { paint: 'accent', both: false, cut: 0.2 });
  k.detail(() => { for (const z of [3.6, 6.4]) k.box([3.8, 2.06, 0.3], [0, -5.2, z], { paint: 'dark', both: false, cut: 0.05 }); });
  return { flame: 1.7, light: 1 };
}

// ---------- the gate beacon ----------

const TOP = 52, FOOT = -38; // its ends: BEACON_TALL apart
/** A blade by its height: how far out of the axis it stands, how broad and how thick, at each of these heights. */
const BLADE = [[-24, 5.4, 4, 2.2], [-16, 8.8, 8.6, 3.4], [-4, 9.4, 9.2, 3.4], [12, 7.6, 7.2, 2.7], [28, 6, 5.4, 2.1], [40, 6.2, 4.4, 1.7], [47, 7.6, 3.2, 1.2], [TOP, 10.6, 0.7, 0.5]];
const TWIST = 0.021; // the blades wind this much round the axis for each unit up
const bladeAt = (y) => { const i = Math.max(0, Math.min(BLADE.length - 2, BLADE.findIndex((b) => b[0] >= y) - 1)), [a, b] = [BLADE[i], BLADE[i + 1]], t = (y - a[0]) / (b[0] - a[0]), e = t * t * (3 - 2 * t); return [1, 2, 3].map((n) => lerp(a[n], b[n], lerp(t, e, 0.6))); };
/** The point of blade `n` at height `y`: `u` across it (-1 to 1), `v` through it (1 its outside). */
function onBlade(n, y, u, v) {
  const [r, wide, thick] = bladeAt(y), a = (n / 3) * TAU + (y - FOOT) * TWIST + 0.5, c = Math.cos(a), s = Math.sin(a), t = (u * wide) / 2, out = r + (v * thick) / 2 - 0.05 * t * t;
  return [s * out + c * t, y, c * out - s * t];
}
/** The heights the rings of lights are at, from the foot up. */
const ringAt = (i) => lerp(-17, 41, i / (BEACON_RINGS - 1));

/**
 * The beacon: three armoured blades that wind up round an open middle, a lattice mast between them with the light's own
 * column in it, yokes that hold them apart, and a cut lens in the crown where they open out. At its foot the reactor in
 * its fins, with the berth the tender comes to, and a long weight under all of it. A road's worth of years on it: a
 * blade has lost plates, and cables hang.
 */
export function drawBeacon(k) {
  const ys = k.fine ? Array.from({ length: 19 }, (_, i) => lerp(-24, TOP, i / 18)) : BLADE.map((b) => b[0]);
  for (let n = 0; n < 3; n++) {
    const line = [[-1, 0], [-0.5, 0.9], [0.5, 0.9], [1, 0], [0.45, -0.9], [-0.45, -0.9]];
    const blade = solid(k, ys.map((y) => line.map(([u, v]) => onBlade(n, y, u, v))), { paint: (i, j) => (j < 3 ? 'body' : 'patch'), ends: ['dark', 'metal'] });
    k.detail(() => {
      for (let i = 1; i < ys.length - 3; i++) {
        if (n === 1 && (i === 7 || i === 8 || i === 12)) { // plates gone, the ribs bare
          for (const f of [0.25, 0.75]) { const y = lerp(ys[i], ys[i + 1], f); beam(k, [onBlade(n, y, -0.42, 0.95), onBlade(n, y, 0.42, 0.95)], [[0.3, 0.34], [0.3, 0.34]], { paint: 'metal', side: [0, 1, 0] }); }
          continue;
        }
        plate(k, blade.face(i, 1), [0.07, 0.93], [0.05, 0.95], { rise: 0.2, paint: i === 4 || i === 13 ? 'accent' : (i * 5 + n * 3) % 7 === 0 ? 'patch' : 'body' });
        if ((i + n) % 3 === 0) plate(k, blade.face(i, 0), [0.2, 0.85], [0.12, 0.88], { rise: 0.14, paint: 'patch' });
        if ((i + n) % 3 === 1) plate(k, blade.face(i, 2), [0.15, 0.8], [0.12, 0.88], { rise: 0.14, paint: 'patch' });
      }
      for (const u of [-0.3, 0.3]) run(k, ys.slice(1, 13).map((y) => onBlade(n, y, u, -1.02)), 0.2, { paint: 'metal' }); // conduits up its inside
    });
  }
  // The yokes: each a frame from blade to blade, bowed in to a hub round the mast.
  for (const [i, y] of [-9, 7, 21, 34].entries()) {
    const hub = lerp(2.7, 2, i / 3);
    stack(k, [[y - 0.7, ngon(6, hub)], [y - 0.7, ngon(6, hub + 0.8)], [y + 0.7, ngon(6, hub + 0.8)], [y + 0.7, ngon(6, hub)], [y - 0.7, ngon(6, hub)]], { paint: 'metal', ends: [null, null], bore: [3] });
    for (let n = 0; n < 3; n++) {
      const p = onBlade(n, y, 0, -0.7), l = Math.hypot(p[0], p[2]), q = [(p[0] / l) * (hub + 0.5), y, (p[2] / l) * (hub + 0.5)];
      beam(k, [p, q], [[1.5, 2.6], [0.9, 1.1]], { paint: 'dark', side: [-p[2] / l, 0, p[0] / l] });
      k.detail(() => k.rod([p[0], y + 2.8, p[2]], q, 0.2, { paint: 'metal', seg: 5 }));
      const a = onBlade(n, y, 0.75, -0.3), b = onBlade((n + 1) % 3, y, -0.75, -0.3), m = [(a[0] + b[0]) * 0.36, y, (a[2] + b[2]) * 0.36];
      beam(k, [a, m, b], [[0.9, 1.4], [0.6, 0.9], [0.9, 1.4]], { paint: 'patch', side: [0, 1, 0] });
    }
  }
  // The mast: three long rods and their braces, up to the seat of the lens.
  k.turned(([x, y, z]) => [x, -z, y], () => truss(k, [0, 0], 12, -41, 1.7, { n: 14, t: 0.24, paint: 'metal' }));
  stack(k, [[39.6, ngon(6, 1.9)], [41, ngon(6, 2.9)], [42.2, ngon(6, 2.6)], [42.8, ngon(6, 1.4)]], { paint: 'dark', ends: ['dark', 'dark'] });
  for (let n = 0; n < 3; n++) { const a = onBlade(n, 45.5, 0, -0.8), l = Math.hypot(a[0], a[2]); beam(k, [a, [(a[0] / l) * 2.2, 42, (a[2] / l) * 2.2]], [[0.7, 1.2], [0.6, 0.8]], { paint: 'metal', side: [-a[2] / l, 0, a[0] / l] }); }
  // The reactor: a stepped house, its waist open on the vessel, six fins to shed its heat.
  stack(k, [[-25.6, ngon(6, 4.6)], [-24.4, ngon(6, 6.4)], [-20.4, ngon(6, 6.8)], [-19.4, ngon(6, 5.4)], [-18.6, ngon(6, 5.2)]], { paint: (i) => ['dark', 'body', 'accent', 'dark'][i], ends: ['dark', 'dark'] });
  stack(k, [[-18.8, ngon(12, 4)], [-12.6, ngon(12, 4)], [-11.6, ngon(12, 3)], [-10.8, ngon(12, 1.6)]], { paint: (i) => ['metal', 'dark', 'dark'][i], ends: [null, 'dark'] });
  k.detail(() => { for (const y of [-17.6, -16, -14.4]) stack(k, [[y - 0.3, ngon(12, 3.9)], [y - 0.3, ngon(12, 4.4)], [y + 0.3, ngon(12, 4.4)], [y + 0.3, ngon(12, 3.9)]], { paint: 'dark', ends: [null, null] }); });
  round(k, 6, (i) => { if (i !== 3) solid(k, [-0.22, 0.22].map((x) => [[-5.8, -24], [-10.6, -26.4], [-11.4, -23.4], [-9.6, -19.6], [-5.6, -20]].map(([z, y]) => [x, y, z])), { paint: i % 2 ? 'patch' : 'body', ends: ['dark', 'dark'] }); });
  // The berth: a collar toward +z on a deep bracket, a guide over and under it.
  const by = -BERTH.under, bz = BERTH.short - TENDER_REACH;
  k.place([0, by, 0], 1, () => {
    loft(k, [[3.4, ngon(8, 2.6)], [bz - 1.4, ngon(8, 2.7)], [bz - 1, ngon(8, 3.5)], [bz + 0.5, ngon(8, 3.4)], [bz + 0.5, ngon(8, 2.4)], [bz - 0.6, ngon(8, 2)]], { paint: (i) => ['dark', 'metal', 'accent', 'metal', 'soot'][i], ends: ['dark', 'soot'], bore: [4] });
    for (const s of [1, -1]) { beam(k, [[s * 2.9, -7.4, 4.8], [s * 3.5, -3.2, bz - 1.5]], [[1, 1.4], [0.8, 1]], { paint: 'body', side: [1, 0, 0] }); beam(k, [[s * 3, 0, bz - 0.6], [s * 4.6, 0, bz + 3.4]], [[0.7, 1.6], [0.4, 0.8]], { paint: 'body', side: [0, 0, 1] }); }
  });
  // The weight under it: a stem, a long cut keel, three stays.
  stack(k, [[-28.4, ngon(6, 1.7)], [-25.2, ngon(6, 2.6)]], { paint: 'metal', ends: ['dark', null] });
  stack(k, [[FOOT, ngon(3, 0.5)], [-34.5, ngon(3, 2.7)], [-30.4, ngon(3, 3.6)], [-28, ngon(3, 2)]], { paint: (i) => (i === 1 ? 'patch' : 'dark'), ends: ['metal', 'dark'] });
  round(k, 3, () => k.rod([0, -24.6, -6], [0, -31, -2.4], 0.24, { paint: 'metal', seg: 6 }), 0.5);
  k.detail(() => { // cables let go long ago
    for (const [n, y, long] of [[0, 21, 9], [2, 34, 13], [1, 7, 7]]) { const p = onBlade(n, y, 0.7, -0.6); run(k, [0, 0.35, 0.7, 1].map((t) => [p[0] * (1 - 0.18 * t), y - long * t, p[2] * (1 - 0.18 * t) + Math.sin(t * 3 + n) * 0.6]), 0.13, { paint: 'dark' }); }
  });
}

/**
 * The beacon's lights: up both inner edges of each blade and in the mast, ring by ring from its foot (1 to
 * BEACON_RINGS), then the lens in its crown (one more). All in the lamp's paint, each ring's number its geometry's `round`.
 */
export function drawBeaconLights(k) {
  const step = ringAt(1) - ringAt(0);
  for (let i = 0; i < BEACON_RINGS; i++) k.tag(i + 1, () => {
    const y0 = ringAt(i) - step * 0.38, y1 = ringAt(i) + step * 0.38;
    for (let n = 0; n < 3; n++) for (const u of [-0.78, 0.78]) {
      const at = (y, du) => onBlade(n, y, u + du, 0.5);
      beam(k, [at(y0, 0), at((y0 + y1) / 2, 0), at(y1, 0)], [[0.55, 0.34], [0.55, 0.34], [0.55, 0.34]], { paint: 'lamp', side: [0, 0, 1], ends: ['lamp', 'lamp'] });
    }
    if (y0 > -10) stack(k, [[y0, ngon(6, 0.85)], [y1, ngon(6, 0.85)]], { paint: 'lamp', ends: ['lamp', 'lamp'] });
  });
  k.tag(BEACON_RINGS + 1, () => stack(k, [[43, ngon(6, 1.2)], [45.4, ngon(6, 3.1)], [47.6, ngon(6, 2.7)], [51, ngon(6, 0.2)]], { paint: 'lamp', ends: ['lamp', 'lamp'] }));
}
