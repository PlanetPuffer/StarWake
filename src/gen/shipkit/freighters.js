// Your side's escort freighter, drawn into the kit (kit.js) two ways, a convoy's mixed: the tanker, three pale globes in a cradle of two
// long rails, and the train, a strong tug with twelve sealed holds on a spine behind it. To the sim they are one ship (gen/shipplan.js
// freighterDesign): only the look is theirs. Forward -z, in the world's units at DRAWN_RADIUS, all inside that sphere.
// What each loses as its hull goes (render/freighterlook.js) is a part of its own, with the wreck of it drawn underneath.
import { truss } from './raiderparts.js';

export const DRAWN_RADIUS = 10;
const TAU = Math.PI * 2;
/** Stations of a hull, each with its place across and up, 0 if it names none. */
const stations = (keys) => keys.map((q) => [...q, ...Array(6 - q.length).fill(0)]);
/** Small lit marks in a row along both sides, from z0 to z1. */
function lights(k, n, [x, y, z0], z1, size) {
  for (let i = 0; i < n; i++) k.box(size, [x, y, z0 + ((z1 - z0) * i) / (n - 1)], { paint: 'lamp', cut: 0 });
}
/** Torn metal round a hole of radius `r` at `at`, its lips bent up and out. */
function lips(k, [x, y, z], r, n) {
  for (let i = 0; i < n; i++) {
    const a = (i / n) * TAU + 0.3, q = [Math.sin(a), Math.cos(a)], tall = 0.3 + (i % 3) * 0.22;
    k.rod([x + q[0] * r, y - 0.12, z + q[1] * r], [x + q[0] * r * 1.1, y + tall, z + q[1] * r * 1.1], 0.24, { r1: 0.03, seg: 4, paint: i % 2 ? 'soot' : 'metal' });
  }
}

// ---------- the tanker ----------

const GLOBE = 2.42, TANKS = [-5.05, 0, 5.05], HOLED = 1, TORN = 0.42; // the globes; the one that bursts, and how high up it (radians) its shell tears
/** A globe's rings between the heights `from` and `to` (radians), `n` of them. */
const globe = (r, from, to, n, paint) => Array.from({ length: n + 1 }, (_, j) => {
  const a = from + ((to - from) * j) / n, wide = Math.max(0.001, Math.cos(a) * r);
  return [Math.sin(a) * r, wide, wide, paint(j)];
});
/** Pipe ribs up a globe at `z` on the half `s`, over the heights `at`, and the cap and hatch it ends in. */
function crown(k, z, s, at) {
  const on = (a, e) => [Math.sin(a) * Math.cos(e) * GLOBE * 1.012, Math.sin(e) * GLOBE * 1.012, z + Math.cos(a) * Math.cos(e) * GLOBE * 1.012];
  for (let j = 0; j < 8; j++) for (let q = 1; q < at.length; q++) {
    const a = ((j + 0.5) / 8) * TAU;
    k.rod(on(a, s * at[q - 1]), on(a, s * at[q]), 0.07, { seg: 4, paint: 'metal', ends: false });
  }
  if (at.at(-1) < 1) return;
  const top = (list) => list.map(([y, r, paint]) => [s * (GLOBE + y), r, r, paint]);
  k.drum([0, 0], top([[-0.12, 0.001, 'accent'], [-0.16, 0.95, 'accent'], [0.1, 0.72, 'dark'], [0.24, 0.42, 'metal'], [0.24, 0.001]]), { seg: 12, both: false, stand: [0, z] });
}

function tanker(k) {
  // Two long rails, joined at bow and stern: the cradle, a walk along the top of each.
  const rail = k.hull([[-8.0, 0.35, 0.5, 0.6, 1.5, -0.1], [-6.6, 0.62, 0.72, 0.8, 2.45, 0], [-5.4, 0.72, 0.78, 0.85, 2.95, 0], [5.6, 0.72, 0.78, 0.85, 2.95, 0], [7.6, 0.6, 0.72, 0.8, 2.3, 0]], { section: 'block', paint: 'dark', both: true });
  [[-7.9, -6.7], [-6.5, -4.6], [-4.45, -2.1], [-1.95, 0.4], [0.55, 2.9], [3.05, 5.4], [5.55, 7.4]].forEach((run, i) => {
    const lay = (across, rise, paint) => k.plate(rail, run, across, { rise, paint, both: true });
    lay([-0.95, 0.95], 0.08, i % 3 === 1 ? 'patch' : 'body');
    lay([2.08, 2.92], 0.12, i === 1 || i === 5 ? 'accent' : 'body');
    lay([1.08, 1.92], 0.08, 'patch');
    lay([3.08, 3.92], 0.08, 'patch');
    lay([-5.6, -4.1], 0.08, 'patch');
  });
  lights(k, 11, [3.84, 0, -5.0], 5.2, [0.08, 0.14, 0.5]);
  k.detail(() => {
    for (const y of [1.18, 1.42]) k.rod([3.45, y, -5.2], [3.45, y, 5.4], 0.035, { seg: 4, paint: 'metal', both: true }); // a rail to hold on to
    for (let i = 0; i < 9; i++) k.rod([3.45, 0.7, -5.2 + i * 1.325], [3.45, 1.42, -5.2 + i * 1.325], 0.045, { seg: 4, paint: 'metal', both: true });
    for (const z of [-2.0, 3.0]) { // the valves, and their pipes to the tanks
      k.box([0.5, 0.42, 0.7], [2.75, 0.95, z], { paint: 'accent', cut: 0.08 });
      k.rod([2.75, 1.05, z], [1.55, 1.75, z - 0.7], 0.1, { seg: 5, paint: 'metal', both: true });
    }
  });
  // The bow: a raked block with the cab in it, its posts and its searchlights.
  k.hull(stations([[-9.1, 0.9, 0.25, 0.4, 0, -0.35], [-8.4, 1.6, 0.7, 0.9, 0, -0.2], [-6.9, 2.1, 1.1, 1.15], [-6.3, 1.9, 0.9, 0.9]]), { section: 'block', paint: (z, s) => (z < -6.9 && z > -8.4 && Math.abs(s) < 1.7 ? 'glass' : z < -8.4 ? 'accent' : 'body'), ends: ['dark', 'dark'] });
  k.box([0.42, 0.15, 0.1], [0.5, -0.4, -9.12], { paint: 'lamp', cut: 0 });
  for (const s of [0.5, 1.3]) k.rod([s * 0.8, 0.52, -8.36], [s, 1.1, -6.92], 0.05, { seg: 4, paint: 'dark', both: true });
  // The globes, ribbed, the middle one's top a shell that bursts off it.
  TANKS.forEach((z, i) => {
    const skin = (j) => (j === 3 || j === 4 ? 'patch' : 'body'), up = Math.PI / 2, on = { seg: 24, both: false, stand: [0, z] };
    crown(k, z, -1, [0.22, 0.54, 0.86, 1.18]);
    if (i !== HOLED) {
      k.drum([0, 0], globe(GLOBE, -up, up, 8, skin), on);
      crown(k, z, 1, [0.22, 0.54, 0.86, 1.18]);
      return;
    }
    k.drum([0, 0], globe(GLOBE, -up, TORN, 5, skin), on);
    k.move([0, 0, z], () => ({}), () => {
      k.drum([0, 0], globe(GLOBE, TORN, up, 3, () => 'body'), on);
      crown(k, z, 1, [TORN, 0.8, 1.18]);
      k.rod([0, GLOBE * 1.02, z - 4.5], [0, GLOBE * 1.02, z - 0.5], 0.13, { seg: 6, paint: 'metal' });
      k.rod([0, GLOBE * 1.02, z + 0.5], [0, GLOBE * 1.02, z + 4.5], 0.13, { seg: 6, paint: 'metal' });
    }, { name: 'shell' });
    // Under it: the burnt inside of the globe, its fire, and its torn edge.
    const edge = Math.sin(TORN) * GLOBE, wide = Math.cos(TORN) * GLOBE;
    k.drum([0, 0], [[edge, wide, wide, 'soot'], [edge, wide - 0.2, wide - 0.2, 'soot'], [edge - 0.7, wide * 0.8, wide * 0.8, 'soot'], [edge - 1.1, wide * 0.42, wide * 0.42, 'vein'], [edge - 1.2, 0.001, 0.001]], { ...on, seg: 16 });
    for (const [x, dz] of [[0.9, 0.5], [-0.7, 0.9], [0.1, -1.1]]) k.rod([x, edge - 1.05, z + dz], [x * 1.7, edge + 0.35, z + dz * 1.5], 0.09, { seg: 4, paint: 'metal', both: false }); // what held it up
    lips(k, [0, edge, z], wide * 0.94, 13);
  });
  // Between them, the frames they sit in.
  for (const z of [(TANKS[0] + TANKS[1]) / 2, (TANKS[1] + TANKS[2]) / 2]) {
    k.box([6.0, 0.75, 0.55], [0, 0, z], { paint: 'dark', both: false, cut: 0.1 });
    k.box([0.5, 2.7, 0.4], [1.75, 0, z], { paint: 'metal', cut: 0.08 });
    for (const s of [1, -1]) k.box([3.9, 0.34, 0.42], [0, s * 1.4, z], { paint: 'patch', both: false, cut: 0.08 });
  }
  // The stern: its house, its fins, two heavy engines.
  k.box([4.6, 1.9, 1.3], [0, 0, 7.75], { paint: 'dark', both: false, cut: 0.2 });
  k.box([1.8, 1.9, 1.0], [1.65, 0, 7.55], { paint: 'body', cut: 0.18 });
  k.fin([[0, 0], [1.5, 0.7], [1.5, 1.4], [0, 1.7]], 0.16, [2.3, 0.8, 6.9], 0.35, { paint: 'accent' });
  k.bell([1.35, 0, 9.45], 0.98, 0.8, { ring: 'square', still: true });
}

// ---------- the train ----------

/** An engine in a round housing at [x, y], from its intake at z0 to its mouth at z1, one each side. */
function pod(k, [x, y], z0, z1, r) {
  const ring = (z, wide, paint, hot) => [z, r * wide || 0.001, r * wide || 0.001, paint, hot];
  k.drum([x, y], [ring(z0 + r * 0.9, 0, 'soot'), ring(z0 + r * 0.9, 0.66, 'soot'), ring(z0 + 0.1, 0.74, 'dark'), ring(z0, 0.82, 'metal'), ring(z0 + r * 0.25, 1, 'body'),
    ring(z0 + r * 1.3, 1.06, 'accent'), ring(z0 + r * 1.75, 1.06, 'body'), ring(z1 - r * 1.5, 1, 'patch'), ring(z1 - r * 1.05, 0.84, 'dark'), ring(z1 - r * 0.9, 0.7)], { seg: 14 });
  k.drum([x, y], [ring(z0 + r * 0.3, 0, 'metal'), ring(z0 + r * 0.8, 0.26, 'metal'), ring(z0 + r, 0.26)], { seg: 10 });
  k.detail(() => { for (let i = 0; i < 3; i++) k.box([r * 1.5, 0.06, 0.16], [x, y, z0 + r * 0.45], { paint: 'metal', rot: [0, 0, (i * Math.PI) / 3 + 0.3], cut: 0 }); });
  k.bell([x, y, z1], r * 0.78, r * 0.78, { seg: 16, still: true });
}

const YOKES = [-3.25, 0.55, 4.35, 8.15]; // the frames a bay's four holds hang between
const HOLD = 1.24, OUT = 1.45;           // a hold's half width, and how far its middle is off the spine's
const EIGHT = [[0, 1], [0.42, 1], [1, 0.42], [1, -0.42], [0.42, -1], [0, -1]]; // its section
/** The holds, by bay, right, top, left and bottom: the paint of each. */
const HOLDS = [['body', 'accent', 'body', 'body'], ['body', 'body', 'body', 'accent'], ['accent', 'body', 'body', 'body']];
/** Those that are shot off it, by bay and place, as they are named. */
const SHOT = { '1 1': 'hold1', '1 2': 'hold2', '2 0': 'hold3' };

function train(k) {
  // The tug: a deep blunt hull, its cab all glass, a fender for a nose.
  const h = k.hull(stations([[-8.7, 1.25, 0.7, 0.95, 0, -0.1], [-8.2, 1.75, 1.05, 1.35], [-6.6, 2.15, 1.75, 1.7], [-4.4, 2.15, 1.7, 1.7], [-3.5, 1.5, 1.2, 1.3]]), { section: 'block', paint: (z, s) => (z < -6.6 && z > -8.2 && Math.abs(s) < 1.9 ? 'glass' : z < -6.6 ? 'body' : 'dark'), ends: ['dark', 'dark'] });
  k.plate(h, [-6.45, -4.5], [-0.95, 0.95], { rise: 0.12, paint: 'body' });
  k.plate(h, [-6.45, -4.5], [1.05, 2.9], { rise: 0.12, paint: 'body', both: true });
  k.plate(h, [-6.45, -5.7], [3.1, 4.9], { rise: 0.12, paint: 'accent', both: true });
  k.plate(h, [-5.6, -4.5], [3.1, 4.9], { rise: 0.12, paint: 'body', both: true });
  k.box([3.1, 0.6, 0.6], [0, -0.75, -8.6], { paint: 'accent', both: false, cut: 0.18 });
  k.box([0.5, 0.2, 0.1], [0.95, 0.35, -8.72], { paint: 'lamp', cut: 0 });
  for (const s of [0.45, 1.3]) k.rod([s, 1.15, -8.15], [s * 1.1, 1.8, -6.62], 0.055, { seg: 4, paint: 'body', both: true });
  k.box([1.9, 0.3, 1.2], [0, 1.95, -5.5], { paint: 'accent', both: false, cut: 0.08 });
  k.rod([0.6, 2.0, -5.2], [0.6, 3.0, -5.1], 0.05, { r1: 0.025, seg: 5, paint: 'metal' });
  // Its engines out on its shoulders, so their fire clears the train.
  k.hull([[-6.5, 5, 0.34, 0.34, 0, 0], [-6.2, 5, 0.4, 0.4, 0, 0], [-4.7, 5, 0.4, 0.4, 0, 0], [-4.3, 5, 0.32, 0.32, 0, 0]], { section: 'block', paint: 'dark', ends: ['dark', 'dark'] });
  for (const y of [0.98, -0.98]) pod(k, [4.65, y], -7.0, -2.3, 0.92);
  k.box([0.5, 2.2, 1.7], [4.65, 0, -5.2], { paint: 'body', cut: 0.12 });
  // The spine and its yokes: four arms at each end of a bay, on which the holds hang.
  truss(k, [0, 0], -3.8, 8.6, 0.55, { bars: 4, t: 0.12, n: 9 });
  YOKES.forEach((z, i) => {
    for (const a of [0, 1, 2, 3].map((q) => (q + 0.5) * Math.PI / 2)) k.box([3.1, 0.4, 0.42], [Math.cos(a) * 1.62, Math.sin(a) * 1.62, z], { rot: [0, 0, a], both: false, paint: i === 3 ? 'accent' : 'metal', cut: 0.08 });
    for (const y of [2.2, -2.2]) k.box([0.18, 0.4, 0.5], [2.3, y, z], { paint: 'lamp', cut: 0 });
  });
  HOLDS.forEach((bay, b) => bay.forEach((paint, n) => {
    const z0 = YOKES[b] + 0.12, z1 = YOKES[b + 1] - 0.12, [cx, cy] = [[OUT, 0], [0, OUT], [-OUT, 0], [0, -OUT]][n], name = SHOT[`${b} ${n}`];
    const draw = () => {
      const at = (z, r) => [z, r, r, r, cx, cy];
      const c = k.hull([at(z0, HOLD * 0.72), at(z0 + 0.35, HOLD), at(z1 - 0.35, HOLD), at(z1, HOLD * 0.72)], { section: EIGHT, paint: (z) => (z < z0 + 0.35 || z > z1 - 0.35 ? 'metal' : paint) });
      for (const t of [0.22, 0.5, 0.78]) { const mid = z0 + (z1 - z0) * t; k.plate(c, [mid - 0.12, mid + 0.12], [-9, 9], { rise: 0.09, paint: t === 0.5 ? 'patch' : paint }); }
      const [ox, oy] = [Math.sign(cx), Math.sign(cy)].map((s) => (Math.abs(s) ? s : 0)), face = HOLD + 0.04; // its hatch, on the side away from the spine, and a lamp by it
      k.detail(() => {
        const on = (w, d, along, up, z, paint_) => k.box(ox ? [d, w, along] : [w, d, along], [cx + ox * (face + up), cy + oy * (face + up), z], { paint: paint_, both: false, cut: 0.03 });
        on(0.8, 0.12, 0.62, 0, z0 + (z1 - z0) * 0.36, 'metal');
        on(0.5, 0.1, 0.36, 0.06, z0 + (z1 - z0) * 0.36, paint === 'accent' ? 'body' : 'accent');
        on(0.16, 0.1, 0.3, 0.02, z0 + (z1 - z0) * 0.64, 'lamp');
      });
    };
    if (!name) { draw(); return; }
    k.move([cx, cy, (z0 + z1) / 2], () => ({}), draw, { name });
    for (const [z, to] of [[z0 + 1, z0 + 1.5], [z1 - 0.9, z1 - 1.3]]) k.rod([Math.sign(cx) * 0.55 || 0.55, Math.sign(cy) * 0.55 || 0.55, z], [cx * 1.1, cy * 1.1, to], 0.09, { seg: 4, paint: 'soot' }); // the bent stays it leaves
  }));
  // The brake van at the tail.
  k.box([2.2, 2.2, 1.0], [0, 0, 8.7], { paint: 'body', both: false, cut: 0.3 });
  k.box([1.5, 0.3, 0.1], [0, 0, 9.22], { paint: 'lamp', both: false, cut: 0 });
}

/**
 * What of the tanker a shot or a ship meets, `unit` world units to one of its drawing's, for one drawn so big that a sphere will not do (the
 * rogues' hauler, sim/roguegangs.js): the three globes, the two rails, the bow, the stern and the frames between the globes.
 */
export const tankerSolids = (unit) => [
  // A globe is three boxes crossed round a core.
  ...TANKS.flatMap((z) => [[1.7, 1.7, 1.7], [2.35, 1, 1], [1, 2.35, 1], [1, 1, 2.35]].map((half) => ({ center: [0, 0, z], half }))),
  ...[-1, 1].map((s) => ({ center: [s * 3.45, 0, -0.2], half: [0.7, 0.8, 7.8] })),
  { center: [0, -0.05, -7.7], half: [2, 1.1, 1.4] },
  { center: [0, 0, 8.1], half: [2.4, 1, 1.35] },
  ...[-2.525, 2.525].map((z) => ({ center: [0, 0, z], half: [3, 1.55, 0.3] })),
].map(({ center, half }) => ({ type: 'box', center: center.map((v) => v * unit), half: half.map((v) => v * unit) }));

/** The two looks by name (a plan's `design`), the plain one first (raiders.js altOf). */
export const FREIGHTERS = Object.freeze({ tanker, train });
export const FREIGHTER_LOOKS = Object.freeze(Object.keys(FREIGHTERS));
