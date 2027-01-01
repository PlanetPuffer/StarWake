// The destroyers' third round, one a navy: `npm run round -- docs/mockups/destroyers/destroyers3.js <out>` writes `destroyers3.jpg` (the two
// beside their cruisers), `destroyers3-hegemony.jpg` and `destroyers3-compact.jpg`. ONLY=compact: that sheet alone beside the first.
import { MODELS as FIVE } from './round2.js';
import { MODELS as TWO, OPEN } from './round3.js';

const CRUISER = { hegemony: 'bombard', compact: 'vigil' };
const gunboat = (side) => `gunboat ${side}`;
export const MODELS = [
  ...FIVE.filter((m) => ['H1', 'C1'].includes(m.name)), ...TWO, ...OPEN,
  ...Object.entries(CRUISER).flatMap(([side, id]) => [{ name: id, show: { kind: 'cruiser', id } }, { name: gunboat(side), show: { kind: 'raider', role: 'gunboat', side } }]),
];
const row = (title, height, ...shots) => ({ title, height, font: 34, shots });
const view = (label, model, eye, { fov = 40, look = [0, 0, 0], ...o } = {}) => ({ label, model, eye, look, fov, ...o });
/** `list` ([model, its place along the line, how far up]) stood side on, noses to the right: the greater its place, the further left. */
const line = (label, list, eye, fov, o = {}) => ({ label, things: list.map(([model, z, y = 0]) => ({ model, at: [0, y, z] })), eye, look: [0, 0, 0], fov, ...o });
/** From straight above, its nose to the right. */
const ABOVE = [0.02, 150, 0];

/** One navy's sheet: `m` this round's, `was` the one of the last it comes from. */
function navy(side, m, was, { title, ready, glow = [], front, look, wide = 35, above = 28, aim = [0, 4, -4], open = 44 }) {
  return [
    row(title, 860, view('', m, front, { look, fov: wide })),
    row('', 430, view('From the side', m, [128, 6, 0]), view('From behind', m, [72, 46, 92], { look: [0, 0, 8], fov: 42 })),
    row('', 560, view('From above', m, ABOVE, { fov: above })),
    row(`Ready to fire: ${ready}`, 860, view('', `${m}, open`, [62, 58, -92], { lights: glow, look: aim, fov: open })),
    row('Outlines from above: last round, now', 300, view(`${was}, last round`, was, ABOVE, { outline: true, fov: 42 }), view('Now', m, ABOVE, { outline: true, fov: 42 })),
    row('Outlines from the side: last round, now', 260, view(`${was}, last round`, was, [128, 6, 0], { outline: true }), view('Now', m, [128, 6, 0], { outline: true })),
    row(`At one scale: the ${side === 'hegemony' ? 'Bombard' : 'Vigil'}, the destroyer, a gunboat`, 420, line('', [[CRUISER[side], 95], [m, -140], [gunboat(side), -225]], [900, 60, 0], 20)),
  ];
}
/** Soft heat over the lit rail. */
const HEAT = [-8.5, -5.5, -2.5].map((z) => ({ at: [0, 1.6, z], color: 0xff7a28, size: 15, on: 0 }));
const sheets = {
  hegemony: navy('hegemony', 'HD', 'H1', { title: "The Hegemony's destroyer: the long carriage, with the sliding muzzle", ready: 'muzzle slid apart, rail lit, one plate blown off', glow: HEAT, front: [74, 38, -92], look: [0, 0, -6] }),
  compact: navy('compact', 'CD', 'C1', { title: "The Compact's destroyer: one blunt bow, the folding fan", ready: 'fan open, hatches up, two drones out', front: [74, 46, -92], look: [0, 0, -9], wide: 41, above: 36, aim: [0, 1, -8], open: 48 }),
};
const only = globalThis.process?.env?.ONLY;
export const ROUND = {
  place: 'space', sky: ['blue', 2.1], wide: 1500,
  rows: [row('The two beside their cruisers, all at one scale', 640, line('', [['bombard', 80, 75], ['HD', -160, 75], ['vigil', 80, -75], ['CD', -160, -75]], [900, 60, 0], 26))],
  alone: only ? { [only]: sheets[only] } : sheets,
};
