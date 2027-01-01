// The destroyers as the game has them (src/gen/shipkit/destroyers.js) beside the approved third round, each pair from one place in one light:
// `npm run round -- docs/mockups/destroyers/built.js <out>` writes `built-hegemony.jpg` and `built-compact.jpg` (pairs, left the approved), `built-poses.jpg`
// (what moves, what is shot off) and `built-far.jpg` (near and far form where one takes over from the other). ONLY=poses: that sheet alone.
import { MODELS as TWO, OPEN } from './round3.js';
import { DESTROYERS } from '../../../src/gen/shipkit/destroyers.js';

const APPROVED = { hegemony: 'HD', compact: 'CD' };
export const MODELS = [...TWO, ...OPEN, ...Object.entries(DESTROYERS).flatMap(([side, warship]) => [{ name: side, warship }, { name: `${side} far`, warship: warship.far }])];
const row = (title, height, ...shots) => ({ title, height, font: 30, shots });
const view = (label, model, eye, { fov = 40, look = [0, 0, 0], ...o } = {}) => ({ label, model, eye, look, fov, ...o });
const ALL = ['hatch-1', 'hatch-2', 'hatch-3', 'hatch-4', 'great'], lit = (names, v = 1) => Object.fromEntries(names.flatMap((n) => [[n, v], [`heat ${n}`, v]]));
/** Ready to fire, as the approved sheet has them. */
const READY = { hegemony: { ...lit(['gun']), gone: ['plate-r2'] }, compact: lit(['dish', ...ALL]) };
const FRONT = { hegemony: [[74, 38, -92], [0, 0, -6], 32], compact: [[74, 46, -92], [0, 0, -9], 38] };
const EYES = (side) => [
  ['From the front', ...FRONT[side]], ['From the side', [128, 6, 0], [0, 0, 0], 46], ['The dark side', [-90, 34, -70], [0, 0, -4], 42], ['From behind', [72, 46, 92], [0, 0, 8], 40],
  ['From above', [0.02, 150, 0], [0, 0, 0], 40], ['From below', [60, -70, -60], [0, 0, 0], 50],
];
const pairs = (side) => [
  ...EYES(side).map(([title, eye, look, fov]) => row(title, 720, view('Approved', APPROVED[side], eye, { look, fov }), view('Built', side, eye, { look, fov }))),
  row('Ready to fire', 720, view('Approved', `${APPROVED[side]}, open`, [62, 58, -92], { look: [0, 2, -6], fov: 46 }), view('Built', side, [62, 58, -92], { look: [0, 2, -6], fov: 46, state: READY[side] })),
];
/** Near by, where cutting would show first: [title, whose, eye, look, lens, how it stands, whether the approved is its open one]. */
const NEAR = [
  ['The racks', 'compact', [70, 22, -14], [26, 0, 10], 30], ['The folded fan', 'compact', [60, 30, 30], [0, 8, -14], 30], ['The fan, standing', 'compact', [26, 40, -76], [0, 12, -16], 32, READY.compact, true],
  ['Hatches', 'compact', [34, 52, -6], [0, 6, 16], 32, READY.compact, true], ['Engines', 'compact', [30, 24, 104], [0, 4, 36], 40],
  ['Louvres and plates', 'hegemony', [70, 54, 54], [0, 2, 22], 36], ['The chute', 'hegemony', [18, 22, 100], [0, 2, 40], 30], ['The muzzle', 'hegemony', [40, 20, -96], [0, 4, -40], 30], ['The muzzle, apart', 'hegemony', [34, 36, -96], [0, 4, -34], 34, READY.hegemony, true],
  ['The cradle', 'hegemony', [56, -34, -66], [0, -6, -18], 34],
];
const close = NEAR.map(([title, side, eye, look, fov, state, open]) => row(title, 720, view('Approved', APPROVED[side] + (open ? ', open' : ''), eye, { look, fov }), view('Built', side, eye, { look, fov, ...(state && { state }) })));
const Q = [74, 46, -80], B = [70, 46, 84];
const poses = [
  row('The muzzle slides apart, the rail heats from the breech', 420, ...[0, 0.35, 0.7, 1].map((v) => view(`${v * 100}%`, 'hegemony', Q, { fov: 44, state: lit(['gun'], v) }))),
  row('The great missile and the charge are let go; its gun, an engine, all plates shot off', 420,
    view('Missile half out', 'hegemony', [80, -30, -80], { fov: 46, state: { missile: 0.5 } }), view('Charge half out', 'hegemony', B, { fov: 46, state: { charge: 0.5 } }),
    view('Gun and plates gone', 'hegemony', Q, { fov: 44, state: { gone: ['gun', 'plate-r1', 'plate-r2', 'plate-r3', 'plate-l1', 'plate-l2', 'plate-l3'] } }), view('Engine gone', 'hegemony', B, { fov: 42, state: { gone: ['engine-r'] } })),
  row('The fan stands up', 420, ...[0, 0.35, 0.7, 1].map((v) => view(`${v * 100}%`, 'compact', [128, 14, -20], { fov: 42, state: lit(['dish'], v) }))),
  row('Hatches, racks', 420, view('Hatches half', 'compact', [40, 60, 30], { fov: 46, state: lit(ALL, 0.5) }), view('Hatches open', 'compact', [40, 60, 30], { fov: 46, state: lit(ALL) }),
    view('Two drones leaving', 'compact', [120, 20, 10], { fov: 40, state: { 'rack-r': 0.67, 'heat cells-r': 1 } }), view('A rack empty', 'compact', [120, 20, 10], { fov: 40, state: { 'rack-r': 1, 'spent rack-r': 1 } })),
  row('The dish, a rack, an engine shot off', 420, view('Dish', 'compact', Q, { fov: 44, state: { gone: ['dish'] } }), view('Rack', 'compact', [120, 20, 10], { fov: 40, state: { gone: ['rack-r', 'cells-r'] } }),
    view('Engine', 'compact', B, { fov: 42, state: { gone: ['engine-r'] } }), view('All of them', 'compact', Q, { fov: 44, state: { gone: ['dish', 'rack-r', 'rack-l', 'cells-r', 'cells-l', 'engine-r', 'engine-l'] } })),
];
const SWAP = 620 / Math.hypot(...Q);
const far = Object.keys(DESTROYERS).flatMap((side) => [
  row(`${side}: where the far form takes over, seen three times as large`, 420, ...[side, `${side} far`].map((m) => view(m, m, Q.map((v) => v * SWAP), { fov: 10 }))),
  row('Close', 620, ...[side, `${side} far`].map((m) => view(m, m, Q, { fov: 44 }))),
]);
const only = globalThis.process?.env?.ONLY, sheets = { hegemony: pairs('hegemony'), compact: pairs('compact'), close, poses, far };
export const ROUND = { place: 'space', sky: ['blue', 2.1], wide: 2400, rows: far.slice(0, 1), alone: only ? { [only]: sheets[only] } : sheets };
