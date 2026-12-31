// The destroyers' second round, rough shapes: `npm run round -- docs/mockups/destroyers/destroyers2.js <out>` writes `destroyers2.jpg` (all
// five beside their cruisers), `destroyers2-hegemony.jpg` and `destroyers2-compact.jpg`. ONLY=compact: that sheet alone beside the first.
import { MODELS as FOUR } from './shapes.js';
import { MODELS as FIVE, OPEN } from './round2.js';

const PICK = { hegemony: 'hegemony A', compact: 'compact B' }, CRUISER = { hegemony: 'bombard', compact: 'vigil' };
export const MODELS = [
  ...FOUR.filter((m) => Object.values(PICK).includes(m.name)), ...FIVE, ...OPEN,
  ...Object.values(CRUISER).map((id) => ({ name: id, show: { kind: 'cruiser', id } })),
];
const row = (title, height, ...shots) => ({ title, height, font: 34, shots });
const view = (label, model, eye, { fov = 40, look = [0, 0, 0], ...o } = {}) => ({ label, model, eye, look, fov, ...o });
/** `list` ([model, its place along the line, how far up]) stood side on, noses to the right: the greater its place, the further left. */
const line = (label, list, eye, fov, o = {}) => ({ label, things: list.map(([model, z, y = 0]) => ({ model, at: [0, y, z] })), eye, look: [0, 0, 0], fov, ...o });

/** Where the middle of each picture is, that no bow or crown is cut off. */
const AT = { C1: [0, 0, -10], C2: [0, 2, -5], C3: [0, 3, -13], 'H2, open': [0, -2, -10], 'C1, open': [0, -2, -14], 'C2, open': [0, 3, -16], 'C3, open': [0, 1, -18] };
/** One navy's sheet: last round's pick small, each take alone, then every outline in black and all at one scale by the cruiser. */
function navy(side, names, { front, open, glow = {} }) {
  const takes = Object.keys(names);
  return [
    row('Before: your pick of the first round', 330, view('', PICK[side], front), view('', PICK[side], [128, 6, 0])),
    ...takes.flatMap((t) => [
      row(`${t}: ${names[t]}`, 700, view('', t, front, { look: AT[t], fov: { C3: 50, C1: 44, C2: 44 }[t] })),
      row('', 400, view('From the side', t, [128, 6, 0]), view('From behind', t, [72, 46, 92], { look: [0, 0, 8], fov: 42 })),
      row(`${t}, ready to fire: ${open[t]}`, 660, view('', `${t}, open`, [58, 62, -92], { lights: glow[t] ?? [], look: AT[`${t}, open`], fov: 49 })),
    ]),
    row(`Outlines only: before, ${takes.join(', ')}`, 260, ...[PICK[side], ...takes].map((m) => view('', m, [128, 6, 0], { outline: true }))),
    row('', 260, ...[PICK[side], ...takes].map((m) => view('', m, front, { outline: true, look: [0, 4, -6], fov: 46 }))),
    row('Outlines ready to fire', 260, ...takes.map((t) => view('', `${t}, open`, front, { outline: true, look: [0, 4, -6], fov: 46 }))),
    row(`At one scale: ${takes.join(', ')}, and the navy's cruiser above`, 580, line('', [[CRUISER[side], 0, 62], ...takes.map((t, i) => [t, ((takes.length - 1) / 2 - i) * 124, -78])], [900, 60, 0], 23)),
  ];
}
/** Soft heat over a lit rail whose axis is `y` up. */
const heat = (y) => [-8.5, -5.5, -2.5].map((z) => ({ at: [0, y, z], color: 0xff7a28, size: 15, on: 0 }));
const sheets = {
  hegemony: navy('hegemony', { H1: 'the long carriage', H2: 'the gun is the spine' }, {
    front: [74, 38, -92], glow: { H1: heat(1.6), H2: heat(1.0) },
    open: { H1: 'jaws parted, rail lit, one plate blown off', H2: 'jaws slid apart, rail lit, one plate blown off' },
  }),
  compact: navy('compact', { C1: 'the eye between two arms', C2: 'the folding crown', C3: 'the gate' }, {
    front: [74, 46, -92],
    open: { C1: 'eye lit, hatches up, two drones out', C2: 'crown open, hatches up, two drones out', C3: 'faces swung out, hatches up, two drones out' },
  }),
};
const only = globalThis.process?.env?.ONLY;
export const ROUND = {
  place: 'space', sky: ['blue', 2.1], wide: 1500,
  rows: [row('The five beside their cruisers, all at one scale', 640, line('Above: Bombard, H1, H2. Below: Vigil, C1, C2, C3', [['bombard', 222, 75], ['H1', -20, 75], ['H2', -150, 75], ['vigil', 222, -75], ['C1', -10, -75], ['C2', -132, -75], ['C3', -254, -75]], [900, 60, 0], 29))],
  alone: only ? { [only]: sheets[only] } : sheets,
};
