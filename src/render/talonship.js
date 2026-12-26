// The Meridian drawn (see gen/talonplan.js), as platedship.js draws a navy's ship.
import { MERIDIAN, PIECES, fromTear, pieceAt } from '../gen/talonplan.js';
import { talon } from '../gen/capitals/talon.js';
import { platedShip } from './platedship.js';

export const MERIDIAN_DETAIL = platedShip({
  plan: MERIDIAN, draw: talon, pieces: PIECES, pieceAt, fromTear,
  soot: [{ at: [81, 0, -138], r: 24, along: [0, 0, 1], long: 80, dark: 0.3 }, { at: [81, 0, 137], r: 24, along: [0, 0, 1], long: 80, dark: 0.3 }], // aft of its bays
  lit: { vein: 0.36, lamp: 0.5, heat: 0.42 }, // its ports, the light in the steps of its shells, its engines' throats
  lamps: [[0, 30, -451], [0, -38, -450], [-119, 36, -44], [119, 36, -44], [-150, 36, 146], [150, 36, 146], [-187, 36, 364], [187, 36, 364], [0, 226, 232]], // at its stem, its shells' after corners and its mast's top
});
