// The Bastion drawn (see gen/bastionplan.js), as platedship.js draws a navy's ship.
import { BASTION, PIECES, fromTear, pieceAt } from '../gen/bastionplan.js';
import { bastion } from '../gen/capitals/bastion.js';
import { platedShip } from './platedship.js';

export const BASTION_DETAIL = platedShip({
  plan: BASTION, draw: bastion, pieces: PIECES, pieceAt, fromTear, charred: [0.35, 1.7],
  soot: [ // at its stacks' mouths and its bays'
    { at: [49, 184, 143], r: 26, dark: 0.7 }, { at: [49, 178, 150], r: 20, along: [0, -0.5, 1], long: 160, dark: 0.75 },
    { at: [150, -24, -196], r: 26, along: [0, 0, 1], long: 90, dark: 0.35 }, { at: [150, -24, 200], r: 26, along: [0, 0, 1], long: 90, dark: 0.35 },
  ],
  lit: { vein: 0.36, lamp: 0.5, fire: 0.5, heat: 0.42 }, // its few ports and its lamps, the fire behind its louvres, its engines' throats and its furnace
  burns: (slot, z) => slot === 'heat' && Math.abs(z) < 6.5, // the furnace, down in its cleft
  lamps: [[-88, -18, -447], [88, -18, -447], [-185, -10, 432], [185, -10, 432], [-49, 187, 141], [49, 187, 141], [0, 311, 288], [-184, 20, -230], [184, 20, -230]], // at its bow's corners, its quarters', its stacks' and its mast's top
});
