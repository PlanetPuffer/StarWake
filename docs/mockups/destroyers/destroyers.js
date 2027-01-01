// The destroyers' first round, rough shapes: `npm run round -- docs/mockups/destroyers/destroyers.js <out>` writes `destroyers.jpg`
// (their size beside other ships), `destroyers-hegemony.jpg` and `destroyers-compact.jpg`. ONLY=compact: that sheet alone beside the first.
import { MODELS as FOUR, SHOWN } from './shapes.js';

export const MODELS = [
  ...FOUR, ...SHOWN,
  { name: 'gunboat', show: { kind: 'raider', role: 'gunboat', side: 'hegemony' } },
  { name: 'bombard', show: { kind: 'cruiser', id: 'bombard' } },
  { name: 'vigil', show: { kind: 'cruiser', id: 'vigil' } },
];
const row = (title, height, ...shots) => ({ title, height, font: 34, shots });
const view = (label, model, eye, { fov = 40, look = [0, 0, 0], ...o } = {}) => ({ label, model, eye, look, fov, ...o });

/** One navy's sheet: A and B whole across it from ahead, then side by side; `glow`: the lit rail's soft light. */
function navy(side, names, { front, open, glow = {} }) {
  const both = (eye, o) => ['A', 'B'].map((l) => view(l, `${side} ${l}`, eye, o));
  return [
    ...['A', 'B'].map((l) => row(`${l}: ${names[l]}`, 720, view('', `${side} ${l}`, front))),
    row('From the side', 400, ...both([128, 6, 0])),
    row('From behind', 520, ...both([72, 46, 92])),
    ...['A', 'B'].map((l) => row(`${l}, ready to fire: ${open}`, 720, view('', `${side} ${l}, open`, [58, 62, -92], { lights: glow[l] ?? [] }))),
  ];
}
/** Soft heat over a lit rail whose axis is `y` up. */
const heat = (y) => [-8.5, -5.5, -2.5].map((z) => ({ at: [0, y, z], color: 0xff7a28, size: 15, on: 0 }));
const sheets = {
  hegemony: [
    ...navy('hegemony', { A: 'the gun carriage', B: 'the hammer' }, { front: [74, 38, -92], open: 'the rail lit. One blast plate has blown off', glow: { A: heat(1.3), B: heat(-0.1) } }),
    row('The two rail guns, drawn as long as each other', 420, view("The Ironmaw's", 'ironmaw rail gun', [58, 40, -62]), view('The destroyer\'s', 'new rail gun', [58, 40, -62])),
  ],
  compact: navy('compact', { A: 'the flat-top', B: 'the fork' }, { front: [74, 46, -92], open: 'hatches up, two drones out' }),
};
/** `list` ([model, its place along the line, how far up]) stood side on, noses to the left. */
const line = (label, list, eye, fov) => ({ label, things: list.map(([model, z, y = 0, x = 0]) => ({ model, at: [x, y, z] })), eye, look: [0, 0, 0], fov });
const PICK = { hegemony: 'hegemony A', compact: 'compact B' };
const only = globalThis.process?.env?.ONLY;
export const ROUND = {
  place: 'space', sky: ['blue', 2.1], wide: 1500,
  rows: [
    row('With your ship and a gunboat', 620, line('Left to right: Compact destroyer, your ship, gunboat, Hegemony destroyer', [[PICK.hegemony, -76], ['gunboat', -8], ['your ship', 12], [PICK.compact, 78]], [330, 90, 0], 27)),
    row('With a cruiser from each navy', 620, line('Above: the Bombard and the Hegemony destroyer. Below: the Vigil and the Compact destroyer', [['bombard', -80, 90], [PICK.hegemony, 190, 90], ['vigil', -80, -90], [PICK.compact, 190, -90]], [900, 60, 0], 32)),
  ],
  alone: only ? { [only]: sheets[only] } : sheets,
};
