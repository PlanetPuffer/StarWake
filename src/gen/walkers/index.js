// The great walkers' drawings by their plan's id (../walkerplan.js): `body` and `leg`, each a design for render/warship.js.
import { SIEGE, SIEGE_LEG } from './siege.js';

export const WALKER_DESIGNS = Object.freeze({ siege: { body: SIEGE, leg: SIEGE_LEG } });
/** The room each takes standing: wide, high, long. */
export const WALKER_ROOM = Object.freeze({ siege: [230, 135, 300] });
