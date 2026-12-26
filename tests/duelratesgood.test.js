// A good pilot's duel win rate (see duelratekit.js), over 288 duels, as 96 swing by four points either way on luck
// alone (73% over 1,152). Against rookies, who were beaten 96% of the time before they flew as DODGE_GREEN (wing.js) and
// are now 79%, at most nine in ten.
import { testDuelRate } from './duelratekit.js';

testDuelRate('good', 0.6, 0.8, 36, 0.9);
