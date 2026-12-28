// The round's models, how each stands (whole, at work, broken), and the pictures both the sheet and the large ones are made of.
import { pipe } from '../../../src/gen/shipkit/groundparts.js';
import { UNIT } from '../../../src/gen/walkers/shared.js';
import { BLADES } from './blades.js';
import { FIRE } from './fire.js';
import { GAS } from './gas.js';

const raider = (role, side) => ({ name: `${side} ${role}`, show: { kind: 'raider', role, side } });
export const MODELS = [
  { name: 'blades', warship: BLADES }, { name: 'fire', warship: FIRE }, { name: 'gas', warship: GAS },
  raider('dart', 'hegemony'), raider('strafer', 'hegemony'), raider('dart', 'compact'), raider('strafer', 'compact'),
  { name: 'beam', paints: { fire: 0xc79cff }, draw: (k) => pipe(k, [0, 0, 0], [0, -400, 0], 4.2, { n: 10, paint: 'fire', ends: [true, true] }) },
];

const all = (names, v) => Object.fromEntries(names.map((n) => [`heat ${n}`, v])), six = (n) => [1, 2, 3, 4, 5, 6].map((i) => `${n}-${i}`);
const lift = { blades: ['fan-1', 'fan-2', 'fan-3', 'fan-4'], fire: six('fin'), gas: six('cell') };
const lost = { blades: ['fan-1', 'fan-2'], fire: ['fin-1', 'fin-2', 'fin-3'], gas: ['cell-1', 'cell-2', 'cell-5'] };
const lit = (id) => ({ ...all(lift[id], 0.75), 'heat mouth': 1, 'heat beam': 0.8, turretYaw: 0.35, turretPitch: 0.18 });
/** How look `id` stands: `whole`, `working` (its racks open, its lift parts leaning or tipping), `broken` (its lift half gone, its core bare). */
export const STATES = {
  whole: lit,
  working: (id) => ({ ...lit(id), 'rack-1': 1, 'rack-2': 1, 'heat rack-1': 1, 'heat rack-2': 1, ...Object.fromEntries(lift[id].map((n) => [n, 1])), ...(id === 'fire' && { house: 0.1 }) }),
  broken: (id) => ({ ...lit(id), 'heat mouth': 0, gone: lost[id], house: 1, 'heat core': 1, turretPitch: 0.3 }),
};
/** The light its lift throws, by look: [place in the drawing, colour, size]. */
const FAN = [[8.1, -4.7], [7.4, 5.6], [-8.1, -4.7], [-7.4, 5.6]], FIN = [0.62, 1.62, 2.58, -2.58, -1.62, -0.62];
const GLOW = {
  blades: (gone) => FAN.flatMap(([x, z], i) => (gone.includes(`fan-${i + 1}`) ? [[[x + Math.sign(x), 0.4, z], 0xff5a18, 130]] : [[[x, -2.0, z], 0xff8a30, 95]])),
  fire: (gone) => FIN.flatMap((a, i) => (gone.includes(`fin-${i + 1}`) ? [[[Math.sin(a) * 6.2, 1.4, -Math.cos(a) * 6.2], 0xff5a18, 105]] : Array.from({ length: 14 }, (_, j) => [[Math.sin(a) * 7.2, -4.9 - j * 0.5, -Math.cos(a) * 7.2], j < 3 ? 0x8fbcff : 0x3f74e0, 40 - j * 2.2]))),
  gas: (gone) => [6.5, 0, -6.4].flatMap((z, i) => [1, -1].flatMap((s) => (gone.includes(`cell-${3 - i + (s > 0 ? 0 : 3)}`) ? [[[s * 4, 1, z], 0xff6a20, 120]] : [[[s * 3.7, -3.6, z], 0xffb060, 42]]))),
};
export const glow = (id, state, on = 0) => GLOW[id](state.gone ?? []).map(([at, color, size]) => ({ at: at.map((v) => v * UNIT), color, size, on }));
/** Your ship as you see it, just ahead of the camera and under the middle, from `eye` to `look`; `aside` along the screen. */
export function yours(eye, look, { ahead = 42, under = 13, aside = 0, roll = 0 } = {}) {
  const d = look.map((v, i) => v - eye[i]), l = Math.hypot(...d), [x, y, z] = d.map((v) => v / l), flat = Math.hypot(x, z);
  return { model: 'your ship', at: [eye[0] + x * ahead - (z / flat) * aside, eye[1] + y * ahead - under, eye[2] + z * ahead + (x / flat) * aside], yaw: Math.atan2(-x, -z), pitch: Math.asin(y), roll };
}
export { UNIT };
