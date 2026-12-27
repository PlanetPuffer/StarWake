// The ground war's rough models, for its pictures only (docs/superpowers/specs/2026-12-26-ground-war-design.md): the post's bunker and mast, the shield truck,
// the command crawler and the walker yard, by side (the siege's towns are town.js), beside the game's own (kitmodels.js). Lengths are the game's; -z is the front.
import { VEHICLE_PAINTS } from '../../../src/gen/palettes.js';
import { GROUND } from '../../../src/gen/shipkit/ground.js';
import { WORKS } from '../../../src/gen/shipkit/works.js';
import { TAU, block, door, hoop, lamp, loft, ngon, pipe, rect, round, run, rungs, slab, stack, stand } from '../../../src/gen/shipkit/groundparts.js';
import { VEHICLES } from './vehicles.js';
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

const DRAWN = { bunker, mast, 'yard hall': yardHall, crane };
const makes = (side) => {
  const palette = VEHICLE_PAINTS[side];
  return [
    ...Object.entries(DRAWN).map(([name, draw]) => ({ name: `${side} ${name}`, draw, ground: 0, palette, paints: { flesh: draw === yardHall || draw === crane ? 0x8d8778 : 0x54402f } })),
    { name: `${side} fuel`, draw: WORKS.tank, ground: 0, palette, paints: { flesh: 0x8d8778 } },
    ...['flak', 'battery', 'radar', 'generator', 'rocketcarrier', 'fieldgun'].map((id) => ({ name: `${side} ${id}`, draw: GROUND[id].draw, ground: 0, palette, paints: { flesh: 0x8d8778 } })),
  ];
};
const WANTED = /^(attacker|lander|walker (siege|keep|gantry)( body)?$|defence rocketcarrier|(dart|strafer|gunboat|frigate|sniper|rammer) (compact|hegemony)$)/;
/** A burnt-out one: black all over, nothing lit. */
const BURNT = Object.freeze({ body: 0x2b2826, accent: 0x3a2a20, patch: 0x211f1e, dark: 0x161514, glow: 0x0a0908, charge: 0x0a0908, give: 0, rim: null, finish: 'clean', glare: 0.1 });
const wrecks = () => BUILT.filter(({ name }) => /^attacker (compact|hegemony) (tank|siegegun|flaktank)$/.test(name)).map((m) => ({ ...m, name: m.name.replace('attacker', 'burnt'), palette: BURNT, paints: { lamp: 0x0a0908, vein: 0x0a0908, fire: 0x0a0908 } }));
export const MODELS = [...BUILT.filter(({ name, unit }) => WANTED.test(name) && (unit || !name.startsWith('lander'))).map((m) => (m.name.startsWith('attacker ') ? { ...m, palette: VEHICLE_PAINTS[m.name.split(' ')[1]], paints: { vein: VEHICLE_PAINTS[m.name.split(' ')[1]].charge } } : m)), ...makes('compact'), ...makes('hegemony'), ...wrecks(), ...VEHICLES];
