// The four other shapes for the Compact's capital, as designs the game's own warship renderer draws (as ../final/designs.js).
import { UNIT } from '../shapes.js';
import { DESIGNS } from '../final/designs.js';
import * as A from './decks.js';
import * as B from './mantles.js';
import * as C from './gundeck.js';
import * as D from './outriggers.js';

const { look, soot } = DESIGNS['talon-claw'], worlds = (p) => p.map((v) => v * UNIT);
const design = (id, { batteries, parts, fittings = [] }, draw) => [id, {
  id, name: 'Talon', unit: UNIT, length: 900, scars: [], parts, side: 'compact', soot, look, draw,
  fittings: [...batteries.map(({ name, at, up, u, rest }) => ({ name, kind: 'gun', at: worlds(at), normal: up, size: u * UNIT, yaw: 0, rest })), ...fittings.map((f) => ({ ...f, at: worlds(f.at), size: f.size * UNIT }))],
}];
export const TALONS = Object.fromEntries([design('decks', A, A.decks), design('mantles', B, B.mantles), design('gundeck', C, C.gundeck), design('outriggers', D, D.outriggers)]);
Object.assign(DESIGNS, TALONS); // so that the final ships' own stage stands them too (stage.js imports this first)
