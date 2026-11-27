// The sim's step time, headless (see tests/benchkit.js and docs/superpowers/specs/2026-11-26-capital-ships-design.md
// §4): each boss's sector at its boss fight, the busiest of them as the baseline; then a sector with the Meridian
// carrier in it against that baseline, a capital raid (its parts and fighters) against it, and what the carrier adds
// on top of the busiest fight; and the busiest sector at a fleet battle's arena size against it at the normal size;
// and two capitals trading broadsides in a battle-size sector, and one of them breaking up, against the baseline and
// the same sector without them. `npm run bench`.
import { BATTLE_ARENA_RADIUS } from '../src/gen/scene.js';
import { BENCH_BOSSES, BUSIEST_BOSS, benchInTurn, bossFight, capitalExchange, capitalRaid, capitalSector } from '../tests/benchkit.js';

const fights = BENCH_BOSSES.map((boss) => bossFight(boss));
const each = benchInTurn(fights, 10, 60);
BENCH_BOSSES.forEach((boss, i) => console.log(`${boss.padEnd(12)} ${each[i].toFixed(3)} ms/step  (${fights[i].enemies.length} ships)`));
const busiest = BENCH_BOSSES[each.indexOf(Math.max(...each))];
console.log(`busiest: ${busiest}${busiest === BUSIEST_BOSS ? '' : ` (tests/benchkit.js names ${BUSIEST_BOSS})`}`);
const pct = (a, b) => `${((a / b - 1) * 100).toFixed(1)}%`;
const [base, sector, without] = benchInTurn([bossFight(BUSIEST_BOSS), capitalSector(), capitalSector({ capital: false })], 20, 60);
console.log(`baseline (${BUSIEST_BOSS}'s fight) ${base.toFixed(3)} ms/step; a sector with the Meridian carrier ${sector.toFixed(3)} ms/step (${pct(sector, base)}), ${without.toFixed(3)} without it (the carrier adds ${(sector - without).toFixed(3)}, ${((sector - without) / base * 100).toFixed(0)}% of the baseline)`);
const [base3, raid] = benchInTurn([bossFight(BUSIEST_BOSS), capitalRaid()], 20, 60);
console.log(`a capital raid (the Meridian with every part, its fighters out): ${raid.toFixed(3)} ms/step (${pct(raid, base3)} against the baseline's ${base3.toFixed(3)})`);
const [alone, stacked] = benchInTurn([bossFight(BUSIEST_BOSS), bossFight(BUSIEST_BOSS, { capital: true })], 20, 60);
console.log(`the carrier on top of the ${BUSIEST_BOSS}'s fight: ${alone.toFixed(3)} → ${stacked.toFixed(3)} ms/step (+${(stacked - alone).toFixed(3)} ms, ${pct(stacked, alone)})`);
const [normal, battle] = benchInTurn([bossFight(BUSIEST_BOSS), bossFight(BUSIEST_BOSS, { arena: BATTLE_ARENA_RADIUS })], 20, 60);
console.log(`the ${BUSIEST_BOSS}'s sector at the battle arena's size (fleet battles): ${normal.toFixed(3)} → ${battle.toFixed(3)} ms/step (${pct(battle, normal)})`);
const [base2, exchange, breakUp, bare] = benchInTurn([bossFight(BUSIEST_BOSS), capitalExchange(), capitalExchange({ breakUp: true }), capitalExchange({ capitals: false })], 20, 60);
console.log(`two capitals trading broadsides (fleet battles PR 2): ${exchange.toFixed(3)} ms/step (${pct(exchange, base2)} against the baseline's ${base2.toFixed(3)}), one breaking up ${breakUp.toFixed(3)} (${pct(breakUp, base2)}); the sector without them ${bare.toFixed(3)} (they add ${(exchange - bare).toFixed(3)} and ${(breakUp - bare).toFixed(3)}, ${((exchange - bare) / base2 * 100).toFixed(0)}% and ${((breakUp - bare) / base2 * 100).toFixed(0)}% of the baseline)`);
