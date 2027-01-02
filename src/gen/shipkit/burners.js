// The two navies' burners (sim/landingforce.js): the Compact's flame carrier on tracks and the Hegemony's standing burner. y up from the ground, the front -z;
// 1.3 of the game's units are one of the drawing's. What throws the fire turns about its own upright axis by the state's `turn`.
import { TAU, hoop, lamp, ngon, pipe, rect, run, slab, stack, stand } from './groundparts.js';

const NOZZLE_BORE = 0.78; // of a nozzle's size, its mouth's
/** One flame nozzle along -z from `at`: its pipe, its slotted jacket, the mouth one sees into, a pilot light under it. */
function nozzle(k, [x, y, z], long, r) {
  const d = (rows) => stand(k, [x, y, z], [0, 0, 0], () => k.drum([0, 0], rows.map(([a, b, p]) => [a, b, b, p]), { seg: 14, both: false }));
  d([[-long, r * NOZZLE_BORE, 'soot'], [-long, r, 'metal'], [-long * 0.86, r, 'metal'], [-long * 0.86, r * 0.84, 'dark'], [-long * 0.42, r * 0.84, 'dark'], [-long * 0.42, r * 1.06, 'body'], [0, r * 1.06, 'body']]);
  d([[-long * 0.5, 0.001, 'soot'], [-long * 0.5, r * 0.74, 'soot'], [-long - 0.002, r * NOZZLE_BORE, 'soot']].toReversed());
  for (let i = 0; i < 4; i++) { const a = (i / 4 + 0.125) * TAU; k.box([r * 0.34, r * 0.34, long * 0.4], [x + Math.sin(a) * r * 0.82, y + Math.cos(a) * r * 0.82, z - long * 0.64], { paint: 'metal', both: false }); }
  k.box([r * 0.4, r * 0.34, long * 0.52], [x, y - r * 1.12, z - long * 0.68], { paint: 'dark', both: false }); k.box([r * 0.26, r * 0.22, 0.12], [x, y - r * 1.12, z - long * 0.96], { paint: 'lamp', both: false });
}
/** A fuel tank lying along z about [x, y], round ended, two bands on it and its valve behind. */
function tank(k, x, y, z0, z1, r) {
  const e = r * 0.42;
  k.drum([x, y], [[z0, 0.001, 0.001, 'accent'], [z0, r * 0.55, r * 0.55, 'accent'], [z0 + e, r, r, 'accent'], [z0 + e * 2.2, r, r, 'patch'], [z1 - e, r, r, 'patch'], [z1, r * 0.55, r * 0.55, 'patch'], [z1, 0.001, 0.001, 'patch']], { seg: 14, both: true });
  for (const t of [0.34, 0.74]) { const z = z0 + (z1 - z0) * t; k.drum([x, y], [[z - 0.16, r, r, 'dark'], [z - 0.16, r * 1.07, r * 1.07, 'dark'], [z + 0.16, r * 1.07, r * 1.07, 'dark'], [z + 0.16, r, r, 'dark']], { seg: 14, both: true }); k.box([0.3, 0.5, 0.5], [x + r * 1.05, y, z], { paint: 'metal', both: true }); }
  k.drum([x, y], [[z1 - 0.05, 0.3, 0.3, 'metal'], [z1 + 0.3, 0.3, 0.3, 'metal'], [z1 + 0.3, 0.001, 0.001, 'metal']], { seg: 10, both: true });
}
const HEAD = 6.35, COLLAR = -0.8, REACH = 2.5, APART = 0.95, MOUTH = 0.5, DROP = 0.42; // how high the flame carrier's nozzles leave its head, where along it its head turns, a nozzle's length, how far each is from the middle, its size and how far it looks down
const BED = HEAD - 0.67; // what its head turns on
/** The Compact's: a flame carrier on tracks, a fuel tank over each, its head of two nozzles turning all the way round. */
function flameCarrier(k) {
  const belt = [[-5.3, 1.75], [-4.7, 2.35], [4.5, 2.35], [5.2, 1.7], [5.1, 1.1], [3.9, 0.1], [-3.8, 0.1], [-5.1, 1.1]];
  for (const s of [-1, 1]) {
    slab(k, belt, s * 2.3, s * 4.1, { paint: 'dark', ends: ['dark', 'dark'] });
    for (const i of [0, 2, 3, 4, 6, 7]) { // its shoes, where they show: not under its flank, nor on the ground
      const [a, b] = [belt[i], belt[(i + 1) % belt.length]], l = Math.hypot(b[0] - a[0], b[1] - a[1]), n = Math.max(1, Math.round(l / 0.72)), lean = Math.atan2(b[1] - a[1], b[0] - a[0]);
      for (let j = 0; j < n; j++) { const t = (j + 0.5) / n; const [y, z] = [0, 1].map((q) => a[1 - q] + (b[1 - q] - a[1 - q]) * t), [c, e] = [Math.cos(lean), Math.sin(lean)]; k.detail(() => slab(k, [[-0.25, 0.09], [0.25, 0.09], [0.25, -0.09], [-0.25, -0.09]].map(([l, h]) => [z + l * c - h * e, y + l * e + h * c]), s * 2.22, s * 4.18, { paint: 'metal', ends: ['metal', 'metal'] })); }
    }
    for (let i = 0; i < 5; i++) stand(k, [s * 4.1, 0.86, -3.2 + i * 1.6], [0, -s * Math.PI / 2, 0], () => k.drum([0, 0], [[-0.22, 0.001, 0.001, 'metal'], [-0.22, 0.2, 0.2, 'dark'], [-0.12, 0.44, 0.44, 'body'], [-0.12, 0.62, 0.62, 'metal'], [0.1, 0.62, 0.62, 'metal']], { seg: 10, both: false }));
    k.box([2.1, 0.5, 9.4], [s * 3.2, 2.72, -0.1], { paint: 'body', both: false, nose: [1, 0.5], cut: 0.12 });
    for (let i = 0; i < 4; i++) k.box([0.16, 0.95, 2.1], [s * 4.22, 2.2, -3.4 + i * 2.2], { paint: i === 1 ? 'patch' : 'body', both: false, cut: 0.05 });
  }
  const h = k.hull([[-5.0, 2.25, 1.1, 0.1, 0, 1.0], [-3.5, 2.3, 2.6, 0.1, 0, 0.9], [4.3, 2.3, 2.6, 0.1, 0, 0.9], [5.0, 2.2, 2.0, 0.1, 0, 0.9]], { section: 'block', ends: ['dark', 'dark'], paint: 'body' });
  k.plate(h, [-4.6, -3.7], [-0.7, 0.7], { rise: 0.1, paint: 'body' }); k.box([1.5, 0.3, 0.16], [0, 2.62, -4.52], { paint: 'soot', rot: [0.75, 0, 0] });
  for (const s of [-1, 1]) { k.box([0.5, 0.5, 0.3], [s * 1.7, 2.2, -4.95], { paint: 'dark', both: false }); k.box([0.32, 0.3, 0.1], [s * 1.7, 2.2, -5.12], { paint: 'lamp', both: false }); }
  tank(k, 3.15, 3.88, -2.9, 4.6, 0.95);
  for (const s of [-1, 1]) for (const z of [-1.3, 2.9]) k.box([1.9, 0.5, 0.7], [s * 3.1, 3.05, z], { paint: 'dark', both: false });
  // Its pump, behind: a vented house, and a pipe to it from each tank.
  k.box([2.6, 1.2, 2.0], [0, 4.0, 3.4], { paint: 'body', cut: 0.2 }); k.box([1.9, 0.1, 1.3], [0, 4.62, 3.4], { paint: 'dark' });
  k.detail(() => { for (let i = 0; i < 4; i++) k.box([1.7, 0.1, 0.12], [0, 4.69, 2.95 + i * 0.3], { paint: 'metal', cut: 0 }); });
  for (const s of [-1, 1]) run(k, [[s * 3.15, 3.88, 4.85], [s * 2.0, 3.9, 5.0], [s * 1.2, 4.0, 4.3]], 0.2, { n: 8, paint: 'metal', ends: [true, true] });
  // Its head, on a collar high enough for its nozzles to pass over the tanks.
  stack(k, [[3.4, ngon(16, 1.75)], [4.1, ngon(16, 1.75)], [4.5, ngon(16, 1.4)], [BED, ngon(16, 1.4)]].map(([y, l]) => [y, l.map(([x, z]) => [x, z + COLLAR])]), { paint: 'dark' });
  k.move([0, BED, COLLAR], (s) => ({ turn: [0, s.turn ?? 0, 0] }), () => {
    const o = (rows) => rows.map(([y, w, d, z]) => [y, rect(w, d, 0.5, 0, z - 0.8)]);
    stack(k, o([[BED, 2.9, 2.9, 0], [BED + 0.8, 2.9, 2.9, 0], [BED + 1.4, 2.1, 2.0, 0.15]]), { paint: 'body', ends: ['dark', 'patch'] });
    k.box([1.3, 0.14, 1.1], [0, BED + 1.45, -0.65], { paint: 'accent' });
    k.box([3.0, 0.9, 0.9], [0, HEAD, -2.35], { paint: 'dark', cut: 0.2 });
    for (const s of [-1, 1]) stand(k, [s * APART, HEAD, -2.5], [-DROP, 0, 0], () => nozzle(k, [0, 0, 0], REACH, MOUTH));
    k.box([0.5, 0.36, 0.3], [0, HEAD + 0.05, -2.85], { paint: 'lamp' });
  }, { far: true });
}
const SLUNG = 1.95, LEAN = 0.2, BARREL = 2.3, BORE = 0.62; // how high the standing burner's barrel leaves its housing, how far it looks down, its length and its size
/** The Hegemony's: four feet a dropship sets it down on, its fuel in a great round tank, and its one burner slung under the body, turning all the way round between its legs. */
function standingBurner(k) {
  stack(k, [[3.3, ngon(8, 2.5)], [3.7, ngon(8, 3.0)], [4.3, ngon(8, 3.0)], [4.6, ngon(8, 2.6)]], { paint: (b) => (b === 1 ? 'body' : 'dark'), ends: ['dark', 'dark'] });
  stack(k, [[2.72, ngon(12, 1.1)], [3.4, ngon(12, 1.1)]], { paint: 'dark', ends: ['dark', null] }); // the collar its burner hangs by
  for (let i = 0; i < 4; i++) stand(k, [0, 0, 0], [0, ((i + 0.5) / 4) * TAU, 0], () => {
    k.box([1.3, 1.3, 0.9], [0, 4.0, -2.9], { paint: 'body', both: false });
    slab(k, [[-2.7, 4.5], [-3.5, 4.5], [-5.2, 1.0], [-4.5, 0.6], [-2.9, 3.4]], -0.36, 0.36, { paint: 'body', ends: ['body', 'body'] });
    slab(k, [[-3.6, 4.0], [-3.9, 3.9], [-5.15, 1.3], [-4.9, 1.2]], -0.5, 0.5, { paint: 'patch', ends: ['patch', 'patch'] });
    pipe(k, [0, 3.6, -2.2], [0, 2.6, -3.55], 0.2, { n: 8, paint: 'metal', ends: [true, true] });
    stack(k, [[0.0, ngon(8, 1.15)], [0.25, ngon(8, 1.15)], [0.6, ngon(8, 0.7)], [0.95, ngon(8, 0.5)]].map(([y, l]) => [y, l.map(([x, z]) => [x, z - 4.9])]), { paint: 'dark', ends: ['dark', 'dark'] });
    // A bottle of the gas that drives the fuel out, in each corner.
    stack(k, [[4.3, 0.55], [6.1, 0.55], [6.5, 0.3], [6.7, 0.16]].map(([y, q]) => [y, ngon(10, q).map(([x, z]) => [x, z - 2.5])]), { paint: (b) => (b ? 'metal' : 'patch'), ends: [null, 'metal'] });
  });
  // The tank, its bands, the lifting frame on its top.
  const t = [[4.5, 1.75], [4.9, 2.05], [6.9, 2.05], [7.5, 1.7], [7.85, 0.95]];
  stack(k, t.map(([y, q]) => [y, ngon(20, q)]), { paint: (b) => (b === 1 ? 'patch' : 'body'), ends: [null, 'dark'] });
  for (const [y, p, w] of [[5.25, 'dark', 0.24], [6.1, 'accent', 0.6], [6.75, 'dark', 0.24]]) hoop(k, 20, 2.14, 2.0, y - w / 2, y + w / 2, p);
  for (let i = 0; i < 2; i++) stand(k, [0, 0, 0], [0, (i * Math.PI) / 2, 0], () => k.box([0.34, 0.3, 1.5], [0, 7.95, 0], { paint: 'dark' }));
  lamp(k, [0.34, 0.34, 0.34], [0, 8.08, 0]);
  // Its fuel, down each side from the tank and in under the body to the collar.
  for (const s of [-1, 1]) run(k, [[s * 1.9, 5.5, 0], [s * 2.9, 5.3, 0], [s * 3.3, 4.7, 0], [s * 3.3, 3.5, 0], [s * 2.7, 2.98, 0], [s * 1.0, 2.98, 0]], 0.2, { n: 8, paint: 'metal', ends: [true, true] });
  // The burner: a turntable, a housing under it and one short thick barrel, which passes under the legs and over their feet.
  k.move([0, SLUNG, 0], (s) => ({ turn: [0, s.turn ?? 0, 0] }), () => {
    stack(k, [[2.38, ngon(12, 0.95)], [2.5, ngon(12, 1.25)], [2.72, ngon(12, 1.25)]], { paint: 'metal', ends: ['dark', 'dark'] });
    k.box([1.9, 1.0, 2.0], [0, SLUNG, 0.1], { paint: 'body', cut: 0.2 });
    k.box([1.3, 0.6, 0.3], [0, SLUNG, 1.2], { paint: 'dark' }); k.box([0.6, 0.2, 0.1], [0, SLUNG, 1.38], { paint: 'lamp' });
    for (const s of [-1, 1]) k.box([0.14, 0.5, 1.3], [s * 1.0, SLUNG, 0.1], { paint: 'accent', both: false });
    stand(k, [0, SLUNG, -0.8], [-LEAN, 0, 0], () => nozzle(k, [0, 0, 0], BARREL, BORE));
  }, { far: true });
}
const burner = (draw, flame) => ({ foot: 2.23, reach: 6.73, rest: 0, guns: [], flame, draw });
/** Which of them `side` sets down (the rogues' is one they took). */
export const burnerOf = (side) => (side === 'compact' ? 'compact burner' : 'hegemony burner');
/** Each side's burner for GROUND (ground.js): `flame` is how its fire leaves it: its `mouths`, each `wide` across; the upright axis they turn about, `turnsAt` along z; how
 * steeply it goes down (`dips`) and how far (`long`). It stands and is sized as the rig it took the place of did. */
export const BURNERS = {
  'compact burner': burner(flameCarrier, { mouths: [-1, 1].map((s) => [s * APART, HEAD - REACH * Math.sin(DROP), -2.5 - REACH * Math.cos(DROP)]), turnsAt: COLLAR, wide: 2 * MOUTH * NOZZLE_BORE, dips: DROP, long: 21 }),
  'hegemony burner': burner(standingBurner, { mouths: [[0, SLUNG - BARREL * Math.sin(LEAN), -0.8 - BARREL * Math.cos(LEAN)]], turnsAt: 0, wide: 2 * BORE * NOZZLE_BORE, dips: LEAN, long: 11 }),
};
