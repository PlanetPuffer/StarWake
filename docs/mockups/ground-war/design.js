// The ground war's rough models, for its pictures only (docs/superpowers/specs/2026-12-26-ground-war-design.md): the post's bunker and mast, the shield truck,
// the command crawler, the walled town and the walker yard, by side, beside the game's own (kitmodels.js). Lengths are the game's; -z is the front.
import { VEHICLE_PAINTS } from '../../../src/gen/palettes.js';
import { GROUND } from '../../../src/gen/shipkit/ground.js';
import { WORKS } from '../../../src/gen/shipkit/works.js';
import { TAU, block, door, hoop, lamp, loft, ngon, pipe, rect, round, run, rungs, slab, stack, stand } from '../../../src/gen/shipkit/groundparts.js';
import { MODELS as BUILT } from '../../../scripts/studio/kitmodels.js';

/** A tracked or wheeled pod's side: a belt round `n` wheels from z0 to z1, `h` high, from x0 to x1. */
function track(k, x0, x1, z0, z1, h, n) {
  const c = h * 0.45;
  slab(k, [[z0 + c * 1.6, 0], [z0, h * 0.5], [z0 + c, h], [z1 - c, h], [z1, h * 0.5], [z1 - c * 1.6, 0]], x0, x1, { paint: 'soot', ends: ['dark', 'dark'] });
  const out = Math.abs(x1) > Math.abs(x0) ? x1 : x0, s = Math.sign(out), r = Math.min(h * 0.4, ((z1 - z0) / n) * 0.42);
  for (let i = 0; i < n; i++) { const z = z0 + h * 0.6 + ((z1 - z0 - h * 1.2) * i) / (n - 1); pipe(k, [out - s * 0.1, h * 0.44, z], [out + s * 0.3, h * 0.44, z], r, { n: 10, paint: 'metal', cap: 'metal', ends: [false, true] }); pipe(k, [out, h * 0.44, z], [out + s * 0.45, h * 0.44, z], r * 0.4, { n: 7, paint: 'accent', cap: 'accent', ends: [false, true] }); }
  slab(k, [[z0 + h * 0.1, h * 0.72], [z0 + h * 0.5, h * 1.22], [z1 - h * 0.4, h * 1.22], [z1, h * 0.8]], x0 - s * 0.15, x1 + s * 0.35, { paint: 'body', ends: ['body', 'body'] });
  for (let z = z0 + h; z < z1 - h; z += h * 1.5) block(k, [0.3, h * 0.36, h * 1.1], [out + s * 0.45, h * 0.78, z], { paint: 'patch' });
}
/** The panel on its back that only the air sees. */
const back = (k, y, z, w = 2.6, l = 4.4) => { block(k, [w + 0.7, 0.3, l + 0.7], [0, y, z], { paint: 'dark' }); lamp(k, [w, 0.12, l], [0, y + 0.3, z]); };
/** A thing of the game's stood on another, `by` times its size. */
const ride = (k, id, at, by = 1) => k.place(at, by, () => GROUND[id].draw(k));

function bunker(k) {
  stack(k, [[-3, ngon(10, 17, 1.15, 1)], [0.4, ngon(10, 16, 1.15, 1)], [1.8, ngon(10, 13, 1.15, 1)]], { paint: 'flesh', ends: [null, 'flesh'] });
  stack(k, [[1.2, ngon(8, 11, 1.2, 1)], [4.2, ngon(8, 10.6, 1.2, 1)]], { paint: 'body', ends: [null, 'dark'] });
  stack(k, [[4.2, ngon(8, 10, 1.2, 0.98)], [5.5, ngon(8, 10, 1.2, 0.98)]], { paint: (b, i) => (i > 4 || i < 3 ? 'lamp' : 'dark'), ends: [null, 'dark'] });
  stack(k, [[5.3, ngon(8, 12, 1.2, 1)], [6.6, ngon(8, 12.2, 1.2, 1)], [8.6, ngon(8, 8.4, 1.2, 1)], [9.2, ngon(8, 5, 1.2, 1)]], { paint: (b) => (b === 1 ? 'body' : b ? 'patch' : 'dark'), ends: ['dark', 'body'] });
  for (const x of [-3.4, 3.4]) { pipe(k, [x, 4.8, -8], [x, 5.1, -17.5], 0.55, { n: 8, paint: 'metal' }); pipe(k, [x, 5.05, -15.6], [x, 5.1, -17.8], 0.85, { n: 8, paint: 'dark' }); }
  round(k, 6, (i) => { if (i) block(k, [2.6, 3.4, 5], [0, 1, -12.2], { paint: 'dark', top: [0.7, 0.3], shift: [0, 1.6] }); });
  door(k, [0, 1.2, 10.8], 3.4, Math.PI, { lit: true });
  back(k, 9.1, 0, 4.4, 5);
}
function mast(k) {
  stack(k, [[-2, ngon(6, 4)], [1.4, ngon(6, 3.4)], [2.2, ngon(6, 2.2)]], { paint: 'flesh', ends: [null, 'dark'] });
  for (const [x, z] of [[-1, -1], [1, -1], [0, 1.2]]) pipe(k, [x * 1.6, 1.6, z * 1.6], [x * 0.4, 22, z * 0.4], 0.24, { paint: 'metal' });
  for (let y = 4; y < 21; y += 3) hoop(k, 6, 1.9 - y * 0.06, 1.6 - y * 0.06, y, y + 0.35);
  block(k, [0.4, 5.6, 3.6], [0, 12.5, 2.4], { paint: 'accent' });
  stack(k, [[21.6, ngon(8, 1.6)], [22.2, ngon(8, 2)], [25, ngon(8, 2)], [25.8, ngon(8, 1.2)]], { paint: (b) => (b === 1 ? 'lamp' : 'dark'), ends: ['dark', 'dark'] });
}
function shieldTruck(k) {
  for (const s of [-1, 1]) { track(k, s * 2.6, s * 4.4, -9.4, -1.2, 2.9, 3); track(k, s * 2.6, s * 4.4, 0.6, 9.6, 2.9, 3); }
  loft(k, [[-9.6, rect(4.6, 2, 0.5, 0, 3)], [-8, rect(6.2, 3.2, 0.7, 0, 3.4)], [9, rect(6.2, 2.4, 0.5, 0, 3.1)], [9.8, rect(5, 1.8, 0.4, 0, 3)]], { paint: 'body', ends: ['dark', 'dark'] });
  block(k, [6, 3, 4.4], [0, 4.4, -6.4], { paint: 'body', top: [0.82, 0.72], cut: 0.4, shift: [0, 0.5] }); lamp(k, [4.6, 0.55, 0.4], [0, 5.9, -8.25]);
  block(k, [7.6, 0.6, 11], [0, 4.4, 3.4], { paint: 'patch' });
  ride(k, 'generator', [0, 4.7, 4.2], 1.05);
  for (const s of [-1, 1]) { block(k, [1.2, 2.4, 4], [s * 3.5, 4.8, -0.6], { paint: 'accent', cut: 0.2 }); run(k, [[s * 3.2, 5.2, 1], [s * 3, 5.2, 7.8], [0, 5.2, 9]], 0.3, { paint: 'metal' }); }
}
function crawler(k) {
  for (const s of [-1, 1]) for (const [a, b] of [[-25, -8.5], [-7, 8], [9.5, 25]]) track(k, s * 8.4, s * 13.4, a, b, 6.4, 5);
  loft(k, [[-25, rect(12, 4, 1, 0, 8)], [-21, rect(18, 7, 1.4, 0, 9)], [21, rect(18, 6.4, 1.2, 0, 8.6)], [25, rect(13, 4.4, 1, 0, 8.2)]], { paint: 'body', ends: ['dark', 'dark'] });
  slab(k, [[-28.5, 3.4], [-24, 1.6], [-21, 9], [-23.5, 11.4]], -9.6, 9.6, { paint: 'body', ends: ['patch', 'patch'] });
  for (const x of [-7.2, -3.6, 0, 3.6, 7.2]) slab(k, [[-29.6, 2.6], [-25, 0.8], [-22.5, 11.6], [-24.4, 12]], x - 0.7, x + 0.7, { paint: Math.abs(x) === 3.6 ? 'accent' : 'dark', ends: ['dark', 'dark'] });
  for (const x of [-5.4, 5.4]) { block(k, [3.4, 1.6, 1.4], [x, 11.2, -22.4], { paint: 'dark' }); lamp(k, [2.6, 0.8, 0.5], [x, 11.6, -23.2]); }
  block(k, [16, 4.4, 34], [0, 11.8, 1.5], { paint: 'dark', top: [0.9, 0.94], cut: 0.6 });
  for (const s of [-1, 1]) for (let i = 0; i < 4; i++) { block(k, [1.6, 3.4, 5.6], [s * 7.9, 12.2, -10 + i * 7.6], { paint: i % 2 ? 'patch' : 'body', top: [0.6, 0.9], shift: [-s * 0.4, 0] }); lamp(k, [0.4, 0.6, 3], [s * 8.8, 10.3, -10 + i * 7.6]); }
  // The bridge: a stepped house aft, its windows lit all round, and the ring that beats.
  block(k, [12, 6, 13], [0, 16, 7], { paint: 'body', top: [0.86, 0.84], cut: 0.6 });
  stack(k, [[21.8, rect(10.6, 10, 2, 0, 7)], [23.6, rect(11.6, 11, 2.2, 0, 7)]], { paint: 'lamp', ends: ['dark', 'dark'] });
  stack(k, [[23.5, rect(12.8, 12.2, 2.4, 0, 7)], [24.6, rect(12.8, 12.2, 2.4, 0, 7)], [25.6, rect(9, 8.4, 1.6, 0, 7)]], { paint: (b) => (b ? 'patch' : 'dark'), ends: ['dark', 'body'] });
  k.place([0, 0, 7], 1, () => { for (const [y, r] of [[31, 5.4], [36, 3.8]]) { hoop(k, 16, r, r - 0.9, y, y + 0.9, 'lamp'); for (let i = 0; i < 4; i++) { const a = (i / 4) * TAU; pipe(k, [0, y - 0.6, 0], [Math.sin(a) * r * 0.9, y + 0.3, Math.cos(a) * r * 0.9], 0.22, { paint: 'metal' }); } } pipe(k, [0, 25, 0], [0, 44, 0], 0.7, { r1: 0.25, n: 6, paint: 'metal' }); lamp(k, [1, 1, 1], [0, 44, 0]); });
  for (const [x, z, h] of [[-5.6, 13.4, 19], [5.6, 13.4, 16], [-7.4, -4, 12], [7.4, -2, 12]]) { pipe(k, [x, 15, z], [x * 1.25, 15 + h, z + 2], 0.3, { r1: 0.1, n: 5, paint: 'metal' }); }
  ride(k, 'flak', [0, 15.6, -10.5], 1.75);
  ride(k, 'radar', [0, 15.8, 17.6], 0.95);
  back(k, 16.1, -1.6, 5, 5);
}

// ---------- the walled town ----------
function wall(k) {
  slab(k, [[-8, -4], [-5.4, 15.5], [-4.6, 18], [3.6, 18], [4.6, 14], [8, -4]], -48, 48, { paint: 'body', ends: ['dark', 'dark'] });
  for (let x = -42; x <= 42; x += 12) slab(k, [[-9.4, -4], [-6.6, 16.6], [-4, 16.6], [-4, -4]], x - 1.5, x + 1.5, { paint: 'patch', ends: ['patch', 'patch'] });
  for (let x = -42; x < 42; x += 12) { block(k, [7, 3.2, 1.2], [x + 6, 18, -4], { paint: 'dark', top: [0.9, 0.6] }); lamp(k, [5, 0.6, 0.5], [x + 6, 12.6, -6.1]); }
  block(k, [96, 0.7, 6.4], [0, 17.8, 0], { paint: 'dark' });
}
function tower(k) {
  stack(k, [[-4, ngon(8, 13)], [20, ngon(8, 11)], [22, ngon(8, 13)], [26, ngon(8, 13)], [27, ngon(8, 11.4)]], { paint: (b) => (b === 2 ? 'patch' : b === 1 ? 'dark' : 'body'), ends: [null, 'dark'] });
  round(k, 8, (i) => { block(k, [2.4, 22, 2], [0, -2, -12], { paint: i % 2 ? 'patch' : 'dark', top: [0.8, 0.5] }); lamp(k, [4.4, 0.8, 0.5], [0, 23.4, -12.3]); });
  ride(k, 'flak', [0, 27, 0], 2.6);
}
function gate(k) {
  for (const s of [-1, 1]) { block(k, [15, 30, 21], [s * 21, -4, 0], { paint: 'body', top: [0.82, 0.72], cut: 1.4 }); block(k, [10, 8, 13], [s * 21, 25.6, 0], { paint: 'patch', top: [0.7, 0.7], cut: 0.8 }); lamp(k, [6.4, 1, 0.8], [s * 21, 20, -9.4]); lamp(k, [1.6, 12, 0.8], [s * 14.4, 3, -9.9]); }
  slab(k, [[-7, 17], [-8, 21], [-5, 25], [5, 25], [7, 17]], -14, 14, { paint: 'accent', ends: ['dark', 'dark'] });
  for (const s of [-1, 1]) { slab(k, [[-2.5, -2], [-3.4, 17], [0, 17], [0, -2]], s * 0.4, s * 13.8, { paint: 'dark', ends: ['dark', 'dark'] }); for (const y of [2, 7, 12]) block(k, [12, 2.2, 1.4], [s * 7, y, -3.6], { paint: 'metal' }); }
  lamp(k, [18, 1, 0.8], [0, 21.6, -8]);
}
function hall(k) {
  stack(k, [[-3, rect(66, 46, 6)], [2, rect(64, 44, 6)]], { paint: 'flesh', ends: [null, 'dark'] });
  stack(k, [[2, rect(56, 36, 5)], [17, rect(52, 33, 5)], [19, rect(55, 36, 5)], [20.4, rect(50, 31, 5)]], { paint: (b) => (b === 1 ? 'dark' : b ? 'patch' : 'body'), ends: [null, 'dark'] });
  stack(k, [[20, rect(32, 22, 4)], [33, rect(28, 19, 4)], [34.6, rect(30, 21, 4)], [36, rect(24, 15, 3)]], { paint: (b) => (b ? 'patch' : 'body'), ends: [null, 'dark'] });
  stack(k, [[35, ngon(8, 7)], [50, ngon(8, 5)], [52, ngon(8, 6.6)], [55, ngon(8, 6.6)], [59, ngon(8, 1.6)], [70, ngon(8, 0.3)]], { paint: (b) => ['body', 'dark', 'lamp', 'accent', 'metal'][b], ends: [null, 'metal'] });
  for (const s of [-1, 1]) for (const [y, w, z, n] of [[7, 5, 18, 5], [12.4, 5, 17.4, 5]]) for (let i = 0; i < n; i++) lamp(k, [w, 1.6, 0.6], [-20 + i * 10, y, s * z]);
  for (const s of [-1, 1]) for (let i = 0; i < 3; i++) { lamp(k, [4, 1.8, 0.6], [-8 + i * 8, 26, s * 10.6]); block(k, [2, 18, 3], [s * 27.6, 1, -10 + i * 10], { paint: 'accent', top: [0.7, 0.6] }); }
  door(k, [0, 2, -18.4], 9, 0, { lit: true });
}
function barracks(k) {
  stack(k, [[-3, rect(26, 58, 3)], [1, rect(26, 58, 3)]], { paint: 'flesh', ends: [null, 'dark'] });
  slab(k, [[-26, 1], [-26, 10], [-20, 14], [20, 14], [26, 10], [26, 1]], -10, 10, { paint: 'body', ends: ['patch', 'patch'] });
  for (let i = 0; i < 6; i++) { for (const s of [-1, 1]) { lamp(k, [0.6, 2, 4.4], [s * 10, 6, -20 + i * 8]); block(k, [1.4, 13.4, 1.6], [s * 10.2, 0.6, -24 + i * 8], { paint: 'dark' }); } block(k, [8, 1.8, 4], [0, 14, -20 + i * 8], { paint: i % 2 ? 'accent' : 'dark', cut: 0.4 }); }
}
function depot(k) {
  stack(k, [[-3, rect(46, 34, 3)], [1.4, rect(46, 34, 3)]], { paint: 'flesh', ends: [null, 'dark'] });
  for (const x of [-12, 12]) { slab(k, [[-14, 1], [-14, 13], [0, 18], [14, 13], [14, 1]], x - 9.6, x + 9.6, { paint: 'body', ends: ['dark', 'dark'] }); block(k, [14, 9, 1], [x, 1.4, -14.2], { paint: 'dark' }); lamp(k, [13, 0.8, 0.6], [x, 11, -14.4]); block(k, [3, 1.4, 20], [x, 17, 0], { paint: 'patch' }); }
  for (let i = 0; i < 3; i++) block(k, [5, 4.4, 5], [-6 + i * 6, 1.4, -20], { paint: i % 2 ? 'accent' : 'patch', cut: 0.3 });
}

// ---------- the walker yard ----------
function yardHall(k) {
  stack(k, [[-4, rect(74, 104, 4)], [1, rect(74, 104, 4)]], { paint: 'flesh', ends: [null, 'dark'] });
  const roof = [[-31, 1], [-31, 34], [-22, 47], [-8, 54], [8, 54], [22, 47], [31, 34], [31, 1]].map(([x, y]) => [x, y]), inner = [[-26, 1], [-26, 32], [-18, 43], [18, 43], [26, 32], [26, 1]];
  for (let i = 0; i < 6; i++) loft(k, [[-45 + i * 15.6, roof], [-33 + i * 15.6, roof]], { paint: i % 2 ? 'patch' : 'body', ends: ['dark', 'dark'] });
  loft(k, [[-42, roof.map(([x, y]) => [x * 0.96, y * 0.97])], [44, roof.map(([x, y]) => [x * 0.96, y * 0.97])]], { paint: 'dark', ends: ['dark', 'dark'] });
  for (let i = 0; i < 6; i++) for (const s of [-1, 1]) { lamp(k, [0.8, 3, 7], [s * 31, 22, -39 + i * 15.6]); block(k, [4, 34, 4], [s * 32, 0, -46.5 + i * 15.6], { paint: 'accent', top: [0.4, 0.8], shift: [-s * 1, 0] }); }
  // Its mouth, lit from inside, its two doors slid aside.
  loft(k, [[-45.6, inner], [-45.3, inner]], { paint: 'dark', ends: ['heat', 'dark'] });
  for (const s of [-1, 1]) { block(k, [17, 40, 2.4], [s * 24, 1, -48.4], { paint: 'patch' }); for (const y of [8, 18, 28]) block(k, [14, 2, 1], [s * 24, y, -50], { paint: 'metal' }); }
  for (const x of [-9, 9]) block(k, [2, 42, 2], [x, 1, -46.6], { paint: 'dark' }); block(k, [38, 3, 2], [0, 30, -46.8], { paint: 'dark' });
  lamp(k, [30, 1.6, 1], [0, 47.4, -46]);
  for (const z of [-28, 0, 28]) { block(k, [10, 7, 10], [0, 52, z], { paint: 'dark', top: [0.7, 0.8], cut: 0.8 }); lamp(k, [5, 1, 5], [0, 59, z], 'heat'); }
}
function crane(k) {
  for (const x of [-46, 46]) for (const z of [-16, 16]) { block(k, [9, 5, 13], [x, -1, z], { paint: 'dark', cut: 0.6 }); pipe(k, [x, 3, z], [x * 0.93, 96, z * 0.45], 2.3, { r1: 1.6, n: 6, paint: 'accent' }); }
  for (const x of [-46, 46]) for (let y = 12; y < 90; y += 19) { const w = (t) => 16 * (1 - 0.55 * (t / 96)); pipe(k, [x * (1 - y * 0.0007), y, -w(y)], [x * (1 - (y + 16) * 0.0007), y + 16, w(y + 16)], 0.8, { n: 5, paint: 'metal' }); pipe(k, [x * (1 - y * 0.0007), y, w(y)], [x * (1 - (y + 16) * 0.0007), y + 16, -w(y + 16)], 0.8, { n: 5, paint: 'metal' }); }
  for (const z of [-7, 7]) { block(k, [128, 4, 3], [0, 96, z], { paint: 'body' }); block(k, [128, 2, 2], [0, 106, z], { paint: 'body' }); for (let x = -60; x < 60; x += 12) pipe(k, [x, 99, z], [x + 12, 106.6, z], 0.6, { n: 5, paint: 'metal' }); }
  block(k, [14, 9, 17], [22, 100, 0], { paint: 'patch', cut: 1 }); lamp(k, [10, 2, 0.8], [22, 104, -8.6]); block(k, [15, 10, 18], [-52, 98, 0], { paint: 'dark', cut: 1 });
  for (const x of [10, 34]) for (const z of [-5, 5]) pipe(k, [x - 12, 100, z], [x - 12, 62, z], 0.4, { n: 4, paint: 'metal' });
  for (const x of [-63, 63]) lamp(k, [2, 2, 2], [x, 108, 0]);
  rungs(k, [-49, 4, -16], 40, 2.2, 2.4, Math.PI / 2);
}

const DRAWN = { bunker, mast, 'shield truck': shieldTruck, crawler, wall, tower, gate, hall, barracks, depot, 'yard hall': yardHall, crane };
const makes = (side) => {
  const palette = VEHICLE_PAINTS[side];
  return [
    ...Object.entries(DRAWN).map(([name, draw]) => ({ name: `${side} ${name}`, draw, ground: 0, palette, paints: { flesh: 0x8d8778 } })),
    { name: `${side} fuel`, draw: WORKS.tank, ground: 0, palette, paints: { flesh: 0x8d8778 } },
    ...['flak', 'battery', 'radar', 'generator', 'rocketcarrier', 'fieldgun'].map((id) => ({ name: `${side} ${id}`, draw: GROUND[id].draw, ground: 0, palette, paints: { flesh: 0x8d8778 } })),
  ];
};
const WANTED = /^(attacker|lander|walker (siege|keep|gantry)( body)?$|defence rocketcarrier)/;
export const MODELS = [...BUILT.filter(({ name }) => WANTED.test(name)).map((m) => (m.name.startsWith('attacker ') ? { ...m, palette: VEHICLE_PAINTS[m.name.split(' ')[1]] } : m)), ...makes('compact'), ...makes('hegemony')];
