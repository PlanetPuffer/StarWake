// The battle band with ships bought (the hangar command design, §4.1): the best two orders a ship as built takes, flying
// every way (orderskit.js).
import { noWalkover } from './orderskit.js';

for (const way of ['with', 'attack', 'cover']) for (const side of ['compact', 'hegemony']) noWalkover(['elite', 'bombers'], way, side);
