// A good pilot's duel win rate (see duelratekit.js), over 288 duels: it runs near its upper limit (75 to 76% over 768),
// and 96 swing by four points either way on luck alone, so any change that draws differently could fail it.
import { testDuelRate } from './duelratekit.js';

testDuelRate('good', 0.6, 0.8, 36);
