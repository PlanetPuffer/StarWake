// The battle band with ships bought (orderskit.js) from a capital improved in every part (the capital tab design, §4): it
// sells a battle a third order, and its crews are quick.
import { noWalkover } from './orderskit.js';

for (const [side, way] of [['compact', 'attack'], ['hegemony', 'cover']]) noWalkover(['elite', 'veteran', 'bombers'], way, side, { bays: 2, defences: 2, engines: 2, decks: 2 });
