// The battle band with ships bought (orderskit.js), flying the way that won by the most: the other two pairs of the best
// three (the elite, a veteran pilot and the bombers: `fleetwar.mjs --buy`) and the fighters.
import { noWalkover } from './orderskit.js';

for (const buy of [['veteran', 'bombers'], ['elite', 'veteran'], ['fighters', 'bombers']]) for (const side of ['compact', 'hegemony']) noWalkover(buy, 'cover', side);
