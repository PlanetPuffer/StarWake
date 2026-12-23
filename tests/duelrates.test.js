// An average and a weak pilot's duel win rates (see duelratekit.js), over 96 duels each.
import { testDuelRate } from './duelratekit.js';

testDuelRate('average', 0.4, 0.65, 12);
testDuelRate('weak', 0.2, 0.4, 12);
