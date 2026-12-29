// Three ideas for the escort freighter, rough, each about 18 long inside the sim's sphere (10), forward -z, in the world's
// units. `hurt`: the same ship after a hard fight, by what each has to lose. Used by design.js.
import { truss } from '../../../src/gen/shipkit/raiderparts.js';

const TAU = Math.PI * 2;
/** Stations of a hull, each with its place across and up, 0 if it names none. */
const st = (keys) => keys.map((q) => [...q, ...Array(6 - q.length).fill(0)]);
/** Small lit marks in a row along a side, both sides. */
const lights = (k, n, [x, y, z0], z1, size = [0.08, 0.16, 0.5]) => { for (let i = 0; i < n; i++) k.box(size, [x, y, z0 + ((z1 - z0) * i) / (n - 1)], { paint: 'lamp', cut: 0 }); };
/** An engine in a round housing from z0 to its mouth at z1, both sides if off the middle. */
function pod(k, [x, y], z0, z1, r, { band = true, both = x > 0 } = {}) {
  k.drum([x, y], [[z0 + r * 0.9, 0.001, 0.001, 'soot'], [z0 + r * 0.9, r * 0.66, r * 0.66, 'soot'], [z0 + 0.1, r * 0.74, r * 0.74, 'dark'], [z0, r * 0.82, r * 0.82, 'metal'], [z0 + r * 0.25, r, r, 'body'],
    [z0 + r * 1.3, r * 1.06, r * 1.06, band ? 'accent' : 'body'], [z0 + r * 1.75, r * 1.06, r * 1.06, 'body'], [z1 - r * 1.5, r, r, 'patch'], [z1 - r * 1.05, r * 0.84, r * 0.84, 'dark'], [z1 - r * 0.9, r * 0.7, r * 0.7]], { seg: 14, both });
  k.drum([x, y], [[z0 + r * 0.3, 0.001, 0.001, 'metal'], [z0 + r * 0.8, r * 0.26, r * 0.26, 'metal'], [z0 + r, r * 0.26, r * 0.26]], { seg: 10, both });
  k.detail(() => { for (let i = 0; i < 3; i++) k.box([r * 1.5, 0.06, 0.16], [x, y, z0 + r * 0.45], { paint: 'metal', rot: [0, 0, (i * Math.PI) / 3 + 0.3], both, cut: 0 }); });
  k.bell([x, y, z1], r * 0.78, r * 0.78, { seg: 16, both, still: true });
}
/** Scorched ground round a hit: a hole into the dark with torn lips, facing up at `at`. */
function burst(k, [x, y, z], r, up = 1) {
  k.sheet(Array.from({ length: 9 }, (_, i) => { const a = (i / 9) * TAU, q = r * (i % 2 ? 1.35 : 0.95); return [x + Math.sin(a) * q, z + Math.cos(a) * q]; }), y, 0.12, { paint: 'soot' });
  for (let i = 0; i < 7; i++) { const a = (i / 7) * TAU + 0.3, q = r * 0.95, d = [Math.sin(a), Math.cos(a)]; k.rod([x + d[0] * q, y, z + d[1] * q], [x + d[0] * q * 1.25, y + up * (0.35 + (i % 3) * 0.2), z + d[1] * q * 1.25], 0.16, { r1: 0.02, seg: 4, paint: i % 2 ? 'soot' : 'metal' }); }
  k.drum([x, z], [[0, r * 0.62, r * 0.62, 'fire', 0.5], [0.12, 0.001, 0.001]], { seg: 9, both: false, stand: [y, z] });
}

// ---------- B. the broad bulk carrier ----------
const ROUND = [[0, 1], [0.6, 1], [0.88, 0.62], [1, 0.12], [0.92, -0.42], [0.62, -0.94], [0, -1]];
export function broad(k, { hurt = false } = {}) {
  const h = k.hull(st([[-8.9, 1.9, 0.35, 0.5, 0, -0.75], [-8.3, 2.7, 0.8, 0.95, 0, -0.6], [-6.4, 3.4, 1.35, 1.6, 0, -0.3], [-4, 3.65, 1.7, 1.85], [4.4, 3.65, 1.7, 1.85], [6.6, 3.1, 1.5, 1.35, 0, 0.1], [7.7, 2.5, 1.15, 0.9, 0, 0.2]]), { section: ROUND, paint: 'dark', ends: ['dark', 'dark'] });
  // Its plates, in long courses with the dark frame between them.
  const runs = [[-6.3, -4.1], [-3.95, -1.35], [-1.2, 1.4], [1.55, 4.3], [4.5, 6.5]];
  runs.forEach(([a, b], i) => {
    k.plate(h, [a, b], [1.08, 1.94], { rise: 0.1, paint: i === 3 ? 'patch' : 'body', both: true });
    k.plate(h, [a, b], [2.04, 2.94], { rise: 0.12, paint: 'body', both: true });
    k.plate(h, [a, b], [3.4, 3.96], { rise: 0.1, paint: 'accent', both: true });
    k.plate(h, [a, b], [4.05, 4.95], { rise: 0.1, paint: i % 2 ? 'patch' : 'body', both: true });
    k.plate(h, [a, b], [5.1, 5.95], { rise: 0.08, paint: 'patch', both: true });
  });
  k.plate(h, [-8.2, -6.45], [0.05, 1.9], { rise: 0.1, paint: 'body', both: true }); // the brow…
  k.plate(h, [-8.2, -6.45], [2.0, 3.9], { rise: 0.12, paint: 'accent', both: true });
  k.plate(h, [-8.25, -5.2], [4.1, 5.9], { rise: 0.12, paint: 'body', both: true, slant: 0.3 }); // …and its chin
  lights(k, 15, [3.7, 0.0, -6.0], 6.2, [0.14, 0.13, 0.62]); // the lit line at its waist
  for (const s of [0.62, 1.35]) k.box([0.42, 0.16, 0.1], [s, -0.72, -8.92], { paint: 'lamp', cut: 0 });
  // The wheelhouse, let into its brow, glass all round.
  k.hull([[-7.1, 1.0, 0.3, 0.5, 0, 1.0], [-6.4, 1.75, 0.85, 0.9, 0, 1.2], [-4.9, 1.85, 0.95, 0.9, 0, 1.3], [-4.2, 1.5, 0.6, 0.9, 0, 1.3]], { section: [[0, 1], [0.7, 1], [0.96, 0.55], [1, -1], [0, -1]], paint: (z, s) => (Math.abs(s) > 1.05 && Math.abs(s) < 2 ? 'glass' : Math.abs(s) >= 2 ? 'body' : z < -6.4 ? 'glass' : 'body') });
  for (const x of [0.62]) k.rod([x, 1.42, -7.0], [x * 1.6, 2.1, -6.35], 0.05, { seg: 4, paint: 'dark', both: true });
  k.box([2.3, 0.2, 1.1], [0, 2.28, -5.55], { paint: 'accent', both: false, cut: 0.06 });
  k.rod([0.7, 2.3, -5.3], [0.7, 3.3, -5.2], 0.05, { r1: 0.025, seg: 5, paint: 'metal' });
  k.box([1.1, 0.16, 0.14], [-0.5, 2.75, -5.4], { paint: 'dark', both: false, cut: 0 });
  k.rod([-0.5, 2.3, -5.4], [-0.5, 2.75, -5.4], 0.06, { seg: 5, paint: 'metal' });
  // Three great hatches along the deck, each two leaves that lift off a dark coaming.
  [-2.65, 0.55, 3.75].forEach((z, i) => {
    const blown = hurt && i === 1;
    k.box([4.0, 0.34, 2.96], [0, 1.72, z], { paint: 'dark', both: false, cut: 0.06 });
    for (const s of blown ? [1] : [1, -1]) {
      const up = blown ? 1.15 : 0;
      k.turned(([x, y, zz]) => { const a = up, dx = x - 1.95 * s, dy = y - 1.85; return [1.95 * s + dx * Math.cos(a) + s * dy * Math.sin(a) * 1, 1.85 + dy * Math.cos(a) - s * dx * Math.sin(a), zz]; }, () => {
        k.box([1.84, 0.26, 2.7], [s * 1.0, 2.0, z], { paint: blown ? 'soot' : i === 1 ? 'patch' : 'body', both: false, cut: 0.08 });
        for (const dz of [-0.85, 0, 0.85]) k.box([1.7, 0.14, 0.2], [s * 1.0, 2.16, z + dz], { paint: 'patch', both: false, cut: 0.03 });
        k.box([0.2, 0.18, 2.4], [s * 0.2, 2.17, z], { paint: 'accent', both: false, cut: 0.03 });
      });
    }
    if (blown) { burst(k, [-0.6, 1.95, z], 0.95); k.box([1.1, 0.5, 0.8], [0.7, 1.95, z + 0.5], { paint: 'accent', rot: [0.3, 0.5, 0.2], both: false }); }
  });
  // Its engines in two great pods on its quarters, and a pair of small ones between.
  k.hull([[2.6, 0.5, 0.42, 0.42, 3.35, 0], [6.6, 0.75, 0.34, 0.34, 3.2, 0]], { section: 'block', paint: 'dark', both: true });
  pod(k, [4.1, 0.05], 2.1, 8.7, 1.16);
  k.fin([[0, 0], [1.75, 1.35], [1.75, 2.1], [0, 2.5]], 0.16, [4.1, 1.1, 4.6], 0.16, { paint: 'body', edge: 'accent' });
  k.box([1.9, 0.9, 0.7], [0.95, 0.3, 7.75], { paint: 'dark' });
  for (const x of [0.95]) k.bell([x, 0.3, 8.75], 0.62, 0.5, { ring: 'square', still: true });
  if (hurt) { burst(k, [-2.3, 1.72, -3.4], 0.6); k.plate(h, [-0.6, 1.2], [-2.9, -2.0], { rise: 0.15, paint: 'soot' }); k.plate(h, [1.6, 2.9], [-3.9, -3.0], { rise: 0.15, paint: 'soot' }); }
}

// ---------- C. the tug and its train ----------
export function train(k, { hurt = false } = {}) {
  // The tug: a deep blunt hull, its cab all glass, a fender for a nose.
  const h = k.hull(st([[-8.7, 1.25, 0.7, 0.95, 0, -0.1], [-8.2, 1.75, 1.05, 1.35], [-6.6, 2.15, 1.75, 1.7], [-4.4, 2.15, 1.7, 1.7], [-3.5, 1.5, 1.2, 1.3]]), { section: 'block', paint: (z, s) => (z < -6.6 && z > -8.2 && Math.abs(s) < 1.9 ? 'glass' : 'dark'), ends: ['dark', 'dark'] });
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
  k.hull([[-6.5, 0.4, 0.42, 0.42, 0, 0], [-6.2, 0.55, 0.5, 0.5], [-4.7, 0.55, 0.5, 0.5], [-4.3, 0.3, 0.4, 0.4]].map(([z, , t, b]) => [z, 5.0, t * 0.8, b * 0.8]), { section: 'block', paint: 'dark', ends: ['dark', 'dark'] });
  for (const y of [0.98, -0.98]) pod(k, [4.65, y], -7.0, -2.3, 0.92);
  k.box([0.5, 2.2, 1.7], [4.65, 0, -5.2], { paint: 'body', cut: 0.12 });
  // The spine and its yokes: four arms at each end of a bay, on which the holds hang.
  truss(k, [0, 0], -3.8, 8.6, 0.55, { bars: 4, t: 0.12, n: 9 });
  const yokes = [-3.25, 0.55, 4.35, 8.15];
  yokes.forEach((z, i) => {
    for (const a of [0, 1, 2, 3]) k.box([3.1, 0.4, 0.42], [Math.cos((a + 0.5) * Math.PI / 2) * 1.62, Math.sin((a + 0.5) * Math.PI / 2) * 1.62, z], { rot: [0, 0, (a + 0.5) * Math.PI / 2], both: false, paint: i === 3 ? 'accent' : 'metal', cut: 0.08 });
    k.box([0.18, 0.4, 0.5], [2.3, 2.2, z], { paint: 'lamp', cut: 0 }); k.box([0.18, 0.4, 0.5], [2.3, -2.2, z], { paint: 'lamp', cut: 0 });
  });
  const oct = [[0, 1], [0.42, 1], [1, 0.42], [1, -0.42], [0.42, -1], [0, -1]], paints = ['body', 'accent', 'patch', 'body', 'body', 'patch', 'body', 'accent', 'body', 'patch', 'body', 'body'];
  for (let b = 0; b < 3; b++) for (const [n, [x, y]] of [[1.42, 0], [0, 1.42], [-1.42, 0], [0, -1.42]].entries()) {
    const z0 = yokes[b] + 0.12, z1 = yokes[b + 1] - 0.12, r = 1.24, gone = hurt && b === 1 && (n === 1 || n === 2), burnt = hurt && b === 1 && n === 0 || hurt && b === 2 && n === 1, paint = burnt ? 'soot' : paints[b * 4 + n];
    const cx = x * 1.02, cy = y * 1.02;
    if (gone) { k.rod([cx * 0.4, cy * 0.4, z0 + 1], [cx * 1.1, cy * 1.1, z0 + 1.5], 0.09, { seg: 4, paint: 'soot' }); k.rod([cx * 0.4, cy * 0.4, z1 - 0.9], [cx * 0.9, cy * 0.8, z1 - 1.3], 0.08, { seg: 4, paint: 'soot' }); continue; }
    const c = k.hull([[z0, r * 0.72, r * 0.72, r * 0.72, cx, cy], [z0 + 0.35, r, r, r, cx, cy], [z1 - 0.35, r, r, r, cx, cy], [z1, r * 0.72, r * 0.72, r * 0.72, cx, cy]], { section: oct, paint: (z) => (z < z0 + 0.35 || z > z1 - 0.35 ? 'dark' : paint) });
    for (const t of [0.22, 0.5, 0.78]) k.plate(c, [z0 + (z1 - z0) * t - 0.12, z0 + (z1 - z0) * t + 0.12], [-9, 9], { rise: 0.09, paint: burnt ? 'dark' : t === 0.5 ? 'patch' : paint });
  }
  if (hurt) burst(k, [0, 0.42, 2.4], 0.7);
  // The brake van at the tail.
  k.box([2.2, 2.2, 1.0], [0, 0, 8.7], { paint: 'body', both: false, cut: 0.3 });
  k.box([1.5, 0.3, 0.1], [0, 0, 9.22], { paint: 'lamp', both: false, cut: 0 });
}

// ---------- A. the tanker ----------
export function tanker(k, { hurt = false } = {}) {
  const R = 2.42, tanks = [-4.5, 0.55, 5.6].map((z) => z - 0.55);
  // Two long rails, joined at bow and stern: the cradle.
  const rail = [[-8.0, 0.35, 0.5, 0.6, 1.5, -0.1], [-6.6, 0.62, 0.72, 0.8, 2.45, 0], [-5.4, 0.72, 0.78, 0.85, 2.95, 0], [5.6, 0.72, 0.78, 0.85, 2.95, 0], [7.6, 0.6, 0.72, 0.8, 2.3, 0]];
  const r = k.hull(rail, { section: 'block', paint: 'dark', both: true });
  const deck = [[-7.9, -6.7], [-6.5, -4.6], [-4.45, -2.1], [-1.95, 0.4], [0.55, 2.9], [3.05, 5.4], [5.55, 7.4]];
  deck.forEach(([a, b], i) => {
    k.plate(r, [a, b], [-0.95, 0.95], { rise: 0.08, paint: i % 3 === 1 ? 'patch' : 'body', both: true }); // the walk along the top…
    k.plate(r, [a, b], [2.08, 2.92], { rise: 0.12, paint: i === 1 || i === 5 ? 'accent' : 'body', both: true }); // …its side…
    k.plate(r, [a, b], [1.08, 1.92], { rise: 0.08, paint: 'patch', both: true });
    k.plate(r, [a, b], [3.08, 3.92], { rise: 0.08, paint: 'patch', both: true });
    k.plate(r, [a, b], [-5.6, -4.1], { rise: 0.08, paint: 'patch', both: true });
  });
  lights(k, 11, [3.84, 0.0, -5.0], 5.2, [0.08, 0.14, 0.5]);
  k.detail(() => {
    for (const y of [1.18, 1.42]) k.rod([3.45, y, -5.2], [3.45, y, 5.4], 0.035, { seg: 4, paint: 'metal', both: true }); // a rail to hold on to
    for (let i = 0; i < 9; i++) k.rod([3.45, 0.7, -5.2 + i * 1.325], [3.45, 1.42, -5.2 + i * 1.325], 0.045, { seg: 4, paint: 'metal', both: true });
    for (const z of [-2.0, 3.0]) { k.box([0.5, 0.42, 0.7], [2.75, 0.95, z], { paint: 'accent', cut: 0.08 }); k.rod([2.75, 1.05, z], [1.55, 1.75, z - 0.7], 0.1, { seg: 5, paint: 'metal', both: true }); } // the valves, and their pipes to the tanks
  });
  // The bow: a raked block with the cab in it.
  const bow = k.hull(st([[-9.1, 0.9, 0.25, 0.4, 0, -0.35], [-8.4, 1.6, 0.7, 0.9, 0, -0.2], [-6.9, 2.1, 1.1, 1.15], [-6.3, 1.9, 0.9, 0.9]]), { section: 'block', paint: (z, s) => (z < -6.9 && z > -8.4 && Math.abs(s) < 1.7 ? 'glass' : z < -8.4 ? 'accent' : 'body'), ends: ['dark', 'dark'] });
  k.box([0.42, 0.15, 0.1], [0.5, -0.4, -9.12], { paint: 'lamp', cut: 0 });
  for (const s of [0.5, 1.3]) k.rod([s * 0.8, 0.52, -8.36], [s, 1.1, -6.92], 0.05, { seg: 4, paint: 'dark', both: true });
  // The tanks: pale globes, ribbed, a cap and a hatch above and below.
  tanks.forEach((z, i) => {
    const holed = hurt && i === 1, n = 8, prof = Array.from({ length: n + 1 }, (_, j) => { const a = -Math.PI / 2 + (j / n) * Math.PI; return [Math.sin(a) * R, Math.max(0.001, Math.cos(a) * R), Math.max(0.001, Math.cos(a) * R), j === 3 || j === 4 ? 'patch' : holed && j > 4 ? 'soot' : 'body']; });
    k.drum([0, 0], prof, { seg: 24, both: false, stand: [0, z] });
    for (const s of [1, -1]) if (!(holed && s > 0)) k.drum([0, 0], [[s * (R - 0.12), 0.001, 0.001, 'accent'], [s * (R - 0.16), 0.95, 0.95, 'accent'], [s * (R + 0.1), 0.72, 0.72, 'dark'], [s * (R + 0.24), 0.42, 0.42, 'metal'], [s * (R + 0.24), 0.001, 0.001]], { seg: 12, both: false, stand: [0, z] });
    for (let j = 0; j < 8; j++) { const a = (j / 8) * TAU + TAU / 16, at = (e) => [Math.sin(a) * Math.cos(e) * R * 1.012, Math.sin(e) * R * 1.012, z + Math.cos(a) * Math.cos(e) * R * 1.012]; for (const s of [1, -1]) if (!(holed && s > 0)) for (let q = 0; q < 3; q++) k.rod(at(s * (0.22 + q * 0.32)), at(s * (0.54 + q * 0.32)), 0.07, { seg: 4, paint: 'metal', ends: false }); }
    if (holed) burst(k, [0.35, R * 0.86, z - 0.2], 0.85);
  });
  // Between them, the frames they sit in; the pipe that joins them over the top.
  for (const z of [(tanks[0] + tanks[1]) / 2, (tanks[1] + tanks[2]) / 2]) { k.box([6.0, 0.75, 0.55], [0, 0, z], { paint: 'dark', both: false, cut: 0.1 }); k.box([0.5, 2.7, 0.4], [1.75, 0, z], { paint: 'metal', cut: 0.08 }); for (const s of [1, -1]) k.box([3.9, 0.34, 0.42], [0, s * 1.4, z], { paint: 'patch', both: false, cut: 0.08 }); }
  for (let i = 0; i < 2; i++) if (!(hurt && i === 1)) k.rod([0, R * 1.02, tanks[i] + 0.5], [0, R * 1.02, tanks[i + 1] - 0.5], 0.13, { seg: 6, paint: 'metal' });
  // The stern: its house, two heavy engines.
  k.box([4.6, 1.9, 1.3], [0, 0, 7.75], { paint: 'dark', both: false, cut: 0.2 });
  k.box([1.8, 1.9, 1.0], [1.65, 0, 7.55], { paint: 'body', cut: 0.18 });
  k.fin([[0, 0], [1.5, 0.7], [1.5, 1.4], [0, 1.7]], 0.16, [2.3, 0.8, 6.9], 0.35, { paint: 'accent' });
  k.bell([1.35, 0, 9.45], 0.98, 0.8, { ring: 'square', still: true });
}
