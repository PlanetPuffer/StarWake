// The sim's step time, headless (see tests/benchkit.js and docs/superpowers/specs/2026-11-26-capital-ships-design.md
// §4): each boss's sector at its boss fight, the busiest of them as the baseline; then a sector with the Meridian
// carrier in it against that baseline, and what the carrier adds on top of the busiest fight. `npm run bench`.
import { BENCH_BOSSES, BUSIEST_BOSS, benchInTurn, bossFight, capitalSector } from '../tests/benchkit.js';

const fights = BENCH_BOSSES.map((boss) => bossFight(boss));
const each = benchInTurn(fights, 10, 60);
BENCH_BOSSES.forEach((boss, i) => console.log(`${boss.padEnd(12)} ${each[i].toFixed(3)} ms/step  (${fights[i].enemies.length} ships)`));
const busiest = BENCH_BOSSES[each.indexOf(Math.max(...each))];
console.log(`busiest: ${busiest}${busiest === BUSIEST_BOSS ? '' : ` (tests/benchkit.js names ${BUSIEST_BOSS})`}`);
const pct = (a, b) => `${((a / b - 1) * 100).toFixed(1)}%`;
const [base, sector, without] = benchInTurn([bossFight(BUSIEST_BOSS), capitalSector(), capitalSector({ capital: false })], 20, 60);
console.log(`baseline (${BUSIEST_BOSS}'s fight) ${base.toFixed(3)} ms/step; a sector with the Meridian carrier ${sector.toFixed(3)} ms/step (${pct(sector, base)}), ${without.toFixed(3)} without it (the carrier adds ${(sector - without).toFixed(3)}, ${((sector - without) / base * 100).toFixed(0)}% of the baseline)`);
const [alone, stacked] = benchInTurn([bossFight(BUSIEST_BOSS), bossFight(BUSIEST_BOSS, { capital: true })], 20, 60);
console.log(`the carrier on top of the ${BUSIEST_BOSS}'s fight: ${alone.toFixed(3)} → ${stacked.toFixed(3)} ms/step (+${(stacked - alone).toFixed(3)} ms, ${pct(stacked, alone)})`);
