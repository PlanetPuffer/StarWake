// The great walkers' drawings by their plan's id (../walkerplan.js): `body` and `leg`, each a design for render/warship.js.
import { GANTRY, GANTRY_LEG } from './gantry.js';
import { KEEP, KEEP_LEG } from './keep.js';
import { SIEGE, SIEGE_LEG } from './siege.js';

export const WALKER_DESIGNS = Object.freeze({ siege: { body: SIEGE, leg: SIEGE_LEG }, keep: { body: KEEP, leg: KEEP_LEG }, gantry: { body: GANTRY, leg: GANTRY_LEG } });
/** The room each takes standing: wide, high, long. */
export const WALKER_ROOM = Object.freeze({ siege: [230, 135, 350], keep: [200, 195, 200], gantry: [240, 170, 160] });
